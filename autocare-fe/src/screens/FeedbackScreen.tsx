import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { isAxiosError } from 'axios';
import { randomUUID } from 'expo-crypto';
import { CircleCheck, Send, Star } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { sendFeedback } from '@/data/sendFeedback';
import { StarRating } from '@/review/StarRating';
import { useRateApp } from '@/review/useRateApp';
import { canReviewInStore } from '@/review/storeReview';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormCard } from '@/components/ui/FormCard';
import { IconTile } from '@/components/ui/IconTile';
import { TextField } from '@/components/ui/TextField';

const MAX_MESSAGE = 2000;

export default function FeedbackScreen() {
  const navigation = useNavigation();
  const ui = useUi();
  const t = ui.review;
  const { isMobile } = useBreakpoint();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const rate = useRateApp();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [canRate, setCanRate] = useState(false);
  // Retrying the same content reuses its id, so the server never stores it twice.
  const attempt = useRef({ content: '', requestId: '' });

  const goBack = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Profile' as never));

  const send = async () => {
    if (!rating) {
      setRatingError(t.ratingRequired);
      return;
    }
    setError(null);
    setSending(true);
    try {
      const content = JSON.stringify([rating, message]);
      if (attempt.current.content !== content) attempt.current = { content, requestId: randomUUID() };
      await sendFeedback({ requestId: attempt.current.requestId, rating, message });
      // The same store option is offered for every rating.
      setCanRate(await canReviewInStore());
      setSent(true);
    } catch (e) {
      const status = isAxiosError(e) ? e.response?.status : undefined;
      setError(status === 429 ? t.tooMany : status === 404 ? ui.featureUnavailableBody : t.sendError);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <Screen back narrow title={t.feedbackTitle} crumbs={[ui.profileTitle, t.feedbackTitle]}>
        <Card>
          <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: space[3] }}>
            <IconTile icon={CircleCheck} tone="success" large />
            <AppText variant="title" align="center">{t.sentTitle}</AppText>
            <AppText variant="small" color="textMuted" align="center">{t.sentBody}</AppText>
          </View>
          <View style={{ gap: space[2], marginTop: space[5] }}>
            <Button label={ui.done} onPress={goBack} />
            {canRate && <Button label={t.rateTitle} icon={Star} variant="secondary" onPress={rate} />}
          </View>
        </Card>
      </Screen>
    );
  }

  const sendButton = (
    <View style={{ gap: space[3] }}>
      {error && (
        <AppText variant="small" color="dangerText" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
      <Button label={t.send} icon={Send} onPress={send} loading={sending} fullWidth />
    </View>
  );
  return (
    <Screen back narrow title={t.feedbackTitle} subtitle={t.feedbackIntro} crumbs={[ui.profileTitle, t.feedbackTitle]} footer={isMobile ? sendButton : undefined}>
      <FormCard>
        <StarRating
          label={t.ratingLabel}
          value={rating}
          error={ratingError}
          disabled={sending}
          onChange={(n) => {
            setRating(n);
            setRatingError(null);
          }}
        />
        <TextField
          label={t.messageLabel}
          optionalLabel={ui.optional}
          hint={isGuest ? t.guestNote : t.accountNote}
          value={message}
          onChangeText={setMessage}
          editable={!sending}
          multiline
          maxLength={MAX_MESSAGE}
        />
      </FormCard>
      {!isMobile && <View style={{ marginTop: space[6], alignSelf: 'flex-end', minWidth: 220, maxWidth: '100%' }}>{sendButton}</View>}
    </Screen>
  );
}
