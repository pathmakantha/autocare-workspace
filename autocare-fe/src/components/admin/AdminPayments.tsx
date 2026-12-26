import React, { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DateField } from '@/components/ui/DateField';
import { ListSkeleton } from '@/components/ui/Feedback';
import { Sheet } from '@/components/ui/Sheet';
import { space } from '@/design/tokens';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy, type AdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { planLabel } from './AdminSubscriptions';
import {
  Badges, dayTime, DodoLink, Entry, EnvironmentFilter, Fact, Filter, LoadError, money, Notice, Pager, PAYMENT_TONES, row, SearchBox, Table, useAdminData, UserCell,
  type Environment, type Page, type PaymentRecord,
} from './shared';

const STATUSES = ['all', 'succeeded', 'failed', 'pending', 'cancelled', 'refunded', 'disputed'];
const validDay = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? value : undefined);

const paymentBadges = (item: PaymentRecord, t: AdminCopy): { label: string; tone?: Tone }[] => [
    ...(item.test ? [{ label: t.test, tone: 'warning' as const }] : []),
    ...(item.disputeStatus ? [{ label: t.dispute, tone: 'danger' as const }] : []),
    ...(item.refundStatus !== 'none' ? [{ label: t.refund[item.refundStatus] ?? item.refundStatus, tone: 'warning' as const }] : []),
    { label: t.payStates[item.status] ?? item.status, tone: PAYMENT_TONES[item.status] },
  ];

export function PaymentEntry({ item, hideUser, onPress }: { item: PaymentRecord; hideUser?: boolean; onPress?: () => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  return (
    <Entry
      title={hideUser ? dayTime(item.paidAt, ui) : item.user?.name ?? t.deletedUser}
      lines={[
        hideUser ? null : [item.user?.email, dayTime(item.paidAt, ui)].filter(Boolean).join(' · '),
        `${t.providers[item.provider]} · ${planLabel(item.plan, t)}, ${t.periods[item.period]}`,
      ]}
      badges={paymentBadges(item, t)}
      amount={money(item.amount, item.currency)}
      onPress={onPress}
    />
  );
}

export function AdminPayments({ refreshKey, environment, onEnvironment, onOpenUser }: {
  refreshKey: number; environment?: Environment; onEnvironment: (value: Environment) => void; onOpenUser: (id: string) => void;
}) {
  const t = useAdminCopy();
  const ui = useUi();
  const { isDesktop } = useBreakpoint();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<PaymentRecord | null>(null);
  const { data, error, reload } = useAdminData<Page<PaymentRecord>>('/admin/billing/payments',
    { environment, search, status, from: validDay(from), to: validDay(to), page }, refreshKey);
  const first = <T,>(set: (value: T) => void) => (value: T) => { setPage(1); set(value); };
  return (
    <View style={{ gap: space[4] }}>
      <Card flat style={{ gap: space[4] }}>
        <SearchBox label={t.searchPayments} hint={t.searchPaymentsHint} onSearch={first(setSearch)} />
        <Filter label={t.status} value={status} onChange={first(setStatus)} options={STATUSES.map((value) => ({ value, label: t.payStates[value] }))} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space[4] }}>
          <View style={{ flexGrow: 1, flexBasis: 200 }}><DateField label={t.from} value={from} onChange={first(setFrom)} max={to || undefined} /></View>
          <View style={{ flexGrow: 1, flexBasis: 200 }}><DateField label={t.to} value={to} onChange={first(setTo)} min={from || undefined} /></View>
        </View>
        <EnvironmentFilter value={environment ?? data?.environment} onChange={first(onEnvironment)} />
      </Card>
      {error ? <LoadError error={error} onRetry={reload} /> : !data ? <ListSkeleton rows={5} /> : <>
        <View style={{ gap: space[1] }}>
          <AppText variant="label">{fmt(t.results, { n: data.total })}</AppText>
          <Notice message={t.ledgerHint} />
        </View>
        <Pager page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
        {data.items.length === 0 && <Card><Notice message={t.noPaymentsMatch} /></Card>}
        {isDesktop && data.items.length > 0 ? <Table items={data.items} onOpen={setSelected}
          rowLabel={(p) => [p.user?.name ?? t.deletedUser, money(p.amount, p.currency), t.payStates[p.status] ?? p.status].join(', ')}
          columns={[
            { label: t.paidOn, flex: 2, render: (p) => <AppText variant="small">{dayTime(p.paidAt, ui)}</AppText> },
            { label: t.user, flex: 3, render: (p) => <UserCell user={p.user} /> },
            { label: t.plan, flex: 2, render: (p) => <AppText variant="small">{planLabel(p.plan, t)}, {t.periods[p.period]}</AppText> },
            { label: t.provider, flex: 2, render: (p) => <AppText variant="small">{t.providers[p.provider]}</AppText> },
            { label: t.status, flex: 2, render: (p) => <Badges items={paymentBadges(p, t)} /> },
            { label: t.amount, flex: 1.5, right: true, render: (p) => <AppText variant="bodyStrong" tabular>{money(p.amount, p.currency)}</AppText> },
          ]} />
          : <View style={{ gap: space[2] }}>{data.items.map((item) => <PaymentEntry key={item.id} item={item} onPress={() => setSelected(item)} />)}</View>}
        <Pager page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
      </>}
      {selected && <PaymentSheet item={selected} onClose={() => setSelected(null)} onOpenUser={(id) => { setSelected(null); onOpenUser(id); }} />}
    </View>
  );
}

