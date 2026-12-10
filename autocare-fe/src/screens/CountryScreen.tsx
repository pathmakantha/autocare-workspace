import { AmbientBackdrop } from '@/components/ui/AmbientBackdrop';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '@/navigation/types';
import { Check } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { applyCountry, Region } from '@/redux/slices/settingsSlice';
import { REGION_ORDER, REGIONS } from '@/utils/regions';
import { CURRENCIES } from '@/utils/currency';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { radius, size, space } from '@/design/tokens';
import { BrandMark } from '@/components/shell/BrandMark';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';

/**
 * First-run country picker. It decides the emergency numbers, the currency and units,
 * and which country-specific features (Sri Lanka's fuel pass, national insurance
 * verification) appear at all, so it is asked before anything else. It can be changed
 * later from Profile.
 */
export default function CountryScreen() {
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useTranslation();
  const keepLanguage = useRoute<RouteProp<RootStackParamList, 'Country'>>().params?.keepLanguage;
  const currentRegion = useAppSelector((s) => s.settings.region);
  const [selected, setSelected] = useState<Region>(currentRegion);

  const handleContinue = () => {
    const info = REGIONS[selected];
    dispatch(
      applyCountry({
        region: selected,
        currency: info.currency,
        distanceUnit: info.distanceUnit,
        // Only set on first run, and not when a language was already picked on the welcome screen.
        language: keepLanguage ? undefined : info.defaultLanguage,
      })
    );
  };

  const featureSummary = (region: Region) => {
    const { features } = REGIONS[region];
    return [features.fuelPass ? t.fuelPass : null, features.insuranceVerification ? t.insuranceCard : null].filter(Boolean).join(' · ');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <AmbientBackdrop />
      <ScrollView contentContainerStyle={{ padding: space[6] }}>
        <View style={{ maxWidth: 520, width: '100%', alignSelf: 'center', gap: space[6] }}>
          <BrandMark />
          <View style={{ marginTop: space[6], gap: space[2] }}>
            <AppText variant="h1" accessibilityRole="header">
              {t.selectCountry}
            </AppText>
            <AppText variant="body" color="textMuted">
              {t.selectCountryDesc}
            </AppText>
          </View>
          <View style={{ gap: space[3] }} accessibilityRole="radiogroup">
            {REGION_ORDER.map((code) => {
              const info = REGIONS[code];
              const active = selected === code;
              const features = featureSummary(code);
              const name = code === 'OTHER' ? t.countryOther : info.label;
              return (
                <Pressable
                  key={code}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={name}
                  onPress={() => setSelected(code)}
                  style={(s) => {
                    const st = s as InteractionState;
                    return [
                      {
                        minHeight: size.touch + space[6],
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space[4],
                        padding: space[4],
                        borderRadius: radius.card,
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? c.accent : c.border,
                        backgroundColor: active ? c.accentSoft : st.hovered || st.pressed ? c.surfacePressed : c.surface,
                      },
                      focusRing(st, c),
                      webCursor(),
                    ];
                  }}
                >
                  <AppText variant="h2" importantForAccessibility="no">
                    {info.flag}
                  </AppText>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText variant="bodyStrong">{name}</AppText>
                    <AppText variant="small" color="textMuted">
                      {[`${CURRENCIES[info.currency].code} · ${info.distanceUnit}`, features].filter(Boolean).join(' · ')}
                    </AppText>
                  </View>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: active ? c.accent : c.borderStrong,
                      backgroundColor: active ? c.accent : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {active && <Check size={14} color={c.onPrimary} strokeWidth={3} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Button label={t.continueBtn} onPress={handleContinue} fullWidth />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
