import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useUi } from '@/hooks/useUi';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { openStoreReview } from './storeReview';

/** "Rate RiyaLog", with a private-feedback alternative where no store review can open. */
export function useRateApp() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const t = useUi().review;
  const confirm = useConfirm();
  const toast = useToast();
  return useCallback(async () => {
    const result = await openStoreReview();
    if (result === 'requested') toast(t.requested, 'info');
    if (result === 'unavailable' && (await confirm({ title: t.unavailableTitle, body: t.unavailableBody, confirmLabel: t.feedbackTitle }))) {
      navigation.navigate('Feedback');
    }
  }, [navigation, t, confirm, toast]);
}
