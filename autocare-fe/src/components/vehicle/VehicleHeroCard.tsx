import { useSvgId } from '@/design/svgId';
import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { elevation, motion, radius, space } from '@/design/tokens';
import type { Vehicle } from '@/types/vehicle';
import { AppText } from '@/components/ui/AppText';
import { Badge, Tone } from '@/components/ui/Badge';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { formatKm } from '@/utils/format';
import { fuelLabel, plateDisplay, vehicleCategory, vehicleDisplayName } from '@/utils/vehicle';
import { VehicleIllustration } from './VehicleIllustration';
import { vehicleBodyStyle } from '@/domain/bodyStyle';

/** Navy hero card: name, plate, illustration, mileage and the primary action. */
export function VehicleHeroCard({
  vehicle,
  eyebrow,
  status,
  actionLabel,
  onPress,
}: {
  vehicle: Vehicle;
  eyebrow?: string;
  status?: { label: string; tone: Tone };
  actionLabel: string;
  onPress: () => void;
}) {
  const { c, dark } = useTheme();
  const heroId = useSvgId('hero');
  const t = useUi();
  const reduced = useReducedMotion();
  const [w, setW] = useState(340);
  const [h, setH] = useState(360);
  const onLayout = (e: LayoutChangeEvent) => {
    setW(e.nativeEvent.layout.width);
    setH(e.nativeEvent.layout.height);
  };
  const name = vehicleDisplayName(vehicle);
  const meta = [vehicle.year, fuelLabel(vehicle.fuelType, t)].filter(Boolean).join(' · ');
  const illoWidth = Math.min(w - space[10], 460);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${vehicle.registrationNumber}, ${t.currentMileage} ${formatKm(vehicle.mileage, t)}. ${actionLabel}`}
      onPress={onPress}
      onLayout={onLayout}
      style={(s) => {
        const st = s as InteractionState;
        return [
          {
            borderRadius: radius.lg + 4,
            overflow: 'hidden',
            padding: space[6],
            ...elevation(2, c, dark),
            transform: [{ scale: st.pressed && !reduced ? motion.pressScale : 1 }],
          } as ViewStyle,
          focusRing(st, c),
          webCursor(),
        ];
      }}
    >
      <Svg width={w} height={h} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Defs>
          <LinearGradient id={heroId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.heroStart} />
            <Stop offset="1" stopColor={c.heroEnd} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#${heroId})`} />
      </Svg>

      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {eyebrow && (
            <AppText variant="small" color={c.onHeroMuted}>
              {eyebrow}
            </AppText>
          )}
          <AppText variant="h1" color={c.onHero} numberOfLines={2}>
            {name}
          </AppText>
          <View
            style={{
              alignSelf: 'flex-start',
              marginTop: space[2],
              borderWidth: 1.5,
              borderColor: 'rgba(255,255,255,0.55)',
              borderRadius: radius.sm,
              paddingHorizontal: space[3],
              paddingVertical: 2,
            }}
          >
            <AppText variant="bodyStrong" color={c.onHero} style={{ letterSpacing: 2 }} numberOfLines={1}>
              {plateDisplay(vehicle.registrationNumber)}
            </AppText>
          </View>
        </View>
        {status && <Badge label={status.label} tone={status.tone} />}
      </View>

      <View style={{ alignItems: 'center', marginVertical: space[4] }}>
        <VehicleIllustration bodyStyle={vehicleBodyStyle(vehicle)} width={illoWidth} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space[3], flexWrap: 'wrap' }}>
        <View>
          <AppText variant="small" color={c.onHeroMuted}>
            {t.currentMileage}
          </AppText>
          <AppText variant="metric" color={c.onHero} tabular>
            {formatKm(vehicle.mileage, t)}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {!!meta && (
            <AppText variant="small" color={c.onHeroMuted}>
              {meta}
            </AppText>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <AppText variant="bodyStrong" color={c.onHero}>
              {actionLabel}
            </AppText>
            <ChevronRight size={18} color={c.onHero} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}
