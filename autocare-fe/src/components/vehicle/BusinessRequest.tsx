import { useState } from 'react';
import { Linking } from 'react-native';
import apiClient from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/data/useDataActions';
import { useUi } from '@/hooks/useUi';
import { useBillingCopy } from '@/i18n/billing';
import { useAppSelector } from '@/redux/hooks';
import { validPhone } from '@/utils/phone';

/** "Request a price" for RiyaLog Business. The API emails the request to support. */
export function BusinessRequest() {
  const copy = useBillingCopy();
  const ui = useUi();
  const toast = useToast();
  const { user, isGuest } = useAppSelector((s) => s.auth);
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [vehicles, setVehicles] = useState('');
  const [message, setMessage] = useState('');
  const [checked, setChecked] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const phoneOk = validPhone(phone);
  const vehiclesOk = /^[1-9]\d{0,4}$/.test(vehicles);

  const show = () => {
    // Without an account there is no address to answer, so their own mail app sends it.
    if (isGuest) return void Linking.openURL(`mailto:support@riyalog.com?subject=${encodeURIComponent('RiyaLog Business')}`);
    setPhone(user?.phone ?? '');
    setChecked(false);
    setError('');
    setOpen(true);
  };
  const send = async () => {
    setChecked(true);
    if (!phoneOk || !vehiclesOk) return;
    setSending(true);
    setError('');
    try {
      await apiClient.post('/billing/business-request', { phone: phone.trim(), vehicles: Number(vehicles), message: message.trim() }, { timeout: 20_000 });
      setOpen(false);
      setVehicles('');
      setMessage('');
      toast(copy.requestSent);
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Button label={copy.requestPrice} size="md" variant="secondary" onPress={show} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="RiyaLog Business" subtitle={copy.requestBody}
        footer={<Button label={copy.requestSend} loading={sending} onPress={send} />}>
        <TextField label={copy.email} value={user?.email ?? ''} editable={false} />
        <TextField label={copy.phone} value={phone} onChangeText={setPhone} error={checked && !phoneOk ? copy.phoneInvalid : null}
          keyboardType="phone-pad" inputMode="tel" autoComplete="tel" placeholder="+94 77 123 4567" maxLength={20} />
        <TextField label={copy.vehicleCount} value={vehicles} onChangeText={(value) => setVehicles(value.replace(/\D/g, ''))}
          error={checked && !vehiclesOk ? copy.vehicleCountInvalid : null} keyboardType="number-pad" inputMode="numeric" maxLength={5} />
        <TextField label={copy.requestMessage} optionalLabel={copy.optional} value={message} onChangeText={setMessage} multiline maxLength={1000} />
        {error ? <AppText color="dangerText" accessibilityRole="alert">{error}</AppText> : null}
      </Sheet>
    </>
  );
}
