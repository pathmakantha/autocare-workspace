import { useCallback, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pencil, Share2, Trash2 } from 'lucide-react-native';
import apiClient from '@/api/client';
import { errorMessage } from '@/data/useDataActions';
import { space } from '@/design/tokens';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useUi } from '@/hooks/useUi';
import type { RootStackParamList } from '@/navigation/types';
import type { Vehicle } from '@/types/vehicle';
import { formatKm } from '@/utils/format';
import { SITE_URL } from '@/utils/links';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAppDispatch } from '@/redux/hooks';
import { setOwnedVehicleShareStatus } from '@/redux/slices/vehicleSlice';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';

interface Invite {
  id: string;
  email: string;
  canEdit: boolean;
  recipientId: string | null;
}
type SharedVehicle = Vehicle & { canEdit: boolean };

export function VehicleShareButton({ vehicleId }: { vehicleId: string }) {
  const copy = usePlanCopy();
  const ui = useUi();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const path = `/vehicles/${encodeURIComponent(vehicleId)}/shares`;
  const [visible, setVisible] = useState(false);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [revokeTarget, setRevokeTarget] = useState<Invite | null>(null);
  const [email, setEmail] = useState('');
  const [canEdit, setCanEdit] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = async () => {
    setVisible(true);
    setBusy(true);
    setError('');
    setCode('');
    try {
      const { data } = await apiClient.get<{ shares: Invite[] }>(path);
      setInvites(data.shares);
      dispatch(setOwnedVehicleShareStatus({ vehicleId, shared: data.shares.some((entry) => !!entry.recipientId) }));
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setBusy(false);
    }
  };

  const invite = async () => {
    setBusy(true);
    setError('');
    setCode('');
    try {
      const { data } = await apiClient.post<{ share: Invite; code?: string; delivered?: boolean }>(path, { email, canEdit });
      setInvites((items) => [...items.filter((item) => item.id !== data.share.id), data.share]);
      if (data.share.recipientId) dispatch(setOwnedVehicleShareStatus({ vehicleId, shared: true }));
      setCode(data.code ?? '');
      if (!data.code) toast(data.delivered ? copy.sent : copy.updated);
      setEmail('');
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!revokeTarget || busy) return;
    setBusy(true);
    setError('');
    try {
      await apiClient.delete(`${path}/${revokeTarget.id}`);
      const remaining = invites.filter((item) => item.id !== revokeTarget.id);
      setInvites(remaining);
      dispatch(setOwnedVehicleShareStatus({ vehicleId, shared: remaining.some((entry) => !!entry.recipientId) }));
      setRevokeTarget(null);
      setCode('');
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (revokeTarget) {
      if (!busy) {
        setRevokeTarget(null);
        setError('');
      }
    } else {
      setVisible(false);
    }
  };

  return (
    <>
      <Button label={copy.share} icon={Share2} variant="secondary" onPress={open} fullWidth />
      {/* One modal: swapping content avoids stacking a global confirmation behind this sheet. */}
      <Sheet visible={visible} onClose={close} title={revokeTarget ? copy.revoke : copy.share}
        subtitle={revokeTarget ? copy.revokeWarning : copy.sharingScope}
        footer={revokeTarget ? (
          <>
            <Button label={copy.revoke} variant="danger" loading={busy} onPress={revoke} />
            <Button label={ui.cancel} variant="secondary" disabled={busy} onPress={close} />
          </>
        ) : <Button label={copy.invite} disabled={!email.trim()} loading={busy} onPress={invite} />}>
        {revokeTarget ? (
          <View style={{ gap: space[2] }}>
            <AppText variant="bodyStrong" accessibilityLiveRegion="polite">{revokeTarget.email}</AppText>
            {error ? <AppText color="dangerText" accessibilityRole="alert">{error}</AppText> : null}
          </View>
        ) : <View style={{ gap: space[3] }}>
          <TextField label={copy.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <SegmentedControl segments={[{ value: 'view', label: copy.view }, { value: 'edit', label: copy.edit }]}
            value={canEdit ? 'edit' : 'view'} onChange={(value) => setCanEdit(value === 'edit')} />
          {error ? <AppText color="dangerText" accessibilityRole="alert">{error}</AppText> : null}
          {code ? (
            <Card>
              <AppText variant="small">{copy.manual}</AppText>
              <AppText selectable variant="label">{code}</AppText>
              <Button label={Platform.OS === 'web' ? copy.copyInvite : copy.share} variant="ghost" onPress={async () => {
                const message = `${SITE_URL}/vehicles\n${copy.code}: ${code}`;
                try {
                  if (Platform.OS === 'web') {
                    await navigator.clipboard.writeText(message);
                    toast(copy.copied);
                  } else {
                    await Share.share({ message });
                  }
                } catch {
                  setError(ui.errorBody);
                }
              }} />
            </Card>
          ) : null}
          {invites.map((entry) => (
            <Card key={entry.id}>
              <AppText variant="bodyStrong">{entry.email}</AppText>
              <AppText variant="small" color="textMuted">{entry.canEdit ? copy.edit : copy.view}{` · ${entry.recipientId ? copy.accepted : copy.pending}`}</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                <Button label={ui.editVehicle} icon={Pencil} variant="ghost" disabled={busy} onPress={() => {
                  setEmail(entry.email);
                  setCanEdit(entry.canEdit);
                }} />
                <Button label={copy.revoke} icon={Trash2} variant="dangerGhost" disabled={busy} onPress={() => { setError(''); setRevokeTarget(entry); }} />
              </View>
            </Card>
          ))}
          <AppText variant="caption" color="textMuted">{copy.expiry}</AppText>
        </View>}
      </Sheet>
    </>
  );
}

export function SharedVehicles() {
  const copy = usePlanCopy();
  const ui = useUi();
  const toast = useToast();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [vehicles, setVehicles] = useState<SharedVehicle[]>([]);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    setVehicles([]);
    apiClient.get<{ vehicles: SharedVehicle[] }>('/vehicles/shared').then(({ data }) => {
      if (active && Array.isArray(data.vehicles)) setVehicles(data.vehicles);
    }).catch(() => {});
    return () => { active = false; };
  }, []));

  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/vehicles/shared/accept', { code });
      setVehicles((await apiClient.get<{ vehicles: SharedVehicle[] }>('/vehicles/shared')).data.vehicles);
      setOpen(false);
      setCode('');
      toast(copy.updated);
    } catch (e) {
      setError(errorMessage(e, ui.errorBody));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space[3], marginTop: space[5] }}>
      <AppText variant="h2">{copy.shared}</AppText>
      {vehicles.map((vehicle) => (
        <Card key={vehicle.id}>
          <AppText variant="title">{vehicle.name}</AppText>
          <AppText variant="small" color="textMuted">{vehicle.registrationNumber} · {formatKm(vehicle.mileage, ui)}</AppText>
          <AppText variant="small" color="textMuted">{[vehicle.brand, vehicle.model, vehicle.year, vehicle.fuelType].filter(Boolean).join(' · ')}</AppText>
          <AppText variant="caption" color="textMuted">{vehicle.canEdit ? copy.edit : copy.view}</AppText>
          {vehicle.canEdit && <Button label={ui.editVehicle} icon={Pencil} variant="ghost" onPress={() =>
            navigation.navigate('VehicleForm', { sharedVehicle: vehicle, vehicleId: vehicle.id })} />}
        </Card>
      ))}
      <Button label={copy.accept} variant="secondary" onPress={() => { setError(''); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={copy.accept}
        footer={<Button label={copy.accept} disabled={!code.trim()} loading={busy} onPress={accept} />}>
        <TextField label={copy.code} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} error={error || undefined} />
      </Sheet>
    </View>
  );
}
