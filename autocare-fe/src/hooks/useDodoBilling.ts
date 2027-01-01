import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as WebBrowser from 'expo-web-browser';
import apiClient from '@/api/client';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { errorMessage } from '@/data/useDataActions';
import { useUi } from '@/hooks/useUi';
import type { RootStackParamList } from '@/navigation/types';
import { useAppSelector } from '@/redux/hooks';
import { clarityEvent } from '@/utils/clarity';

export type PaidPlan = 'home' | 'homePlus';
export type BillingPeriod = 'month' | 'year';
export type PlanOffer = { plan: PaidPlan; period: BillingPeriod; amount: number };
type Status = {
  available: boolean;
  test?: boolean;
  currency: string;
  plans: PlanOffer[];
  subscription: PlanOffer & { currency: string; renews: boolean; paidUntil: string | null; paymentFailed: boolean;
    /** Set while the free trial of this subscription runs. */
    trialEndsAt?: string | null;
    /** A payment link for another plan is open and not confirmed yet. */
    changing?: boolean; change?: { plan: PaidPlan; effectiveAt: string | null } | null } | null;
  pending?: boolean;
  blocked: 'subscribed' | 'payhere' | 'complimentary' | 'covered' | null;
  accessUntil?: string | null;
  /** End of a trial that is all the access this account has. Any plan can be bought meanwhile. */
  trialUntil?: string | null;
  /** The free trial this account can still start. */
  trialOffer?: { days: number } | null;
};

const RETURN_URL = 'autocare://profile/plan';
// App Store and Google Play restrict outside checkout for digital plans, so store builds do
// not sell plans unless this is switched on for a build where it is allowed.
export const canBuyHere = process.env.EXPO_PUBLIC_CHECKOUT_ENABLED === '1' &&
  (Platform.OS === 'web' || process.env.EXPO_PUBLIC_NATIVE_CHECKOUT_ENABLED === '1');
// These calls wait for the payment provider, which takes longer than a normal request.
const slow = { timeout: 45_000 };
const POLL_MS = 5000;
const POLLS = 12;

function isCheckoutUrl(value: string) {
  return /^https:\/\/(?:[a-z0-9-]+\.)+dodopayments\.com\//i.test(value);
}

