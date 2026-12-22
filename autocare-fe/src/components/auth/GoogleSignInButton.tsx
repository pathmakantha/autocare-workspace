import React from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppSelector } from '@/redux/hooks';
import { fontFamily } from '@/design/typography';

/**
 * "Sign in with Google" button drawn to Google's branding guidelines
 * (https://developers.google.com/identity/branding-guidelines): the standard four-colour
 * "G" at 18px, Roboto Medium 14/20 label, 12px side padding, 10px between logo and text,
 * and Google's light / dark fill and stroke colours. Kept as our own Pressable so the
 * existing expo-auth-session flow, which also runs on iOS and Android, is unchanged.
 */
const PALETTE = {
  light: { fill: '#FFFFFF', pressed: '#F2F2F2', stroke: '#747775', text: '#1F1F1F' },
  dark: { fill: '#131314', pressed: '#202124', stroke: '#8E918F', text: '#E3E3E3' },
} as const;

export function GoogleGLogo({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

interface Props {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  dark?: boolean;
  height?: number;
}

export function GoogleSignInButton({ label, onPress, disabled, loading, dark, height = 40 }: Props) {
  const lang = useAppSelector((s) => s.settings.language);
  const p = dark ? PALETTE.dark : PALETTE.light;
  // Google asks for Roboto Medium; Sinhala and Tamil fall back to our Noto faces for those scripts.
  const family = lang === 'en' ? 'Roboto_500Medium' : fontFamily('medium', lang);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={!!disabled || !!loading}
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => ({
        minHeight: height,
        borderRadius: height / 2,
        borderWidth: 1,
        borderColor: p.stroke,
        backgroundColor: pressed && !disabled ? p.pressed : p.fill,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 12,
        opacity: disabled ? 0.55 : 1,
        ...(Platform.OS === 'web' ? ({ cursor: disabled ? 'default' : 'pointer' } as object) : null),
      })}
    >
      <View style={{ width: 18, height: 18, marginRight: 10, alignItems: 'center', justifyContent: 'center' }}>
        {loading ? <ActivityIndicator size="small" color={p.text} /> : <GoogleGLogo />}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: family, fontSize: 14, lineHeight: 20, letterSpacing: 0.25, color: p.text }}>
        {label}
      </Text>
    </Pressable>
  );
}
