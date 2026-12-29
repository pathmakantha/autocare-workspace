import React from 'react';
import { Bell, Check, Droplets, FileText, Fuel, Receipt, ShieldCheck, SquareParking, Wrench } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { UiStrings } from '@/i18n/ui';
import { ReminderItem, kmSubtitle, reminderBadge } from '@/domain/renewals';
import { CostCategory, CostEntry } from '@/domain/costs';
import { formatDate, formatMoney } from '@/utils/format';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';

const REMINDER_ICONS: Record<ReminderItem['icon'], LucideIcon> = {
  insurance: ShieldCheck,
  licence: FileText,
  emission: Check,
  service: Wrench,
  custom: Bell,
};

export const COST_ICONS: Record<CostCategory, LucideIcon> = {
  SERVICE: Wrench,
  REPAIR: Wrench,
  FUEL: Fuel,
  INSURANCE: ShieldCheck,
  LICENCE: FileText,
  PARKING: SquareParking,
  WASH: Droplets,
  OTHER: Receipt,
};

export function ReminderRow({
  item,
  t,
  showVehicle = true,
  onPress,
  divider,
}: {
  item: ReminderItem;
  t: UiStrings;
  showVehicle?: boolean;
  onPress?: () => void;
  divider?: boolean;
}) {
  const badge = reminderBadge(item, t);
  const when =
    item.dateIso && item.dueKm != null
      ? `${formatDate(item.dateIso, t)} · ${kmSubtitle(item.dueKm, t)}`
      : item.dateIso
        ? item.source === 'vehicle'
          ? showVehicle
            ? formatDate(item.dateIso, t)
            : (item.daysLeft != null && item.daysLeft < 0 ? t.expiredOn : t.expiresOn).replace('{date}', formatDate(item.dateIso, t))
          : formatDate(item.dateIso, t)
        : item.dueKm != null
          ? kmSubtitle(item.dueKm, t)
          : '';
  const subtitle = showVehicle ? [item.vehicleName, when].filter(Boolean).join(' · ') : when;
  return (
    <ListRow
      icon={REMINDER_ICONS[item.icon]}
      title={item.title}
      subtitle={subtitle}
      trailing={<Badge label={item.completed ? t.completed : badge.label} tone={item.completed ? 'neutral' : badge.tone} />}
      onPress={onPress}
      divider={divider}
    />
  );
}

export function CostRow({
  entry,
  t,
  vehicleName,
  currency,
  onPress,
  divider,
}: {
  entry: CostEntry;
  t: UiStrings;
  vehicleName?: string;
  currency: string;
  onPress?: () => void;
  divider?: boolean;
}) {
  const sub = [formatDate(entry.date, t, { year: false }), entry.subtitle || vehicleName].filter(Boolean).join(' · ');
  return (
    <ListRow
      icon={COST_ICONS[entry.category]}
      title={entry.title}
      subtitle={sub}
      trailing={
        <AppText variant="bodyStrong" tabular numberOfLines={1}>
          {formatMoney(entry.amount, currency)}
        </AppText>
      }
      onPress={onPress}
      divider={divider}
    />
  );
}
