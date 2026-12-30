import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { BellRing, Check, Circle, Fuel, Gift, Wrench, CarFront } from 'lucide-react-native';
import { apiClient } from '@/api/client';
import { useAppSelector } from '@/redux/hooks';
import type { RootStackParamList } from '@/navigation/types';
import { space } from '@/design/tokens';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useVehicles } from '@/hooks/useVehicles';
import { formatDate, toIsoDate } from '@/utils/format';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { canBuyHere } from '@/hooks/useDodoBilling';
import { formatPrice, usePriceLabel } from '@/hooks/usePlanPrices';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Sheet } from '@/components/ui/Sheet';

type Config = { onboardingEnabled: boolean; checklistEnabled: boolean; trialEnabled: boolean;
  trialDays: number; trialAvailable: boolean; trialUntil: string | null; trialRenews?: boolean;
  trialPrice?: { currency: string; amount: number } };
type Copy = { title: string; intro: string; steps: string[]; actions: string[]; checklist: string;
  tutorial: string; next: string; skip: string; done: string; trial: string; trialBody: string;
  claim: string; active: string; renews: string; plans: string; of: string; complete: string;
  trialBadge: string; benefits: string[]; stepBodies: string[] };
const copy: Record<string, Copy> = {
  en: { title: 'Get started with RiyaLog', intro: 'A few steps to keep your vehicle records in one place.',
    steps: ['Add your first vehicle', 'Record a service', 'Add a fuel log', 'Set a renewal reminder'],
    actions: ['Add vehicle', 'Add service', 'Add fuel', 'Open reminders'], checklist: 'Your setup', tutorial: 'Show me how',
    next: 'Next', skip: 'Skip', done: 'Done', trial: 'Try Home free',
    trialBody: 'Add a bank card and pay {zero} today. From {date} Home renews at {price} until you cancel. Cancel before then and you pay nothing.',
    claim: 'Start free trial', active: 'Home trial ends {date}', renews: 'Home is free until {date}. After that it renews automatically.', plans: 'See plans', of: 'of', complete: 'complete',
    trialBadge: '{days} days free', benefits: ['Up to 3 vehicles', 'Vehicle sharing', 'Email reminders'],
    stepBodies: ['Keep vehicle details and renewal dates together.', 'Build a service history with mileage and cost.', 'See fuel spending and efficiency over time.', 'Stay ahead of licence and insurance renewals.'] },
  si: { title: 'RiyaLog භාවිතය අරඹමු', intro: 'වාහනයේ තොරතුරු එක තැනක තබා ගැනීමට පියවර කිහිපයක්.',
    steps: ['පළමු වාහනය එක් කරන්න', 'සේවාවක් සටහන් කරන්න', 'ඉන්ධන සටහනක් එක් කරන්න', 'අලුත් කිරීමේ මතක් කිරීමක් සකසන්න'],
    actions: ['වාහනය එක් කරන්න', 'සේවාව එක් කරන්න', 'ඉන්ධන එක් කරන්න', 'මතක් කිරීම් බලන්න'], checklist: 'ඔබේ ආරම්භය', tutorial: 'භාවිතය බලන්න',
    next: 'ඊළඟ', skip: 'මඟ හරින්න', done: 'අවසන්', trial: 'Home නොමිලේ අත්හදා බලන්න',
    trialBody: 'බැංකු කාඩ්පතක් එක් කර අද {zero} ගෙවන්න. {date} සිට අවලංගු කරන තුරු {price} ලෙස Home අලුත් වේ. ඊට පෙර අවලංගු කළහොත් කිසිවක් අය නොවේ.',
    claim: 'නොමිලේ අත්හදා බලන්න', active: 'Home අත්හදා බැලීම අවසන් වන්නේ {date}', renews: '{date} දක්වා Home නොමිලේ. ඉන්පසු ස්වයංක්‍රීයව අලුත් වේ.', plans: 'සැලසුම් බලන්න', of: 'න්', complete: 'සම්පූර්ණයි',
    trialBadge: 'දින {days}ක් නොමිලේ', benefits: ['වාහන 3ක් දක්වා', 'වාහන බෙදාගැනීම', 'ඊමේල් මතක් කිරීම්'],
    stepBodies: ['වාහනයේ තොරතුරු සහ අලුත් කිරීමේ දිනයන් එක තැනක තබාගන්න.', 'කිලෝමීටර් සහ වියදම් සමඟ සේවා ඉතිහාසය සටහන් කරන්න.', 'ඉන්ධන වියදම් සහ කාර්යක්ෂමතාව බලන්න.', 'බලපත්‍රය සහ රක්ෂණය අලුත් කරන දිනයන් මඟ නොහැරෙන්න.'] },
  ta: { title: 'RiyaLog ஐத் தொடங்குங்கள்', intro: 'உங்கள் வாகனப் பதிவுகளை ஒரே இடத்தில் வைத்திருக்க சில படிகள்.',
    steps: ['முதல் வாகனத்தைச் சேர்க்கவும்', 'சேவையைப் பதிவு செய்யவும்', 'எரிபொருள் பதிவைச் சேர்க்கவும்', 'புதுப்பிப்பு நினைவூட்டலை அமைக்கவும்'],
    actions: ['வாகனம் சேர்க்கவும்', 'சேவை சேர்க்கவும்', 'எரிபொருள் சேர்க்கவும்', 'நினைவூட்டல்கள்'], checklist: 'உங்கள் தொடக்கம்', tutorial: 'எப்படிச் செய்வது',
    next: 'அடுத்து', skip: 'தவிர்', done: 'முடி', trial: 'Home இலவசமாக முயற்சி செய்யுங்கள்',
    trialBody: 'வங்கி அட்டையைச் சேர்த்து இன்று {zero} செலுத்துங்கள். {date} முதல் ரத்து செய்யும் வரை Home {price} விலையில் புதுப்பிக்கப்படும். அதற்கு முன் ரத்து செய்தால் கட்டணம் இல்லை.',
    claim: 'இலவச முயற்சியைத் தொடங்கு', active: 'Home முயற்சி முடியும் நாள் {date}', renews: '{date} வரை Home இலவசம். பின்னர் தானாகப் புதுப்பிக்கப்படும்.', plans: 'திட்டங்களைப் பார்க்க', of: 'இல்', complete: 'முடிந்தது',
    trialBadge: '{days} நாட்கள் இலவசம்', benefits: ['3 வாகனங்கள் வரை', 'வாகனப் பகிர்வு', 'மின்னஞ்சல் நினைவூட்டல்கள்'],
    stepBodies: ['வாகன விவரங்களையும் புதுப்பிப்பு நாட்களையும் ஒரே இடத்தில் வையுங்கள்.', 'தூரம் மற்றும் செலவுடன் சேவை வரலாற்றைப் பதிவுசெய்யுங்கள்.', 'எரிபொருள் செலவையும் திறனையும் பாருங்கள்.', 'உரிமம் மற்றும் காப்பீடு புதுப்பிப்புகளைத் தவறவிடாதீர்கள்.'] },
};
const stepIcons = [CarFront, Wrench, Fuel, BellRing];

