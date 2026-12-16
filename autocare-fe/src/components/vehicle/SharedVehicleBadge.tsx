import { View } from 'react-native';
import { Users } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useAppSelector } from '@/redux/hooks';
import { radius, space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';

export function useIsOwnedVehicleShared(vehicleId: string) {
  return useAppSelector((s) => s.vehicles.accountPlan === 'family' &&
    s.vehicles.ownedSharedVehicleIds.includes(vehicleId));
}

export function SharedVehicleBadge() {
  const { c } = useTheme();
  const copy = usePlanCopy();
  return (
    <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center',
      gap: space[1], borderRadius: radius.sm, paddingHorizontal: space[2], paddingVertical: space[1],
      backgroundColor: c.infoSoft }}>
      <Users size={14} color={c.infoText} accessible={false} />
      <AppText variant="caption" color={c.infoText}>{copy.sharedBadge}</AppText>
    </View>
  );
}
