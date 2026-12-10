import React, { useState } from 'react';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import apiClient from '@/api/client';
import { useAppDispatch } from '@/redux/hooks';
import { loginSuccess } from '@/redux/slices/authSlice';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { validatePassword } from '@/utils/passwordPolicy';
import { setAuthToken } from '@/utils/secureStorage';
import { errorMessage } from '@/data/useDataActions';
import { RootStackParamList } from '@/navigation/types';
import { AuthLayout } from '@/components/shell/AuthLayout';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ResetPassword'>;

export default function ResetPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const { resetToken } = useRoute<RouteProp<RootStackParamList, 'ResetPassword'>>().params;
  const dispatch = useAppDispatch();
  const t = useTranslation();
  const ui = useUi();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const reset = async () => {
    const policyError = validatePassword(password, t);
    if (policyError) return setErrors({ password: policyError });
    if (password !== confirm) return setErrors({ confirm: t.passwordsDontMatch });
    setErrors({});
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/reset-password', { resetToken, password });
      // The API hands back a fresh session, so a successful reset signs them straight in.
      await setAuthToken(data.token);
      dispatch(loginSuccess({ user: data.user, token: data.token }));
    } catch (e) {
      setErrors({ form: errorMessage(e, ui.authFailed) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={t.newPasswordT} subtitle={t.newPasswordDesc}>
      <TextField label={t.newPassword} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder={ui.passwordPlaceholder} error={errors.password} />
      <TextField label={t.confirmPassword} value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" onSubmitEditing={reset} error={errors.confirm ?? errors.form} />
      <Button label={t.updatePassword} onPress={reset} loading={loading} fullWidth />
      <Button label={t.backToLogin} variant="ghost" onPress={() => navigation.navigate('Auth')} style={{ marginTop: space[3] }} fullWidth />
    </AuthLayout>
  );
}
