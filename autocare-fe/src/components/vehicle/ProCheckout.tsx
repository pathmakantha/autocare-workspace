import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import apiClient from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AppText } from '@/components/ui/AppText';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { errorMessage } from '@/data/useDataActions';
import { space } from '@/design/tokens';
import { useAppSelector } from '@/redux/hooks';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useUi } from '@/hooks/useUi';

type BillingStatus = { available: boolean; complimentary?: boolean; sandbox?: boolean; active?: boolean; pending?: boolean; covered?: boolean; paidUntil?: string | null };
const billingFields = ['firstName', 'lastName', 'phone', 'address', 'city'] as const;
const initialBilling = { firstName: '', lastName: '', phone: '', address: '', city: '' };
const gatewayActions = new Set(['https://sandbox.payhere.lk/pay/checkout', 'https://www.payhere.lk/pay/checkout']);

export function openPayHere(action: string, fields: Record<string, string>) {
  if (!gatewayActions.has(action)) throw new Error('Unexpected checkout destination');
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = action;
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
  form.remove();
}

// Paid plans stay "Coming soon" until payments are ready. Set EXPO_PUBLIC_CHECKOUT_ENABLED=1 to open checkout.
const checkoutEnabled = process.env.EXPO_PUBLIC_CHECKOUT_ENABLED === '1';

export function ProCheckout({ currentPlan = false }: { currentPlan?: boolean }) {
  const copy = usePlanCopy();
  const ui = useUi();
  const confirm = useConfirm();
  const refresh = useRefreshAccount();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initialBilling);
  const [error, setError] = useState('');
  const [payment, setPayment] = useState(() => Platform.OS === 'web'
    ? new URLSearchParams(window.location.search).get('payment') : null);

  const getStatus = useCallback(async () => (await apiClient.get<BillingStatus>('/billing/pro')).data, []);
  useFocusEffect(useCallback(() => {
    if (isGuest || Platform.OS !== 'web') return;
    let active = true;
    getStatus().then((r) => { if (active) setStatus(r); }).catch(() => {
      if (active) setStatus({ available: false });
    });
    return () => { active = false; };
  }, [getStatus, isGuest]));

  useEffect(() => {
    if (payment !== 'returned' || !status?.available || isGuest) return;
    let stillHere = true;
    let count = 0;
    if (status.paidUntil && Date.parse(status.paidUntil) > Date.now()) {
      void refresh();
      setPayment(null);
      window.history.replaceState(window.history.state, '', '/profile/plan');
      return;
    }
    const timer = setInterval(async () => {
      count++;
      try {
        const result = await getStatus();
        if (stillHere) setStatus(result);
      } catch {
        // PayHere may still be delivering the payment notification.
      }
      if (count >= 12) clearInterval(timer);
    }, 5000);
    return () => { stillHere = false; clearInterval(timer); };
  }, [getStatus, isGuest, payment, refresh, status?.available, status?.paidUntil]);

  const start = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.post<{ action: string; fields: Record<string, string> }>('/billing/pro', values);
      openPayHere(data.action, data.fields);
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setLoading(false);
    }
  };

  const cancel = async () => {
    if (!await confirm({ title: copy.cancelRenewal, body: copy.cancelRenewalBody, confirmLabel: copy.cancelRenewal })) return;
    setLoading(true);
    setError('');
    try {
      await apiClient.delete('/billing/pro');
      setStatus(await getStatus());
      await refresh();
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setLoading(false);
    }
  };

  const labels = { firstName: copy.billingFirstName, lastName: copy.billingLastName, phone: copy.billingPhone, address: copy.billingAddress, city: copy.billingCity };
  const renews = !!status?.active;
  if (!checkoutEnabled && !renews) {
    return currentPlan ? null : <Badge label={copy.homePlusStatus} />;
  }
  return (
    <View style={{ gap: space[2], marginTop: space[2] }}>
      {checkoutEnabled && status?.available && !renews && <AppText variant="label">{copy.proPrice}</AppText>}
      {status?.sandbox && <AppText variant="caption">{copy.sandbox}</AppText>}
      {payment === 'returned' && <AppText variant="small">{copy.verifyingPayment}</AppText>}
      {payment === 'cancelled' && <AppText variant="small">{copy.checkoutCancelled}</AppText>}
      {status?.available ? (
        renews ? <Button label={copy.cancelRenewal} variant="secondary" loading={loading} onPress={cancel} />
          : status.complimentary ? <Badge label="Complimentary access" tone="info" />
          : status.covered ? <AppText variant="small">{copy.cancelRenewalBody}</AppText>
          : <Button label={status.pending ? copy.verifyingPayment : copy.payHere} loading={loading} disabled={status.pending} onPress={() => { setError(''); setOpen(true); }} />
      ) : !currentPlan && <Badge label={copy.homePlusStatus} />}
      {error && !open ? <AppText color="dangerText" accessibilityRole="alert">{error}</AppText> : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title={copy.payHere} subtitle={copy.renewsMonthly}
        footer={<Button label={copy.payHere} loading={loading} disabled={billingFields.some((field) => !values[field].trim())} onPress={start} />}>
        <View style={{ gap: space[3] }}>
          {billingFields.map((field) => <TextField key={field} label={labels[field]} value={values[field]}
            keyboardType={field === 'phone' ? 'phone-pad' : 'default'} onChangeText={(value) => setValues((current) => ({ ...current, [field]: value }))} />)}
          {error ? <AppText color="dangerText" accessibilityRole="alert">{error}</AppText> : null}
        </View>
      </Sheet>
    </View>
  );
}
