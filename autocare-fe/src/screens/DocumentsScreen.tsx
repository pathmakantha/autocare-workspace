import { useVehicles } from '@/hooks/useVehicles';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ExternalLink, FileText, IdCard, Plus, Trash2, ChevronRight } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchDocumentFile } from '@/redux/slices/documentsSlice';
import apiClient from '@/api/client';
import { fmt } from '@/i18n/ui';
import { prepareReceiptPreview } from '@/components/ui/receiptPreview';
import { isPdfSelection } from '@/components/ui/pickImage.types';
import { canOpenDocumentFile, openDocumentFile } from '@/utils/openDocumentFile';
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

const PAGE_SIZE = 6;
const groupKey = (d: VehicleDocument) => d.recordId || d.attachmentGroupId
  ? d.vehicleId + ':' + (d.recordId ?? d.attachmentGroupId) : '';
const isImage = (mime: string) => /^image\/(jpeg|png|webp|heic)$/.test(mime);
const fileTypes: Record<string, string> = {
  'application/pdf': 'PDF', 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/heic': 'HEIC',
};

function documentName(doc: VehicleDocument, type: string) {
  return doc.fileName?.trim() || [type, doc.extractedIssuer || doc.referenceNumber].filter(Boolean).join(' · ');
}

function DocumentThumbnail({ doc, isGuest }: { doc: VehicleDocument; isGuest: boolean }) {
  const { c } = useTheme();
  const t = useUi();
  const [uri, setUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { fileData, id, mimeType, vehicleId } = doc;
  useEffect(() => {
    setUri(null);
    if (!isImage(mimeType) || (!fileData && isGuest)) return;
    const controller = new AbortController();
    setLoading(true);
    async function load() {
      try {
        const source = fileData ?? (await apiClient.get<{ document: VehicleDocument }>(
          '/vehicles/' + encodeURIComponent(vehicleId) + '/documents/' + encodeURIComponent(id),
          { signal: controller.signal }
        )).data.document.fileData;
        if (controller.signal.aborted) return;
        const preview = source ? await prepareReceiptPreview(source) : null;
        if (!controller.signal.aborted) setUri(preview);
      } catch {
        // List metadata and the normal authenticated details action still work.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [fileData, id, isGuest, mimeType, vehicleId]);

  if (uri) return (
    <Image source={{ uri }} resizeMode="cover" onError={() => setUri(null)} accessibilityLabel={t.documentPreview}
      accessibilityIgnoresInvertColors style={{ width: 64, height: 64, borderRadius: radius.input, backgroundColor: c.surfaceAlt }} />
  );
  if (loading) return <ActivityIndicator size="small" color={c.accent} accessibilityLabel={t.previewLoading} />;
  return <IconTile icon={DOCUMENT_ICONS[doc.type]} />;
}

function DocumentCard({ doc, vehicleName, onPress, isGuest, groupCount }: {
  doc: VehicleDocument; vehicleName?: string; onPress: () => void; isGuest: boolean; groupCount: number;
}) {
  const t = useUi();
  const { c } = useTheme();
  const st = documentStatus(doc, t);
  const type = documentTypeLabel(doc.type, t);
  const name = documentName(doc, type);
  const uploaded = fmt(t.uploadedOn, { date: formatDate(doc.createdAt.slice(0, 10), t, { year: true }) });
  return (
    <Card onPress={onPress} padding={space[4]} accessibilityLabel={[name, uploaded, t.viewFileDetails].join(', ')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <View style={{ width: 64, height: 64, justifyContent: 'center', alignItems: 'center' }}>
          <DocumentThumbnail doc={doc} isGuest={isGuest} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
          <AppText variant="bodyStrong">{name}</AppText>
          {([name !== type ? type : null, vehicleName].filter(Boolean).length > 0) &&
            <AppText variant="small" color="textMuted">{[name !== type ? type : null, vehicleName].filter(Boolean).join(' · ')}</AppText>}
          <AppText variant="small" color="textMuted">{uploaded}</AppText>
          {!!doc.extractedExpiry && <AppText variant="caption" color="textMuted">{st.line}</AppText>}
          {groupCount > 1 && <AppText variant="caption" color="textMuted">{fmt(t.attachmentSetSize, { count: groupCount })}</AppText>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2], marginTop: space[3] }}>
        <Badge label={fileTypes[doc.mimeType] || type} tone="neutral" />
        {!!doc.extractedExpiry && st.badge && <Badge label={st.badge.label} tone={st.badge.tone} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], marginLeft: 'auto', maxWidth: '100%' }}>
          <AppText variant="label" color="accent" style={{ flexShrink: 1 }}>{t.viewFileDetails}</AppText>
          <ChevronRight size={16} color={c.accent} />
        </View>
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
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [detailImage, setDetailImage] = useState<string | null>(null);

  const shown = useMemo(() => {
    const list = filter === ALL ? documents : documents.filter((d) => d.vehicleId === filter);
    // Expired and soon-to-expire first, then newest.
    return [...list].sort((a, b) => {
      const ea = a.extractedExpiry ?? '9999';
      const eb = b.extractedExpiry ?? '9999';
      return ea === eb ? (a.createdAt < b.createdAt ? 1 : -1) : ea < eb ? -1 : 1;
    });
  }, [documents, filter]);
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of shown) {
      const key = groupKey(d);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [shown]);
  const lastPage = Math.max(0, Math.ceil(shown.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const open = documents.find((d) => d.id === openId) ?? null;

  const storedImage = open?.fileData;
  const openVehicleId = open?.vehicleId;
  useEffect(() => {
    let active = true;
    setPreviewFailed(false);
    setDetailImage(null);
    if (storedImage) {
      prepareReceiptPreview(storedImage)
        .then((uri) => { if (active) { setDetailImage(uri); setPreviewFailed(!uri); } })
        .catch(() => { if (active) setPreviewFailed(true); });
    } else if (openId && openVehicleId && !isGuest) {
      dispatch(fetchDocumentFile({ vehicleId: openVehicleId, id: openId }))
        .unwrap()
        .catch(() => { if (active) setPreviewFailed(true); });
    } else if (openId) {
      setPreviewFailed(true);
    }
    return () => { active = false; };
  }, [dispatch, isGuest, openId, openVehicleId, storedImage]);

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
        {shown.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((d) => (
          <View key={d.id} style={{ width: `${100 / columns}%`, padding: space[2] }}>
            <DocumentCard doc={d} isGuest={isGuest} groupCount={groupCounts.get(groupKey(d)) ?? 0} vehicleName={filter === ALL && vehicles.length > 1 ? vehicleName(d.vehicleId) : undefined} onPress={() => setOpenId(d.id)} />
          </View>
        ))}
      </View>
    );

  const openStatus = open ? documentStatus(open, t) : null;
  const openIsPdf = !!open && isPdfSelection(open.mimeType);
  return (
    <Screen
      back
      title={t.documentsWallet}
      subtitle={t.documentsWalletSub}
      crumbs={[t.navProfile, t.documentsWallet]}
      onRefresh={refresh}
      actions={!isMobile && uploadTarget ? <Button label={t.uploadDocument} icon={Plus} size="md" onPress={upload} /> : undefined}
    >
      {vehicles.length > 1 && <SelectField label={t.filterBy} value={filter} options={filterOptions} onChange={(value) => { setPage(0); setFilter(value); }} />}
      {body}
      {lastPage > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], marginTop: space[3] }}>
          <Button label={t.walletPrevious} variant="secondary" size="md" disabled={currentPage === 0} onPress={() => setPage(currentPage - 1)} />
          <AppText variant="caption" color="textMuted">{currentPage + 1} / {lastPage + 1}</AppText>
          <Button label={t.walletNext} variant="secondary" size="md" disabled={currentPage === lastPage} onPress={() => setPage(currentPage + 1)} />
        </View>
      )}
      {isMobile && uploadTarget && shown.length > 0 && (
        <Button label={t.uploadDocument} icon={Plus} variant="secondary" onPress={upload} style={{ marginTop: space[4] }} />
      )}

      <Sheet
        visible={!!open}
        onClose={() => setOpenId(null)}
        title={open ? documentName(open, documentTypeLabel(open.type, t)) : ''}
        subtitle={open ? [vehicleName(open.vehicleId), open.extractedExpiry ? openStatus?.line : null].filter(Boolean).join(' · ') : undefined}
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
            {openIsPdf && canOpenDocumentFile && (
              <Button
                label={t.openFile}
                icon={ExternalLink}
                variant="secondary"
                loading={!open?.fileData && !previewFailed}
                disabled={!open?.fileData}
                onPress={() => { if (open?.fileData && !openDocumentFile(open.fileData)) toast(t.previewUnavailable, 'error'); }}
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
              {openIsPdf ? (
                <View style={{ alignItems: 'center', gap: space[2] }}>
                  <FileText size={40} color={c.accent} />
                  <AppText variant="bodyStrong">{t.pdfFile}</AppText>
                </View>
              ) : detailImage ? (
                <Image source={{ uri: detailImage }} onError={() => { setDetailImage(null); setPreviewFailed(true); }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityIgnoresInvertColors />
              ) : previewFailed ? (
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
            <AppText variant="small" color="textMuted">{fmt(t.uploadedOn, { date: formatDate(open.createdAt.slice(0, 10), t, { year: true }) })}</AppText>
            {[
              [t.issuer, open.extractedIssuer],
              [t.referenceNumber, open.referenceNumber],
              [t.notes, open.notes],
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
