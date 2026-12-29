import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { AreaChart, BarChart } from '@/components/ui/Charts';
import { ListSkeleton } from '@/components/ui/Feedback';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { space } from '@/design/tokens';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { formatMoney, groupDigits as n, monthNames } from '@/utils/format';
import { day, EnvironmentFilter, LoadError, money, Notice, Stat, StatRow, useAdminData, type Environment } from './shared';

/** Counts only: no names or emails are part of the overview. */
export interface AdminStats {
  generatedAt: string;
  users: { total: number; new7d: number; new30d: number; google: number; signups: { day: string; count: number }[] };
  usage: { vehicles: number; services: number; expenses: number; fuelLogs: number; documents: number };
  traffic:
    | null
    | { error: string }
    | { days: { date: string; requests: number; pageViews: number; visitors: number }[]; topCountries: { country: string; requests: number }[] };
  spendings: { items: { name: string; amount: number; currency: string; period: string; monthly: number; note?: string }[]; error?: string };
}
type Summary = {
  environment: Environment;
  users: { free: number; home: number; homePlus: number; complimentary: number };
  subscriptions: { renewing: number; active: number; pastDue: number; paused: number; cancelling: number };
  monthlyRecurring: { currency: string; amount: number }[];
  revenue: { currency: string; gross: number; refunded: number; payments: number; failed: number; months: { month: string; gross: number; refunded: number; failed: number }[] }[];
  refundsWithoutAmount: number;
  fees: { currency: string | null; amount: number; payments: number }[];
  alerts: { failedPayments30d: number; openDisputes: number; webhookEvents: number };
};
type Payouts = { available: false; reason: string } | { available: true; test: boolean; items: { id: string; status: string; currency: string; amount: number; fee: number; createdAt: string }[] };
const PAYOUT_TONES: Record<string, Tone> = { success: 'success', failed: 'danger', on_hold: 'warning', in_progress: 'info' };

export function AdminOverview({ stats, error, onRetry, refreshKey, environment, onEnvironment }: {
  stats: AdminStats | null; error: unknown; onRetry: () => void; refreshKey: number; environment?: Environment; onEnvironment: (value: Environment) => void;
}) {
  const t = useAdminCopy();
  return (
    <>
      {error ? <LoadError error={error} onRetry={onRetry} /> : !stats ? <ListSkeleton rows={4} /> : <Accounts stats={stats} />}
      <Billing refreshKey={refreshKey} environment={environment} onEnvironment={onEnvironment} />
      {stats && <Operations stats={stats} />}
      {stats && <>
        <SectionHeader title={t.usage} />
        <StatRow>
          <Stat label={t.services} value={n(stats.usage.services)} />
          <Stat label={t.expenses} value={n(stats.usage.expenses)} />
          <Stat label={t.fuelLogs} value={n(stats.usage.fuelLogs)} />
          <Stat label={t.documents} value={n(stats.usage.documents)} />
        </StatRow>
      </>}
    </>
  );
}

function Accounts({ stats: { users, usage } }: { stats: AdminStats }) {
  const t = useAdminCopy();
  const signups = users.signups.slice(-14);
  return (
    <>
      <SectionHeader title={t.usersSection} />
      <StatRow>
        <Stat label={t.totalUsers} value={n(users.total)} hint={fmt(t.viaGoogle, { n: n(users.google) })} />
        <Stat label={t.new7} value={n(users.new7d)} />
        <Stat label={t.new30} value={n(users.new30d)} />
        <Stat label={t.vehicles} value={n(usage.vehicles)} />
      </StatRow>
      <Card style={{ marginTop: space[3] }}>
        <AppText variant="small" color="textMuted" style={{ marginBottom: space[2] }}>{t.signups}</AppText>
        <BarChart data={signups.map((s) => ({ label: s.day.slice(8), value: s.count }))} accessibilityLabel={fmt(t.signupsLabel, { n: signups.reduce((sum, s) => sum + s.count, 0) })} />
      </Card>
    </>
  );
}

