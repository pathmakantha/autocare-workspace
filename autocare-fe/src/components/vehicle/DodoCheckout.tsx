import { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { space } from '@/design/tokens';
import type { DodoBilling, PaidPlan, PlanOffer } from '@/hooks/useDodoBilling';
import { usePriceLabel } from '@/hooks/usePlanPrices';
import { useUi } from '@/hooks/useUi';
import { useBillingCopy } from '@/i18n/billing';
import { useAppSelector } from '@/redux/hooks';
import { clarityEvent } from '@/utils/clarity';
import { formatDate } from '@/utils/format';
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

/** Asks for a phone number before the payment page. The email is the account's own. */
function ContactStep({ offer, price, billing, onClose }: { offer: PlanOffer; price: string; billing: DodoBilling; onClose: () => void }) {
  const copy = useBillingCopy();
  const user = useAppSelector((s) => s.auth.user);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [invalid, setInvalid] = useState(false);
  const next = () => {
    if (validPhone(phone)) void billing.start(offer.plan, offer.period, phone);
    else setInvalid(true);
  };
  return (
    <Sheet visible onClose={onClose} title={copy.contactTitle} subtitle={`${offer.plan === 'homePlus' ? 'RiyaLog Home Plus' : 'RiyaLog Home'}, ${price}`}
      footer={<Button label={copy.continue} loading={!!billing.busy} onPress={next} />}>
      <TextField label={copy.email} value={user?.email ?? ''} editable={false} />
      <TextField label={copy.phone} value={phone} onChangeText={(value) => { setPhone(value); setInvalid(false); }} onSubmitEditing={next}
        error={invalid ? copy.phoneInvalid : null} hint={copy.phoneHint}
        keyboardType="phone-pad" inputMode="tel" autoComplete="tel" placeholder="+94 77 123 4567" maxLength={20} />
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

/** Subscribe, renewal and cancellation controls inside one plan card. */
export function DodoCheckout({ plan, billing }: { plan: PaidPlan; billing: DodoBilling }) {
  const copy = useBillingCopy();
  const ui = useUi();
  const confirm = useConfirm();
  const label = usePriceLabel();
  const { status, busy } = billing;
  const [chosen, setChosen] = useState<PlanOffer | null>(null);
  const [showRetention, setShowRetention] = useState(false);
  if (!status) return null;
  const date = (iso: string | null | undefined) => formatDate(iso, ui, { year: true });
  const { subscription } = status;

  if (subscription?.plan === plan) {
    const homeOffer = status.plans.find((offer) => offer.plan === 'home' && offer.period === subscription.period);
    const canSwitchToHome = plan === 'homePlus' && subscription.renews && !!subscription.paidUntil &&
      !subscription.paymentFailed && !subscription.change && !!homeOffer && billing.sells('home');
    const confirmCancellation = async () => {
      const ending = subscription.paymentFailed || !subscription.paidUntil;
      if (await confirm({
        title: copy.cancel, confirmLabel: copy.cancel,
        body: ending ? copy.cancelNow : copy.cancelBody.replace('{date}', date(subscription.paidUntil)),
        destructive: true,
      })) await billing.cancel();
    };
    return (
      <View style={{ gap: space[2] }}>
        <AppText variant="label">{label(subscription.currency, subscription.amount, subscription.period)}</AppText>
        {subscription.paymentFailed ? <AppText variant="small" color="dangerText">{copy.paymentFailed}</AppText>
          : subscription.paidUntil && <AppText variant="small">
            {(subscription.renews ? copy.renewsOn : copy.accessUntil).replace('{date}', date(subscription.paidUntil))}
          </AppText>}
        {status.test && <AppText variant="caption" color="textMuted">{copy.test}</AppText>}
        {subscription.change?.plan === 'home' && subscription.change.effectiveAt &&
          <AppText variant="small">{copy.scheduled.replace('{date}', date(subscription.change.effectiveAt))}</AppText>}
        {!subscription.renews && subscription.paidUntil && <Button label={copy.resume} variant="secondary" disabled={!!busy}
          onPress={async () => { if (await confirm({ title: copy.resume, confirmLabel: copy.resume, body: copy.resumeBody })) await billing.resume(); }} />}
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

  const options = status.plans.filter((p) => p.plan === plan);
  if (subscription && options.length && billing.sells(plan)) {
    if (plan === 'home') return null;
    return (
      <View style={{ gap: space[2] }}>
        {options.filter((o) => o.period === subscription.period).map((o) => (
          <View key={o.period} style={{ gap: space[1] }}>
            {o.period === 'year' && <Badge label={copy.annualOffer} tone="success" />}
            <AppText variant="label">{label(status.currency, o.amount, o.period)}</AppText>
          </View>
        ))}
        <DodoSwitch target={plan} billing={billing} />
      </View>
    );
  }
  if (status.blocked) {
    return (
      <View style={{ gap: space[2] }}>
        {options.map((o) => <AppText key={o.period} variant="label">{label(status.currency, o.amount, o.period)}</AppText>)}
        {status.blocked === 'complimentary' ? <Badge label={copy.complimentary} tone="info" />
          : !status.subscription?.renews && status.accessUntil && <AppText variant="small" color="textMuted">{copy.currentAccess.replace('{date}', date(status.accessUntil))}</AppText>}
      </View>
    );
  }
  return (
    <View style={{ gap: space[2] }}>
      {[...options].sort((a, b) => Number(b.period === 'year') - Number(a.period === 'year')).map((o) => (
        <View key={o.period} style={{ gap: space[1] }}>
          {o.period === 'year' && <Badge label={copy.annualOffer} tone="success" />}
          <Button label={label(status.currency, o.amount, o.period)} variant={o.period === 'year' ? 'primary' : 'secondary'}
            accessibilityHint={o.period === 'year' ? copy.annualOffer : undefined}
            disabled={!!busy || billing.phase === 'confirming'}
            onPress={() => { billing.choose(o.plan, o.period); setChosen(o); }} />
        </View>
      ))}
      <AppText variant="caption" color="textMuted">{copy.terms}</AppText>
      {chosen && <ContactStep offer={chosen} price={label(status.currency, chosen.amount, chosen.period)} billing={billing}
        onClose={() => { clarityEvent('checkout_closed'); setChosen(null); }} />}
      {status.test && <AppText variant="caption" color="textMuted">{copy.test}</AppText>}
    </View>
  );
}
