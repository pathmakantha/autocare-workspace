import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { radius, space } from '@/design/tokens';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { usePlanPrices } from '@/hooks/usePlanPrices';
import { useTheme } from '@/hooks/useTheme';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { AppText } from '@/components/ui/AppText';

export type UpgradeReason = 'vehicle-limit' | 'locked-vehicle' | 'sharing';

export function PlanUpgradeSheet({ reason, atProLimit = false, onClose }: {
  reason: UpgradeReason | null;
  atProLimit?: boolean;
  onClose: () => void;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = usePlanCopy();
  const prices = usePlanPrices(reason !== null);
  const { c } = useTheme();
  const title = reason === 'locked-vehicle' ? copy.locked : copy.upgrade;
  const message = reason === 'locked-vehicle' ? copy.lockedBody :
    reason === 'sharing' ? copy.sharingUpgrade : atProLimit ? copy.proLimit : copy.limitUpgrade;
  const rows = [
    { name: copy.upgradeFree, capacity: copy.freeVehicles },
    { name: copy.pro, capacity: copy.homeVehicles, featured: true, note: prices.home },
    { name: 'RiyaLog Home Plus', capacity: copy.plusVehicles, note: prices.homePlus },
  ];

  return (
    <Sheet visible={reason !== null} onClose={onClose} title={title} subtitle={message}
      width={440} compact footer={<Button label={copy.plans} onPress={() => {
        onClose();
        navigation.navigate('Subscription');
      }} />}>
      <View style={{ borderRadius: radius.input, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
        {rows.map(({ name, capacity, featured, note }, index) => (
          <View key={name} style={{
            paddingHorizontal: space[3], paddingVertical: space[2],
            flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
            alignItems: 'center', gap: space[1],
            borderTopWidth: index ? 1 : 0, borderTopColor: c.border,
            backgroundColor: featured ? c.accentSoft : c.surface,
          }}>
            <View style={{ flexShrink: 1, gap: space[1] }}>
              <AppText variant="label" color={featured ? 'accent' : 'text'}>{name}</AppText>
              {note && <AppText variant="caption" color="textMuted">{note}</AppText>}
            </View>
            <AppText variant="small" color="textMuted">{capacity}</AppText>
          </View>
        ))}
      </View>
    </Sheet>
  );
}
