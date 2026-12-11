import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Lock } from 'lucide-react-native';
import type { RootStackParamList } from '@/navigation/types';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useUi } from '@/hooks/useUi';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/Feedback';
import { Screen } from '@/components/shell/Screen';

export function UpgradeNotice({ locked = false, atProLimit = false }: { locked?: boolean; atProLimit?: boolean }) {
  const [open, setOpen] = useState(true);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = usePlanCopy();
  const ui = useUi();
  const title = locked ? copy.locked : copy.upgrade;
  const message = locked ? copy.lockedBody : atProLimit ? copy.proLimit : copy.limit;
  const viewPlans = () => {
    setOpen(false);
    navigation.navigate('Subscription');
  };
  return (
    <Screen back title={title} narrow>
      <EmptyState icon={Lock} title={title} body={message} actionLabel={copy.plans} onAction={viewPlans} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}
        footer={<Button label={atProLimit ? ui.close : copy.plans} onPress={atProLimit ? () => setOpen(false) : viewPlans} />}>
        <AppText>{message}</AppText>
      </Sheet>
    </Screen>
  );
}
