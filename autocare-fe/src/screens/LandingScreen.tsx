import React, { useEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, Bell, CarFront, Check, FileText, Fuel, Languages, QrCode, Wallet, Wrench } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setLanguage } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, space } from '@/design/tokens';
import { glass } from '@/design/glass';
import { LANG_LABELS, Lang } from '@/i18n/translations';
import { RootStackParamList } from '@/navigation/types';
import { hasAuthIntent, setAuthIntent, takeStartRedirect } from '@/utils/authIntent';
import { BrandMark } from '@/components/shell/BrandMark';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { IconTile } from '@/components/ui/IconTile';
import { AmbientBackdrop } from '@/components/ui/AmbientBackdrop';
import { Tone } from '@/components/ui/Badge';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { VehicleIllustration } from '@/components/vehicle/VehicleIllustration';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Landing'>;
const LANGS: Lang[] = ['en', 'si', 'ta'];
const MAX = 1120;

/**
 * The public page a visitor sees at the web address before signing in. Signed-in people
 * never see it: the navigator only mounts it when nobody is signed in.
 */
export default function LandingScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useUi();
  const { isMobile, isDesktop, width } = useBreakpoint();
  const language = useAppSelector((s) => s.settings.language);
  const onboarded = useAppSelector((s) => s.settings.onboarded);

  // Answering the country question rebuilds the signed-out screens with this page first
  // again; carry on to the sign-in screen the visitor was heading for.
  useEffect(() => {
    if (onboarded && hasAuthIntent()) navigation.navigate('Auth');
  }, [onboarded, navigation]);

  // Opened at an in-app link (such as the marketing site's prefilled add-vehicle form)
  // while signed out: go to sign-up; the link opens once the account is ready.
  useEffect(() => {
    const start = takeStartRedirect();
    if (start && !hasAuthIntent()) go(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (mode: 'signin' | 'signup') => {
    setAuthIntent(mode);
    // The country answer comes first for new visitors; it then opens the sign-in screen.
    if (onboarded) navigation.navigate('Auth');
    // The visitor has seen and could change the language here, so the country keeps it.
    else navigation.navigate('Country', { keepLanguage: true });
  };

  const pad = isMobile ? space[5] : space[8];
  const inner = { width: '100%' as const, maxWidth: MAX, alignSelf: 'center' as const, paddingHorizontal: pad };
  const cols = isDesktop ? 3 : width >= 640 ? 2 : 1;
  const heroSize = isDesktop ? 52 : isMobile ? 34 : 44;

  const features: { icon: LucideIcon; tone: Tone; title: string; body: string }[] = [
    { icon: Wrench, tone: 'info', title: t.landingF1Title, body: t.landingF1Body },
    { icon: Bell, tone: 'warning', title: t.landingF2Title, body: t.landingF2Body },
    { icon: FileText, tone: 'neutral', title: t.landingF3Title, body: t.landingF3Body },
    { icon: QrCode, tone: 'success', title: t.landingF4Title, body: t.landingF4Body },
    { icon: Wallet, tone: 'info', title: t.landingF5Title, body: t.landingF5Body },
    { icon: CarFront, tone: 'neutral', title: t.landingF6Title, body: t.landingF6Body },
  ];
  const steps = [t.landingStep1, t.landingStep2, t.landingStep3];

  const langPicker = (
    <View style={{ flexDirection: 'row', gap: space[1] }} accessibilityRole="radiogroup" accessibilityLabel={t.landingLangTitle}>
      {LANGS.map((l) => (
        <Pressable
          key={l}
          accessibilityRole="radio"
          accessibilityState={{ checked: language === l }}
          onPress={() => {
            dispatch(setLanguage(l));
          }}
          style={(s) => [
            { minHeight: 40, paddingHorizontal: space[3], justifyContent: 'center', borderRadius: radius.pill, backgroundColor: language === l ? c.accentSoft : 'transparent' },
            focusRing(s as InteractionState, c),
            webCursor(),
          ]}
        >
          <AppText variant="label" color={language === l ? 'accent' : 'textMuted'}>
            {LANG_LABELS[l]}
          </AppText>
        </Pressable>
      ))}
    </View>
  );

  // A still picture of the app's vehicle card, with two example notices around it.
  const previewW = isDesktop ? 460 : Math.min(width - pad * 2, 460);
  const preview = (
    <View style={{ width: previewW, alignSelf: 'center', paddingVertical: space[12] }} accessible accessibilityLabel={t.landingPreviewLabel}>
      <HeroSurface style={{ borderRadius: 28, padding: space[5] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <AppText variant="overline" color={c.onHeroMuted}>
              {t.primaryVehicle.toUpperCase()}
            </AppText>
            <AppText variant="h2" color={c.onHero}>
              Toyota Aqua
            </AppText>
          </View>
          <View style={{ backgroundColor: '#F7F8F4', borderRadius: 6, paddingHorizontal: space[2], paddingVertical: 2 }}>
            <AppText variant="label" color="#141B24" style={{ letterSpacing: 1.5 }}>
              CAB-1234
            </AppText>
          </View>
        </View>
        <View style={{ alignItems: 'center', marginVertical: space[3] }}>
          <VehicleIllustration category="CAR" bodyStyle="hatchback" width={previewW - space[5] * 2 - space[4]} />
        </View>
        <AppText variant="caption" color={c.onHeroMuted}>
          {t.currentMileage}
        </AppText>
        <AppText variant="metricLg" color={c.onHero}>
          84,150 <AppText variant="bodyStrong" color={c.onHeroMuted}>{t.km}</AppText>
        </AppText>
      </HeroSurface>
      <Notice icon={Bell} tone="warning" text={t.landingNotice1} style={{ position: 'absolute', top: space[2], right: isMobile ? -space[2] : -space[8] }} />
      <Notice icon={Check} tone="success" text={t.landingNotice2} style={{ position: 'absolute', bottom: space[2], left: isMobile ? -space[2] : -space[8] }} />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <AmbientBackdrop />
      <ScrollView contentContainerStyle={{ paddingBottom: space[8] }}>
        {/* Top bar */}
        <View style={[inner, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space[4], gap: space[3] }]}>
          <BrandMark />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            {!isMobile && langPicker}
            <Button label={t.signIn} variant="ghost" onPress={() => go('signin')} />
          </View>
        </View>

        {/* Hero */}
        <View style={[inner, { flexDirection: isDesktop ? 'row' : 'column', alignItems: 'center', gap: isDesktop ? space[10] : space[4], paddingTop: isDesktop ? space[10] : space[4] }]}>
          <View style={{ flex: isDesktop ? 1 : undefined, gap: space[5], width: '100%' }}>
            <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], paddingVertical: space[1], borderRadius: radius.pill, borderWidth: 1, ...glass(c) }}>
              <Fuel size={14} color={c.accent} />
              <AppText variant="caption" color="accent" weight="semibold">
                {t.landingKicker}
              </AppText>
            </View>
            <AppText variant="display" accessibilityRole="header" style={{ fontSize: heroSize, lineHeight: Math.round(heroSize * 1.22), letterSpacing: -1 }}>
              {t.landingTitle}
            </AppText>
            <AppText variant="body" color="textMuted" style={{ fontSize: isMobile ? 16 : 18, lineHeight: isMobile ? 24 : 28, maxWidth: 520 }}>
              {t.landingBody}
            </AppText>
            <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: space[3], marginTop: space[2] }}>
              <Button label={t.landingCta} icon={ArrowRight} size="lg" onPress={() => go('signup')} fullWidth={isMobile} />
              <Button label={t.landingHaveAccount} variant="secondary" size="lg" onPress={() => go('signin')} fullWidth={isMobile} />
            </View>
            {isMobile && <View style={{ alignItems: 'center' }}>{langPicker}</View>}
          </View>
          <View style={{ flex: isDesktop ? 1 : undefined, alignItems: 'center' }}>{preview}</View>
        </View>

        {/* Features */}
        <View style={[inner, { marginTop: space[16], gap: space[6] }]}>
          <View style={{ gap: space[2], maxWidth: 640 }}>
            <AppText variant="h1" accessibilityRole="header">
              {t.landingFeaturesTitle}
            </AppText>
            <AppText variant="body" color="textMuted">
              {t.landingFeaturesBody}
            </AppText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space[2] }}>
            {features.map((f) => (
              <View key={f.title} style={{ width: `${100 / cols}%`, padding: space[2] }}>
                <View style={{ flex: 1, borderRadius: radius.lg, borderWidth: 1, padding: space[5], gap: space[3], ...glass(c) }}>
                  <IconTile icon={f.icon} tone={f.tone} />
                  <AppText variant="title">{f.title}</AppText>
                  <AppText variant="small" color="textMuted">
                    {f.body}
                  </AppText>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Steps */}
        <View style={[inner, { marginTop: space[10], gap: space[6] }]}>
          <AppText variant="h1" accessibilityRole="header">
            {t.landingStepsTitle}
          </AppText>
          <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: space[4] }}>
            {steps.map((s, i) => (
              <View key={s} style={{ flex: isDesktop ? 1 : undefined, flexDirection: 'row', alignItems: 'center', gap: space[4] }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <AppText variant="h2" color="#FFFFFF">
                    {i + 1}
                  </AppText>
                </View>
                <AppText variant="bodyStrong" style={{ flex: 1 }}>
                  {s}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        {/* Closing call to action */}
        <View style={[inner, { marginTop: space[10] }]}>
          <HeroSurface style={{ borderRadius: 28, padding: isMobile ? space[6] : space[10], gap: space[4], alignItems: isDesktop ? 'flex-start' : 'stretch' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <Languages size={18} color={c.onHeroMuted} />
              <AppText variant="label" color={c.onHeroMuted}>
                {t.landingLangTitle}
              </AppText>
            </View>
            <AppText variant="h1" color={c.onHero} accessibilityRole="header" style={{ maxWidth: 640 }}>
              {t.landingFinalTitle}
            </AppText>
            <AppText variant="body" color={c.onHeroMuted} style={{ maxWidth: 560 }}>
              {t.landingFinalBody}
            </AppText>
            <View>
              <Button label={t.landingCta} icon={ArrowRight} size="lg" onPress={() => go('signup')} fullWidth={isMobile} />
            </View>
          </HeroSurface>
        </View>

        <View style={[inner, { marginTop: space[8], flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: space[3] }]}>
          <BrandMark compact />
          <AppText variant="caption" color="textSubtle">
            © {new Date().getFullYear()} AutoCare
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Notice({ icon, tone, text, style }: { icon: LucideIcon; tone: Tone; text: string; style?: object }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[2], paddingLeft: space[2], paddingRight: space[4], borderRadius: radius.pill, borderWidth: 1, ...glass(c, 'strong'), shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
        style,
      ]}
    >
      <IconTile icon={icon} tone={tone} />
      <AppText variant="label" numberOfLines={1}>
        {text}
      </AppText>
    </View>
  );
}
