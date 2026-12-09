import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import apiClient from '@/api/client';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { size, space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { errorMessage } from '@/data/useDataActions';
import { RootStackParamList } from '@/navigation/types';
import { BrandMark } from '@/components/shell/BrandMark';
import { AppText } from '@/components/ui/AppText';
import { Button, LinkButton } from '@/components/ui/Button';
import { OtpInput } from '@/components/ui/OtpInput';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList, 'VerifyCode'>;
type R = RouteProp<RootStackParamList, 'VerifyCode'>;

// Matches the backend's resend throttle, so the link isn't offered while the API
// would silently ignore the request anyway.
const RESEND_COOLDOWN_SECONDS = 60;

/** Password-reset code entry (the email OTP), in the OTP design. */
export default function VerifyCodeScreen() {
  const navigation = useNavigation<Nav>();
  const { email } = useRoute<R>().params;
  const t = useUi();
  const { c } = useTheme();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const verify = async () => {
    if (code.length !== 6) {
      setError(t.verifyCodeSub.replace('{email}', email));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/verify-reset-code', { email, code });
      navigation.navigate('ResetPassword', { email, resetToken: data.resetToken });
    } catch (e) {
      setError(errorMessage(e, t.authFailed));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError('');
    setCooldown(RESEND_COOLDOWN_SECONDS);
    try {
      await apiClient.post('/auth/forgot-password', { email });
    } catch {
      // Same generic behaviour as the first request — nothing useful to surface.
    }
    toast(t.codeSent);
  };

  const mm = String(Math.floor(cooldown / 60)).padStart(2, '0');
  const ss = String(cooldown % 60).padStart(2, '0');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={{ padding: space[6] }} keyboardShouldPersistTaps="handled">
        <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center', gap: space[6] }}>
          <BrandMark />
          <View style={{ marginTop: space[8], gap: space[2] }}>
            <AppText variant="h1" accessibilityRole="header">
              {t.verifyCodeTitle}
            </AppText>
            <AppText variant="body" color="textMuted">
              {fmt(t.verifyCodeSub, { email })}
            </AppText>
          </View>
          <OtpInput value={code} onChange={setCode} label={t.verifyCodeTitle} error={!!error} />
          {!!error && (
            <AppText variant="small" color="dangerText" accessibilityLiveRegion="polite">
              {error}
            </AppText>
          )}
          <Button label={t.verifyContinue} onPress={verify} loading={loading} disabled={code.length !== 6} fullWidth />
          <View style={{ alignItems: 'center', minHeight: size.touch, justifyContent: 'center' }}>
            {cooldown > 0 ? (
              <AppText variant="small" color="textMuted" accessibilityLiveRegion="none">
                {fmt(t.resendIn, { time: `${mm}:${ss}` })}
              </AppText>
            ) : (
              <LinkButton label={t.resendNow} onPress={resend} />
            )}
          </View>
          <Button label={t.changeEmail} variant="secondary" onPress={() => navigation.goBack()} fullWidth />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
