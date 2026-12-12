import { ProCheckout } from '@/components/vehicle/ProCheckout';
import React from 'react';
import { Check } from 'lucide-react-native';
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

function PlanFeatures({ items, included }: { items: string[]; included?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      {included && <AppText variant="label">{included}</AppText>}
      {items.map((item) => (
        <View key={item} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2] }}>
          <Check size={16} color={c.accent} style={{ marginTop: 3 }} />
          <AppText variant="small" style={{ flex: 1 }}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

const showPlanPreview = process.env.EXPO_PUBLIC_PLANS_PREVIEW === '1';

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
        <Card style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <AppText variant="title">{t.planFree}</AppText>
            {plan === 'free' && <Badge label={t.currentLabel} tone="info" />}
          </View>
          <PlanFeatures items={[
            t.freeDesc, copy.planLogs, copy.planInAppReminders,
            copy.planDocuments, copy.planFuelStats, copy.planReports,
          ]} />
          <AppText variant="small" color="textMuted">{copy.planEmailProOnly}</AppText>
        </Card>
        <Card style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <AppText variant="title">{copy.pro}</AppText>
            {plan === 'family' ? <Badge label={t.currentLabel} tone="info" /> : <Badge label={copy.homePlusStatus} tone="info" />}
          </View>
          <PlanFeatures included={copy.includesFree} items={[copy.proLimit, copy.planSharing, copy.planEmailReminders]} />
          {showPlanPreview && <View style={{ gap: space[1], padding: space[3], borderRadius: radius.input, backgroundColor: c.surfaceAlt }}>
            <AppText variant="label">{copy.upcomingPro}</AppText>
            <AppText variant="small">{copy.upcomingProPrice}</AppText>
            <AppText variant="small" color="accent">{copy.upcomingProSavings}</AppText>
          </View>}
          <ProCheckout />
        </Card>
        {showPlanPreview && <>
        <Card style={{ gap: space[3] }}>
          <AppText variant="title">RiyaLog Home Plus</AppText>
          <Badge label={copy.homePlusStatus} tone="info" />
          <PlanFeatures included={copy.includesHome} items={[copy.homePlusLimit, copy.planSharing, copy.planEmailReminders]} />
          <AppText variant="small">{copy.homePlusPrice}</AppText>
          <AppText variant="small" color="accent">{copy.homePlusSavings}</AppText>
        </Card>
        <Card style={{ gap: space[2] }}>
          <AppText variant="title">RiyaLog Business</AppText>
          <AppText variant="small" color="textMuted">{copy.businessQuote}</AppText>
        </Card>
        </>}
      </View>
    </Screen>
  );
}
