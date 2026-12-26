import React from 'react';
import { Image, Pressable, View, ViewStyle } from 'react-native';
import { Camera, FileText, X } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { radius, space } from '@/design/tokens';
import { AppText } from './AppText';
import { IconButton } from './Button';
import { ProgressBar } from './ProgressBar';
import { focusRing, InteractionState, webCursor } from './interaction';

import { isPdfSelection, type PickedFile } from './pickImage.types';
export type { PickedFile, PickError } from './pickImage.types';
export { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from './pickImage.types';
export { pickImage, pickImages } from './pickImage';

/** Dashed drop-zone style picker with preview, remove and upload progress. */
export function UploadField({
  label,
  hint,
  file,
  onPick,
  onRemove,
  progress,
  error,
  busy = false,
}: {
  label: string;
  hint: string;
  file: PickedFile | null;
  onPick: () => void;
  onRemove: () => void;
  progress?: number | null;
  error?: string | null;
  busy?: boolean;
}) {
  const { c } = useTheme();
  const t = useUi();
  return (
    <View style={{ marginBottom: space[4], gap: space[2] }}>
      {file ? (
        <View
          style={{
            borderRadius: radius.card,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.surface,
            padding: space[3],
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[3],
          }}
        >
          {isPdfSelection(file.mimeType) ? (
            <View accessibilityLabel={t.pdfFile}
              style={{ width: 64, height: 64, borderRadius: radius.sm, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <FileText size={24} color={c.accent} />
              <AppText variant="caption" color="textMuted">PDF</AppText>
            </View>
          ) : (
            <Image
              source={{ uri: file.uri }}
              accessibilityIgnoresInvertColors
              style={{ width: 64, height: 64, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}
            />
          )}
          <View style={{ flex: 1, gap: space[2] }}>
            <AppText variant="label" numberOfLines={1}>
              {label}
            </AppText>
            {progress != null ? (
              <>
                <ProgressBar value={progress} label={label} />
                <AppText variant="caption" color="textMuted">
                  {Math.round(progress)}%
                </AppText>
              </>
            ) : (
              <Pressable accessibilityRole="button" onPress={onPick} disabled={busy} hitSlop={8}>
                <AppText variant="caption" color="accent">
                  {busy ? t.previewLoading : t.replacePhoto}
                </AppText>
              </Pressable>
            )}
          </View>
          {!busy && progress == null && <IconButton icon={X} label={t.removePhoto} onPress={onRemove} />}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}. ${hint}`}
          onPress={onPick}
          disabled={busy}
          accessibilityState={{ busy }}
          style={(s) => {
            const state = s as InteractionState;
            return [
              {
                borderRadius: radius.card,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: error ? c.danger : state.hovered ? c.accent : c.borderStrong,
                backgroundColor: state.hovered || state.pressed ? c.surfaceAlt : c.surface,
                paddingVertical: space[6],
                paddingHorizontal: space[4],
                alignItems: 'center',
                gap: space[2],
              } as ViewStyle,
              focusRing(state, c),
              webCursor(),
            ];
          }}
        >
          <Camera size={26} color={c.textMuted} strokeWidth={1.8} />
          <AppText variant="body" color="textMuted" align="center">
            {busy ? t.previewLoading : label}
          </AppText>
          <AppText variant="caption" color="textSubtle" align="center">
            {hint}
          </AppText>
        </Pressable>
      )}
      {error && (
        <AppText variant="caption" color="dangerText" accessibilityRole="alert">
          {error}
        </AppText>
      )}
    </View>
  );
}
