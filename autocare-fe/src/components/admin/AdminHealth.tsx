import React, { useState } from 'react';
import { View } from 'react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useToast } from '@/components/ui/Toast';
import { space } from '@/design/tokens';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { syncSubscription } from './AdminSubscriptions';
import {
  codeText, day, dayTime, Entry, EnvironmentFilter, Filter, LoadError, Notice, Pager, ReasonSheet, row, SearchBox, Stat, StatRow, useAdminData,
  type Environment, type Page, type Person,
} from './shared';

type Issue = {
  kind: string; provider: 'dodo' | 'payhere' | null; checkoutId: string | null; subscriptionId: string | null; paymentId: string | null;
  user: Person | null; date: string | null; canSync: boolean;
};
type Health = {
  environment: Environment; canManage: boolean; lastEventAt: string | null; eventsNeedingAttention: number; issues: Issue[];
  dodo: { connected: boolean; products: number; productsExpected: number }; payhere: { connected: boolean };
};
type Event = {
  mode: string; id: string; type: string; status: string; attempts: number; errorCode: string | null; issue: string | null; provider: 'dodo' | 'payhere';
  subscriptionId: string | null; paymentId: string | null; receivedAt: string; lastAttemptAt: string; reviewedAt: string | null; canRetry: boolean;
};
type Action = { kind: 'sync'; id: string; provider: 'dodo' | 'payhere' } | { kind: 'retry' | 'review'; event: Event };

