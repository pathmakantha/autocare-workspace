import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CarFront, Upload } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { RootStackParamList } from '@/navigation/types';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { DOCUMENT_TYPES, documentTypeLabel } from '@/domain/documents';
import { vehicleDisplayName } from '@/utils/vehicle';
import type { DocumentType } from '@/types/document';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormCard } from '@/components/ui/FormCard';
import { DateField } from '@/components/ui/DateField';
import { TextField } from '@/components/ui/TextField';
import { SelectField } from '@/components/ui/SelectField';
import { PickedFile, UploadField, pickImage } from '@/components/ui/UploadField';
import { EmptyState } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function AddDocumentScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'AddDocument'>>();
  const t = useUi();
  const toast = useToast();
  const actions = useDataActions();
  const { isMobile } = useBreakpoint();
  const vehicles = useVehicles();

  const [vehicleId, setVehicleId] = useState<string | null>(route.params?.vehicleId ?? vehicles[0]?.id ?? null);
  const [type, setType] = useState<DocumentType>('INSURANCE');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [expiry, setExpiry] = useState('');
  const [issuer, setIssuer] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);

  const vehicleOptions = useMemo(
    () => vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber })),
    [vehicles]
  );
  const typeOptions = useMemo(() => DOCUMENT_TYPES.map((d) => ({ value: d, label: documentTypeLabel(d, t) })), [t]);

  const pick = async () => {
    if (picking || saving) return;
    setFileError(null);
    setPicking(true);
    try {
      const r = await pickImage();
      if (r === null) return;
      if (r === 'permission') setFileError(t.photoPermission);
      else if (r === 'type' || r === 'size' || r === 'count') setFileError(t.receiptFormats);
      else setFile(r);
    } finally {
      setPicking(false);
    }
  };

  const save = async () => {
    if (picking || saving) return;
    setFormError(null);
    if (!vehicleId) return setFormError(t.selectVehicle);
    if (!file) {
      setFileError(t.required);
      return setFormError(t.fixErrors);
    }
    if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return setFormError(t.dateInvalid);
    setSaving(true);
    setProgress(0);
    try {
      await actions.uploadDocument(
        vehicleId,
        {
          type,
          fileData: `data:${file.mimeType};base64,${file.base64}`,
          mimeType: file.mimeType,
          expiry: expiry || null,
          issuer: issuer.trim() || null,
          referenceNumber: reference.trim() || null,
          notes: notes.trim() || null,
        },
        setProgress
      );
      toast(t.saved);
      navigation.goBack();
    } catch (e) {
      setFormError(errorMessage(e, t.errorBody));
      setProgress(null);
    } finally {
      setSaving(false);
    }
  };

  if (vehicles.length === 0) {
    return (
      <Screen back narrow title={t.uploadDocument}>
        <EmptyState icon={CarFront} title={t.noVehiclesTitle} body={t.noVehiclesBody} actionLabel={t.addVehicle} onAction={() => navigation.replace('VehicleForm')} />
      </Screen>
    );
  }

  const saveButton = <Button label={t.uploadDocument} icon={Upload} onPress={save} loading={saving} disabled={picking} fullWidth />;

  return (
    <Screen back narrow title={t.uploadDocument} subtitle={t.documentsWalletSub} crumbs={[t.documentsWallet, t.uploadDocument]} footer={isMobile ? saveButton : undefined}>
      <FormCard>
        <SelectField label={t.vehicle} value={vehicleId} options={vehicleOptions} onChange={setVehicleId} placeholder={t.selectVehicle} />
        <SelectField label={t.category} value={type} options={typeOptions} onChange={setType} />
        <UploadField label={documentTypeLabel(type, t)} hint={t.receiptFormats} file={file} onPick={pick} busy={picking} onRemove={() => setFile(null)} progress={progress} error={fileError} />
        <DateField label={t.expiryDate} value={expiry} onChange={setExpiry} optionalLabel={t.optional} />
        <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 0 : space[4] }}>
          <View style={{ flex: 1 }}>
            <TextField label={t.issuer} optionalLabel={t.optional} value={issuer} onChangeText={setIssuer} maxLength={120} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label={t.referenceNumber} optionalLabel={t.optional} value={reference} onChangeText={setReference} autoCapitalize="characters" maxLength={80} />
          </View>
        </View>
        <TextField label={t.notes} optionalLabel={t.optional} value={notes} onChangeText={setNotes} multiline numberOfLines={3} maxLength={1000} style={{ minHeight: 96, textAlignVertical: 'top' }} />
      </FormCard>
      {formError && (
        <AppText variant="small" color="dangerText" style={{ marginTop: space[4] }} accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      )}
      {!isMobile && <View style={{ marginTop: space[6], alignSelf: 'flex-end', minWidth: 220 }}>{saveButton}</View>}
    </Screen>
  );
}
