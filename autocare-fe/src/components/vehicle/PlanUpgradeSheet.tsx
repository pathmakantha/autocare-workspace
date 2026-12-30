import { useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { brand, radius, space } from '@/design/tokens';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { formatPrice, planOffer, usePlanPrices, yearlySaving } from '@/hooks/usePlanPrices';
import type { BillingPeriod, PaidPlan } from '@/hooks/useDodoBilling';
import { useBillingCopy } from '@/i18n/billing';
import { OnDarkPanel, useTheme } from '@/hooks/useTheme';
import { BillingSwitch, PlanArt } from '@/components/vehicle/PlanVisuals';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { AppText } from '@/components/ui/AppText';

export type UpgradeReason = 'vehicle-limit' | 'locked-vehicle' | 'sharing';

export function PlanUpgradeSheet({ reason, atProLimit = false, onClose }: {
  reason: UpgradeReason | null;
  atProLimit?: boolean;
  onClose: () => void;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = usePlanCopy();
  const prices = usePlanPrices(reason !== null);
  const billingCopy = useBillingCopy();
  const [period, setPeriod] = useState<BillingPeriod>('month');
  const { c } = useTheme();
  const title = reason === 'locked-vehicle' ? copy.locked : copy.upgrade;
  const message = reason === 'locked-vehicle' ? copy.lockedBody :
    reason === 'sharing' ? copy.sharingUpgrade : atProLimit ? copy.proLimit : copy.limitUpgrade;
  const price = (plan: PaidPlan) => {
    const offer = planOffer(prices, plan, period);
    return prices && offer && { amount: formatPrice(prices.currency, offer.amount), period: offer.period === 'year' ? billingCopy.year : billingCopy.month };
  };
  const rows = [
    { plan: 'free' as const, name: copy.upgradeFree, capacity: copy.freeVehicles, price: undefined },
    { plan: 'home' as const, name: copy.pro, capacity: copy.homeVehicles, featured: true, price: price('home') },
    { plan: 'homePlus' as const, name: 'RiyaLog Home Plus', capacity: copy.plusVehicles, price: price('homePlus') },
  ];

  return (
    <Sheet visible={reason !== null} onClose={onClose} title={title} subtitle={message}
      width={440} compact footer={<Button label={copy.plans} onPress={() => {
        onClose();
        navigation.navigate('Subscription');
      }} />}>
      <View style={{ gap: space[3] }}>
        {yearlySaving(prices, 'home') > 0 && <BillingSwitch value={period} onChange={setPeriod} />}
        <View style={{ gap: space[2] }}>
          {rows.map(({ plan, name, capacity, featured, price: cost }) => (
            <OnDarkPanel.Provider key={plan} value={!!featured}>
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[3], paddingVertical: space[2],
                borderRadius: radius.input, borderWidth: featured ? 2 : 1,
                borderColor: featured ? c.accent : c.border, backgroundColor: featured ? brand.deepNavy : c.surface,
              }}>
                <View style={{ width: 84, alignItems: 'center' }}><PlanArt plan={plan} scale={plan === 'free' ? 0.44 : 0.3} /></View>
                <View style={{ flex: 1 }}>
                  <AppText variant="label">{name}</AppText>
                  <AppText variant="caption" color="textMuted">{capacity}</AppText>
                </View>
                {cost ? <View style={{ alignItems: 'flex-end' }}>
                  <AppText variant="label" tabular>{cost.amount}</AppText>
                  <AppText variant="caption" color="textMuted">/ {cost.period}</AppText>
                </View> : null}
              </View>
            </OnDarkPanel.Provider>
          ))}
        </View>
      </View>
    </Sheet>
  );
}