export function AdminHealth({ refreshKey, environment, onEnvironment, onOpenUser }: {
  refreshKey: number; environment?: Environment; onEnvironment: (value: Environment) => void; onOpenUser: (id: string) => void;
}) {
  const t = useAdminCopy();
  const ui = useUi();
  const toast = useToast();
  const [status, setStatus] = useState<keyof typeof t.eventFilter>('attention');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action | null>(null);
  const health = useAdminData<Health>('/admin/billing/health', { environment }, refreshKey);
  const events = useAdminData<Page<Event>>('/admin/billing/events', { environment, status, search, page }, refreshKey);
  const { data } = health;
  const canManage = !!data?.canManage;
  const pickEnvironment = (value: Environment) => { setPage(1); onEnvironment(value); };

  const run = async (reason: string) => {
    if (!action) return;
    let message = t.syncDone;
    let issue: string | undefined;
    if (action.kind === 'sync') {
      issue = t.issueKinds[(await syncSubscription(action.id, reason)).data.outcome]?.[0];
    } else {
      const { mode, id } = action.event;
      const { data: result } = await apiClient.post<{ outcome?: string }>(`/admin/billing/events/${mode}/${encodeURIComponent(id)}/${action.kind}`, { reason }, { timeout: 40000 });
      issue = result.outcome ? t.issueKinds[result.outcome]?.[0] : undefined;
      message = action.kind === 'retry' ? t.retryDone : t.reviewDone;
    }
    setAction(null); health.reload(); events.reload();
    toast(issue ?? message, issue ? 'error' : 'success');
  };
  const copy = action && (action.kind === 'sync' ? { title: t.sync, body: fmt(t.syncBody, { provider: t.providers[action.provider] }) }
    : action.kind === 'retry' ? { title: t.retryEvent, body: t.retryBody } : { title: t.markReviewed, body: t.reviewBody });

  return (
    <View style={{ gap: space[3] }}>
      <EnvironmentFilter value={environment ?? data?.environment} onChange={pickEnvironment} />
      {health.error ? <LoadError error={health.error} onRetry={health.reload} /> : !data ? <ListSkeleton rows={3} /> : <>
        <SectionHeader title={t.connections} />
        <StatRow>
          <Stat label="Dodo Payments" value={data.dodo.connected ? t.connected : t.notConnected} hint={data.dodo.connected ? fmt(t.products, { n: data.dodo.products, total: data.dodo.productsExpected }) : undefined} />
          <Stat label="PayHere" value={data.payhere.connected ? t.connected : t.notConnected} />
          <Stat label={t.lastEvent} value={data.lastEventAt ? dayTime(data.lastEventAt, ui) : t.never} />
          <Stat label={t.webhookProblems} value={String(data.eventsNeedingAttention)} danger={data.eventsNeedingAttention > 0} />
        </StatRow>
        <SectionHeader title={t.issues} />
        {data.issues.length === 0 && <Card><Notice message={t.noIssues} /></Card>}
        {data.issues.map((issue, index) => {
          const [title, advice] = t.issueKinds[issue.kind] ?? [issue.kind, ''];
          const { user, checkoutId, provider } = issue;
          return (
            <Entry key={`${issue.kind}-${issue.checkoutId ?? issue.paymentId ?? user?.id}-${index}`} title={title}
              lines={[user ? `${user.name} · ${user.email}` : t.deletedUser, issue.date ? `${issue.kind === 'open_dispute' ? t.paidOn : issue.kind === 'access_unexplained' ? t.accessUntil : t.paidUntil}: ${day(issue.date, ui)}` : null, issue.paymentId ?? issue.subscriptionId, advice]}
              badges={provider ? [{ label: t.providers[provider] }] : []}>
              <View style={[row, { marginTop: space[3] }]}>
                {canManage && issue.canSync && checkoutId && provider && <Button label={t.sync} size="md" fullWidth={false} onPress={() => setAction({ kind: 'sync', id: checkoutId, provider })} />}
                {user && <Button label={t.openUser} size="md" variant="secondary" fullWidth={false} onPress={() => onOpenUser(user.id)} />}
              </View>
            </Entry>
          );
        })}
      </>}

      <SectionHeader title={t.eventsSection} />
      <Notice message={t.signatureHint} />
      <Card flat style={{ gap: space[4] }}>
        <Filter label={t.status} value={status} onChange={(value) => { setPage(1); setStatus(value); }}
          options={(Object.keys(t.eventFilter) as (keyof typeof t.eventFilter)[]).map((value) => ({ value, label: t.eventFilter[value] }))} />
        <SearchBox label={t.searchEvents} hint={t.searchEventsHint} onSearch={(value) => { setPage(1); setSearch(value); }} />
      </Card>
      {events.error ? <LoadError error={events.error} onRetry={events.reload} /> : !events.data ? <ListSkeleton rows={3} /> : <>
        {events.data.items.length === 0 && <Card><Notice message={t.noEvents} /></Card>}
        {events.data.items.map((event) => {
          const open = !event.reviewedAt && (event.canRetry || !!event.issue);
          return (
            <Entry key={`${event.mode}-${event.id}`} title={event.type}
              lines={[
                `${t.providers[event.provider]} · ${dayTime(event.lastAttemptAt, ui)} · ${fmt(t.attempts, { n: event.attempts })}`,
                event.id, event.paymentId ?? event.subscriptionId, codeText(event.errorCode, t) ?? event.errorCode,
                event.issue ? (t.issueKinds[event.issue] ?? [event.issue]).join('. ') : null,
              ]}
              badges={[
                ...(event.reviewedAt ? [{ label: t.reviewed }] : []),
                { label: t.eventStates[event.status] ?? event.status, tone: event.status === 'FAILED' ? 'danger' : event.issue || event.status === 'RECEIVED' ? 'warning' : event.status === 'PROCESSED' ? 'success' : 'neutral' },
              ]}>
              {canManage && open && <View style={[row, { marginTop: space[3] }]}>
                {event.canRetry && <Button label={t.retryEvent} size="md" fullWidth={false} onPress={() => setAction({ kind: 'retry', event })} />}
                <Button label={t.markReviewed} size="md" variant="secondary" fullWidth={false} onPress={() => setAction({ kind: 'review', event })} />
              </View>}
            </Entry>
          );
        })}
        <Pager page={page} pageSize={events.data.pageSize} total={events.data.total} onChange={setPage} />
      </>}
      {action && copy && <ReasonSheet title={copy.title} body={copy.body} action={copy.title} onClose={() => setAction(null)} run={run} />}
    </View>
  );
}
