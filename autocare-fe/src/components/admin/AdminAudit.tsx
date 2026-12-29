import React, { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { space } from '@/design/tokens';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { dayTime, Entry, LoadError, Notice, Pager, useAdminData, type Page, type Person, type Tier } from './shared';

type Snapshot = { plan?: Tier; vehicleLimit?: number };
export type AuditRecord = {
  id: string; action: string; reason: string; createdAt: string; actorId: string; actorEmail: string | null; targetId: string; target?: Person | null; before: Snapshot; after: Snapshot;
};

export function AuditEntry({ item, onPress }: { item: AuditRecord; onPress?: () => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  const { before, after } = item;
  const changed = after.plan && before.plan ? `${t.plans[before.plan]} → ${t.plans[after.plan]}` : null;
  const limits = after.vehicleLimit !== undefined && before.vehicleLimit !== after.vehicleLimit
    ? `${t.defaultLimit}: ${before.vehicleLimit ?? '—'} → ${after.vehicleLimit}` : null;
  return (
    <Entry title={t.actions[item.action] ?? item.action.replace(/_/g, ' ')} badges={[]} onPress={onPress}
      lines={[item.target === undefined ? null : item.target ? `${item.target.name} · ${item.target.email}` : item.targetId, [changed, limits].filter(Boolean).join(' · '), `“${item.reason}”`,
        `${dayTime(item.createdAt, ui)} · ${fmt(t.by, { email: item.actorEmail ?? item.actorId })}`]} />
  );
}

export function AdminAudit({ refreshKey, onOpenUser }: { refreshKey: number; onOpenUser: (id: string) => void }) {
  const t = useAdminCopy();
  const [page, setPage] = useState(1);
  const { data, error, reload } = useAdminData<Page<AuditRecord>>('/admin/audit', { page }, refreshKey);
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <ListSkeleton rows={5} />;
  return (
    <View style={{ gap: space[2] }}>
      <AppText variant="label">{fmt(t.results, { n: data.total })}</AppText>
      {data.items.length === 0 && <Card><Notice message={t.noAuditYet} /></Card>}
      {data.items.map((item) => <AuditEntry key={item.id} item={item} onPress={item.target ? () => onOpenUser(item.targetId) : undefined} />)}
      <Pager page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
    </View>
  );
}
