import React, { useRef } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { fmt } from '@/i18n/ui';
import { radius, size, space } from '@/design/tokens';
import { FieldShell } from '@/components/ui/TextField';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';

/** Five stars that read as one radio group: "4 of 5 stars, selected". */
export function StarRating({ label, value, onChange, error, disabled }: { label: string; value: number; onChange: (n: number) => void; error?: string | null; disabled?: boolean }) {
  const { c } = useTheme();
  const t = useUi().review;
  const stars = useRef<(View | null)[]>([]);
  // react-native-web gives radios no Space or arrow keys, which keyboard users expect.
  const onKeyDown = (e: { key: string; target: unknown; preventDefault(): void }) => {
    if (disabled) return;
    const focused = stars.current.findIndex((star) => (star as unknown) === e.target) + 1;
    if (!focused) return;
    const next =
      e.key === ' ' ? focused
      : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? (focused % 5) + 1
      : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? ((focused + 3) % 5) + 1
      : 0;
    if (!next) return;
    e.preventDefault();
    onChange(next);
    stars.current[next - 1]?.focus();
  };
  return (
    <FieldShell label={label} error={error}>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: space[2] }} {...(Platform.OS === 'web' ? { onKeyDown } : {})}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n <= value;
          return (
            <Pressable
              key={n}
              ref={(star) => {
                stars.current[n - 1] = star;
              }}
              {...(Platform.OS === 'web' ? { tabIndex: n === (value || 1) ? 0 : -1 } : {})}
              accessibilityRole="radio"
              accessibilityLabel={fmt(t.starLabel, { n })}
              accessibilityState={{ checked: n === value, disabled: !!disabled }}
              aria-checked={n === value}
              disabled={disabled}
              onPress={() => onChange(n)}
              style={(s) => {
                const state = s as InteractionState;
                return [
                  { width: size.touch, height: size.touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
                  (state.pressed || state.hovered) && { backgroundColor: c.surfaceAlt },
                  focusRing(state, c),
                  webCursor(!disabled),
                ];
              }}
            >
              <Star size={30} color={on ? c.accent : c.textMuted} fill={on ? c.accent : 'none'} strokeWidth={1.8} />
            </Pressable>
          );
        })}
      </View>
    </FieldShell>
  );
}
