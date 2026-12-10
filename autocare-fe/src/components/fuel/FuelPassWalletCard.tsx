import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Camera, ImageUp, QrCode as QrIcon, RefreshCw, Trash2, Wallet } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { removeFuelPassQr, setFuelPassQr } from '@/redux/slices/fuelSlice';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { fmt } from '@/i18n/ui';
import { formatDate } from '@/utils/format';
import { decodeQrFromImage } from '@/utils/qrDecode';
import { addToAppleWallet, addToGoogleWallet, canAddToAppleWallet, fetchWalletStatus, WalletStatus } from '@/api/wallet';
import { radius, space } from '@/design/tokens';
import { Vehicle } from '@/types/vehicle';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { QrCode } from './QrCode';

type Source = 'library' | 'camera';

const isIos = () => {
  if (Platform.OS === 'ios') return true;
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
};

/**
 * "Fuel Pass to Wallet": the user imports the QR from their official National Fuel Pass
 * (screenshot or camera photo), it is decoded on the device, and the same QR is shown
 * here and can be added to Apple Wallet or Google Wallet. Nothing here ever makes up a
 * QR: the only QR content AutoCare handles is what was decoded from the user's image.
 */
export function FuelPassWalletCard({ vehicle, quotaLabel }: { vehicle: Vehicle; quotaLabel: string | null }) {
  const dispatch = useAppDispatch();
  const ui = useUi();
  const { c } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const saved = useAppSelector((s) => s.fuel.passes[vehicle.id]);

  const [reading, setReading] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [status, setStatus] = useState<WalletStatus | null>(null);
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);

  useEffect(() => {
    let live = true;
    fetchWalletStatus()
      .then((s) => live && setStatus(s))
      .catch(() => live && setStatus(null)); // unknown: let the buttons try and report the error
    return () => {
      live = false;
    };
  }, []);

  const importFrom = async (source: Source) => {
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      toast(ui.walletPermission, 'error');
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 1, base64: false };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const uri = result.canceled ? null : result.assets?.[0]?.uri;
    if (!uri) return;
    setReading(true);
    try {
      const text = await decodeQrFromImage(uri);
      if (!text) toast(ui.walletNoQr, 'error');
      else setPending(text);
    } catch {
      toast(ui.walletReadFailed, 'error');
    } finally {
      setReading(false);
    }
  };

  const savePending = () => {
    if (!pending) return;
    dispatch(setFuelPassQr({ vehicleId: vehicle.id, qr: pending, importedAt: new Date().toISOString() }));
    setPending(null);
    toast(ui.walletSaved);
  };

  const remove = async () => {
    const ok = await confirm({ title: ui.walletRemoveTitle, body: ui.walletRemoveBody, confirmLabel: ui.walletRemove, destructive: true });
    if (ok) dispatch(removeFuelPassQr(vehicle.id));
  };

  const details = saved
    ? {
        qr: saved.qr,
        registrationNumber: vehicle.registrationNumber,
        vehicleName: [vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(' ') || null,
        quota: quotaLabel,
      }
    : null;

  const onApple = () => {
    if (!details) return;
    if (status && !status.apple) return toast(ui.walletNotReady, 'error');
    try {
      setBusy('apple');
      addToAppleWallet(details);
    } catch {
      toast(ui.walletAppleWebOnly, 'error');
    } finally {
      // The pass arrives as a page navigation; there is no promise to wait on.
      setTimeout(() => setBusy(null), 2500);
    }
  };

  const onGoogle = async () => {
    if (!details) return;
    if (status && !status.google) return toast(ui.walletNotReady, 'error');
    setBusy('google');
    try {
      await addToGoogleWallet(details);
    } catch (err) {
      const code = (err as { response?: { status?: number } })?.response?.status;
      toast(code === 503 ? ui.walletNotReady : ui.walletFailed, 'error');
    } finally {
      setBusy(null);
    }
  };

  const walletsOff = status !== null && !status.apple && !status.google;
  const appleButton = canAddToAppleWallet ? (
    <Button key="apple" label={ui.walletAddApple} icon={Wallet} onPress={onApple} loading={busy === 'apple'} disabled={status !== null && !status.apple} style={{ flex: 1, minWidth: 200 }} />
  ) : null;
  const googleButton = (
    <Button
      key="google"
      label={ui.walletAddGoogle}
      icon={Wallet}
      variant={isIos() ? 'secondary' : 'primary'}
      onPress={onGoogle}
      loading={busy === 'google'}
      disabled={status !== null && !status.google}
      style={{ flex: 1, minWidth: 200 }}
    />
  );

  return (
    <Card style={{ marginBottom: space[5] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Wallet size={20} color={c.accent} />
        <AppText variant="title">{ui.walletTitle}</AppText>
      </View>

      {!saved ? (
        <>
          <AppText variant="small" color="textMuted" style={{ marginTop: space[2] }}>
            {ui.walletIntro}
          </AppText>
          {reading ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], marginTop: space[4] }}>
              <ActivityIndicator color={c.accent} />
              <AppText variant="small">{ui.walletReading}</AppText>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3], marginTop: space[4] }}>
              <Button label={ui.walletUpload} icon={ImageUp} onPress={() => importFrom('library')} style={{ flex: 1, minWidth: 180 }} />
              <Button label={ui.walletScan} icon={Camera} variant="secondary" onPress={() => importFrom('camera')} style={{ flex: 1, minWidth: 180 }} />
            </View>
          )}
        </>
      ) : (
        <>
          <AppText variant="small" color="textMuted" style={{ marginTop: space[2] }}>
            {ui.walletShowAtPump}
          </AppText>
          <View style={{ alignItems: 'center', marginTop: space[4] }}>
            <View style={{ padding: space[3], borderRadius: radius.input, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: c.border }}>
              <QrCode value={saved.qr} size={220} />
            </View>
            <AppText variant="bodyStrong" style={{ marginTop: space[3] }}>
              {vehicle.registrationNumber}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {fmt(ui.walletImported, { date: formatDate(saved.importedAt, ui, { year: true }) })}
            </AppText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3], marginTop: space[5] }}>
            {isIos() ? [appleButton, googleButton] : [googleButton, appleButton]}
          </View>
          {walletsOff && (
            <AppText variant="caption" color="textMuted" style={{ marginTop: space[2] }}>
              {ui.walletNotReady}
            </AppText>
          )}
          {!canAddToAppleWallet && isIos() && (
            <AppText variant="caption" color="textMuted" style={{ marginTop: space[2] }}>
              {ui.walletAppleWebOnly}
            </AppText>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[3] }}>
            <Button label={ui.walletReplace} icon={RefreshCw} variant="ghost" size="md" onPress={() => importFrom('library')} loading={reading} />
            <Button label={ui.walletRemove} icon={Trash2} variant="dangerGhost" size="md" onPress={remove} />
          </View>
        </>
      )}

      <Sheet
        visible={pending !== null}
        onClose={() => setPending(null)}
        title={ui.walletConfirmTitle}
        footer={
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <Button label={ui.cancel} variant="secondary" onPress={() => setPending(null)} style={{ flex: 1 }} />
            <Button label={ui.walletSave} icon={QrIcon} onPress={savePending} style={{ flex: 1 }} />
          </View>
        }
      >
        <AppText variant="small" color="textMuted">
          {fmt(ui.walletConfirmBody, { plate: vehicle.registrationNumber })}
        </AppText>
        {pending && (
          <View style={{ alignItems: 'center', marginVertical: space[4] }}>
            <View style={{ padding: space[3], borderRadius: radius.input, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: c.border }}>
              <QrCode value={pending} size={200} />
            </View>
          </View>
        )}
        {pending && /^https?:\/\//i.test(pending) && (
          <AppText variant="caption" color="dangerText">
            {ui.walletLooksLikeLink}
          </AppText>
        )}
      </Sheet>
    </Card>
  );
}