function PaymentSheet({ item, onClose, onOpenUser }: { item: PaymentRecord; onClose: () => void; onOpenUser: (id: string) => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  const paid = item.status === 'succeeded';
  const { user } = item;
  return (
    <Sheet visible onClose={onClose} title={money(item.amount, item.currency)} subtitle={user ? `${user.name} · ${user.email}` : t.deletedUser} width={600}>
      <View style={{ gap: space[4] }}>
        <View style={row}>
          <Badge label={t.payStates[item.status] ?? item.status} tone={PAYMENT_TONES[item.status]} />
          <Badge label={item.test ? t.test : t.live} tone={item.test ? 'warning' : 'neutral'} />
        </View>
        <Card flat style={{ gap: space[3] }}>
          <Fact label={t.paidOn} value={dayTime(item.paidAt, ui)} />
          <Fact label={t.plan} value={`${planLabel(item.plan, t)}, ${t.periods[item.period]}`} />
          <Fact label={t.paymentId} value={item.providerPaymentId} selectable />
          <Fact label={t.subscriptionId} value={item.subscriptionId ?? '—'} selectable />
          {item.failureCode && <Fact label={t.failure} value={item.failureCode} />}
          {item.disputeStatus && <Fact label={t.dispute} value={item.disputeStatus.replace(/_/g, ' ')} />}
        </Card>
        {paid && <Card flat style={{ gap: space[3] }}>
          <Fact label={t.amount} value={money(item.amount, item.currency)} />
          {item.tax !== null && <Fact label={t.tax} value={money(item.tax, item.currency)} />}
          <Fact label={t.refunded} value={item.refundedAmount !== null && item.refundStatus !== 'none' ? money(item.refundedAmount, item.currency) : t.refund[item.refundStatus] ?? item.refundStatus}
            hint={item.refundedAt ? dayTime(item.refundedAt, ui) : undefined} />
          {item.settlementAmount !== null && <Fact label={t.settled} value={money(item.settlementAmount, item.settlementCurrency)} />}
          <Fact label={t.fee} value={item.feeAmount === null ? t.notReported : money(item.feeAmount, item.settlementCurrency)} />
          <Fact label={t.net} value={item.netAmount !== null ? money(item.netAmount, item.settlementCurrency) : item.provider === 'dodo' ? t.netMissing : t.notReported} />
        </Card>}
        {user && <Button label={t.openUser} variant="secondary" onPress={() => onOpenUser(user.id)} />}
        {item.provider === 'dodo' && <DodoLink />}
      </View>
    </Sheet>
  );
}
