import { useCallback, useRef, useState } from 'react';
import { Image, Platform, Share, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight, Pencil, Share2, Trash2 } from 'lucide-react-native';
import apiClient from '@/api/client';
import { errorMessage } from '@/data/useDataActions';
import { space } from '@/design/tokens';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useUi } from '@/hooks/useUi';
import type { RootStackParamList } from '@/navigation/types';
import type { Vehicle } from '@/types/vehicle';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/hooks/useTheme';
import { useAppSelector } from '@/redux/hooks';
import { formatDate, formatKm } from '@/utils/format';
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
type SharedVehicle = Vehicle & { canEdit: boolean; ownerName?: string };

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
          <AppText variant="small" color="textMuted">{copy.editRule}</AppText>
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

  const { c } = useTheme();
  const proUntil = useAppSelector(state => state.vehicles.proUntil);
  const [selectedId, setSelectedId] = useState<string>();
  const [failed, setFailed] = useState(false);
  const selected = vehicles.find(vehicle => vehicle.id === selectedId);
  const canEdit = (vehicle: SharedVehicle) =>
    vehicle.canEdit && !!proUntil && Date.parse(proUntil) > Date.now();
  const owner = (vehicle: SharedVehicle) => vehicle.ownerName ? `${copy.owner} · ${vehicle.ownerName}` : copy.shared;
  const dates = selected ? [
    [ui.revenueLicence, selected.licenseExpiry],
    [ui.insurance, selected.insuranceExpiry],
    [ui.emissionTest, selected.emissionTestExpiry],
    [ui.nextServiceDate, selected.serviceReminderDate],
  ] : [];

  const request = useRef<AbortController>();
  const refresh = useCallback(async () => {
    request.current?.abort();
    request.current = new AbortController();
    const { signal } = request.current;
    setFailed(false);
    try {
      const { data } = await apiClient.get<{ vehicles: SharedVehicle[] }>('/vehicles/shared', { signal });
      if (!signal.aborted) setVehicles(data.vehicles);
    } catch {
      if (!signal.aborted) setFailed(true);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => {
      request.current?.abort();
      setSelectedId(undefined);
      setVehicles([]);
    };
  }, [refresh, proUntil]));

  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/vehicles/shared/accept', { code });
      void refresh();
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
      <AppText variant="h2">{copy.shared}{vehicles.length ? ` · ${vehicles.length}` : ''}</AppText>
      {failed && <Button label={ui.retry} variant="ghost" onPress={() => refresh()} />}
      {vehicles.map(vehicle => {
        const access = canEdit(vehicle) ? copy.edit : copy.view;
        return (
          <Card key={vehicle.id} flat padding={space[4]} onPress={() => setSelectedId(vehicle.id)}
            accessibilityLabel={[vehicle.name, vehicle.registrationNumber, owner(vehicle), access].join(', ')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
            <View style={{ flex: 1, gap: space[1], alignItems: 'flex-start' }}>
              <AppText variant="title">{vehicle.name}</AppText>
              <AppText variant="small">{vehicle.registrationNumber} · {formatKm(vehicle.mileage, ui)}</AppText>
              <AppText variant="small" color="textMuted">{owner(vehicle)}</AppText>
              <Badge label={access} tone={canEdit(vehicle) ? 'info' : 'neutral'} />
            </View>
            <ChevronRight size={20} color={c.textMuted} />
          </Card>
        );
      })}
      {selected && (
        <Sheet visible onClose={() => setSelectedId(undefined)} title={selected.name} subtitle={owner(selected)}
          footer={canEdit(selected) && (
            <Button label={ui.editVehicle} icon={Pencil} onPress={() => {
              setSelectedId(undefined);
              navigation.navigate('VehicleForm', { sharedVehicle: selected, vehicleId: selected.id });
            }} />
          )}>
          <View style={{ gap: space[3] }}>
            {selected.photo && (
              <Image source={{ uri: selected.photo }} resizeMode="contain" style={{ width: '100%', height: 148 }} />
            )}
            <Badge label={canEdit(selected) ? copy.edit : copy.view} />
            <AppText variant="bodyStrong">{selected.registrationNumber} · {formatKm(selected.mileage, ui)}</AppText>
            <AppText>{[selected.brand, selected.model, selected.year, selected.vehicleType, selected.fuelType].filter(Boolean).join(' · ')}</AppText>
            <AppText variant="title">{ui.renewalDates}</AppText>
            {dates.map(([label, date]) => (
              <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                <AppText style={{ flex: 1 }} color="textMuted">{label}</AppText>
                <AppText variant="bodyStrong">{formatDate(date, ui) || '—'}</AppText>
              </View>
            ))}
          </View>
        </Sheet>
      )}
      <Button label={copy.accept} variant="secondary" onPress={() => { setError(''); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={copy.accept}
        footer={<Button label={copy.accept} disabled={!code.trim()} loading={busy} onPress={accept} />}>
        <TextField label={copy.code} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} error={error || undefined} />
      </Sheet>
    </View>
  );
}
