import React, { forwardRef, useState } from 'react';
import { Platform, TextInput, TextInputProps, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useAppSelector } from '@/redux/hooks';
import { radius, size, space, typeScale } from '@/design/tokens';
import { fontFamily } from '@/design/typography';
import { AppText } from './AppText';

export interface FieldShellProps {
  label: string;
  error?: string | null;
  hint?: string;
  optionalLabel?: string;
  children: React.ReactNode;
  nativeID?: string;
}

/** Label + control + hint/error, shared by every form control. */
export function FieldShell({ label, error, hint, optionalLabel, children, nativeID }: FieldShellProps) {
  return (
    <View style={{ gap: space[2], marginBottom: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], flexWrap: 'wrap' }}>
        <AppText variant="label" nativeID={nativeID}>
          {label}
        </AppText>
        {optionalLabel && (
          <AppText variant="caption" color="textMuted">
            {optionalLabel}
          </AppText>
        )}
      </View>
      {children}
      {error ? (
        <AppText variant="caption" color="dangerText" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string;
  optionalLabel?: string;
  prefix?: string;
  suffix?: string;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { label, error, hint, optionalLabel, prefix, suffix, style, multiline, onFocus, onBlur, ...rest },
  ref
) {
  const { c } = useTheme();
  const lang = useAppSelector((s) => s.settings.language);
  const [focused, setFocused] = useState(false);
  const id = React.useId?.() ?? label;
  const borderColor = error ? c.danger : focused ? c.focusRing : c.border;

  return (
    <FieldShell label={label} error={error} hint={hint} optionalLabel={optionalLabel} nativeID={`${id}-label`}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          minHeight: multiline ? 104 : size.input,
          borderRadius: radius.input,
          borderWidth: focused || error ? 1.5 : 1,
          borderColor,
          backgroundColor: c.surface,
          paddingHorizontal: space[4],
          gap: space[2],
        }}
      >
        {prefix && (
          <AppText variant="body" color="textMuted">
            {prefix}
          </AppText>
        )}
        <TextInput
          maxFontSizeMultiplier={1.6}
          ref={ref}
          accessibilityLabel={label}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          placeholderTextColor={c.textSubtle}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              minWidth: 0,
              color: c.text,
              fontFamily: fontFamily('regular', lang),
              fontSize: 16, // 16px stops iOS Safari zooming the page on focus
              lineHeight: typeScale.body.lineHeight + 2,
              paddingVertical: multiline ? space[3] : space[2],
              minHeight: multiline ? 96 : undefined,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
            style,
          ]}
          {...rest}
        />
        {suffix && (
          <AppText variant="body" color="textMuted">
            {suffix}
          </AppText>
        )}
      </View>
    </FieldShell>
  );
});
