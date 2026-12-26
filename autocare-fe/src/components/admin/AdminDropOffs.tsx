import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Mail, Phone } from 'lucide-react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { errorMessage } from '@/data/useDataActions';
import { space } from '@/design/tokens';

type DropOffs = {
  test: boolean; started: number; reachedPayment: number; paid: number; total: number;
  people: {
    userId: string; name: string; email: string; phone: string | null; plan: string; period: string;
    currency: string; at: string; stoppedAt: 'contact' | 'payment' | 'failed';
  }[];
};
const stops = {
  contact: { label: 'Left at contact details', tone: 'neutral' },
  payment: { label: 'Left at payment page', tone: 'warning' },
  failed: { label: 'Payment failed', tone: 'danger' },
} as const;
const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: space[3] };

/** People who chose a paid plan and did not finish paying. */
export function AdminDropOffs({ refreshKey }: { refreshKey: number }) {
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const [data, setData] = useState<DropOffs | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError('');
    apiClient.get<DropOffs>('/admin/drop-offs', { params: { days }, signal: controller.signal })
      .then(({ data: result }) => { if (!controller.signal.aborted) setData(result); })
      .catch((e) => { if (!controller.signal.aborted) setError(errorMessage(e, 'Could not load drop-offs')); });
    return () => controller.abort();
  }, [days, refreshKey]);

  return (
    <View style={{ gap: space[4] }}>
      <AppText variant="h2">Checkout drop-offs</AppText>
      <SegmentedControl segments={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} value={days} onChange={setDays} />
      {error ? <AppText color="dangerText" accessibilityRole="alert">{error}</AppText> : !data && <ListSkeleton rows={4} />}
      {data && <>
        {data.test && <AppText variant="small" color="textMuted">Test checkouts only.</AppText>}
        <View style={{ ...row, alignItems: 'stretch' }}>
          {([['Chose a plan', data.started], ['Reached payment page', data.reachedPayment], ['Paid', data.paid]] as const).map(([label, value]) => (
            <Card key={label} flat style={{ flexGrow: 1, flexBasis: 140 }}>
              <AppText variant="caption" color="textMuted">{label}</AppText>
              <AppText variant="metric">{value.toLocaleString()}</AppText>
            </Card>
          ))}
        </View>
        {data.people.length === 0 && <AppText color="textMuted">Nobody left checkout in this period.</AppText>}
        {data.people.map((p) => (
          <Card key={p.userId} flat style={{ gap: space[3] }}>
            <View style={{ ...row, justifyContent: 'space-between' }}>
              <View style={{ flexShrink: 1, gap: space[1] }}>
                <AppText variant="label">{p.name}</AppText>
                <AppText variant="small" color="textMuted">
                  {p.plan === 'homePlus' ? 'Home Plus' : 'Home'}, {p.period === 'year' ? 'yearly' : 'monthly'} ({p.currency}) · {new Date(p.at).toLocaleString()}
                </AppText>
              </View>
              <Badge label={stops[p.stoppedAt].label} tone={stops[p.stoppedAt].tone} />
            </View>
            <View style={row}>
              <Button label={p.email} icon={Mail} size="md" variant="secondary" style={{ maxWidth: '100%' }} onPress={() => void Linking.openURL(`mailto:${p.email}`)} />
              {p.phone ? <Button label={p.phone} icon={Phone} size="md" variant="secondary" style={{ maxWidth: '100%' }} onPress={() => void Linking.openURL(`tel:${p.phone!.replace(/[^\d+]/g, '')}`)} />
                : <AppText variant="small" color="textMuted">No phone number</AppText>}
            </View>
          </Card>
        ))}
        {data.total > data.people.length && <AppText variant="small" color="textMuted">Showing the latest {data.people.length} of {data.total}.</AppText>}
      </>}
    </View>
  );
}
