import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { radius, space } from '@/design/tokens';
import type { PlanOffer } from '@/hooks/useDodoBilling';
import { usePriceLabel } from '@/hooks/usePlanPrices';
import { useTheme } from '@/hooks/useTheme';
import { useBillingCopy } from '@/i18n/billing';
import { planPresentation } from '@/domain/planPresentation';

/** Presentation only: the provider's real offers remain the checkout source of truth. */
export function PlanPriceSummary({ currency, offers }: { currency: string; offers: PlanOffer[] }) {
  const { c } = useTheme();
  const copy = useBillingCopy();
  const label = usePriceLabel();
  const { monthly, annual, primary, annualSavings, savesTwoMonths } = planPresentation(offers);
  if (!primary) return null;
  const digits = currency === 'LKR' ? 0 : 2;
  const amount = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(primary.amount);

  return (
    <View style={{ gap: space[3] }} testID="plan-price-summary">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: space[1] }}>
        <AppText variant="h1" tabular>{currency} {amount}</AppText>
        <AppText variant="small" color="textMuted">{primary.period === 'year' ? copy.perYear : copy.perMonth}</AppText>
      </View>
      {monthly && annual && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderRadius: radius.input,
          backgroundColor: annualSavings > 0 ? c.successSoft : c.surfaceAlt }}>
          {annualSavings > 0 && <Check size={18} color={c.successText} style={{ marginTop: 2 }} />}
          <View style={{ flex: 1, gap: space[1] }}>
            <AppText variant="bodyStrong" color={annualSavings > 0 ? 'successText' : 'text'}>{label(currency, annual.amount, 'year')}</AppText>
            {savesTwoMonths && <AppText variant="small" color="successText">{copy.annualOffer}</AppText>}
          </View>
        </View>
      )}
    </View>
  );
}
