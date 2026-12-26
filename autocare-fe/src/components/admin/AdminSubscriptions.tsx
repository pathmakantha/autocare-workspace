import React, { useState } from 'react';
import { View } from 'react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { space } from '@/design/tokens';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy, type AdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import {
  day, dayTime, DodoLink, Entry, EnvironmentFilter, Fact, Filter, LoadError, money, Notice, Pager, ReasonSheet, row, SearchBox, STATE_TONES, useAdminData,
  type Environment, type Page, type SubscriptionRecord,
} from './shared';

const STATES = ['active', 'past_due', 'paused', 'cancelling', 'ended', 'pending'];
export const planLabel = (plan: string, t: AdminCopy) => t.plans[plan === 'homePlus' ? 'homePlus' : 'home'];

export function SubscriptionEntry({ item, hideUser, onPress }: { item: SubscriptionRecord; hideUser?: boolean; onPress?: () => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  return (
    <Entry
      title={hideUser ? `${planLabel(item.plan, t)}, ${t.periods[item.period]}` : item.user.name}
      lines={[
        hideUser ? t.providers[item.provider] : `${item.user.email} · ${t.providers[item.provider]}`,
        item.nextBillingAt ? `${t.nextBilling}: ${day(item.nextBillingAt, ui)}` : `${t.paidUntil}: ${day(item.paidUntil, ui)}`,
      ]}
      badges={[
        ...(item.test ? [{ label: t.test, tone: 'warning' as const }] : []),
        ...(hideUser ? [] : [{ label: `${planLabel(item.plan, t)}, ${t.periods[item.period]}`, tone: 'info' as const }]),
        { label: t.states[item.state] ?? item.state, tone: STATE_TONES[item.state] },
      ]}
      amount={item.recurringAmount === null ? undefined : money(item.recurringAmount, item.currency)}
      onPress={onPress}
    />
  );
}

export function AdminSubscriptions({ refreshKey, environment, onEnvironment, onOpenUser }: {
  refreshKey: number; environment?: Environment; onEnvironment: (value: Environment) => void; onOpenUser: (id: string) => void;
}) {
  const t = useAdminCopy();
  const [search, setSearch] = useState('');
  const [state, setState] = useState('all');
  const [plan, setPlan] = useState('all');
  const [provider, setProvider] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SubscriptionRecord | null>(null);
  const { data, error, reload } = useAdminData<Page<SubscriptionRecord>>('/admin/billing/subscriptions', { environment, search, state, plan, provider, page }, refreshKey);
  const first = <T,>(set: (value: T) => void) => (value: T) => { setPage(1); set(value); };
  return (
    <View style={{ gap: space[4] }}>
      <Card flat style={{ gap: space[4] }}>
        <SearchBox label={t.searchSubs} hint={t.searchSubsHint} onSearch={first(setSearch)} />
        <Filter label={t.status} value={state} onChange={first(setState)} options={[{ value: 'all', label: t.all }, ...STATES.map((value) => ({ value, label: t.states[value] }))]} />
        <View style={[row, { gap: space[5], alignItems: 'flex-start' }]}>
          <Filter label={t.plan} value={plan} onChange={first(setPlan)} options={[{ value: 'all', label: t.all }, { value: 'home', label: t.plans.home }, { value: 'homePlus', label: t.plans.homePlus }]} />
          <Filter label={t.provider} value={provider} onChange={first(setProvider)} options={[{ value: 'all', label: t.all }, { value: 'dodo', label: 'Dodo' }, { value: 'payhere', label: 'PayHere' }]} />
          <EnvironmentFilter value={environment ?? data?.environment} onChange={first(onEnvironment)} />
        </View>
      </Card>
      {error ? <LoadError error={error} onRetry={reload} /> : !data ? <ListSkeleton rows={5} /> : <>
        <AppText variant="label">{fmt(t.results, { n: data.total })}</AppText>
        {data.items.length === 0 && <Card><Notice message={t.noSubs} /></Card>}
        <View style={{ gap: space[2] }}>{data.items.map((item) => <SubscriptionEntry key={item.id} item={item} onPress={() => setSelected(item)} />)}</View>
        <Pager page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
      </>}
      {selected && <SubscriptionSheet item={selected} canManage={!!data?.canManage} onClose={() => setSelected(null)} onChanged={reload}
        onOpenUser={() => { setSelected(null); onOpenUser(selected.user.id); }} />}
    </View>
  );
}

/** `run` for the "check with provider" action, shared with the billing health tab. */
export const syncSubscription = (id: string, reason: string) =>
  apiClient.post<{ outcome: string; subscription: SubscriptionRecord }>(`/admin/billing/subscriptions/${id}/sync`, { reason }, { timeout: 40000 });

function SubscriptionSheet({ item: initial, canManage, onClose, onChanged, onOpenUser }: {
  item: SubscriptionRecord; canManage: boolean; onClose: () => void; onChanged: () => void; onOpenUser: () => void;
}) {
  const t = useAdminCopy();
  const ui = useUi();
  const toast = useToast();
  const [item, setItem] = useState(initial);
  const [syncing, setSyncing] = useState(false);
  if (syncing) {
    return <ReasonSheet title={t.sync} body={fmt(t.syncBody, { provider: t.providers[item.provider] })} action={t.sync} onClose={() => setSyncing(false)} run={async (reason) => {
      const { data } = await syncSubscription(item.id, reason);
      setItem(data.subscription); setSyncing(false); onChanged();
      const issue = t.issueKinds[data.outcome];
      toast(issue ? issue[0] : t.syncDone, issue ? 'error' : 'success');
    }} />;
  }
  const amount = item.recurringAmount === null ? t.notReported : `${money(item.recurringAmount, item.currency)}, ${t.periods[item.period]}`;
  return (
    <Sheet visible onClose={onClose} title={`${planLabel(item.plan, t)}, ${t.periods[item.period]}`} subtitle={`${item.user.name} · ${item.user.email}`} width={600}>
      <View style={{ gap: space[4] }}>
        <View style={row}>
          <Badge label={t.states[item.state] ?? item.state} tone={STATE_TONES[item.state]} />
          <Badge label={item.test ? t.test : t.live} tone={item.test ? 'warning' : 'neutral'} />
        </View>
        <Card flat style={{ gap: space[3] }}>
          <Fact label={t.amount} value={amount} />
          <Fact label={t.paidUntil} value={day(item.paidUntil, ui)} />
          <Fact label={t.nextBilling} value={item.nextBillingAt ? day(item.nextBillingAt, ui) : item.renews ? t.notReported : t.willNotRenew} />
          <Fact label={t.cancelScheduled} value={item.cancelAtPeriodEnd ? t.cancelScheduledYes : t.no} />
          <Fact label={t.provider} value={t.providers[item.provider]} />
          <Fact label={t.subscriptionId} value={item.subscriptionId ?? '—'} selectable />
          <Fact label={t.started} value={day(item.createdAt, ui)} />
          <Fact label={t.lastRead} value={dayTime(item.syncedAt, ui)} />
        </Card>
        {canManage && <Button label={t.sync} disabled={!item.canSync} onPress={() => setSyncing(true)} />}
        {canManage && !item.canSync && <Notice message={t.syncUnavailable} />}
        <Button label={t.openUser} variant="secondary" onPress={onOpenUser} />
        {item.provider === 'dodo' && <DodoLink />}
      </View>
    </Sheet>
  );
}
