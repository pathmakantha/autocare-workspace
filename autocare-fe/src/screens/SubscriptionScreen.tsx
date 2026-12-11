import { ProCheckout } from '@/components/vehicle/ProCheckout';
import React from 'react';
import { View } from 'react-native';
import { useAppSelector } from '@/redux/hooks';
import { PLAN_LIMITS } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { radius, space } from '@/design/tokens';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { ProgressBar } from '@/components/ui/ProgressBar';

export default function SubscriptionScreen() {
  const { c } = useTheme();
  const t = useTranslation();
  const ui = useUi();
  const copy = usePlanCopy();
  const plan = useAppSelector((s) => s.vehicles.accountPlan);
  const vehicleCount = useAppSelector((s) => s.vehicles.vehicles.filter((v) => !v.locked).length);
  const limit = PLAN_LIMITS[plan];
  const current = plan === 'family' ? copy.pro : t.planFree;

  return (
    <Screen back narrow title={t.subscription} crumbs={[ui.profileTitle, t.subscription]}>
      <HeroSurface style={{ padding: space[5], borderRadius: radius.card, gap: space[2] }}>
        <AppText variant="overline" color={c.onHeroMuted}>{t.currentPlan}</AppText>
        <AppText variant="h2" color={c.onHero}>{current}</AppText>
        <AppText variant="label" color={c.onHero} tabular>{vehicleCount} / {limit} {t.vehiclesUsed}</AppText>
        <ProgressBar value={Math.min(100, (vehicleCount / limit) * 100)} color={c.onHero} trackColor="rgba(255,255,255,0.22)" label={t.vehiclesUsed} />
      </HeroSurface>
      <View style={{ gap: space[3], marginTop: space[5] }}>
        <Card>
          <AppText variant="title">{t.planFree}</AppText>
          <AppText variant="small" color="textMuted">{t.freeDesc}</AppText>
        </Card>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <AppText variant="title">{copy.pro}</AppText>
            {plan === 'family' && <Badge label={t.currentLabel} tone="info" />}
          </View>
          <AppText variant="small" color="textMuted">{copy.proLimit}</AppText>
          <AppText variant="small" color="textMuted">{copy.share} · {copy.view} / {copy.edit}</AppText>
          <ProCheckout />
        </Card>
      </View>
    </Screen>
  );
}
