import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Save } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateProfile, updateProfileLocal } from '@/redux/slices/authSlice';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { errorMessage } from '@/data/useDataActions';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormCard } from '@/components/ui/FormCard';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';

export default function EditProfileScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const t = useTranslation();
  const ui = useUi();
  const toast = useToast();
  const { isMobile } = useBreakpoint();
  const user = useAppSelector((s) => s.auth.user);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setPhone(user?.phone || '');
  }, [user]);

  const save = async () => {
    if (!name.trim()) {
      setError(t.fillRequired);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (isGuest) dispatch(updateProfileLocal({ id: user?.id || 'guest', name: name.trim(), email, phone }));
      // Email is deliberately not sent: the server only changes it through a verified
      // round trip to the new address, never on a bare session token.
      else await dispatch(updateProfile({ name: name.trim(), phone })).unwrap();
      toast(t.savedMsg);
      navigation.goBack();
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setSaving(false);
    }
  };

  const saveButton = <Button label={t.saveChanges} icon={Save} onPress={save} loading={saving} fullWidth />;
  return (
    <Screen back narrow title={t.editProfile} crumbs={[ui.profileTitle, t.editProfile]} footer={isMobile ? saveButton : undefined}>
      <FormCard>
        <TextField label={t.name} value={name} onChangeText={setName} placeholder={t.enterName} autoComplete="name" error={error} maxLength={60} />
        <TextField
          label={t.email}
          value={email}
          onChangeText={setEmail}
          editable={isGuest}
          hint={isGuest ? undefined : t.emailLocked}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextField label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" inputMode="tel" autoComplete="tel" placeholder="+94 77 123 4567" maxLength={20} />
      </FormCard>
      {!isMobile && <View style={{ marginTop: space[6], alignSelf: 'flex-end', minWidth: 220 }}>{saveButton}</View>}
      <AppText variant="caption" color="textMuted" style={{ marginTop: space[4] }}>
        {isGuest ? ui.guestHint : ''}
      </AppText>
    </Screen>
  );
}
