import { useVehicles } from '@/hooks/useVehicles';
import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Download, EyeOff, IdCard, Lock, SlidersHorizontal } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { toggleSetting } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useTranslation } from '@/hooks/useTranslation';
import { space } from '@/design/tokens';
import { canExport, downloadJson } from '@/utils/exportReport';
import { todayIso } from '@/utils/format';
import { useSessionActions } from '@/data/useSessionActions';
import { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function PrivacyScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useUi();
  const legacy = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const session = useSessionActions();
  const [busy, setBusy] = useState(false);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const privacyMode = useAppSelector((s) => s.settings.privacyMode);
  const vehicles = useVehicles();
  const serviceRecords = useAppSelector((s) => s.maintenance.records);
  const reminders = useAppSelector((s) => s.reminders.reminders);
  const expenses = useAppSelector((s) => s.expenses.expenses);
  const fuelLogs = useAppSelector((s) => s.fuel.logs);
  const documents = useAppSelector((s) => s.documents.documents);

  const exportData = () => {
    if (!canExport) return toast(t.exportUnavailable, 'error');
    if (downloadJson(`autocare-data-${todayIso()}.json`, {
        exportedAt: new Date().toISOString(),
        vehicles,
        serviceRecords,
        reminders,
        expenses,
        fuelLogs,
        // Image data stays out: it is large, and the files can be opened in the wallet.
        documents: documents.map(({ fileData: _omit, ...rest }) => rest),
      })) toast(t.dataDownloaded);
  };

  const signOutEverywhere = async () => {
    if (!(await confirm({ title: t.signOutEverywhere, body: t.signOutEverywhereBody, confirmLabel: t.signOut, destructive: true }))) return;
    setBusy(true);
    try {
      await session.signOutEverywhere();
    } catch {
      // The device is signed out regardless.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen back narrow title={t.privacySecurity} subtitle={t.privacyPageSub} crumbs={[t.profileTitle, t.privacySecurity]}>
      <ListGroup>
        <ListRow
          icon={EyeOff}
          title={t.privacyModeTitle}
          subtitle={t.privacyModeBody}
          right={
            <Switch
              value={privacyMode}
              onValueChange={() => {
                dispatch(toggleSetting('privacyMode'));
              }}
              accessibilityLabel={t.privacyModeTitle}
              trackColor={{ true: c.accent, false: c.borderStrong }}
              thumbColor="#FFFFFF"
              {...({ activeThumbColor: '#FFFFFF' } as object)}
            />
          }
        />
        <ListRow icon={SlidersHorizontal} title={legacy.appPermissions} chevron onPress={() => navigation.navigate('Permissions')} />
      </ListGroup>

      <View style={{ marginTop: space[6] }}>
        <SectionHeader title={t.exportDataTitle} />
        <ListGroup>
          <ListRow icon={Download} title={t.exportDataTitle} subtitle={canExport ? t.exportDataBody : t.exportUnavailable} chevron={canExport} onPress={exportData} />
        </ListGroup>
      </View>

      {!isGuest && (
        <View style={{ marginTop: space[6] }}>
          <SectionHeader title={t.sessionsTitle} />
          <ListGroup>
            <ListRow icon={IdCard} iconTone="danger" title={t.signOutEverywhere} subtitle={t.signOutEverywhereBody} onPress={busy ? undefined : signOutEverywhere} />
          </ListGroup>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: space[2], marginTop: space[6] }}>
        <Lock size={16} color={c.textMuted} style={{ marginTop: 2 }} />
        <AppText variant="caption" color="textMuted" style={{ flex: 1 }}>
          {t.dataStorageNote}
        </AppText>
      </View>
    </Screen>
  );
}
