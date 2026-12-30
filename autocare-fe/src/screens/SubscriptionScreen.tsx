import { useCallback, useState, type ReactNode } from 'react';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { Building2, Check, Sparkle } from 'lucide-react-native';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import { PrepaidCheckout } from '@/components/vehicle/PrepaidCheckout';
import { BusinessRequest } from '@/components/vehicle/BusinessRequest';
import { DodoCheckout, DodoNotices } from '@/components/vehicle/DodoCheckout';
import { ProCheckout } from '@/components/vehicle/ProCheckout';
import { BillingSwitch, PlanArt } from '@/components/vehicle/PlanVisuals';
import type { RootStackParamList } from '@/navigation/types';
import { useDodoBilling, type BillingPeriod, type PaidPlan } from '@/hooks/useDodoBilling';
import { useAppSelector } from '@/redux/hooks';
import { recordPlanScreen } from '@/utils/clarity';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { OnDarkPanel, useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { formatDate } from '@/utils/format';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { formatPrice, planOffer, usePlanPrices, yearlySaving } from '@/hooks/usePlanPrices';
import { useBillingCopy } from '@/i18n/billing';
import { brand, darkTheme, radius, space } from '@/design/tokens';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';

// Everything else on the page is masked in Clarity recordings (utils/clarity.web.ts).
const planCardsVisible = { dataSet: { clarityUnmask: 'true' } } as object;
const showPlanPreview = process.env.EXPO_PUBLIC_PLANS_PREVIEW === '1';

function PlanCard({ plan, columns, title, capacity, price, dark, popular, status, items, action, summaryHeight, onSummaryLayout }: {
  plan: 'free' | PaidPlan; columns: boolean; title: string; capacity: string; price?: { amount: string; period?: string; note?: string; saving?: boolean };
  /** The plan to notice: a dark card in either theme. */
  dark?: boolean; popular?: string;
  summaryHeight?: number; onSummaryLayout: (event: LayoutChangeEvent) => void;
  status?: string; items: string[]; action?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Card flat testID="subscription-plan-card" style={{
      flex: columns ? 1 : undefined, minWidth: 0, padding: space[5], gap: space[4],
      ...(dark ? { backgroundColor: brand.deepNavy, borderColor: c.accent, borderWidth: 2 } : { backgroundColor: c.surface }),
    }}>
      <OnDarkPanel.Provider value={!!dark}>
        {popular && <View style={{ position: 'absolute', top: -17, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], borderRadius: radius.pill, backgroundColor: c.primary }}>
            <Sparkle size={14} color={c.onPrimary} fill={c.onPrimary} />
            <AppText variant="label" color={c.onPrimary}>{popular}</AppText>
          </View>
        </View>}
        <View style={{ minHeight: columns ? summaryHeight : undefined }}>
          <View onLayout={onSummaryLayout} style={{ gap: space[3] }}>
            <PlanArt plan={plan} />
            <View>
              <AppText variant="h2" accessibilityRole="header">{title}</AppText>
              <AppText color="textMuted">{capacity}</AppText>
            </View>
            {price && <View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space[2] }}>
                <AppText variant="metric" tabular>{price.amount}</AppText>
                {price.period && <AppText color="textMuted">/ {price.period}</AppText>}
              </View>
              {(price.note || columns) && <AppText variant={price.saving ? 'label' : 'small'} color={price.saving ? 'successText' : 'textMuted'}>{price.note ?? ' '}</AppText>}
            </View>}
            <View testID="subscription-plan-footer" style={{ gap: space[2] }}>
              {status && <Badge label={status} tone={dark ? 'info' : 'neutral'} />}
              {action}
            </View>
          </View>
        </View>
        <View testID="subscription-plan-features" style={{ borderTopWidth: 1, borderTopColor: dark ? darkTheme.borderStrong : c.border, paddingTop: space[4], gap: space[2] }}>
          {items.map((item) => <PlanFeature key={item} text={item} dark={dark} />)}
        </View>
      </OnDarkPanel.Provider>
    </Card>
  );
}

