import { useCallback, useState, type ReactNode } from 'react';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { CarFront, Check, Layers3, Users } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import { PrepaidCheckout } from '@/components/vehicle/PrepaidCheckout';
import { BusinessRequest } from '@/components/vehicle/BusinessRequest';
import { DodoCheckout, DodoNotices } from '@/components/vehicle/DodoCheckout';
import { ProCheckout } from '@/components/vehicle/ProCheckout';
import type { RootStackParamList } from '@/navigation/types';
import { useDodoBilling } from '@/hooks/useDodoBilling';
import { useAppSelector } from '@/redux/hooks';
import { recordPlanScreen } from '@/utils/clarity';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { usePlanPriceOffers } from '@/hooks/usePlanPrices';
import { PlanPriceSummary } from '@/components/vehicle/PlanPriceSummary';
import { radius, space } from '@/design/tokens';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';

// Everything else on the page is masked in Clarity recordings (utils/clarity.web.ts).
const planCardsVisible = { dataSet: { clarityUnmask: 'true' } } as object;
const showPlanPreview = process.env.EXPO_PUBLIC_PLANS_PREVIEW === '1';

function PlanCard({ columns, title, capacity, icon: Icon, highlighted, status, items, supplement, action, summaryHeight, onSummaryLayout }: {
  columns: boolean; title: string; capacity: string; icon: LucideIcon; highlighted?: boolean;
  summaryHeight?: number; onSummaryLayout: (event: LayoutChangeEvent) => void;
  status?: string; items: string[]; supplement?: ReactNode; action?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Card flat testID="subscription-plan-card" style={{ flex: columns ? 1 : undefined, minWidth: 0, padding: space[5], gap: space[4], backgroundColor: c.surface, borderWidth: highlighted ? 2 : 1, borderColor: highlighted ? c.accent : c.border }}>
      <View style={{ minHeight: columns ? summaryHeight : undefined }}>
        <View onLayout={onSummaryLayout} style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: highlighted ? c.accentSoft : c.surfaceAlt }}>
              <Icon size={18} color={highlighted ? c.accent : c.textMuted} />
            </View>
            <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>{title}</AppText>
          </View>
          <AppText variant="body" color="textMuted">{capacity}</AppText>
          {supplement}
          <View testID="subscription-plan-footer" style={{ gap: space[2] }}>
            {status && <Badge label={status} tone={highlighted ? 'info' : 'neutral'} />}
            {action}
          </View>
        </View>
      </View>
      <View testID="subscription-plan-features" style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: space[3], gap: space[2], flexGrow: columns ? 1 : undefined }}>
        {items.map((item) => (
          <View key={item} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2] }}>
            <Check size={15} color={c.successText} style={{ marginTop: 3 }} />
            <AppText variant="small" style={{ flex: 1 }}>{item}</AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

