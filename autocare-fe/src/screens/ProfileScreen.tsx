import { usePlanCopy } from '@/hooks/usePlanCopy';
import React, { useState } from 'react';
import { Platform, Switch, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  BarChart3,
  Bell,
  Crown,
  FileText,
  Globe,
  IdCard,
  Languages,
  LogOut,
  Monitor,
  Moon,
  Fuel,
  LifeBuoy,
  MessageSquareText,
  ShieldCheck,
  Siren,
  Star,
  Sun,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { applyCountry, setLanguage, setThemeMode, toggleSetting, ThemeMode } from '@/redux/slices/settingsSlice';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, space } from '@/design/tokens';
import { UI_STRINGS } from '@/i18n/ui';
import { LANG_LABELS, Lang } from '@/i18n/translations';
import { REGIONS, REGION_ORDER } from '@/utils/currency';
import type { Region } from '@/redux/slices/settingsSlice';
import { initials } from '@/utils/format';
import { RootStackParamList } from '@/navigation/types';
import { useSessionActions } from '@/data/useSessionActions';
import { useRateApp } from '@/review/useRateApp';
import { Screen, TwoColumn } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { ListGroup, ListRow, TitleRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { OptionSheet } from '@/components/ui/SelectField';
import { Sheet } from '@/components/ui/Sheet';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
// Sinhala, Tamil and English are fully translated for the redesign; the older Hindi and
// Russian dictionaries only cover the legacy screens, so they are not offered here.
const LANGS: Lang[] = ['en', 'si', 'ta'];
type TimingKey = 'thirtyDays' | 'fourteenDays' | 'sevenDays' | 'oneDay';
const TIMINGS: TimingKey[] = ['thirtyDays', 'fourteenDays', 'sevenDays', 'oneDay'];

export default function ProfileScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const t = useUi();
  const adminCopy = useAdminCopy();
  const legacy = useTranslation();
  const { c } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const session = useSessionActions();
  const rateApp = useRateApp();
  const { isDesktop } = useBreakpoint();
  const user = useAppSelector((s) => s.auth.user);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const settings = useAppSelector((s) => s.settings);
  const [sheet, setSheet] = useState<'language' | 'notifications' | 'country' | null>(null);
  const [busy, setBusy] = useState(false);

  const plan = useAppSelector((s) => s.vehicles.planTier);
  const planCopy = usePlanCopy();
  const planName = plan === 'homePlus' ? 'RiyaLog Home Plus' : plan === 'home' ? planCopy.pro : legacy.planFree;
  const timingLabel: Record<TimingKey, string> = { thirtyDays: legacy.days30, fourteenDays: legacy.days14, sevenDays: legacy.days7, oneDay: legacy.day1 };
  const region = REGIONS[settings.region];
  const name = user?.name || legacy.guestUser;

  const signOut = async () => {
    if (isGuest) {
      if (await confirm({ title: t.guestSignOutTitle, body: t.guestSignOutBody, confirmLabel: t.signOut })) session.leaveGuest();
      return;
    }
    if (await confirm({ title: t.signOutTitle, body: t.signOutBody, confirmLabel: t.signOut, destructive: true })) await session.signOut();
  };
  const signOutEverywhere = async () => {
    if (!(await confirm({ title: t.signOutEverywhere, body: t.signOutEverywhereBody, confirmLabel: t.signOut, destructive: true }))) return;
    setBusy(true);
    try {
      await session.signOutEverywhere();
    } catch {
      // The device is signed out regardless; nothing more to show.
    } finally {
      setBusy(false);
    }
  };
  const resetGuest = async () => {
    if (await confirm({ title: t.resetGuestTitle, body: t.resetGuestBody, confirmLabel: t.deleteConfirm, destructive: true })) await session.resetGuest();
  };

  const themeSegments: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: t.themeLight },
    { value: 'dark', label: t.themeDark },
    { value: 'system', label: t.themeSystem },
  ];
  const ThemeIcon = settings.themeMode === 'dark' ? Moon : settings.themeMode === 'light' ? Sun : Monitor;

  const profileCard = (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[4] }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="title" color="onPrimary">
            {initials(user?.name) || 'G'}
          </AppText>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <TitleRow trailing={!isGuest && <Badge label={planName} tone="info" />}>
            <AppText variant="title" numberOfLines={3}>
              {name}
            </AppText>
          </TitleRow>
          <AppText variant="small" color="textMuted">
            {isGuest ? t.guestHint : user?.email}
          </AppText>
        </View>
      </View>
      {!isGuest && (
        <Button label={legacy.editProfile} icon={UserRound} variant="secondary" size="md" onPress={() => navigation.navigate('EditProfile')} style={{ marginTop: space[4] }} />
      )}
      {isGuest && (
        <View style={{ marginTop: space[4], padding: space[4], borderRadius: radius.input, backgroundColor: c.accentSoft, gap: space[2] }}>
          <AppText variant="bodyStrong">{t.createAccountCta}</AppText>
          <AppText variant="small" color="textMuted">
            {t.createAccountCtaSub}
          </AppText>
          <Button label={t.createAccountTab} size="md" onPress={() => session.leaveGuest()} />
        </View>
      )}
    </Card>
  );

  const preferences = (
    <View>
      <SectionHeader title={t.preferences} flush />
      <ListGroup>
        <ListRow icon={Languages} title={t.language} trailing={<AppText variant="small" color="textMuted">{LANG_LABELS[settings.language]}</AppText>} chevron onPress={() => setSheet('language')} />
        <ListRow icon={Bell} title={t.notificationsRow} subtitle={t.notificationsSub} trailing={<AppText variant="small" color="textMuted">{settings.pushEnabled ? t.on : t.off}</AppText>} chevron onPress={() => setSheet('notifications')} />
        <ListRow icon={Globe} title={t.countryUnits} trailing={<AppText variant="small" color="textMuted">{`${region.flag} ${settings.currency} · ${settings.distanceUnit}`}</AppText>} chevron onPress={() => setSheet('country')} />
      </ListGroup>
      <Card style={{ marginTop: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[3] }}>
          <ThemeIcon size={20} color={c.textMuted} />
          <AppText variant="bodyStrong">{t.appearance}</AppText>
        </View>
        <SegmentedControl segments={themeSegments} value={settings.themeMode} onChange={(m) => dispatch(setThemeMode(m))} accessibilityLabel={t.appearance} />
      </Card>
    </View>
  );

  const more = (
    <View>
      <SectionHeader title={t.more} flush />
      <ListGroup>
        <ListRow icon={FileText} title={t.documentsWallet} subtitle={t.documentsWalletSub} chevron onPress={() => navigation.navigate('Documents')} />
        <ListRow icon={Fuel} title={t.fuelPassRow} subtitle={t.fuelPassRowSub} chevron onPress={() => navigation.navigate('FuelPass')} />
        <ListRow icon={Siren} title={t.emergencyRow} subtitle={t.emergencyRowSub} chevron onPress={() => navigation.navigate('Emergency')} />
        <ListRow icon={ShieldCheck} title={t.privacySecurity} subtitle={t.privacySecuritySub} chevron onPress={() => navigation.navigate('Privacy')} />
        <ListRow icon={LifeBuoy} title={t.helpTitle} subtitle={t.helpRowSub} chevron onPress={() => navigation.navigate('Help')} />
        {/* Store reviews exist only for the phone apps. */}
        {Platform.OS !== 'web' && <ListRow icon={Star} title={t.review.rateTitle} subtitle={t.review.rateSub} chevron onPress={rateApp} />}
        <ListRow icon={MessageSquareText} title={t.review.feedbackTitle} subtitle={t.review.feedbackSub} chevron onPress={() => navigation.navigate('Feedback')} />
        {!isGuest && user?.isAdmin && <ListRow icon={BarChart3} title={adminCopy.title} subtitle={adminCopy.entrySub} chevron onPress={() => navigation.navigate('AdminDashboard')} />}
        {!isGuest && <ListRow icon={Crown} title={t.plan} trailing={<AppText variant="small" color="textMuted">{planName}</AppText>} chevron onPress={() => navigation.navigate('Subscription')} />}
      </ListGroup>
    </View>
  );

  const accountActions = (
    <View style={{ gap: space[3] }}>
      <Button label={t.signOut} icon={LogOut} variant="secondary" onPress={signOut} />
      {!isGuest && <Button label={t.signOutEverywhere} icon={IdCard} variant="ghost" onPress={signOutEverywhere} loading={busy} />}
      {isGuest && <Button label={t.resetGuestTitle} icon={Trash2} variant="dangerGhost" onPress={resetGuest} />}
    </View>
  );

  return (
    <Screen title={t.profileTitle} subtitle={t.profileSub} crumbs={[t.workspace, t.profileTitle]}>
      {isDesktop ? (
        <TwoColumn
          main={<View style={{ gap: space[6] }}>{preferences}{more}</View>}
          aside={<View style={{ gap: space[5] }}>{profileCard}{accountActions}</View>}
        />
      ) : (
        <View style={{ gap: space[6] }}>
          {profileCard}
          {preferences}
          {more}
          {accountActions}
        </View>
      )}

      <OptionSheet
        visible={sheet === 'language'}
        title={t.language}
        options={LANGS.map((l) => ({ value: l, label: LANG_LABELS[l] }))}
        value={settings.language}
        onClose={() => setSheet(null)}
        onSelect={(l) => {
          dispatch(setLanguage(l));
          setSheet(null);
          toast((UI_STRINGS[l] ?? UI_STRINGS.en).languageChanged);
        }}
      />
      <OptionSheet
        visible={sheet === 'country'}
        title={t.countryUnits}
        options={REGION_ORDER.map((r) => ({ value: r, label: `${REGIONS[r].flag} ${REGIONS[r].label}`, description: `${REGIONS[r].currency} · ${REGIONS[r].distanceUnit}` }))}
        value={settings.region}
        onClose={() => setSheet(null)}
        onSelect={(r: Region) => {
          const info = REGIONS[r];
          dispatch(applyCountry({ region: r, currency: info.currency, distanceUnit: info.distanceUnit }));
          setSheet(null);
          toast(t.saved);
        }}
      />
      <Sheet visible={sheet === 'notifications'} onClose={() => setSheet(null)} title={t.notificationsRow} subtitle={t.notificationsSub} footer={<Button label={t.done} onPress={() => setSheet(null)} fullWidth />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: space[4] }}>
          <AppText variant="bodyStrong" nativeID="push-label">
            {t.pushNotifications}
          </AppText>
          <Switch
            value={settings.pushEnabled}
            onValueChange={() => { dispatch(toggleSetting('pushEnabled')); }}
            trackColor={{ true: c.accent, false: c.borderStrong }}
            thumbColor={c.surface}
            accessibilityLabel={t.pushNotifications}
          />
        </View>
        {!isGuest && settings.emailRemindersAvailable && (
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: space[3], marginBottom: space[4] }}>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{t.emailReminders}</AppText>
              <AppText variant="small" color="textMuted">{t.emailRemindersHint}</AppText>
            </View>
            <Switch
              value={settings.emailReminders}
              onValueChange={() => { dispatch(toggleSetting('emailReminders')); }}
              trackColor={{ true: c.accent, false: c.borderStrong }}
              thumbColor={c.surface}
              accessibilityLabel={t.emailReminders}
            />
          </View>
        )}
        <AppText variant="label" color="textMuted" style={{ marginBottom: space[2] }}>
          {t.notificationTimings}
        </AppText>
        <ChipGroup
          multiple
          options={TIMINGS.map((k) => ({ value: k, label: timingLabel[k] }))}
          selected={TIMINGS.filter((k) => settings[k])}
          onChange={(next) => {
            for (const k of TIMINGS) if (next.includes(k) !== settings[k]) dispatch(toggleSetting(k));
          }}
          accessibilityLabel={t.notificationTimings}
        />
      </Sheet>
    </Screen>
  );
}
