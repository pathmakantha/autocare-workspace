import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { space, radius } from '@/design/tokens';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useAppDispatch } from '@/redux/hooks';
import { fetchDocumentFile } from '@/redux/slices/documentsSlice';
import type { VehicleDocument } from '@/types/document';
import { AppText } from './AppText';
import { prepareReceiptPreview } from './receiptPreview';

export function SavedReceipt({ document, label, isGuest }: {
  document: VehicleDocument;
  label: string;
  isGuest: boolean;
}) {
  const dispatch = useAppDispatch();
  const t = useUi();
  const { c } = useTheme();
  const { id, vehicleId, fileData, mimeType } = document;
  const [preview, setPreview] = useState<string | null>();
  useEffect(() => {
    let mounted = true;
    setPreview(undefined);
    async function load() {
      try {
        // List responses carry metadata only; load the original for this record.
        const doc = !fileData && !isGuest && mimeType.startsWith('image/')
          ? await dispatch(fetchDocumentFile({ vehicleId, id })).unwrap() : null;
        const data = fileData || doc?.fileData;
        const uri = data ? await prepareReceiptPreview(data) : null;
        if (mounted) setPreview(uri);
      } catch {
        if (mounted) setPreview(null);
      }
    }
    load();
    return () => { mounted = false; };
  }, [dispatch, fileData, id, isGuest, mimeType, vehicleId]);

  return (
    <View style={{ padding: space[3], gap: space[2], borderWidth: 1, borderRadius: radius.card, borderColor: c.border, backgroundColor: c.surface }}>
      <AppText variant="label">{label}</AppText>
      {preview ? (
        <Image source={{ uri: preview }} accessibilityLabel={label} accessible
          accessibilityIgnoresInvertColors resizeMode="contain" onError={() => setPreview(null)}
          style={{ height: 128, width: '100%', borderRadius: radius.sm, backgroundColor: c.surfaceAlt }} />
      ) : (
        <AppText variant="caption" color="textMuted">{preview === undefined ? t.previewLoading : t.receiptPreviewUnavailable}</AppText>
      )}
    </View>
  );
}
