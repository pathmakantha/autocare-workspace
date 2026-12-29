import React, { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { space } from '@/design/tokens';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { dayTime, Entry, Filter, LoadError, Notice, Pager, Stat, StatRow, useAdminData, type Page, type Person } from './shared';

type FeedbackRecord = {
  id: string; rating: number; message: string | null; platform: string; appVersion: string; language: string; createdAt: string; user: Person | null;
};
type FeedbackPage = Page<FeedbackRecord> & { all: number; average: number | null; ratings: { stars: number; count: number }[] };
const RATINGS = ['all', '5', '4', '3', '2', '1'] as const;
type Rating = (typeof RATINGS)[number];
const PLATFORMS: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };

/** Private app feedback. Guests are shown as "Guest", because the form told them no name is sent. */
export function AdminFeedback({ refreshKey, onOpenUser }: { refreshKey: number; onOpenUser: (id: string) => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  const [filter, setFilter] = useState<{ rating: Rating; page: number }>({ rating: 'all', page: 1 });
  const { data, error, reload } = useAdminData<FeedbackPage>('/admin/feedback',
    { page: filter.page, ...(filter.rating !== 'all' && { rating: filter.rating }) }, refreshKey);
  return (
    <View style={{ gap: space[4] }}>
      <Filter label={t.feedback.rating} value={filter.rating} onChange={(rating) => setFilter({ rating, page: 1 })}
        options={RATINGS.map((value) => ({ value, label: value === 'all' ? t.all : `${value} ★` }))} />
      {error ? <LoadError error={error} onRetry={reload} /> : !data && <ListSkeleton rows={4} />}
      {data && <>
        <StatRow>
          <Stat label={t.feedback.average} value={data.average === null ? '—' : `${data.average.toFixed(1)} / 5`} />
          <Stat label={t.feedback.received} value={data.all.toLocaleString()} />
          <Stat label={t.feedback.low} value={data.ratings.filter((r) => r.stars <= 2).reduce((sum, r) => sum + r.count, 0).toLocaleString()} />
        </StatRow>
        {data.items.length === 0 && <Card><Notice message={t.feedback.none} /></Card>}
        <View style={{ gap: space[2] }}>
          {data.items.map((item) => (
            <Entry key={item.id} title={`${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)} ${item.rating}/5`} badges={[]}
              onPress={item.user ? () => onOpenUser(item.user!.id) : undefined}
              lines={[item.user ? `${item.user.name} · ${item.user.email}` : t.feedback.guest,
                `${dayTime(item.createdAt, ui)} · ${PLATFORMS[item.platform] ?? item.platform} ${item.appVersion} · ${item.language.toUpperCase()}`]}>
              <AppText color={item.message ? 'text' : 'textMuted'} style={{ marginTop: space[2] }}>{item.message ?? t.feedback.noMessage}</AppText>
            </Entry>
          ))}
        </View>
        <Pager page={filter.page} pageSize={data.pageSize} total={data.total} onChange={(page) => setFilter((old) => ({ ...old, page }))} />
      </>}
    </View>
  );
}
