import React, { useMemo, useState } from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { Check, ChevronDown, Plus } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { fmt } from '@/i18n/ui';
import { radius, size, space } from '@/design/tokens';
import { AppText } from './AppText';
import { FieldShell, TextField } from './TextField';
import { Sheet } from './Sheet';
import { focusRing, InteractionState, webCursor } from './interaction';

export interface ComboOption {
  value: string;
  /** Shown before the label, such as a small vehicle picture. */
  leading?: React.ReactNode;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * A dropdown with search that also accepts a value that is not in the list, for makes
 * and models: the list covers the common ones, and anything else can still be typed.
 */
export function ComboField({
  label,
  value,
  options,
  onChange,
  placeholder,
  error,
  hint,
  disabled,
}: {
  label: string;
  value: string;
  options: ComboOption[];
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const t = useUi();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = norm(query);
  const shown = useMemo(() => (q ? options.filter((o) => norm(o.value).includes(q)) : options), [options, q]);
  const exact = options.some((o) => norm(o.value) === q);
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const pick = (v: string) => {
    onChange(v.trim());
    close();
  };

  const row = (key: string, text: string, onPress: () => void, selected: boolean, leading?: React.ReactNode) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={(s) => {
        const st = s as InteractionState;
        return [
          {
            minHeight: 52,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[3],
            paddingHorizontal: space[3],
            borderRadius: radius.input,
            backgroundColor: selected ? c.accentSoft : st.hovered || st.pressed ? c.surfaceAlt : 'transparent',
          } as ViewStyle,
          focusRing(st, c, 0),
          webCursor(),
        ];
      }}
    >
      {leading}
      <AppText variant="bodyStrong" color={selected ? 'accent' : 'text'} style={{ flex: 1 }} numberOfLines={1}>
        {text}
      </AppText>
      {selected && <Check size={20} color={c.accent} strokeWidth={2.4} />}
    </Pressable>
  );

  return (
    <FieldShell label={label} error={error} hint={hint}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder || ''}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={(s) => {
          const st = s as InteractionState;
          return [
            {
              minHeight: size.input,
              borderRadius: radius.input,
              borderWidth: error ? 1.5 : 1,
              borderColor: error ? c.danger : st.hovered ? c.borderStrong : c.border,
              backgroundColor: c.surface,
              opacity: disabled ? 0.55 : 1,
              paddingHorizontal: space[4],
              flexDirection: 'row',
              alignItems: 'center',
              gap: space[2],
            } as ViewStyle,
            focusRing(st, c),
            webCursor(),
          ];
        }}
      >
        <AppText variant="body" color={value ? 'text' : 'textSubtle'} style={{ flex: 1 }} numberOfLines={1}>
          {value || placeholder}
        </AppText>
        <ChevronDown size={20} color={c.textMuted} />
      </Pressable>
      <Sheet visible={open} onClose={close} title={label} width={460}>
        <TextField
          label={t.pickerSearch}
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={() => query.trim() && pick(shown.length === 1 && !exact ? shown[0].value : exact ? options.find((o) => norm(o.value) === q)!.value : query)}
        />
        <View accessibilityRole="radiogroup" style={{ paddingBottom: space[2] }}>
          {shown.map((o) => row(o.value, o.value, () => pick(o.value), norm(o.value) === norm(value), o.leading))}
          {query.trim() && !exact && row('__typed', fmt(t.pickerUseTyped, { value: query.trim() }), () => pick(query), false, <Plus size={18} color={c.accent} />)}
          {shown.length === 0 && !query.trim() && (
            <AppText variant="small" color="textMuted" style={{ padding: space[3] }}>
              {t.pickerNoMatch}
            </AppText>
          )}
        </View>
      </Sheet>
    </FieldShell>
  );
}
