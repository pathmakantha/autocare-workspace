import { useVehicles } from '@/hooks/useVehicles';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FileText, IdCard, Plus, Trash2 } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchDocumentFile } from '@/redux/slices/documentsSlice';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, space } from '@/design/tokens';
import { RootStackParamList } from '@/navigation/types';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { DOCUMENT_ICONS, documentStatus, documentTypeLabel } from '@/domain/documents';
import { formatDate } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import type { VehicleDocument } from '@/types/document';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconTile } from '@/components/ui/IconTile';
import { SelectField } from '@/components/ui/SelectField';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const ALL = 'ALL';
// Only raster images are rendered inline; anything else gets the type icon.
const isPreviewable = (d: VehicleDocument) => !!d.fileData && /^data:image\/(jpeg|png|webp|heic);base64,/.test(d.fileData);

function DocumentCard({ doc, vehicleName, onPress }: { doc: VehicleDocument; vehicleName?: string; onPress: () => void }) {
  const t = useUi();
  const st = documentStatus(doc, t);
  return (
    <Card onPress={onPress} padding={space[4]} accessibilityLabel={`${documentTypeLabel(doc.type, t)}, ${st.line}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <IconTile icon={DOCUMENT_ICONS[doc.type]} tone={st.badge?.tone === 'danger' ? 'danger' : st.badge?.tone === 'warning' ? 'warning' : undefined} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {documentTypeLabel(doc.type, t)}
          </AppText>
          <AppText variant="small" color="textMuted" numberOfLines={1}>
            {[vehicleName, st.line].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        {st.badge && <Badge label={st.badge.label} tone={st.badge.tone} />}
      </View>
    </Card>
  );
}

export default function DocumentsScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'Documents'>>();
  const dispatch = useAppDispatch();
  const t = useUi();
  const { c } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useDataActions();
  const refresh = useRefreshAccount();
  const { bp, isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const documents = useAppSelector((s) => s.documents.documents);
  const docStatus = useAppSelector((s) => s.documents.status);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const [filter, setFilter] = useState<string>(route.params?.vehicleId ?? ALL);
  const [openId, setOpenId] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  const shown = useMemo(() => {
    const list = filter === ALL ? documents : documents.filter((d) => d.vehicleId === filter);
    // Expired and soon-to-expire first, then newest.
    return [...list].sort((a, b) => {
      const ea = a.extractedExpiry ?? '9999';
      const eb = b.extractedExpiry ?? '9999';
      return ea === eb ? (a.createdAt < b.createdAt ? 1 : -1) : ea < eb ? -1 : 1;
    });
  }, [documents, filter]);
  const open = documents.find((d) => d.id === openId) ?? null;

  useEffect(() => {
    setPreviewFailed(false);
    if (open && !open.fileData && !isGuest) {
      dispatch(fetchDocumentFile({ vehicleId: open.vehicleId, id: open.id }))
        .unwrap()
        .catch(() => setPreviewFailed(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  const vehicleName = (id: string) => {
    const v = vehicles.find((x) => x.id === id);
    return v ? vehicleDisplayName(v) : undefined;
  };
  const uploadTarget = filter !== ALL ? filter : vehicles[0]?.id;
  const upload = () => uploadTarget && navigation.navigate('AddDocument', { vehicleId: uploadTarget });

  const remove = async () => {
    const d = open;
    setOpenId(null);
    if (!d) return;
    const ok = await confirm({ title: t.deleteDocumentTitle, body: t.deleteDocumentBody, confirmLabel: t.deleteConfirm, destructive: true });
    if (!ok) return;
    try {
      await actions.deleteDocument(d.vehicleId, d.id);
      toast(t.documentDeleted);
    } catch (e) {
      toast(errorMessage(e, t.errorBody), 'error');
    }
  };

  const columns = bp === 'mobile' ? 1 : 2;
  const filterOptions = [{ value: ALL, label: t.allDocuments }, ...vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber }))];

  let body: React.ReactNode;
  if (docStatus === 'loading' && documents.length === 0) body = <ListSkeleton rows={4} />;
  else if (docStatus === 'failed' && documents.length === 0) body = <ErrorState onRetry={refresh} />;
  else if (shown.length === 0)
    body = (
      <EmptyState icon={FileText} title={t.noDocumentsTitle} body={t.noDocumentsBody} actionLabel={uploadTarget ? t.uploadDocument : undefined} onAction={uploadTarget ? upload : undefined} />
    );
  else
    body = (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space[2] }}>
        {shown.map((d) => (
          <View key={d.id} style={{ width: `${100 / columns}%`, padding: space[2] }}>
            <DocumentCard doc={d} vehicleName={filter === ALL && vehicles.length > 1 ? vehicleName(d.vehicleId) : undefined} onPress={() => setOpenId(d.id)} />
          </View>
        ))}
      </View>
    );

  const openStatus = open ? documentStatus(open, t) : null;
  return (
    <Screen
      back
      title={t.documentsWallet}
      subtitle={t.documentsWalletSub}
      crumbs={[t.navProfile, t.documentsWallet]}
      onRefresh={refresh}
      actions={!isMobile && uploadTarget ? <Button label={t.uploadDocument} icon={Plus} size="md" onPress={upload} /> : undefined}
    >
      {vehicles.length > 1 && <SelectField label={t.filterBy} value={filter} options={filterOptions} onChange={setFilter} />}
      {body}
      {isMobile && uploadTarget && shown.length > 0 && (
        <Button label={t.uploadDocument} icon={Plus} variant="secondary" onPress={upload} style={{ marginTop: space[4] }} />
      )}

      <Sheet
        visible={!!open}
        onClose={() => setOpenId(null)}
        title={open ? documentTypeLabel(open.type, t) : ''}
        subtitle={open ? [vehicleName(open.vehicleId), openStatus?.line].filter(Boolean).join(' · ') : undefined}
        width={640}
        footer={
          <View style={{ gap: space[3] }}>
            {open?.type === 'INSURANCE' && (
              <Button
                label={t.viewInsuranceCard}
                icon={IdCard}
                variant="secondary"
                onPress={() => {
                  const vid = open.vehicleId;
                  setOpenId(null);
                  navigation.navigate('InsuranceCard', { vehicleId: vid });
                }}
                fullWidth
              />
            )}
            <Button label={t.delete} icon={Trash2} variant="dangerGhost" onPress={remove} fullWidth />
          </View>
        }
      >
        {open && (
          <View style={{ gap: space[4] }}>
            <View
              style={{ height: 280, borderRadius: radius.card, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
              accessibilityLabel={t.documentPreview}
            >
              {isPreviewable(open) ? (
                <Image source={{ uri: open.fileData }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityIgnoresInvertColors />
              ) : previewFailed || open.fileData ? (
                <AppText variant="small" color="textMuted">
                  {t.previewUnavailable}
                </AppText>
              ) : (
                <View style={{ alignItems: 'center', gap: space[2] }}>
                  <ActivityIndicator color={c.accent} />
                  <AppText variant="small" color="textMuted">
                    {t.previewLoading}
                  </AppText>
                </View>
              )}
            </View>
            {openStatus?.badge && <Badge label={openStatus.badge.label} tone={openStatus.badge.tone} />}
            {[
              [t.issuer, open.extractedIssuer],
              [t.referenceNumber, open.referenceNumber],
              [t.notes, open.notes],
              [t.date, formatDate(open.createdAt.slice(0, 10), t, { year: true })],
            ]
              .filter(([, v]) => !!v)
              .map(([k, v]) => (
                <View key={k as string} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3] }}>
                  <AppText variant="small" color="textMuted">
                    {k}
                  </AppText>
                  <AppText variant="small" weight="semibold" style={{ flexShrink: 1 }} align="right">
                    {v}
                  </AppText>
                </View>
              ))}
          </View>
        )}
      </Sheet>
    </Screen>
  );
}
