import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Mail, Phone } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { dayTime, LoadError, Stat, StatRow, useAdminData } from '@/components/admin/shared';
import { space } from '@/design/tokens';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';

type DropOffs = {
  test: boolean; started: number; reachedPayment: number; paid: number; total: number;
  people: {
    userId: string; name: string; email: string; phone: string | null; plan: string; period: string;
    currency: string; at: string; stoppedAt: 'contact' | 'payment' | 'failed';
  }[];
};
const STOP_TONES = { contact: 'neutral', payment: 'warning', failed: 'danger' } as const;
const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space[3] };

/** People who chose a paid plan and did not finish paying. */
export function AdminDropOffs({ refreshKey }: { refreshKey: number }) {
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const t = useAdminCopy();
  const ui = useUi();
  const { data, error, reload } = useAdminData<DropOffs>('/admin/drop-offs', { days }, refreshKey);

  return (
    <View style={{ gap: space[4] }}>
      <AppText variant="h2">{t.dropOffs.title}</AppText>
      <SegmentedControl segments={(['7', '30', '90'] as const).map((value) => ({ value, label: fmt(t.days, { n: value }) }))} value={days} onChange={setDays} />
      {error ? <LoadError error={error} onRetry={reload} /> : !data && <ListSkeleton rows={4} />}
      {data && <>
        {data.test && <AppText variant="small" color="textMuted">{t.dropOffs.testOnly}</AppText>}
        <StatRow>
          <Stat label={t.dropOffs.started} value={data.started.toLocaleString()} />
          <Stat label={t.dropOffs.reached} value={data.reachedPayment.toLocaleString()} />
          <Stat label={t.dropOffs.paid} value={data.paid.toLocaleString()} />
        </StatRow>
        {data.people.length === 0 && <AppText color="textMuted">{t.dropOffs.none}</AppText>}
        {data.people.map((p) => (
          <Card key={p.userId} flat style={{ gap: space[3] }}>
            <View style={{ ...row, justifyContent: 'space-between' }}>
              <View style={{ flexShrink: 1, gap: space[1] }}>
                <AppText variant="label">{p.name}</AppText>
                <AppText variant="small" color="textMuted">
                  {t.plans[p.plan === 'homePlus' ? 'homePlus' : 'home']}, {t.periods[p.period === 'year' ? 'year' : 'month']} ({p.currency}) · {dayTime(p.at, ui)}
                </AppText>
              </View>
              <Badge label={t.dropOffs.stops[p.stoppedAt]} tone={STOP_TONES[p.stoppedAt]} />
            </View>
            <View style={row}>
              <Button label={p.email} icon={Mail} size="md" variant="secondary" style={{ maxWidth: '100%' }} onPress={() => void Linking.openURL(`mailto:${p.email}`)} />
              {p.phone ? <Button label={p.phone} icon={Phone} size="md" variant="secondary" style={{ maxWidth: '100%' }} onPress={() => void Linking.openURL(`tel:${p.phone!.replace(/[^\d+]/g, '')}`)} />
                : <AppText variant="small" color="textMuted">{t.dropOffs.noPhone}</AppText>}
            </View>
          </Card>
        ))}
        {data.total > data.people.length && <AppText variant="small" color="textMuted">{fmt(t.dropOffs.latest, { n: data.people.length, total: data.total })}</AppText>}
      </>}
    </View>
  );
}
