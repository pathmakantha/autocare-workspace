import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { space } from '@/design/tokens';
import type { BillingPeriod, DodoBilling, PaidPlan, PlanOffer } from '@/hooks/useDodoBilling';
import { formatPrice, planOffer, usePriceLabel } from '@/hooks/usePlanPrices';
import { useUi } from '@/hooks/useUi';
import { useBillingCopy } from '@/i18n/billing';
import { useAppSelector } from '@/redux/hooks';
import { clarityEvent } from '@/utils/clarity';
import { formatDate, toIsoDate } from '@/utils/format';
import { validPhone } from '@/utils/phone';

/** Payment messages that concern the whole screen rather than one plan. */
export function DodoNotices({ billing }: { billing: DodoBilling }) {
  const copy = useBillingCopy();
  const message = billing.phase === 'confirming' ? copy.confirming
    : billing.phase === 'unconfirmed' ? copy.notConfirmed
    : billing.phase === 'cancelled' ? copy.cancelled : null;
  if (!message && !billing.error) return null;
  return (
    <View style={{ gap: space[1] }}>
      {message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
      {billing.error ? <AppText color="dangerText" accessibilityRole="alert">{billing.error}</AppText> : null}
    </View>
  );
}

const planName = (offer: PlanOffer, copy: ReturnType<typeof useBillingCopy>) =>
  `${offer.plan === 'homePlus' ? 'Home Plus' : 'Home'} (${offer.period === 'year' ? copy.yearly : copy.monthly})`;

/** Fills in what a free trial costs today and later. The exact day comes from Dodo Payments once it has started. */
function useTrialText() {
  const ui = useUi();
  const label = usePriceLabel();
  return (text: string, currency: string, offer: PlanOffer, days: number) => text
    .replace('{zero}', formatPrice(currency, 0))
    .replace('{price}', label(currency, offer.amount, offer.period))
    .replace('{date}', formatDate(toIsoDate(new Date(Date.now() + days * 86_400_000)), ui, { year: true }));
}

/** Asks for a phone number before the payment page. The email is the account's own. */
function ContactStep({ offer, price, billing, trialDays, onClose }: {
  offer: PlanOffer; price: string; billing: DodoBilling; /** Set for the free trial. */ trialDays?: number; onClose: () => void;
}) {
  const copy = useBillingCopy();
  const trialText = useTrialText();
  const user = useAppSelector((s) => s.auth.user);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [invalid, setInvalid] = useState(false);
  const next = () => {
    if (validPhone(phone)) void billing.start(offer.plan, offer.period, phone, !!trialDays);
    else setInvalid(true);
  };
  return (
    <Sheet visible onClose={onClose} title={trialDays ? copy.trialStart.replace('{days}', String(trialDays)) : copy.contactTitle} subtitle={`${offer.plan === 'homePlus' ? 'RiyaLog Home Plus' : 'RiyaLog Home'}, ${price}`}
      footer={<Button label={trialDays ? copy.trialContinue : copy.continue} loading={!!billing.busy} onPress={next} />}>
      <TextField label={copy.email} value={user?.email ?? ''} editable={false} />
      <TextField label={copy.phone} value={phone} onChangeText={(value) => { setPhone(value); setInvalid(false); }} onSubmitEditing={next}
        error={invalid ? copy.phoneInvalid : null} hint={copy.phoneHint}
        keyboardType="phone-pad" inputMode="tel" autoComplete="tel" placeholder="+94 77 123 4567" maxLength={20} />
      {trialDays && billing.status
        ? <AppText variant="small">{trialText(copy.trialTerms, billing.status.currency, offer, trialDays)}</AppText>
        : <AppText variant="caption" color="textMuted">{copy.terms}</AppText>}
      {billing.error ? <AppText color="dangerText" accessibilityRole="alert">{billing.error}</AppText> : null}
    </Sheet>
  );
}

/** Confirm a paid upgrade before opening the provider payment link. */
export function DodoSwitch({ target, billing }: { target: PaidPlan; billing: DodoBilling }) {
  const copy = useBillingCopy();
  const confirm = useConfirm();
  const subscription = billing.status?.subscription;
  if (target !== 'homePlus' || !subscription || subscription.plan === target || !subscription.paidUntil || subscription.paymentFailed) return null;
  if (subscription.change) return null;
  if (!subscription.renews) return null;
  const label = copy.upgradePay;
  return <Button label={label} variant="secondary" loading={billing.busy === 'change'} disabled={!!billing.busy} onPress={async () => {
    if (await confirm({ title: label, confirmLabel: copy.continue, body: copy.upgradeBody })) await billing.change(target);
  }} />;
}

/** Pay for another plan or period while the free trial runs. The trial ends when the payment is confirmed. */
function TrialSwitch({ offer, billing }: { offer: PlanOffer; billing: DodoBilling }) {
  const copy = useBillingCopy();
  const confirm = useConfirm();
  const priceLabel = usePriceLabel();
  const label = copy.trialSwitch.replace('{plan}', planName(offer, copy));
  const price = priceLabel(billing.status?.currency ?? '', offer.amount, offer.period);
  return <Button label={label} variant="secondary" loading={billing.busy === 'change'} disabled={!!billing.busy} onPress={async () => {
    if (await confirm({ title: label, confirmLabel: copy.continue, body: copy.trialSwitchBody.replace('{price}', price) })) {
      await billing.change(offer.plan, offer.period);
    }
  }} />;
}

/** Subscribe, renewal and cancellation controls inside one plan card. The card shows the price of a plan that is not subscribed to. */
export function DodoCheckout({ plan, period, billing, openTrial, onTrialOpened }: {
  plan: PaidPlan; period: BillingPeriod; billing: DodoBilling;
  /** Arrived from the free trial offer on Home. */
  openTrial?: boolean; onTrialOpened?: () => void;
}) {
  const copy = useBillingCopy();
  const ui = useUi();
  const confirm = useConfirm();
  const label = usePriceLabel();
  const { status, busy } = billing;
  const [chosen, setChosen] = useState<PlanOffer | null>(null);
  const [showRetention, setShowRetention] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);
  const trialText = useTrialText();
  const trialOffer = plan === 'home' && billing.sells('home') ? status?.trialOffer : null;
  const trialPlan = trialOffer ? status?.plans.find((o) => o.plan === 'home' && o.period === 'month') : undefined;
  const canOpenTrial = !!trialPlan;
  useEffect(() => {
    if (!openTrial || !status) return;
    if (canOpenTrial) setTrialOpen(true);
    onTrialOpened?.();
  }, [openTrial, status, canOpenTrial, onTrialOpened]);
  if (!status) return null;
  const date = (iso: string | null | undefined) => formatDate(iso, ui, { year: true });
  const { subscription } = status;
  const offer = planOffer(status, plan, period);
  const trial = !!subscription?.trialEndsAt;
  // A trial that renews is moved to the other plan. Next to one that ends, a plan is simply bought.
  const buyable = !!offer && billing.sells(plan) && !status.blocked;
  const purchase = offer && <>
    <Button label={(offer.period === 'year' ? copy.chooseYearly : copy.chooseMonthly).replace('{plan}', plan === 'home' ? 'Home' : 'Home Plus')}
      variant={plan === 'home' && !trialPlan ? 'primary' : 'secondary'} disabled={!!busy || billing.phase === 'confirming'}
      onPress={() => { billing.choose(offer.plan, offer.period); setChosen(offer); }} />
    {chosen && <ContactStep offer={chosen} price={label(status.currency, chosen.amount, chosen.period)} billing={billing}
      onClose={() => { clarityEvent('checkout_closed'); setChosen(null); }} />}
  </>;

  if (subscription?.plan === plan) {
    const homeOffer = status.plans.find((offer) => offer.plan === 'home' && offer.period === subscription.period);
    const canSwitchToHome = plan === 'homePlus' && subscription.renews && !!subscription.paidUntil &&
      !subscription.paymentFailed && !subscription.change && !!homeOffer && billing.sells('home');
    const confirmCancellation = async () => {
      const ending = subscription.paymentFailed || !subscription.paidUntil;
      if (await confirm({
        title: copy.cancel, confirmLabel: copy.cancel,
        body: ending ? copy.cancelNow : (trial ? copy.trialCancelBody : copy.cancelBody).replace('{date}', date(subscription.paidUntil)),
        destructive: true,
      })) await billing.cancel();
    };
    return (
      <View style={{ gap: space[2] }}>
        {!trial && <AppText variant="label">{label(subscription.currency, subscription.amount, subscription.period)}</AppText>}
        {subscription.paymentFailed ? <AppText variant="small" color="dangerText">{copy.paymentFailed}</AppText>
          : subscription.paidUntil && <AppText variant="small">
            {(trial ? (subscription.renews ? copy.trialRenews : copy.trialEnds) : subscription.renews ? copy.renewsOn : copy.accessUntil)
              .replace('{date}', date(subscription.paidUntil))
              .replace('{price}', label(subscription.currency, subscription.amount, subscription.period))}
          </AppText>}
        {status.test && <AppText variant="caption" color="textMuted">{copy.test}</AppText>}
        {subscription.change?.plan === 'home' && subscription.change.effectiveAt &&
          <AppText variant="small">{copy.scheduled.replace('{date}', date(subscription.change.effectiveAt))}</AppText>}
        {!subscription.renews && subscription.paidUntil && <Button label={copy.resume} variant="secondary" disabled={!!busy}
          onPress={async () => { if (await confirm({ title: copy.resume, confirmLabel: copy.resume, body: copy.resumeBody })) await billing.resume(); }} />}
        {trial && subscription.renews && offer && offer.period !== subscription.period && billing.sells(plan) && <TrialSwitch offer={offer} billing={billing} />}
        {trial && !subscription.renews && buyable && purchase}
        {subscription.renews && <Button label={copy.cancel} variant="secondary" loading={busy === 'cancel'} disabled={!!busy}
          onPress={() => { if (canSwitchToHome) setShowRetention(true); else void confirmCancellation(); }} />}
        {canSwitchToHome && homeOffer && <Sheet visible={showRetention} onClose={() => setShowRetention(false)} title={copy.retainTitle} width={440}
          footer={<View style={{ gap: space[2] }}>
            <Button label={copy.retainSwitch} disabled={!!busy} onPress={() => { setShowRetention(false); void billing.change('home'); }} />
            <Button label={copy.retainKeep} variant="secondary" onPress={() => setShowRetention(false)} />
            <Button label={copy.retainCancel} variant="dangerGhost" onPress={() => { setShowRetention(false); void confirmCancellation(); }} />
          </View>}>
          <AppText color="textMuted">{copy.retainBody.replace('{date}', date(subscription.paidUntil))
            .replace('{price}', label(status.currency, homeOffer.amount, homeOffer.period))}</AppText>
        </Sheet>}
      </View>
    );
  }

  if (subscription?.renews && trial && offer && billing.sells(plan)) return <TrialSwitch offer={offer} billing={billing} />;
  if (subscription && !trial && offer && billing.sells(plan)) return plan === 'home' ? null : <DodoSwitch target={plan} billing={billing} />;
  if (status.blocked) {
    return status.blocked === 'complimentary' ? <Badge label={copy.complimentary} tone="info" />
      : !status.subscription?.renews && status.accessUntil
        ? <AppText variant="small" color="textMuted">{copy.currentAccess.replace('{date}', date(status.accessUntil))}</AppText> : null;
  }
  if (!offer) return null;
  return (
    <>
      {trialOffer && trialPlan && <>
        <Button label={copy.trialStart.replace('{days}', String(trialOffer.days))} disabled={!!busy || billing.phase === 'confirming'}
          onPress={() => { billing.choose('home', 'month'); setTrialOpen(true); }} />
        <AppText variant="small" color="textMuted">{trialText(copy.trialNote, status.currency, trialPlan, trialOffer.days)}</AppText>
        {trialOpen && <ContactStep offer={trialPlan} price={label(status.currency, trialPlan.amount, trialPlan.period)} billing={billing}
          trialDays={trialOffer.days} onClose={() => { clarityEvent('checkout_closed'); setTrialOpen(false); }} />}
      </>}
      {purchase}
    </>
  );
}
