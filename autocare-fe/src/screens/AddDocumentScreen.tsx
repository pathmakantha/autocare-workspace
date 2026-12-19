import { randomUUID } from 'expo-crypto';
import { fmt } from '@/i18n/ui';
import { useAttachmentAllowance } from '@/hooks/useAttachmentAllowance';
import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CarFront, Upload } from 'lucide-react-native';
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
import { FieldShell, TextField } from '@/components/ui/TextField';
import { SelectField } from '@/components/ui/SelectField';
import { PickedFile, UploadField, pickImages } from '@/components/ui/UploadField';
import { EmptyState } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
// The web picker can return PDFs; the native image library cannot yet.
const ALLOW_PDF = Platform.OS === 'web';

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
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const groupId = useRef<string>();
  const { limit, hint } = useAttachmentAllowance('document');
  const slots = Math.max(0, limit - savedCount - files.length);
  const [fileError, setFileError] = useState<string | null>(null);
  const [expiry, setExpiry] = useState('');
  const [issuer, setIssuer] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);

  const formats = ALLOW_PDF ? t.documentFormats : t.receiptFormats;

  const vehicleOptions = useMemo(
    () => vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber })),
    [vehicles]
  );

  const pick = async (replaceAt?: number) => {
    if (picking || saving) return;
    const available = replaceAt === undefined ? slots : 1;
    if (!available) return;
    setFileError(null);
    setPicking(true);
    try {
      const results = await pickImages(available, { allowPdf: ALLOW_PDF });
      const picked = results.filter((r): r is PickedFile => typeof r === 'object');
      if (results.includes('permission')) setFileError(t.photoPermission);
      else if (results.includes('count')) setFileError(fmt(t.receiptSelectionLimit, { count: available }));
      else if (results.includes('type') || results.includes('size')) setFileError(formats);
      if (picked.length) setFiles((prior) => replaceAt === undefined ? [...prior, ...picked]
        : prior.map((file, index) => index === replaceAt ? picked[0] : file));
    } finally {
      setPicking(false);
    }
  };

  const save = async () => {
    if (picking || saving) return;
    setFormError(null);
    if (!vehicleId) return setFormError(t.selectVehicle);
    if (savedCount + files.length > limit) return setFileError(hint);
    if (!files.length) {
      setFileError(t.required);
      return setFormError(t.fixErrors);
    }
    if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return setFormError(t.dateInvalid);
    setSaving(true);
    try {
      groupId.current ??= randomUUID();
      let uploaded = savedCount;
      for (const file of files) {
        setProgress(0);
        try {
          await actions.uploadDocument(
            vehicleId,
            {
              type,
              fileData: `data:${file.mimeType};base64,${file.base64}`,
              mimeType: file.mimeType,
              fileName: file.fileName,
              attachmentGroupId: groupId.current,
              expiry: expiry || null,
              issuer: issuer.trim() || null,
              referenceNumber: reference.trim() || null,
              notes: notes.trim() || null,
            },
            setProgress
          );
        } catch (error) {
          setFormError(uploaded ? t.documentSomeFailed : errorMessage(error, t.errorBody));
          return;
        }
        uploaded += 1;
        setSavedCount(uploaded);
        setFiles((prior) => prior.slice(1));
      }
      toast(t.saved);
      navigation.goBack();
    } catch (e) {
      setFormError(errorMessage(e, t.errorBody));
      setProgress(null);
    } finally {
      setProgress(null);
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
        <SelectField label={t.vehicle} value={vehicleId} options={vehicleOptions}
          onChange={(id) => { if (!groupId.current) setVehicleId(id); }} placeholder={t.selectVehicle} disabled={!!groupId.current || saving} />
        <SelectField label={t.category} value={type} options={DOCUMENT_TYPES.map((d) => ({ value: d, label: documentTypeLabel(d, t) }))}
          onChange={(category) => { if (!groupId.current) setType(category); }} disabled={!!groupId.current || saving} />
        <FieldShell label={t.addDocumentPhotos} hint={hint} error={fileError}>
          {!!savedCount && <AppText variant="caption" color="textMuted">{fmt(t.receiptAttachedCount, { count: savedCount })}</AppText>}
          {files.map((file, index) => (
            <UploadField key={index} label={fmt(t.receiptPhotoNumber, { count: savedCount + index + 1 })}
              hint={formats} file={file} onPick={() => pick(index)}
              onRemove={() => setFiles((prior) => prior.filter((_, i) => index !== i))}
              progress={index === 0 ? progress : null} busy={picking || saving} />
          ))}
          {slots > 0 && (
            <UploadField label={limit > 1 ? t.addDocumentPhotos : documentTypeLabel(type, t)}
              hint={formats} file={null} onPick={() => pick()} onRemove={() => {}} busy={picking || saving} />
          )}
        </FieldShell>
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
