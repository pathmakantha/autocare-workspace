import { AmbientBackdrop } from '@/components/ui/AmbientBackdrop';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, Gauge, Wallet } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setLanguage } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, space } from '@/design/tokens';
import { LANG_LABELS, Lang } from '@/i18n/translations';
import { RootStackParamList } from '@/navigation/types';
import { BrandMark } from '@/components/shell/BrandMark';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { IconTile } from '@/components/ui/IconTile';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { VehicleIllustration } from '@/components/vehicle/VehicleIllustration';
import { hasAuthIntent, startLang } from '@/utils/authIntent';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Welcome'>;
const LANGS: Lang[] = ['en', 'si', 'ta'];

/** First-run introduction, shown once before the country question. */
export default function WelcomeScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useUi();
  const { isMobile, width } = useBreakpoint();
  const language = useAppSelector((s) => s.settings.language);
  const [picked, setPicked] = useState(false);

  // Coming from the website's sign-up or sign-in button: the visitor has already seen what
  // AutoCare does and picked a language there, so go straight to the country question.
  useEffect(() => {
    if (!hasAuthIntent()) return;
    const lang = startLang();
    if (lang) dispatch(setLanguage(lang));
    navigation.replace('Country', { keepLanguage: !!lang });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const features = [
    { icon: Gauge, text: t.welcomeFeature1 },
    { icon: Bell, text: t.welcomeFeature2 },
    { icon: Wallet, text: t.welcomeFeature3 },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <AmbientBackdrop />
      <ScrollView contentContainerStyle={{ padding: space[6], flexGrow: 1 }}>
        <View style={{ maxWidth: 520, width: '100%', alignSelf: 'center', gap: space[6], flexGrow: 1 }}>
          <BrandMark />
          <HeroSurface style={{ borderRadius: radius.lg, paddingVertical: space[6], alignItems: 'center' }}>
            {/* A positioned wrapper keeps the drawing above the hero's absolutely placed gradient on web. */}
            <View>
              <VehicleIllustration category="CAR" width={Math.min(isMobile ? width - space[6] * 2 - space[8] : 420, 420)} />
            </View>
          </HeroSurface>
          <View style={{ gap: space[2] }}>
            <AppText variant="h1" accessibilityRole="header">
              {t.onboardTitle}
            </AppText>
            <AppText variant="body" color="textMuted">
              {t.onboardBody}
            </AppText>
          </View>
          <View style={{ gap: space[4] }}>
            {features.map((f) => (
              <View key={f.text} style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                <IconTile icon={f.icon} />
                <AppText variant="bodyStrong" style={{ flex: 1 }}>
                  {f.text}
                </AppText>
              </View>
            ))}
          </View>
          <View style={{ flexGrow: 1 }} />
          <Button label={t.getStarted} size="lg" onPress={() => navigation.navigate('Country', { keepLanguage: picked })} fullWidth />
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space[2] }} accessibilityRole="radiogroup">
            {LANGS.map((l) => (
              <Pressable
                key={l}
                accessibilityRole="radio"
                accessibilityState={{ checked: language === l }}
                onPress={() => {
                  dispatch(setLanguage(l));
                  setPicked(true);
                }}
                style={(s) => [{ minHeight: 44, paddingHorizontal: space[3], justifyContent: 'center', borderRadius: radius.sm }, focusRing(s as InteractionState, c), webCursor()]}
              >
                <AppText variant="label" color={language === l ? 'accent' : 'textMuted'}>
                  {LANG_LABELS[l]}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
