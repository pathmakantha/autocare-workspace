import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MessageSquareText, Star, X } from 'lucide-react-native';
import type { RootStackParamList } from '@/navigation/types';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';
import { Button, IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { reviewPrompt } from './reviewPrompt';
import { canReviewInStore } from './storeReview';
import { useRateApp } from './useRateApp';

/**
 * An inline card on Home, never a pop-up, so it cannot cover a form or onboarding.
 * It offers both choices to everyone and does not ask whether they like the app first.
 */
export function ReviewPromptCard() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const t = useUi().review;
  const rate = useRateApp();
  const ready = useSyncExternalStore(reviewPrompt.subscribe, reviewPrompt.isReady, reviewPrompt.isReady);
  const [canRate, setCanRate] = useState(false);

  useEffect(() => {
    let active = true;
    if (ready) canReviewInStore().then((v) => active && setCanRate(v));
    return () => {
      active = false;
    };
  }, [ready]);
  // Home stays mounted under other screens: count it only once it is really in view.
  useFocusEffect(
    useCallback(() => {
      if (ready) void reviewPrompt.markShown();
    }, [ready])
  );
  if (!ready) return null;

  return (
    <Card style={{ marginBottom: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2] }}>
        <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
          <AppText variant="bodyStrong" accessibilityRole="header" aria-level={2}>
            {t.promptTitle}
          </AppText>
          <AppText variant="small" color="textMuted">
            {canRate ? t.promptBody : t.promptBodyFeedback}
          </AppText>
        </View>
        <IconButton icon={X} label={t.dismiss} onPress={() => void reviewPrompt.dismiss()} style={{ marginTop: -space[2], marginRight: -space[2] }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[3] }}>
        {canRate && (
          <Button
            label={t.rateTitle}
            icon={Star}
            variant="secondary"
            size="md"
            fullWidth={false}
            onPress={() => {
              void reviewPrompt.finish();
              void rate();
            }}
          />
        )}
        <Button
          label={t.feedbackTitle}
          icon={MessageSquareText}
          variant="secondary"
          size="md"
          fullWidth={false}
          onPress={() => {
            void reviewPrompt.finish();
            navigation.navigate('Feedback');
          }}
        />
      </View>
    </Card>
  );
}