export function GettingStarted({ replay = false, onReplayOpened }: { replay?: boolean; onReplayOpened?: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { c } = useTheme();
  const { isMobile } = useBreakpoint();
  const user = useAppSelector((s) => s.auth.user);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const language = useAppSelector((s) => s.settings.language);
  // Unlocked vehicles only, primary first: the steps open a form for the first one.
  const vehicles = useVehicles();
  const records = useAppSelector((s) => s.maintenance.records);
  const fuelLogs = useAppSelector((s) => s.fuel.logs);
  const reminders = useAppSelector((s) => s.reminders.reminders);
  const vehiclesReady = useAppSelector((s) => s.vehicles.loaded && s.vehicles.status === 'idle');
  const t = copy[language] ?? copy.en;
  const ui = useUi();
  const priceLabel = usePriceLabel();
  const [config, setConfig] = useState<Config | null>(null);
  const [step, setStep] = useState<number | null>(null);
  /** The account whose first-use tutorial has not been closed on this device. */
  const [unseenFor, setUnseenFor] = useState<string | null>(null);
  const key = `riyalog:onboarding:${user?.id}`;
  React.useEffect(() => {
    if (replay && config?.onboardingEnabled && !isGuest) { setStep(0); onReplayOpened?.(); }
  }, [replay, config?.onboardingEnabled, isGuest, onReplayOpened]);
  // Existing accounts already know the app, so only an account without vehicles gets it unasked.
  React.useEffect(() => {
    if (config?.onboardingEnabled && unseenFor && unseenFor === user?.id && vehiclesReady && !vehicles.length) {
      setUnseenFor(null);
      setStep(0);
    }
  }, [config?.onboardingEnabled, unseenFor, user?.id, vehiclesReady, vehicles.length]);
  React.useEffect(() => { setConfig(null); setStep(null); setUnseenFor(null); }, [isGuest, user?.id]);
  useFocusEffect(useCallback(() => {
    const id = user?.id;
    if (isGuest || !id) return;
    let active = true;
    apiClient.get<Config>('/billing/experience').then(async ({ data }) => {
      if (!active) return;
      setConfig(data);
      if (data.onboardingEnabled && !(await AsyncStorage.getItem(key)) && active) setUnseenFor(id);
    }).catch(() => { /* Keep the dashboard usable if the API is unavailable. */ });
    return () => { active = false; };
  }, [isGuest, user?.id, key]));

  const completed = [vehicles.length > 0, records.length > 0, fuelLogs.length > 0, reminders.length > 0];
  const count = completed.filter(Boolean).length;
  const close = () => { setStep(null); AsyncStorage.setItem(key, '1').catch(() => {}); };
  const go = (index: number) => {
    close();
    if (index === 0) navigation.navigate('VehicleForm');
    if (index === 1) {
      if (vehicles[0]) navigation.navigate('ServiceForm', { vehicleId: vehicles[0].id });
      else navigation.navigate('VehicleForm');
    }
    if (index === 2) {
      if (vehicles[0]) navigation.navigate('FuelPass');
      else navigation.navigate('VehicleForm');
    }
    if (index === 3) {
      if (vehicles[0]) navigation.navigate('ReminderForm', { vehicleId: vehicles[0].id });
      else navigation.navigate('VehicleForm');
    }
  };
  if (isGuest || !config) return null;
  return <View style={{ gap: space[4], marginBottom: space[5] }}>
    {config.checklistEnabled && count < completed.length && <Card flat style={{ gap: space[3] }}>
      <View style={{ flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', gap: space[2] }}>
        <View style={{ flex: isMobile ? undefined : 1, minWidth: 0 }}>
          <AppText variant="title" accessibilityRole="header">{t.checklist}</AppText>
          <AppText variant="small" color="textMuted">{t.intro}</AppText>
        </View>
        <Badge label={`${count} / ${completed.length} ${t.complete}`} tone="info" />
      </View>
      <ProgressBar value={count / completed.length * 100} label={t.checklist} />
      <View style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: space[1] }}>
        {completed.map((done, i) => <ListRow key={i} icon={stepIcons[i]} iconTone={done ? 'success' : 'neutral'}
          title={t.steps[i]} right={done ? <Check size={20} color={c.successText} /> : <Circle size={18} color={c.borderStrong} />}
          chevron={!done} divider={i < completed.length - 1} onPress={done ? undefined : () => go(i)} />)}
      </View>
      {config.onboardingEnabled && <Button label={t.tutorial} variant="ghost" size="md" onPress={() => setStep(0)} />}
    </Card>}
    {config.trialAvailable && !!config.trialPrice && canBuyHere && <Card flat style={{ gap: space[3], borderColor: c.accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[3] }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Gift size={22} color={c.accent} />
        </View>
        <View style={{ flex: 1, minWidth: 150 }}>
          <AppText variant="title" accessibilityRole="header">{t.trial}</AppText>
          <Badge label={t.trialBadge.replace('{days}', String(config.trialDays))} tone="info" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {t.benefits.map((benefit) => <View key={benefit} style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], marginRight: space[2] }}>
          <Check size={15} color={c.successText} /><AppText variant="small">{benefit}</AppText>
        </View>)}
      </View>
      <AppText variant="small" color="textMuted">{t.trialBody
        .replace('{zero}', formatPrice(config.trialPrice.currency, 0))
        .replace('{price}', priceLabel(config.trialPrice.currency, config.trialPrice.amount, 'month'))
        .replace('{date}', formatDate(toIsoDate(new Date(Date.now() + config.trialDays * 86_400_000)), ui, { year: true }))}</AppText>
      <Button label={t.claim} onPress={() => navigation.navigate('Subscription', { trial: '1' })} />
    </Card>}
    {!!config.trialUntil && <Card flat style={{ gap: space[3] }}>
      <AppText variant="bodyStrong">{(config.trialRenews ? t.renews : t.active).replace('{date}', formatDate(toIsoDate(new Date(config.trialUntil)), ui, { year: true }))}</AppText>
      <Button label={t.plans} variant="secondary" size="md" onPress={() => navigation.navigate('Subscription')} />
    </Card>}
    {step !== null && config.onboardingEnabled && <Sheet visible onClose={close} title={t.title} subtitle={t.intro}
      footer={<View style={{ gap: space[2] }}><Button label={t.actions[step]} onPress={() => go(step)} />
        <Button label={step === t.steps.length - 1 ? t.done : t.next} variant="secondary" onPress={() => step === t.steps.length - 1 ? close() : setStep(step + 1)} />
        <Button label={t.skip} variant="ghost" onPress={close} /></View>}>
      <View style={{ gap: space[4], paddingVertical: space[3] }}>
        <Badge label={`${step + 1} / ${t.steps.length}`} tone="info" />
        <AppText variant="h2">{t.steps[step]}</AppText>
        <AppText color="textMuted">{t.stepBodies[step]}</AppText>
      </View>
    </Sheet>}
  </View>;
}
