import React from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/design/tokens';
import { AppText } from './AppText';
import { focusRing, InteractionState, webCursor } from './interaction';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

/** Wrapping chip set. multiple=true behaves like checkboxes, false like radio buttons. */
export function ChipGroup<T extends string>({
  options,
  selected,
  onChange,
  multiple,
  accessibilityLabel,
}: {
  options: ChipOption<T>[];
  selected: T[];
  onChange: (next: T[]) => void;
  multiple?: boolean;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  return (
    <View
      accessibilityRole={multiple ? undefined : 'radiogroup'}
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}
    >
      {options.map((o) => {
        const isOn = selected.includes(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityState={multiple ? { checked: isOn } : { selected: isOn }}
            accessibilityLabel={o.label}
            onPress={() => {
              if (multiple) onChange(isOn ? selected.filter((v) => v !== o.value) : [...selected, o.value]);
              else onChange([o.value]);
            }}
            style={(s) => {
              const state = s as InteractionState;
              return [
                {
                  minHeight: 44,
                  paddingHorizontal: space[4],
                  borderRadius: radius.input,
                  borderWidth: isOn ? 1.5 : 1,
                  borderColor: isOn ? c.accent : c.border,
                  backgroundColor: isOn ? c.accentSoft : state.hovered ? c.surfaceAlt : c.surface,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[1],
                } as ViewStyle,
                focusRing(state, c),
                webCursor(),
              ];
            }}
          >
            {isOn && multiple && <Check size={16} color={c.accent} strokeWidth={2.5} />}
            <AppText variant="small" color={isOn ? 'accent' : 'text'} weight={isOn ? 'semibold' : 'regular'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
