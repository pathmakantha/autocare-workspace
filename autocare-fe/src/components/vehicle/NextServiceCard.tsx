import React from 'react';
import { View } from 'react-native';
import { Wrench } from 'lucide-react-native';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { formatKm, groupDigits } from '@/utils/format';
import { DEFAULT_SERVICE_INTERVAL_KM, ServiceStatus, toneForKm } from '@/domain/renewals';
import { AppText } from '@/components/ui/AppText';
import { Badge, useToneColors } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { IconTile } from '@/components/ui/IconTile';
import { TitleRow } from '@/components/ui/ListRow';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';

export function NextServiceCard({ status, onAddService }: { status: ServiceStatus | null; onAddService?: () => void }) {
  const t = useUi();
  const { c } = useTheme();
  const tone = status ? toneForKm(status.remainingKm) : 'neutral';
  const toneColors = useToneColors(tone);

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[4] }}>
        <IconTile icon={Wrench} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <TitleRow
            trailing={
              status && (
                <Badge
                  label={tone === 'danger' ? t.overdue : tone === 'warning' ? t.dueSoon : t.allGood}
                  tone={tone}
                />
              )
            }
          >
            <AppText variant="title">{t.nextService}</AppText>
          </TitleRow>
          <AppText variant="small" color="textMuted" numberOfLines={3}>
            {status ? status.lastLabel : t.noServiceYet}
          </AppText>
        </View>
      </View>
      {status ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], marginTop: space[4], flexWrap: 'wrap' }}>
            <AppText variant="metric" tabular>
              {formatKm(Math.abs(status.remainingKm), t)}
            </AppText>
            <AppText variant="body" color="textMuted">
              {status.remainingKm < 0 ? t.kmOverdue : t.kmRemaining}
            </AppText>
          </View>
          <View style={{ marginTop: space[4] }}>
            <ProgressBar value={status.pct} color={toneColors.solid === c.textMuted ? c.primary : toneColors.solid} label={t.nextService} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space[3], gap: space[2], flexWrap: 'wrap' }}>
            <AppText variant="small" color="textMuted">
              {fmt(t.lastService, { value: formatKm(status.lastKm, t) })}
            </AppText>
            <AppText variant="small" color="textMuted">
              {fmt(t.dueAt, { value: formatKm(status.dueKm, t) })}
            </AppText>
          </View>
          <AppText variant="caption" color="textSubtle" style={{ marginTop: space[2] }}>
            {fmt(t.nextServiceBasedOn, { interval: groupDigits(DEFAULT_SERVICE_INTERVAL_KM) })}
          </AppText>
        </>
      ) : (
        onAddService && (
          <View style={{ marginTop: space[4] }}>
            <Button label={t.addServiceRecord} variant="secondary" onPress={onAddService} size="md" />
          </View>
        )
      )}
    </Card>
  );
}
