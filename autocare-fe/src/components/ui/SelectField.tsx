import React, { useState } from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, size, space } from '@/design/tokens';
import { AppText } from './AppText';
import { FieldShell } from './TextField';
import { Sheet } from './Sheet';
import { focusRing, InteractionState, webCursor } from './interaction';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

/** A field that opens a sheet of options. Used for vehicle pickers, language, theme. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder,
  error,
  hint,
  disabled = false,
}: {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? ''}`}
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityState={{ disabled }}
        style={(s) => {
          const state = s as InteractionState;
          return [
            {
              opacity: disabled ? 0.65 : 1,
              minHeight: size.input,
              borderRadius: radius.input,
              borderWidth: error ? 1.5 : 1,
              borderColor: error ? c.danger : state.hovered ? c.borderStrong : c.border,
              backgroundColor: c.surface,
              paddingHorizontal: space[4],
              flexDirection: 'row',
              alignItems: 'center',
              gap: space[2],
            } as ViewStyle,
            focusRing(state, c),
            webCursor(),
          ];
        }}
      >
        <AppText variant="body" color={current ? 'text' : 'textSubtle'} style={{ flex: 1 }} numberOfLines={1}>
          {current?.label ?? placeholder}
        </AppText>
        <ChevronDown size={20} color={c.textMuted} />
      </Pressable>
      <OptionSheet
        visible={open && !disabled}
        title={label}
        options={options}
        value={value}
        onClose={() => setOpen(false)}
        onSelect={(v) => {
          onChange(v);
          setOpen(false);
        }}
      />
    </FieldShell>
  );
}

export function OptionSheet<T extends string>({
  visible,
  title,
  subtitle,
  options,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  options: SelectOption<T>[];
  value: T | null;
  onClose: () => void;
  onSelect: (v: T) => void;
}) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle} width={440}>
      <View accessibilityRole="radiogroup" style={{ paddingBottom: space[2] }}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onSelect(o.value)}
              style={(s) => {
                const state = s as InteractionState;
                return [
                  {
                    minHeight: 52,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[3],
                    paddingHorizontal: space[3],
                    borderRadius: radius.input,
                    backgroundColor: selected ? c.accentSoft : state.hovered || state.pressed ? c.surfaceAlt : 'transparent',
                  } as ViewStyle,
                  focusRing(state, c, 0),
                  webCursor(),
                ];
              }}
            >
              <View style={{ flex: 1, paddingVertical: space[2] }}>
                <AppText variant="bodyStrong" color={selected ? 'accent' : 'text'}>
                  {o.label}
                </AppText>
                {o.description && (
                  <AppText variant="caption" color="textMuted">
                    {o.description}
                  </AppText>
                )}
              </View>
              {selected && <Check size={20} color={c.accent} strokeWidth={2.4} />}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}
