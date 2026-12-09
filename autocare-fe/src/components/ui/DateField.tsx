import React, { createElement, useState } from 'react';
import { Platform, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useAppSelector } from '@/redux/hooks';
import { radius, size, space } from '@/design/tokens';
import { fontFamily } from '@/design/typography';
import { FieldShell, TextField } from './TextField';

export interface DateFieldProps {
  label: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (v: string) => void;
  error?: string | null;
  hint?: string;
  optionalLabel?: string;
  max?: string;
  min?: string;
}

/**
 * Web: the browser's native date picker (keyboard accessible, localised, no extra
 * dependency). Native: a validated YYYY-MM-DD text field until a native picker
 * (@react-native-community/datetimepicker) is added in the Expo app phase.
 */
export function DateField({ label, value, onChange, error, hint, optionalLabel, max, min }: DateFieldProps) {
  const { c, dark } = useTheme();
  const lang = useAppSelector((s) => s.settings.language);
  const [focused, setFocused] = useState(false);

  if (Platform.OS !== 'web') {
    return (
      <TextField
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={error}
        hint={hint}
        optionalLabel={optionalLabel}
      />
    );
  }

  return (
    <FieldShell label={label} error={error} hint={hint} optionalLabel={optionalLabel}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: size.input,
          borderRadius: radius.input,
          borderWidth: focused || error ? 1.5 : 1,
          borderColor: error ? c.danger : focused ? c.focusRing : c.border,
          backgroundColor: c.surface,
          paddingHorizontal: space[4],
          gap: space[2],
        }}
      >
        <CalendarDays size={20} color={c.textMuted} />
        {createElement('input', {
          type: 'date',
          value,
          max,
          min,
          'aria-label': label,
          'aria-invalid': !!error,
          onChange: (e: { target: { value: string } }) => onChange(e.target.value),
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          style: {
            flex: 1,
            minWidth: 0,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: c.text,
            fontSize: 16,
            fontFamily: fontFamily('regular', lang),
            minHeight: 44,
            colorScheme: dark ? 'dark' : 'light',
          },
        })}
      </View>
    </FieldShell>
  );
}
