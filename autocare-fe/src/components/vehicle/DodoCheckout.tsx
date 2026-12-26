import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { space } from '@/design/tokens';
import type { DodoBilling, PaidPlan } from '@/hooks/useDodoBilling';
import { usePriceLabel } from '@/hooks/usePlanPrices';
import { useUi } from '@/hooks/useUi';
import { useBillingCopy } from '@/i18n/billing';
import { formatDate } from '@/utils/format';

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

/** Subscribe, renewal and cancellation controls inside one plan card. */
export function DodoCheckout({ plan, billing }: { plan: PaidPlan; billing: DodoBilling }) {
  const copy = useBillingCopy();
  const ui = useUi();
  const confirm = useConfirm();
  const label = usePriceLabel();
  const { status, busy } = billing;
  if (!status) return null;
  const date = (iso: string | null | undefined) => formatDate(iso, ui, { year: true });
  const { subscription } = status;

  if (subscription?.plan === plan) {
    const cancel = async () => {
      const ending = subscription.paymentFailed || !subscription.paidUntil;
      if (await confirm({
        title: copy.cancel, confirmLabel: copy.cancel,
        body: ending ? copy.cancelNow : copy.cancelBody.replace('{date}', date(subscription.paidUntil)),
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
        {subscription.renews && <Button label={copy.cancel} variant="secondary" loading={busy === 'cancel'} disabled={!!busy} onPress={cancel} />}
      </View>
    );
  }

  const options = status.plans.filter((p) => p.plan === plan);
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
      {options.map((o, i) => (
        <Button key={o.period} label={label(status.currency, o.amount, o.period)} variant={i ? 'secondary' : 'primary'}
          loading={busy === `${o.plan}/${o.period}`} disabled={!!busy || billing.phase === 'confirming'}
          onPress={() => billing.start(o.plan, o.period)} />
      ))}
      <AppText variant="caption" color="textMuted">{copy.terms}</AppText>
      {status.test && <AppText variant="caption" color="textMuted">{copy.test}</AppText>}
    </View>
  );
}
