import React from 'react';
import { Image, Pressable, View, ViewStyle } from 'react-native';
import { Camera, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { radius, space } from '@/design/tokens';
import { AppText } from './AppText';
import { IconButton } from './Button';
import { ProgressBar } from './ProgressBar';
import { focusRing, InteractionState, webCursor } from './interaction';

export interface PickedFile {
  uri: string;
  base64: string;
  mimeType: string;
}

// Mirrors the server allowlist (autocare-be/src/utils/validation.ts). SVG is excluded
// on purpose: it can carry script, which would be stored XSS in the web build.
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export type PickError = 'permission' | 'type' | 'size';

export async function pickImage(): Promise<PickedFile | PickError | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return 'permission';
  const result = await ImagePicker.launchImageLibraryAsync({
    base64: true,
    quality: 0.6,
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
  });
  if (result.canceled || !result.assets?.[0]?.base64) return null;
  const asset = result.assets[0];
  const mimeType = asset.mimeType || 'image/jpeg';
  if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'type';
  if (Math.floor((asset.base64!.length * 3) / 4) > MAX_UPLOAD_BYTES) return 'size';
  return { uri: asset.uri, base64: asset.base64!, mimeType };
}

/** Dashed drop-zone style picker with preview, remove and upload progress. */
export function UploadField({
  label,
  hint,
  file,
  onPick,
  onRemove,
  progress,
  error,
}: {
  label: string;
  hint: string;
  file: PickedFile | null;
  onPick: () => void;
  onRemove: () => void;
  progress?: number | null;
  error?: string | null;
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
          <Image
            source={{ uri: file.uri }}
            accessibilityIgnoresInvertColors
            style={{ width: 64, height: 64, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}
          />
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
              <Pressable accessibilityRole="button" onPress={onPick} hitSlop={8}>
                <AppText variant="caption" color="accent">
                  {t.replacePhoto}
                </AppText>
              </Pressable>
            )}
          </View>
          {progress == null && <IconButton icon={X} label={t.removePhoto} onPress={onRemove} />}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}. ${hint}`}
          onPress={onPick}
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
            {label}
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