export default function SubscriptionScreen() {
  const { c } = useTheme();
  const { width } = useBreakpoint();
  const columns = width >= 1200;
  const [summaryHeights, setSummaryHeights] = useState<Record<string, number>>({});
  const t = useTranslation();
  const ui = useUi();
  const copy = usePlanCopy();
  const refresh = useRefreshAccount();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  useFocusEffect(useCallback(() => { if (!isGuest) void refresh(); }, [isGuest, refresh]));
  const { planTier: plan, vehicleLimit: limit, planLimits: limits } = useAppSelector((s) => s.vehicles);
  const vehicleCount = useAppSelector((s) => s.vehicles.vehicles.length);
  const billing = useDodoBilling(useRoute<RouteProp<RootStackParamList, 'Subscription'>>().params?.payment);
  useFocusEffect(useCallback(() => recordPlanScreen(), []));
  const prices = usePlanPriceOffers(showPlanPreview);
  const homeOnSale = billing.sells('home');
  const plusOnSale = billing.sells('homePlus');
  const previewPrice = (id: 'home' | 'homePlus') => prices && (
    <PlanPriceSummary currency={prices.currency} offers={prices.plans.filter(offer => offer.plan === id)} />
  );
  const lite = !isGuest && Platform.OS === 'web' && process.env.EXPO_PUBLIC_LITE_SANDBOX === '1';
  const isHome = plan === 'home';
  const isPlus = plan === 'homePlus';
  const over = vehicleCount > limit;
  const summaryHeight = Math.max(0, ...Object.entries(summaryHeights)
    .filter(([id]) => (id !== 'free' || (!isHome && !isPlus)) && (id !== 'home' || !isPlus))
    .map(([, height]) => height));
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

  return (
    <Screen back title={t.subscription} crumbs={[ui.profileTitle, t.subscription]}>
      <View style={{ gap: space[4] }}>
        <Card flat style={{ padding: space[4], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
          <View style={{ flexGrow: 1, gap: space[1] }}>
            <AppText variant="caption" color="textMuted">{t.currentPlan}</AppText>
            <AppText variant="title">{isPlus ? 'RiyaLog Home Plus' : isHome ? copy.pro : t.planFree}</AppText>
          </View>
          <View style={{ minWidth: 138, maxWidth: 250, flexGrow: 1, gap: space[2] }}>
            <AppText variant="small" color={over ? "dangerText" : "textMuted"} tabular>{vehicleCount} / {limit} {t.vehiclesUsed}</AppText>
            <ProgressBar value={(vehicleCount / limit) * 100} color={over ? c.danger : c.accent} label={t.vehiclesUsed} />
            {over && <AppText variant="caption" color="dangerText">Vehicle limit exceeded. New vehicles cannot be added.</AppText>}
          </View>
        </Card>

        <DodoNotices billing={billing} />

        <View {...planCardsVisible} style={{ flexDirection: columns ? 'row' : 'column', alignItems: 'stretch', gap: space[3], maxWidth: isPlus ? 640 : undefined }}>
          {!isHome && !isPlus && <PlanCard {...planLayout('free')} title={t.planFree} capacity={limits.free === 1 ? copy.freeVehicles : String(limits.free) + " vehicles"} icon={CarFront}
            status={plan === "free" ? t.currentLabel : undefined} supplement={<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: space[2] }}>
              <AppText variant="h1" tabular>0</AppText><AppText variant="small" color="textMuted">{t.forever}</AppText>
            </View>} items={[copy.sharedFree, copy.planLogs, copy.planInAppReminders, copy.planDocuments, copy.planFuelStats, copy.planReports, copy.attachmentLimit.replace('{count}', '1')]} />}
          {!isPlus && <PlanCard {...planLayout('home')} title={copy.pro} capacity={limits.home === 3 ? copy.homeVehicles : String(limits.home) + " vehicles"} icon={Users} highlighted
            status={isHome ? t.currentLabel : undefined} items={[copy.includesFree, copy.planSharing, copy.planEmailReminders, copy.attachmentLimit.replace('{count}', '3')]}
            supplement={!billing.handles('home') && !homeOnSale && previewPrice('home')}
            action={billing.handles('home') ? <DodoCheckout plan="home" billing={billing} /> : <ProCheckout currentPlan={isHome || isPlus} />} />}
          <PlanCard {...planLayout('homePlus')} title="RiyaLog Home Plus" capacity={limits.homePlus === 10 ? copy.plusVehicles : String(limits.homePlus) + " vehicles"} icon={Layers3} status={isPlus ? t.currentLabel : plusOnSale ? undefined : copy.homePlusStatus}
            items={[copy.includesHome, copy.attachmentLimit.replace('{count}', '5')]}
            supplement={!billing.handles('homePlus') && !plusOnSale && previewPrice('homePlus')}
            action={billing.handles('homePlus') && <DodoCheckout plan="homePlus" billing={billing} />} />
        </View>

        {lite && <PrepaidCheckout active={isHome || isPlus} />}
        {showPlanPreview && <Card flat style={{ padding: space[4], flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space[2] }}>
          <View style={{ gap: space[1] }}>
            <AppText variant="title">RiyaLog Business</AppText>
            <AppText variant="small" color="textMuted">{copy.businessQuote}</AppText>
          </View>
          <BusinessRequest />
        </Card>}
      </View>
    </Screen>
  );
}
