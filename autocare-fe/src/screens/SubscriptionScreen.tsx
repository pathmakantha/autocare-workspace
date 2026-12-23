import { PrepaidCheckout } from '@/components/vehicle/PrepaidCheckout';
import { useState, type ReactNode } from 'react';
import { CarFront, Check, Layers3, Users } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import { ProCheckout } from '@/components/vehicle/ProCheckout';
import { useAppSelector } from '@/redux/hooks';
import { PLAN_LIMITS } from '@/redux/slices/settingsSlice';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { radius, space } from '@/design/tokens';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';

const showPlanPreview = process.env.EXPO_PUBLIC_PLANS_PREVIEW === '1';

function PlanCard({ columns, title, capacity, icon: Icon, highlighted, status, items, supplement, action, summaryHeight, onSummaryLayout }: {
  columns: boolean; title: string; capacity: string; icon: LucideIcon; highlighted?: boolean;
  summaryHeight?: number; onSummaryLayout: (event: LayoutChangeEvent) => void;
  status?: string; items: string[]; supplement?: ReactNode; action?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Card flat testID="subscription-plan-card" style={{ flex: columns ? 1 : undefined, minWidth: 0, padding: space[4], gap: space[3], borderColor: highlighted ? c.accent : c.border }}>
      <View style={{ minHeight: columns ? summaryHeight : undefined }}>
        <View onLayout={onSummaryLayout} style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: highlighted ? c.accentSoft : c.surfaceAlt }}>
              <Icon size={18} color={highlighted ? c.accent : c.textMuted} />
            </View>
            <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>{title}</AppText>
          </View>
          <AppText variant="h2">{capacity}</AppText>
          {supplement}
        </View>
      </View>
      <View testID="subscription-plan-features" style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: space[3], gap: space[2], flexGrow: columns ? 1 : undefined }}>
        {items.map((item) => (
          <View key={item} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2] }}>
            <Check size={15} color={c.accent} style={{ marginTop: 3 }} />
            <AppText variant="small" style={{ flex: 1 }}>{item}</AppText>
          </View>
        ))}
      </View>
      {(status || action) && (
        <View testID="subscription-plan-footer" style={{ gap: space[2] }}>
          {status && <Badge label={status} tone={highlighted ? 'info' : 'neutral'} />}
          {action}
        </View>
      )}
    </Card>
  );
}

export default function SubscriptionScreen() {
  const { c } = useTheme();
  const { width } = useBreakpoint();
  const columns = width >= 1200;
  const [summaryHeights, setSummaryHeights] = useState<Record<string, number>>({});
  const summaryHeight = Math.max(0, ...Object.values(summaryHeights));
  function planLayout(planId: string) {
    return {
      columns,
      summaryHeight,
      onSummaryLayout: (event: LayoutChangeEvent) => {
        const height = Math.ceil(event.nativeEvent.layout.height);
        setSummaryHeights(previous => previous[planId] === height ? previous : { ...previous, [planId]: height });
      },
    };
  }
  const t = useTranslation();
  const ui = useUi();
  const copy = usePlanCopy();
  const plan = useAppSelector((s) => s.vehicles.accountPlan);
  const plus = useAppSelector(s => s.vehicles.attachmentPolicy?.tier === 'homePlus') && plan === 'family';
  const vehicleCount = useAppSelector((s) => s.vehicles.vehicles.filter((v) => !v.locked).length);
  const limit = plus ? 10 : PLAN_LIMITS[plan];
  const guest = useAppSelector(s => s.auth.isGuest);
  const lite = !guest && Platform.OS === 'web' && process.env.EXPO_PUBLIC_LITE_SANDBOX === '1';
  const isHome = plan === 'family';

  return (
    <Screen back title={t.subscription} crumbs={[ui.profileTitle, t.subscription]}>
      <View style={{ gap: space[4] }}>
        <Card flat style={{ padding: space[4], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
          <View style={{ flexGrow: 1, gap: space[1] }}>
            <AppText variant="caption" color="textMuted">{t.currentPlan}</AppText>
            <AppText variant="title">{plus ? 'RiyaLog Home Plus' : isHome ? copy.pro : t.planFree}</AppText>
          </View>
          <View style={{ minWidth: 138, maxWidth: 250, flexGrow: 1, gap: space[2] }}>
            <AppText variant="small" color="textMuted" tabular>{vehicleCount} / {limit} {t.vehiclesUsed}</AppText>
            <ProgressBar value={(vehicleCount / limit) * 100} color={c.accent} label={t.vehiclesUsed} />
          </View>
        </Card>

        <View style={{ flexDirection: columns ? 'row' : 'column', alignItems: 'stretch', gap: space[3] }}>
          <PlanCard {...planLayout('free')} title={t.planFree} capacity={copy.freeVehicles} icon={CarFront}
            status={isHome ? undefined : t.currentLabel} items={[copy.sharedFree, copy.planLogs, copy.planInAppReminders, copy.planDocuments, copy.planFuelStats, copy.planReports]} />
          <PlanCard {...planLayout('home')} title={copy.pro} capacity={copy.homeVehicles} icon={Users} highlighted
            status={isHome && !plus ? t.currentLabel : undefined} items={[copy.includesFree, copy.planSharing, copy.planEmailReminders]}
            supplement={showPlanPreview && <View style={{ gap: space[1] }}>
              <AppText variant="label">{copy.upcomingProPrice}</AppText>
              <AppText variant="caption" color="textMuted">{copy.upcomingPro}</AppText>
            </View>}
            action={!lite && <ProCheckout currentPlan={isHome} />} />
          <PlanCard {...planLayout('plus')} title="RiyaLog Home Plus" capacity={copy.plusVehicles} icon={Layers3} status={plus ? t.currentLabel : lite ? undefined : copy.homePlusStatus}
            items={[copy.includesHome]}
            supplement={showPlanPreview && <AppText variant="label">{copy.homePlusPrice}</AppText>} />
        </View>

        {lite && <PrepaidCheckout active={isHome} />}
        {showPlanPreview && <Card flat style={{ padding: space[4], flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space[2] }}>
          <AppText variant="title">RiyaLog Business</AppText>
          <AppText variant="small" color="textMuted">{copy.businessQuote}</AppText>
        </Card>}
      </View>
    </Screen>
  );
}
