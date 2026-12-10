import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { Vehicle } from '@/types/vehicle';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { fmt } from '@/i18n/ui';
import { radius, space } from '@/design/tokens';
import { vehicleDisplayName } from '@/utils/vehicle';
import { IconButton } from '@/components/ui/Button';
import { Tone } from '@/components/ui/Badge';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { VehicleHeroCard } from './VehicleHeroCard';

/**
 * Swipeable row of vehicle hero cards, one per page, primary first. Dots and arrows
 * below give mouse and keyboard users the same control as a swipe, and the page shown
 * is reported up so the cards under it can follow the selected vehicle.
 */
export function VehicleCarousel({
  vehicles,
  status,
  actionLabel,
  onOpen,
  onIndexChange,
}: {
  vehicles: Vehicle[];
  status: (v: Vehicle) => { label: string; tone: Tone };
  actionLabel: string;
  onOpen: (v: Vehicle) => void;
  onIndexChange?: (i: number) => void;
}) {
  const t = useUi();
  const { c } = useTheme();
  const ref = useRef<ScrollView>(null);
  const [w, setW] = useState(0);
  const [index, setIndex] = useState(0);
  const count = vehicles.length;

  // Keep the page in range when vehicles are removed, and jump back to the start when
  // the primary vehicle changes (it moves to page one).
  const firstId = vehicles[0]?.id;
  useEffect(() => {
    setIndex(0);
    ref.current?.scrollTo({ x: 0, animated: false });
  }, [firstId]);
  useEffect(() => {
    if (index > count - 1) go(Math.max(0, count - 1), false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  useEffect(() => onIndexChange?.(index), [index, onIndexChange]);

  const go = (i: number, animated = true) => {
    const next = Math.max(0, Math.min(count - 1, i));
    setIndex(next);
    ref.current?.scrollTo({ x: next * w, animated });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!w) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / w);
    if (i !== index && i >= 0 && i < count) setIndex(i);
  };

  const eyebrow = (i: number) => (i === 0 ? t.primaryVehicle : fmt(t.vehicleOfCount, { n: i + 1, total: count }));

  if (count <= 1) {
    const v = vehicles[0];
    return v ? <VehicleHeroCard vehicle={v} eyebrow={t.primaryVehicle} status={status(v)} actionLabel={actionLabel} onPress={() => onOpen(v)} /> : null;
  }

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        // Room for the card shadow, which a horizontal scroller would otherwise clip.
        style={{ marginHorizontal: -space[1] }}
        contentContainerStyle={{ paddingVertical: space[1] }}
      >
        {vehicles.map((v, i) => (
          <View key={v.id} style={{ width: w || undefined, paddingHorizontal: space[1] }} accessibilityElementsHidden={i !== index} importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>
            <VehicleHeroCard vehicle={v} eyebrow={eyebrow(i)} status={status(v)} actionLabel={actionLabel} onPress={() => onOpen(v)} />
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], marginTop: space[3] }}>
        <IconButton icon={ChevronLeft} label={t.previousVehicle} onPress={index > 0 ? () => go(index - 1) : undefined} />
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
          {vehicles.map((v, i) => {
            const active = i === index;
            return (
              <Pressable
                key={v.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={vehicleDisplayName(v)}
                onPress={() => go(i)}
                hitSlop={8}
                style={(s) => [
                  { padding: 6, borderRadius: radius.pill },
                  focusRing(s as InteractionState, c),
                  webCursor(),
                ]}
              >
                <View style={{ width: active ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: active ? c.accent : c.borderStrong }} />
              </Pressable>
            );
          })}
        </View>
        <IconButton icon={ChevronRight} label={t.nextVehicle} onPress={index < count - 1 ? () => go(index + 1) : undefined} />
      </View>
    </View>
  );
}
