import React from 'react';
import { Pressable, ScrollView, View, ViewStyle } from 'react-native';
import type { Vehicle } from '@/types/vehicle';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/design/tokens';
import { glass } from '@/design/glass';
import { plateDisplay, vehicleDisplayName } from '@/utils/vehicle';
import { AppText } from '@/components/ui/AppText';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { VehiclePicture } from './VehiclePicture';

/**
 * A row of vehicle chips that picks which vehicle a page is about. Everything on the
 * page follows the selection, so it reads as a filter, not a slideshow.
 */
export function VehicleSwitcher({
  vehicles,
  selectedId,
  onSelect,
  label,
}: {
  vehicles: Vehicle[];
  selectedId: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  const { c } = useTheme();
  if (vehicles.length < 2) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={{ marginHorizontal: -space[1], marginBottom: space[4] }}
      contentContainerStyle={{ gap: space[2], paddingHorizontal: space[1], paddingVertical: space[1] }}
    >
      {vehicles.map((v) => {
        const selected = v.id === selectedId;
        return (
          <Pressable
            key={v.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${vehicleDisplayName(v)}, ${v.registrationNumber}`}
            onPress={() => onSelect(v.id)}
            style={(s) => {
              const st = s as InteractionState;
              return [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[2],
                  minHeight: 52,
                  paddingLeft: space[2],
                  paddingRight: space[4],
                  borderRadius: radius.pill,
                  borderWidth: selected ? 2 : 1,
                  ...glass(c),
                  ...(selected ? { borderColor: c.accent, backgroundColor: c.accentSoft } : st.hovered ? { borderColor: c.borderStrong } : {}),
                } as ViewStyle,
                focusRing(st, c),
                webCursor(),
              ];
            }}
          >
            <View style={{ width: 52, height: 34, borderRadius: radius.pill, backgroundColor: v.photo ? c.heroStart : c.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <VehiclePicture vehicle={v} width={v.photo ? 56 : 46} radius={0} />
            </View>
            <View>
              <AppText variant="label" color={selected ? 'accent' : 'text'} numberOfLines={1}>
                {vehicleDisplayName(v)}
              </AppText>
              <AppText variant="caption" color="textMuted" numberOfLines={1}>
                {plateDisplay(v.registrationNumber)}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
