import React, { useState } from 'react';
import { View } from 'react-native';
import { ChevronRight, QrCode as QrIcon } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { fmt } from '@/i18n/ui';
import { REGIONS } from '@/utils/regions';
import { radius, space } from '@/design/tokens';
import { Vehicle } from '@/types/vehicle';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { IconTile } from '@/components/ui/IconTile';
import { Sheet } from '@/components/ui/Sheet';
import { QrCode } from './QrCode';

/**
 * Home shortcut to the fuel pass. With a QR saved, one tap shows it full size, ready for
 * the pump, without leaving Home. Without one, it opens the Fuel screen to import it.
 * Only shown where the National Fuel Pass exists (Sri Lanka).
 */
export function FuelPassQuickCard({ vehicles, onOpenFuel }: { vehicles: Vehicle[]; onOpenFuel: () => void }) {
  const ui = useUi();
  const { c } = useTheme();
  const region = useAppSelector((s) => s.settings.region);
  const passes = useAppSelector((s) => s.fuel.passes);
  const [open, setOpen] = useState(false);
  const withPass = vehicles.filter((v) => passes[v.id]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!(REGIONS[region] || REGIONS.OTHER).features.fuelPass || vehicles.length === 0) return null;

  const shown = withPass.find((v) => v.id === selectedId) ?? withPass[0];
  const hasPass = !!shown;

  return (
    <>
      <Card
        onPress={hasPass ? () => setOpen(true) : onOpenFuel}
        accessibilityLabel={hasPass ? ui.fuelQuickShow : ui.fuelQuickAdd}
        padding={space[4]}
        style={{ marginTop: space[4] }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          {hasPass ? (
            <View style={{ padding: 4, borderRadius: radius.sm, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: c.border }}>
              <QrCode value={passes[shown.id].qr} size={40} />
            </View>
          ) : (
            <IconTile icon={QrIcon} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {ui.fuelQuickTitle}
            </AppText>
            <AppText variant="caption" color="textMuted" numberOfLines={2}>
              {hasPass ? fmt(ui.fuelQuickShowSub, { plate: shown.registrationNumber }) : ui.fuelQuickAddSub}
            </AppText>
          </View>
          <ChevronRight size={20} color={c.textMuted} />
        </View>
      </Card>

      {hasPass && (
        <Sheet visible={open} onClose={() => setOpen(false)} title={ui.fuelQuickTitle} subtitle={shown.registrationNumber}>
          {withPass.length > 1 && (
            <View style={{ marginBottom: space[4] }}>
              <ChipGroup
                options={withPass.map((v) => ({ value: v.id, label: v.registrationNumber }))}
                selected={[shown.id]}
                onChange={(v) => v[0] && setSelectedId(v[0])}
                accessibilityLabel={ui.vehicle}
              />
            </View>
          )}
          <View style={{ alignItems: 'center' }}>
            <View style={{ padding: space[4], borderRadius: radius.card, backgroundColor: '#FFFFFF' }}>
              <QrCode value={passes[shown.id].qr} size={280} />
            </View>
            <AppText variant="h2" style={{ marginTop: space[3] }}>
              {shown.registrationNumber}
            </AppText>
            <AppText variant="caption" color="textMuted" style={{ marginTop: space[1], textAlign: 'center' }}>
              {ui.fuelQuickBrightness}
            </AppText>
            <AppText
              variant="small"
              color="accent"
              onPress={() => {
                setOpen(false);
                onOpenFuel();
              }}
              style={{ marginTop: space[4], paddingVertical: space[2] }}
              accessibilityRole="link"
            >
              {ui.fuelQuickManage}
            </AppText>
          </View>
        </Sheet>
      )}
    </>
  );
}