function Billing({ refreshKey, environment, onEnvironment }: { refreshKey: number; environment?: Environment; onEnvironment: (value: Environment) => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  const { isMobile } = useBreakpoint();
  const { data, error, reload } = useAdminData<Summary>('/admin/billing/summary', { environment }, refreshKey);
  const payouts = useAdminData<Payouts>('/admin/billing/payouts', undefined, refreshKey);
  if (error) return <View style={{ marginTop: space[6] }}><LoadError error={error} onRetry={reload} /></View>;
  if (!data) return <View style={{ marginTop: space[6] }}><ListSkeleton rows={4} /></View>;
  const months = isMobile ? 6 : 12;
  const { alerts, subscriptions } = data;
  return (
    <>
      <SectionHeader title={t.plansSection} />
      <StatRow>
        <Stat label={t.planName.free} value={n(data.users.free)} />
        <Stat label={t.planName.home} value={n(data.users.home)} />
        <Stat label={t.planName.homePlus} value={n(data.users.homePlus)} />
        <Stat label={t.complimentaryCount} value={n(data.users.complimentary)} hint={t.complimentaryHint} />
      </StatRow>
      <View style={{ marginTop: space[2] }}><Notice message={t.plansHint} /></View>

      <SectionHeader title={t.billingSection} />
      <EnvironmentFilter value={environment ?? data.environment} onChange={onEnvironment} />
      <View style={{ height: space[3] }} />
      <StatRow>
        <Stat label={t.renewing} value={n(subscriptions.renewing)} hint={fmt(t.cancellingCount, { n: n(subscriptions.cancelling) })} />
        {data.monthlyRecurring.map((r) => <Stat key={r.currency} label={t.recurring} value={money(r.amount, r.currency)} hint={t.recurringHint} />)}
        {data.revenue.map((r) => <Stat key={r.currency} label={t.gross} value={money(r.gross, r.currency)} hint={fmt(t.grossHint, { n: n(r.payments) })} />)}
        {data.revenue.filter((r) => r.refunded > 0).map((r) => <Stat key={r.currency} label={t.refunded} value={money(r.refunded, r.currency)} />)}
        {data.fees.map((r) => <Stat key={r.currency ?? '-'} label={t.fees} value={money(r.amount, r.currency)} hint={fmt(t.feesHint, { n: n(r.payments) })} />)}
      </StatRow>
      {data.refundsWithoutAmount > 0 && <View style={{ marginTop: space[2] }}><Notice message={fmt(t.refundsUnknown, { n: data.refundsWithoutAmount })} /></View>}
      {data.revenue.length === 0 && <Card style={{ marginTop: space[3] }}><Notice message={t.noRevenue} /></Card>}
      {data.revenue.filter((r) => r.gross > 0).map((r) => {
        const shown = r.months.slice(-months);
        return (
          <Card key={r.currency} style={{ marginTop: space[3] }}>
            <AppText variant="small" color="textMuted" style={{ marginBottom: space[2] }}>{fmt(t.trend, { currency: r.currency })}</AppText>
            <BarChart data={shown.map((m) => ({ label: monthNames(ui)[Number(m.month.slice(5)) - 1], value: m.gross / 100 }))} highlightIndex={shown.length - 1}
              accessibilityLabel={fmt(t.trendLabel, { total: money(shown.reduce((sum, m) => sum + m.gross, 0), r.currency), n: months })} />
          </Card>
        );
      })}

      <SectionHeader title={t.attention} />
      <StatRow>
        <Stat label={t.failed30} value={n(alerts.failedPayments30d)} danger={alerts.failedPayments30d > 0} />
        <Stat label={t.unpaidRenewals} value={n(subscriptions.pastDue)} danger={subscriptions.pastDue > 0} />
        <Stat label={t.webhookProblems} value={n(alerts.webhookEvents)} danger={alerts.webhookEvents > 0} />
        <Stat label={t.disputes} value={n(alerts.openDisputes)} danger={alerts.openDisputes > 0} />
      </StatRow>

      <SectionHeader title={t.payouts} />
      {payouts.error ? <LoadError error={payouts.error} onRetry={payouts.reload} /> : !payouts.data ? <ListSkeleton rows={2} />
        : !payouts.data.available ? <Card><Notice message={payouts.data.reason === 'not_configured' ? t.payoutsMissing : fmt(t.payoutsFailed, { code: payouts.data.reason })} /></Card>
        : payouts.data.items.length === 0 ? <Card><Notice message={t.noPayouts} /></Card> : <>
          <View style={{ marginBottom: space[2], gap: space[2] }}><Notice message={t.payoutsHint} />{payouts.data.test && <Badge label={t.testNotice} tone="warning" />}</View>
          <ListGroup>{payouts.data.items.map((p) => <ListRow key={p.id} title={money(p.amount, p.currency)} subtitle={`${day(p.createdAt, ui)} · ${fmt(t.payoutFee, { fee: money(p.fee, p.currency) })}`}
            right={<Badge label={t.payoutStatus[p.status] ?? p.status} tone={PAYOUT_TONES[p.status]} />} />)}</ListGroup>
        </>}
    </>
  );
}

function Operations({ stats: { traffic, spendings } }: { stats: AdminStats }) {
  const t = useAdminCopy();
  const ok = traffic && !('error' in traffic) ? traffic : null;
  const total = (key: 'visitors' | 'pageViews' | 'requests') => n(ok?.days.reduce((sum, d) => sum + d[key], 0) ?? 0);
  const monthly = spendings.items.reduce<Record<string, number>>((all, s) => ({ ...all, [s.currency]: (all[s.currency] ?? 0) + s.monthly }), {});
  return (
    <>
      <SectionHeader title={t.traffic} />
      {!traffic && <Card><Notice message={t.trafficMissing} /></Card>}
      {traffic && 'error' in traffic && <Card><Notice message={traffic.error} tone="dangerText" /></Card>}
      {ok && <>
        <StatRow>
          <Stat label={t.visitors} value={total('visitors')} hint={t.visitorsHint} />
          <Stat label={t.pageViews} value={total('pageViews')} />
          <Stat label={t.requests} value={total('requests')} />
          <Stat label={t.topCountry} value={ok.topCountries[0]?.country ?? '-'} />
        </StatRow>
        {ok.days.length > 1 && <Card style={{ marginTop: space[3] }}>
          <AppText variant="small" color="textMuted" style={{ marginBottom: space[2] }}>{t.dailyVisitors}</AppText>
          <AreaChart values={ok.days.map((d) => d.visitors)} accessibilityLabel={`${t.dailyVisitors}: ${total('visitors')}`} />
        </Card>}
      </>}

      <SectionHeader title={t.spendings} />
      {!!spendings.error && <Notice message={spendings.error} tone="dangerText" />}
      {spendings.items.length === 0 ? <Card><Notice message={t.noSpendings} /></Card> : <>
        <StatRow>{Object.entries(monthly).map(([currency, amount]) =>
          <Stat key={currency} label={fmt(t.perMonthIn, { currency })} value={formatMoney(amount, currency, amount % 1 ? 2 : 0)} hint={fmt(t.perYearTotal, { amount: formatMoney(amount * 12, currency) })} />)}</StatRow>
        <View style={{ marginTop: space[3] }}><ListGroup>{spendings.items.map((s) => <ListRow key={s.name} title={s.name} subtitle={s.note}
          right={<AppText variant="small" color="textMuted">{formatMoney(s.amount, s.currency, s.amount % 1 ? 2 : 0)} / {t.every[s.period] ?? s.period}</AppText>} />)}</ListGroup></View>
      </>}
    </>
  );
}
