import { takeAuthIntent } from '@/utils/authIntent';
import { AmbientBackdrop } from '@/components/ui/AmbientBackdrop';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Eye, EyeOff, UserRound } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { loginSuccess } from '@/redux/slices/authSlice';
import { setLanguage } from '@/redux/slices/settingsSlice';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { size, space } from '@/design/tokens';
import { LANG_LABELS, Lang } from '@/i18n/translations';
import apiClient from '@/api/client';
import { validatePassword } from '@/utils/passwordPolicy';
import { setAuthToken } from '@/utils/secureStorage';
import { enterGuestMode } from '@/data/guestData';
import { errorMessage } from '@/data/useDataActions';
import { RootStackParamList } from '@/navigation/types';
import { BrandMark } from '@/components/shell/BrandMark';
import { VehicleIllustration } from '@/components/vehicle/VehicleIllustration';
import { AppText } from '@/components/ui/AppText';
import { Button, IconButton, LinkButton } from '@/components/ui/Button';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextField } from '@/components/ui/TextField';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Auth'>;
type Mode = 'signin' | 'signup';
const LANGS: Lang[] = ['en', 'si', 'ta'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleGlyph() {
  return (
    <AppText variant="bodyStrong" color="accent" accessibilityElementsHidden importantForAccessibility="no">
      G
    </AppText>
  );
}

export default function AuthScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();
  const t = useUi();
  const legacy = useTranslation();
  const { c } = useTheme();
  const { isDesktop, width } = useBreakpoint();
  const language = useAppSelector((s) => s.settings.language);
  const [mode, setMode] = useState<Mode>(() => takeAuthIntent() ?? 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const completeAuth = async (endpoint: string, payload: object) => {
    const { data } = await apiClient.post(endpoint, payload);
    await setAuthToken(data.token);
    // Account data is loaded by useAccountData once the user is set.
    dispatch(loginSuccess({ user: data.user, token: data.token }));
  };

  const { isReady: googleReady, isPlatformConfigured, promptGoogleSignIn } = useGoogleAuth({
    onIdToken: async (idToken) => {
      setError('');
      setGoogleLoading(true);
      try {
        await completeAuth('/auth/google', { idToken });
      } catch (e) {
        setError(errorMessage(e, t.authFailed));
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: (message) => setError(message),
  });

  const submit = async () => {
    const next: typeof fieldErrors = {};
    if (mode === 'signup' && !name.trim()) next.name = t.enterYourName;
    if (!EMAIL_RE.test(email.trim())) next.email = t.invalidEmail;
    if (!password) next.password = t.enterPassword;
    // Registration is checked against the rules the server enforces; sign-in is not,
    // since an existing password may predate the current rules.
    else if (mode === 'signup') {
      const policyError = validatePassword(password, legacy, email);
      if (policyError) next.password = policyError;
    }
    setFieldErrors(next);
    if (Object.keys(next).length) return;
    setError('');
    setLoading(true);
    try {
      if (mode === 'signin') await completeAuth('/auth/login', { email: email.trim(), password });
      else await completeAuth('/auth/register', { name: name.trim(), email: email.trim(), password });
    } catch (e) {
      setError(errorMessage(e, t.authFailed));
    } finally {
      setLoading(false);
    }
  };

  const heroCompact = width < 360;
  const form = (
    <View style={{ gap: space[1] }}>
      <AppText variant="h1" accessibilityRole="header">
        {t.welcomeTitle}
      </AppText>
      <AppText variant="body" color="textMuted" style={{ marginBottom: space[4] }}>
        {t.welcomeSub}
      </AppText>
      <SegmentedControl
        segments={[
          { value: 'signin', label: t.signIn },
          { value: 'signup', label: t.createAccountTab },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError('');
          setFieldErrors({});
        }}
        accessibilityLabel={t.welcomeTitle}
      />
      <View style={{ height: space[4] }} />
      {mode === 'signup' && (
        <TextField label={legacy.fullName} value={name} onChangeText={setName} autoComplete="name" textContentType="name" error={fieldErrors.name} maxLength={60} />
      )}
      <TextField
        label={t.emailAddress}
        value={email}
        onChangeText={setEmail}
        placeholder={t.emailPlaceholder}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        inputMode="email"
        autoComplete="email"
        textContentType="emailAddress"
        error={fieldErrors.email}
      />
      <View>
        <TextField
          label={legacy.password}
          value={password}
          onChangeText={setPassword}
          placeholder={mode === 'signup' ? t.passwordPlaceholder : undefined}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          textContentType={mode === 'signin' ? 'password' : 'newPassword'}
          onSubmitEditing={submit}
          error={fieldErrors.password}
          style={{ paddingRight: size.touch }}
        />
        <View style={{ position: 'absolute', right: space[1], top: 30 }}>
          <IconButton icon={showPassword ? EyeOff : Eye} label={legacy.password} onPress={() => setShowPassword((v) => !v)} />
        </View>
      </View>
      {!!error && (
        <AppText variant="small" color="dangerText" accessibilityLiveRegion="polite" style={{ marginBottom: space[3] }}>
          {error}
        </AppText>
      )}
      <Button label={mode === 'signin' ? t.signIn : t.createAccountTab} onPress={submit} loading={loading} fullWidth />
      {mode === 'signin' && (
        <View style={{ alignItems: 'center', marginTop: space[3] }}>
          <LinkButton label={legacy.forgotPassword} onPress={() => navigation.navigate('ForgotPassword')} />
        </View>
      )}
      <AppText variant="small" color="textMuted" align="center" style={{ marginVertical: space[4] }}>
        {t.continueWith}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !googleReady || !isPlatformConfigured, busy: googleLoading }}
        onPress={googleReady && isPlatformConfigured ? promptGoogleSignIn : undefined}
        style={({ pressed }) => ({
          minHeight: size.buttonLg,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: pressed ? c.surfacePressed : c.surface,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[2],
          opacity: googleReady && isPlatformConfigured ? 1 : 0.55,
        })}
      >
        <GoogleGlyph />
        <AppText variant="bodyStrong">{t.signInWithGoogle}</AppText>
      </Pressable>
      {!isPlatformConfigured && (
        <AppText variant="caption" color="textMuted" align="center" style={{ marginTop: space[2] }}>
          {t.googleUnavailable}
        </AppText>
      )}
      <Button label={t.tryWithoutAccount} icon={UserRound} variant="ghost" onPress={() => enterGuestMode(dispatch)} style={{ marginTop: space[3] }} fullWidth />
      <AppText variant="caption" color="textMuted" align="center">
        {t.guestHint}
      </AppText>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: space[2], marginTop: space[6] }} accessibilityRole="radiogroup">
        {LANGS.map((l, i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            {i > 0 && (
              <AppText variant="small" color="textSubtle">
                ·
              </AppText>
            )}
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: language === l }}
              onPress={() => dispatch(setLanguage(l))}
              hitSlop={10}
              style={{ minHeight: size.touch, justifyContent: 'center' }}
            >
              <AppText variant="small" color={language === l ? 'text' : 'textMuted'} weight={language === l ? 'semibold' : 'regular'}>
                {LANG_LABELS[l]}
              </AppText>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );

  const hero = (
    <HeroSurface style={isDesktop ? { flex: 1, justifyContent: 'space-between', padding: space[10] } : undefined}>
      <AppText variant={isDesktop ? 'display' : 'h1'} color="onHero" accessibilityRole="header">
        {t.heroLine1}
        {'\n'}
        {t.heroLine2}
      </AppText>
      <View style={{ alignItems: 'center', marginVertical: space[4] }}>
        <VehicleIllustration category="CAR" width={heroCompact ? 240 : isDesktop ? 460 : 280} />
      </View>
      <AppText variant="body" color="onHeroMuted">
        {t.heroCaption}
      </AppText>
    </HeroSurface>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <AmbientBackdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space[6] }} keyboardShouldPersistTaps="handled">
          {isDesktop ? (
            <View style={{ flex: 1, flexDirection: 'row', gap: space[10], maxWidth: 1200, width: '100%', alignSelf: 'center' }}>
              {hero}
              <View style={{ width: 440, justifyContent: 'center', gap: space[8] }}>
                <BrandMark />
                {form}
              </View>
            </View>
          ) : (
            <View style={{ maxWidth: size.formMaxWidth, width: '100%', alignSelf: 'center', gap: space[6] }}>
              <BrandMark />
              {hero}
              {form}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
