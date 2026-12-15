import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Lock } from 'lucide-react-native';
import type { RootStackParamList } from '@/navigation/types';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { PlanUpgradeSheet } from './PlanUpgradeSheet';
import { EmptyState } from '@/components/ui/Feedback';
import { Screen } from '@/components/shell/Screen';

export function UpgradeNotice({ locked = false, atProLimit = false }: { locked?: boolean; atProLimit?: boolean }) {
  const [open, setOpen] = useState(true);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = usePlanCopy();
  const title = locked ? copy.locked : copy.upgrade;
  const message = locked ? copy.lockedBody : atProLimit ? copy.proLimit : copy.limit;
  const viewPlans = () => {
    setOpen(false);
    navigation.navigate('Subscription');
  };
  return (
    <Screen back title={title} narrow>
      <EmptyState icon={Lock} title={title} body={message} actionLabel={copy.plans} onAction={viewPlans} />
      <PlanUpgradeSheet reason={open ? (locked ? 'locked-vehicle' : 'vehicle-limit') : null}
        atProLimit={atProLimit} onClose={() => setOpen(false)} />
    </Screen>
  );
}
