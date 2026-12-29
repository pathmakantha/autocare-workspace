import { Image, Pressable, View, type ViewStyle } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { focusRing, webCursor, type InteractionState } from '@/components/ui/interaction';
import { MODEL_ART } from '@/components/vehicle/vehicleModelArt';
import { radius, size, space } from '@/design/tokens';
import type { BillingPeriod, PaidPlan } from '@/hooks/useDodoBilling';
import { useTheme } from '@/hooks/useTheme';
import { useBillingCopy } from '@/i18n/billing';

/** Left to right, front to back. The website's plan cards show the same vehicles. */
const ART: Record<'free' | PaidPlan, { model: string; width: number }[]> = {
  free: [{ model: 'toyota:aqua', width: 168 }],
  home: [{ model: 'suzuki:swift', width: 156 }, { model: 'honda:vezel', width: 132 }],
  homePlus: [{ model: 'honda:civic', width: 106 }, { model: 'honda:vezel', width: 106 }, { model: 'toyota:hiace', width: 118 }],
};

/** Decorative: the vehicle limit is always written next to it. */
export function PlanArt({ plan, scale = 1 }: { plan: 'free' | PaidPlan; scale?: number }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ height: 100 * scale, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }}>
      {ART[plan].map(({ model, width }, index) => (
        <Image key={model} source={MODEL_ART[model]} resizeMode="contain" accessible={false}
          style={{ width: width * scale, height: width * 0.6 * scale, marginLeft: index ? -26 * scale : 0, zIndex: -index }} />
      ))}
    </View>
  );
}

/** Monthly or yearly, with the saving written beside it. */
export function BillingSwitch({ value, onChange }: { value: BillingPeriod; onChange: (period: BillingPeriod) => void }) {
  const { c } = useTheme();
  const copy = useBillingCopy();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space[3] }}>
      <View role="radiogroup" accessibilityLabel={copy.billingPeriod}
        style={{ flexDirection: 'row', borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surface }}>
        {(['month', 'year'] as const).map((period) => {
          const selected = period === value;
          return (
            <Pressable key={period} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected}
              onPress={() => onChange(period)}
              style={(state) => [
                { minHeight: size.touch, minWidth: 116, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[4], borderRadius: radius.pill,
                  backgroundColor: selected ? c.primary : (state as InteractionState).hovered ? c.surfaceAlt : 'transparent' } as ViewStyle,
                focusRing(state as InteractionState, c),
                webCursor(),
              ]}>
              <AppText variant="label" color={selected ? 'onPrimary' : 'text'}>{period === 'year' ? copy.yearly : copy.monthly}</AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="label" color="accent">{copy.monthsFree}</AppText>
    </View>
  );
}