export function useDodoBilling(payment: string | undefined) {
  const ui = useUi();
  const refresh = useRefreshAccount();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Subscription'>>();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'confirming' | 'unconfirmed' | 'cancelled' | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const sync = useCallback(async () => {
    const { data } = await apiClient.post<Status>('/billing/dodo/sync', undefined, slow);
    if (mounted.current) setStatus(data);
    return data;
  }, []);

  useFocusEffect(useCallback(() => {
    if (isGuest || !canBuyHere) return;
    apiClient.get<Status>('/billing/dodo').then(async ({ data }) => {
      if (!mounted.current) return;
      setStatus(data);
      const lapsed = data.subscription?.renews && data.subscription.paidUntil && Date.parse(data.subscription.paidUntil) <= Date.now();
      if (!data.pending && !lapsed) return;
      const fresh = await sync();
      if (fresh.subscription) await refresh();
    }).catch(() => { /* The plan cards fall back to "Coming soon". */ });
  }, [isGuest, refresh, sync]));

  // The return address only says that checkout closed. The plan changes when the API,
  // which asks Dodo Payments directly, reports a paid subscription.
  const confirmPayment = useCallback(async (upgrade = false) => {
    setPhase('confirming');
    for (let i = 0; i < POLLS && mounted.current; i++) {
      const result = await sync().catch(() => null);
      const now = result?.subscription;
      // What is left of a cancelled trial is not the new purchase.
      if (now?.paidUntil && (upgrade ? !now.changing && !now.trialEndsAt : now.renews || !now.trialEndsAt)) {
        await refresh();
        if (mounted.current) setPhase(null);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    if (mounted.current) setPhase('unconfirmed');
  }, [refresh, sync]);

  useEffect(() => {
    if (!payment || isGuest) return;
    // Also drops the payment details that Dodo Payments appends, for the native return link.
    navigation.setParams({ payment: undefined, subscription_id: undefined, payment_id: undefined, status: undefined, email: undefined } as never);
    if (payment === 'returned' || payment === 'upgrade') void confirmPayment(payment === 'upgrade');
    else if (payment === 'cancelled') setPhase('cancelled');
  }, [confirmPayment, isGuest, navigation, payment]);

  /** Tells the API that a price was tapped, so it knows who left before paying. */
  const choose = (plan: PaidPlan, period: BillingPeriod) => {
    setError('');
    clarityEvent('plan_chosen');
    apiClient.post('/billing/dodo/interest', { plan, period }).catch(() => { /* Never in the way of paying. */ });
  };

  const start = async (plan: PaidPlan, period: BillingPeriod, phone: string, trial = false) => {
    setBusy(`${plan}/${period}`);
    setError('');
    setPhase(null);
    try {
      const { data } = await apiClient.post<{ checkoutUrl: string }>('/billing/dodo/checkout',
        { plan, period, phone: phone.trim(), platform: Platform.OS === 'web' ? 'web' : 'native', ...(trial ? { trial } : {}) }, slow);
      if (!isCheckoutUrl(data.checkoutUrl)) throw new Error('Unexpected checkout destination');
      clarityEvent('checkout_opened');
      if (Platform.OS === 'web') {
        window.location.assign(data.checkoutUrl);
        return;
      }
      const result = await WebBrowser.openAuthSessionAsync(data.checkoutUrl, RETURN_URL);
      if (result.type === 'success' && result.url.includes('payment=returned')) void confirmPayment();
      // Closing the browser is not proof that nothing was paid, so ask the API once.
      else if (!(await sync()).subscription?.renews) setPhase('cancelled');
      else await refresh();
    } catch (e) {
      if (mounted.current) setError(errorMessage(e, ui.errorBody));
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const change = async (plan: PaidPlan, period?: BillingPeriod) => {
    setBusy('change');
    setError('');
    try {
      const { data } = await apiClient.post<{ checkoutUrl?: string } & Partial<Status>>('/billing/dodo/change-plan',
        { plan, ...(period ? { period } : {}), platform: Platform.OS === 'web' ? 'web' : 'native' }, slow);
      if (data.checkoutUrl) {
        if (!isCheckoutUrl(data.checkoutUrl)) throw new Error('Unexpected checkout destination');
        if (Platform.OS === 'web') { window.location.assign(data.checkoutUrl); return; }
        const result = await WebBrowser.openAuthSessionAsync(data.checkoutUrl, RETURN_URL);
        if (result.type === 'success' && result.url.includes('payment=upgrade')) void confirmPayment(true);
        else { await sync(); await refresh(); }
      } else { await sync(); await refresh(); }
    } catch (e) {
      if (mounted.current) setError(errorMessage(e, ui.errorBody));
    } finally { if (mounted.current) setBusy(null); }
  };

  const resume = async () => {
    setBusy('resume');
    setError('');
    try {
      const { data } = await apiClient.post<Status>('/billing/dodo/resume', undefined, slow);
      if (mounted.current) setStatus(data);
      await refresh();
    } catch (e) {
      if (mounted.current) setError(errorMessage(e, ui.errorBody));
    } finally { if (mounted.current) setBusy(null); }
  };

  const cancel = async () => {
    setBusy('cancel');
    setError('');
    try {
      const { data } = await apiClient.delete<Status>('/billing/dodo', slow);
      if (mounted.current) setStatus(data);
      await refresh();
    } catch (e) {
      if (mounted.current) setError(errorMessage(e, ui.errorBody));
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const sells = (plan: PaidPlan) => canBuyHere && !!status?.available && status.blocked !== 'payhere' && status.plans.some((p) => p.plan === plan);
  return {
    status, busy, error, phase, choose, start, cancel, change, resume, sells,
    /** False leaves the card to the existing PayHere or "Coming soon" controls. */
    handles: (plan: PaidPlan) => canBuyHere && (status?.subscription?.plan === plan || sells(plan)),
  };
}

export type DodoBilling = ReturnType<typeof useDodoBilling>;
