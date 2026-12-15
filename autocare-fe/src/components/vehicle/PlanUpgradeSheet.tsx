import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { space } from '@/design/tokens';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useUi } from '@/hooks/useUi';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';

export type UpgradeReason = 'vehicle-limit' | 'locked-vehicle' | 'sharing';

export function PlanUpgradeSheet({ reason, atProLimit = false, onClose }: {
  reason: UpgradeReason | null;
  atProLimit?: boolean;
  onClose: () => void;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = usePlanCopy();
  const ui = useUi();
  const title = reason === 'locked-vehicle' ? copy.locked : copy.upgrade;
  const message = reason === 'locked-vehicle' ? copy.lockedBody :
    reason === 'sharing' ? copy.planSharing : atProLimit ? copy.proLimit : copy.limit;

  const viewPlans = () => {
    onClose();
    navigation.navigate('Subscription');
  };

  return (
    <Sheet visible={reason !== null} onClose={onClose} title={title}
      subtitle={message}
      footer={<>
        <Button label={copy.plans} onPress={viewPlans} />
        <Button label={ui.close} variant="secondary" onPress={onClose} />
      </>}>
      <View style={{ gap: space[2] }}>
        <Card style={{ gap: space[1] }}>
          <AppText variant="label">{copy.upgradeFree}</AppText>
          <AppText variant="small" color="textMuted">{copy.freeVehicles}</AppText>
        </Card>
        <Card style={{ gap: space[1] }}>
          <AppText variant="label">{copy.pro}</AppText>
          <AppText variant="small" color="textMuted">{copy.homeVehicles} · {copy.planSharing}</AppText>
        </Card>
        <Card style={{ gap: space[1] }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
            <AppText variant="label">RiyaLog Home Plus</AppText>
            <Badge label={copy.homePlusStatus} tone="info" />
          </View>
          <AppText variant="small" color="textMuted">{copy.plusVehicles}</AppText>
        </Card>
      </View>
    </Sheet>
  );
}
