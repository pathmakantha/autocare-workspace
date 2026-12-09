import React, { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/design/tokens';
import { AppText } from './AppText';

/**
 * Six-box code entry backed by one real input, so paste, SMS autofill and screen readers
 * all see a single field rather than six.
 */
export function OtpInput({ value, onChange, length = 6, label, error }: { value: string; onChange: (v: string) => void; length?: number; label: string; error?: boolean }) {
  const { c } = useTheme();
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessible={false}>
      <View style={{ flexDirection: 'row', gap: space[2], justifyContent: 'space-between' }}>
        {Array.from({ length }, (_, i) => {
          const ch = value[i];
          const isActive = focused && i === active;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                maxWidth: 56,
                aspectRatio: 0.95,
                borderRadius: radius.input,
                borderWidth: isActive ? 2 : 1,
                borderColor: error ? c.danger : isActive ? c.accent : c.border,
                backgroundColor: c.surface,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText variant="h2" color={ch ? 'text' : 'textSubtle'} tabular>
                {ch ?? '–'}
              </AppText>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={length}
        autoFocus
        accessibilityLabel={label}
        caretHidden
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.011, color: 'transparent', fontSize: 16 }}
      />
    </Pressable>
  );
}
