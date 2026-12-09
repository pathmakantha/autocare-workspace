import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import apiClient from '@/api/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { errorMessage } from '@/data/useDataActions';
import { RootStackParamList } from '@/navigation/types';
import { AuthLayout } from '@/components/shell/AuthLayout';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const t = useTranslation();
  const ui = useUi();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async () => {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(ui.invalidEmail);
      return;
    }
    setError('');
    setLoading(true);
    try {
      await apiClient.post('/auth/forgot-password', { email: trimmed });
      // The API answers the same way whether or not the address is registered.
      navigation.navigate('VerifyCode', { email: trimmed });
    } catch (e) {
      setError(errorMessage(e, ui.authFailed));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={t.forgotPasswordT} subtitle={t.forgotPasswordDesc}>
      <TextField
        label={ui.emailAddress}
        value={email}
        onChangeText={setEmail}
        placeholder={ui.emailPlaceholder}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        inputMode="email"
        autoComplete="email"
        onSubmitEditing={send}
        error={error || null}
      />
      <Button label={t.sendCode} onPress={send} loading={loading} fullWidth />
      <Button label={t.backToLogin} variant="ghost" onPress={() => navigation.goBack()} style={{ marginTop: space[3] }} fullWidth />
    </AuthLayout>
  );
}