function PlanFeature({ text, dark }: { text: string; dark?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2] }}>
      <Check size={17} strokeWidth={3} color={dark ? c.successText : c.accent} style={{ marginTop: 2 }} />
      <AppText variant="small" style={{ flex: 1 }}>{text}</AppText>
    </View>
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
  const billingCopy = useBillingCopy();
  const refresh = useRefreshAccount();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  useFocusEffect(useCallback(() => { if (!isGuest) void refresh(); }, [isGuest, refresh]));
  const { planTier: plan, vehicleLimit: limit, planLimits: limits } = useAppSelector((s) => s.vehicles);
  const vehicleCount = useAppSelector((s) => s.vehicles.vehicles.length);
  const { params } = useRoute<RouteProp<RootStackParamList, 'Subscription'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Subscription'>>();
  const billing = useDodoBilling(params?.payment);
  const trialOpened = useCallback(() => navigation.setParams({ trial: undefined }), [navigation]);
  useFocusEffect(useCallback(() => recordPlanScreen(), []));
  const preview = usePlanPrices(showPlanPreview);
  const [chosenPeriod, setChosenPeriod] = useState<BillingPeriod>('month');
  const homeOnSale = billing.sells('home');
  const plusOnSale = billing.sells('homePlus');
  const lite = !isGuest && Platform.OS === 'web' && process.env.EXPO_PUBLIC_LITE_SANDBOX === '1';
  const isHome = plan === 'home';
  const isPlus = plan === 'homePlus';
  const over = vehicleCount > limit;
  const subscription = billing.status?.subscription;
  // An upgrade keeps the billing period that is already being paid for. A free trial can move to either.
  const onTrial = !!subscription?.trialEndsAt;
  const period = subscription && !onTrial ? subscription.period : chosenPeriod;
  const pricesFor = (id: PaidPlan) => billing.sells(id) && billing.status ? billing.status : preview;
  function planPrice(id: PaidPlan) {
    // The controls of a subscribed plan show what this account really pays.
    if ((subscription?.plan === id && !onTrial) || (plan === id && !billing.sells(id))) return undefined;
    const prices = pricesFor(id);
    const offer = planOffer(prices, id, period);
    if (!prices || !offer) return undefined;
    const saving = offer.period === 'year' ? yearlySaving(prices, id) : 0;
    return {
      amount: formatPrice(prices.currency, offer.amount),
      period: offer.period === 'year' ? billingCopy.year : billingCopy.month,
      note: saving ? billingCopy.saveYearly.replace('{amount}', formatPrice(prices.currency, saving)) : undefined,
      saving: true,
    };
  }
  const homePrice = isPlus ? undefined : planPrice('home');
  const plusPrice = planPrice('homePlus');
  const choosesPeriod = (!subscription || onTrial) && ((homePrice && yearlySaving(pricesFor('home'), 'home')) || (plusPrice && yearlySaving(pricesFor('homePlus'), 'homePlus')));
  const currency = pricesFor('home')?.currency;
  const freePrice = currency
    ? { amount: `${currency} 0`, period: period === 'year' ? billingCopy.year : billingCopy.month, note: billingCopy.freeForever }
    : { amount: billingCopy.freeForever };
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
        {!!billing.status?.trialUntil && (homeOnSale || plusOnSale) && <AppText>
          {billingCopy.trialBuyNow.replace('{date}', formatDate(billing.status.trialUntil, ui, { year: true }))}
        </AppText>}

        {choosesPeriod ? <BillingSwitch value={period} onChange={setChosenPeriod} /> : null}

        <View {...planCardsVisible} style={{ flexDirection: columns ? 'row' : 'column', alignItems: 'stretch', columnGap: space[3], rowGap: space[8], paddingTop: columns ? space[4] : 0, maxWidth: isPlus ? 640 : undefined }}>
          {!isHome && !isPlus && <PlanCard {...planLayout('free')} plan="free" title={t.planFree} capacity={limits.free === 1 ? copy.freeVehicles : String(limits.free) + " vehicles"} price={freePrice}
            status={plan === "free" ? t.currentLabel : undefined} items={[copy.planLogs, copy.planInAppReminders, copy.planDocuments, copy.planFuelStats, copy.planReports]} />}
          {!isPlus && <PlanCard {...planLayout('home')} plan="home" title={copy.pro} capacity={limits.home === 3 ? copy.homeVehicles : String(limits.home) + " vehicles"} price={homePrice}
            dark popular={isHome ? undefined : billingCopy.mostPopular}
            status={isHome ? t.currentLabel : undefined} items={[copy.includesFree, copy.planSharing, copy.planEmailReminders]}
            action={billing.handles('home') ? <DodoCheckout plan="home" period={period} billing={billing} openTrial={params?.trial === '1'} onTrialOpened={trialOpened} /> : <ProCheckout currentPlan={isHome || isPlus} />} />}
          <PlanCard {...planLayout('homePlus')} plan="homePlus" title="RiyaLog Home Plus" capacity={limits.homePlus === 10 ? copy.plusVehicles : String(limits.homePlus) + " vehicles"} price={plusPrice}
            status={isPlus ? t.currentLabel : plusOnSale ? undefined : copy.homePlusStatus} items={[copy.includesHome, copy.homePlusLimit]}
            action={billing.handles('homePlus') && <DodoCheckout plan="homePlus" period={period} billing={billing} />} />
        </View>

        {(!subscription || onTrial) && (homeOnSale || plusOnSale) && <View style={{ gap: space[1] }}>
          <AppText variant="caption" color="textMuted">{billingCopy.terms}</AppText>
          {billing.status?.test && <AppText variant="caption" color="textMuted">{billingCopy.test}</AppText>}
        </View>}

        {lite && <PrepaidCheckout active={isHome || isPlus} />}
        {showPlanPreview && <Card flat style={{ padding: space[4], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[4] }}>
          <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.input, backgroundColor: c.accentSoft }}>
            <Building2 size={28} color={c.accent} />
          </View>
          <View style={{ flex: 1, minWidth: 150, gap: space[1] }}>
            <AppText variant="title">RiyaLog Business</AppText>
            <AppText variant="small" color="textMuted">{copy.businessQuote}</AppText>
          </View>
          <View><BusinessRequest /></View>
        </Card>}
      </View>
    </Screen>
  );
}
