import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronDown, Info, Siren, BookOpen } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import type { UiStrings } from '@/i18n/ui';
import { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import appConfig from '../../app.json';
import { useAppSelector } from '@/redux/hooks';
import { apiClient } from '@/api/client';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const FAQ: [keyof UiStrings, keyof UiStrings][] = [
  ['faqMileageQ', 'faqMileageA'],
  ['faqRemindersQ', 'faqRemindersA'],
  ['faqGuestQ', 'faqGuestA'],
  ['faqDocsQ', 'faqDocsA'],
  ['faqExportQ', 'faqExportA'],
];

export default function HelpScreen() {
  const navigation = useNavigation<Nav>();
  const { c } = useTheme();
  const t = useUi();
  const language = useAppSelector((s) => s.settings.language);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const [tutorialEnabled, setTutorialEnabled] = useState(false);
  useEffect(() => {
    if (isGuest) return;
    let active = true;
    apiClient.get<{ onboardingEnabled: boolean }>('/billing/experience')
      .then(({ data }) => { if (active) setTutorialEnabled(data.onboardingEnabled); }).catch(() => {});
    return () => { active = false; };
  }, [isGuest]);
  const tutorial = language === 'si' ? ['භාවිතය අරඹමු', 'වාහන සටහන් සකසන හැටි බලන්න'] : language === 'ta'
    ? ['தொடக்க வழிகாட்டி', 'வாகனப் பதிவுகளை அமைப்பது எப்படி'] : ['Getting started tutorial', 'See how to set up your vehicle records'];
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <Screen back narrow title={t.helpTitle} subtitle={t.helpSub} crumbs={[t.profileTitle, t.helpTitle]}>
      <SectionHeader title={t.faqTitle} />
      <Card padding={0}>
        {FAQ.map(([q, a], i) => {
          const expanded = openIndex === i;
          return (
            <View key={q} style={i > 0 ? { borderTopWidth: 1, borderColor: c.border } : undefined}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setOpenIndex(expanded ? null : i)}
                style={(s) => {
                  const st = s as InteractionState;
                  return [
                    { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 56, paddingHorizontal: space[4], paddingVertical: space[3] },
                    st.hovered && { backgroundColor: c.surfacePressed },
                    focusRing(st, c),
                    webCursor(),
                  ];
                }}
              >
                <AppText variant="bodyStrong" style={{ flex: 1 }}>
                  {t[q] as string}
                </AppText>
                <ChevronDown size={20} color={c.textMuted} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
              </Pressable>
              {expanded && (
                <AppText variant="small" color="textMuted" style={{ paddingHorizontal: space[4], paddingBottom: space[4] }}>
                  {t[a] as string}
                </AppText>
              )}
            </View>
          );
        })}
      </Card>

      <View style={{ marginTop: space[6] }}>
        <ListGroup>
          {tutorialEnabled && <ListRow icon={BookOpen} title={tutorial[0]} subtitle={tutorial[1]} chevron onPress={() => navigation.navigate('Home', { tutorial: true })} />}
          <ListRow icon={Siren} iconTone="danger" title={t.emergencyRow} subtitle={t.emergencyRowSub} chevron onPress={() => navigation.navigate('Emergency')} />
          <ListRow icon={Info} title={t.appVersion} right={<AppText variant="small" color="textMuted">{appConfig.expo.version}</AppText>} />
        </ListGroup>
      </View>
    </Screen>
  );
}
