import React, { useState } from 'react';
import apiClient from '@/api/client';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { logout, passwordSetComplete } from '@/redux/slices/authSlice';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { validatePassword } from '@/utils/passwordPolicy';
import { clearAuthToken } from '@/utils/secureStorage';
import { errorMessage } from '@/data/useDataActions';
import { AuthLayout } from '@/components/shell/AuthLayout';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';

/** Shown once after a Google sign-up so the account also has a password. */
export default function SetPasswordScreen() {
  const dispatch = useAppDispatch();
  const t = useTranslation();
  const ui = useUi();
  const email = useAppSelector((s) => s.auth.user?.email);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const save = async () => {
    const policyError = validatePassword(password, t, email ?? undefined);
    if (policyError) return setErrors({ password: policyError });
    if (password !== confirm) return setErrors({ confirm: t.passwordsDontMatch });
    setErrors({});
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/set-password', { password });
      dispatch(passwordSetComplete(data.user));
    } catch (e) {
      setErrors({ form: errorMessage(e, ui.authFailed) });
    } finally {
      setLoading(false);
    }
  };

  // The step is mandatory, but never a trap: signing out is always available.
  const signOut = async () => {
    await clearAuthToken();
    dispatch(logout());
  };

  return (
    <AuthLayout title={t.setPasswordT} subtitle={[t.setPasswordDesc, email].filter(Boolean).join(' ')}>
      <TextField label={t.newPassword} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" placeholder={ui.passwordPlaceholder} error={errors.password} />
      <TextField label={t.confirmPassword} value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" onSubmitEditing={save} error={errors.confirm ?? errors.form} />
      <Button label={t.createPassword} onPress={save} loading={loading} fullWidth />
      <Button label={t.logout} variant="ghost" onPress={signOut} style={{ marginTop: space[3] }} fullWidth />
    </AuthLayout>
  );
}
