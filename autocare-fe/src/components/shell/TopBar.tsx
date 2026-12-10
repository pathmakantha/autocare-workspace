import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo } from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { ArrowLeft, Bell } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useAppSelector } from '@/redux/hooks';
import { radius, space, size } from '@/design/tokens';
import { initials } from '@/utils/format';
import { goToTab, navigationRef } from '@/navigation/navigationRef';
import { buildReminderItems } from '@/domain/renewals';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/Button';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { BrandMark } from './BrandMark';

/** Count of reminders needing attention within 14 days / 500 km — drives the bell dot. */
function useUrgentCount() {
  const t = useUi();
  const vehicles = useVehicles();
  const records = useAppSelector((s) => s.maintenance.records);
  const reminders = useAppSelector((s) => s.reminders.reminders);
  return useMemo(
    () =>
      buildReminderItems(vehicles, records, reminders, t).filter(
        (i) => !i.completed && ((i.daysLeft != null && i.daysLeft <= 14) || (i.kmLeft != null && i.kmLeft <= 500))
      ).length,
    [vehicles, records, reminders, t]
  );
}

export function Avatar({ onPress }: { onPress?: () => void }) {
  const { c } = useTheme();
  const t = useUi();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.openProfile}
      onPress={onPress}
      style={(s) => [
        {
          width: size.touch,
          height: size.touch,
          borderRadius: radius.pill,
          backgroundColor: c.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        } as ViewStyle,
        focusRing(s as InteractionState, c),
        webCursor(),
      ]}
    >
      <AppText variant="label" color="accent">
        {initials(user?.name)}
      </AppText>
    </Pressable>
  );
}

/**
 * Phones: brand mark (or back arrow on nested screens) + bell + avatar.
 * Tablet/desktop: breadcrumb + bell + avatar (the sidebar carries the brand).
 */
export function TopBar({ back, crumbs }: { back?: boolean; crumbs?: string[] }) {
  const { c } = useTheme();
  const t = useUi();
  const navigation = useNavigation();
  const { isMobile } = useBreakpoint();
  const urgent = useUrgentCount();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        minHeight: 56,
        marginBottom: space[4],
      }}
    >
      {back && (
        <IconButton
          icon={ArrowLeft}
          label={t.close}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : goToTab('Home'))}
          filled={!isMobile}
        />
      )}
      {isMobile && !back ? (
        <BrandMark />
      ) : (
        !isMobile && (
          <AppText variant="small" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
            {(crumbs ?? [t.personalGarage]).join(' / ')}
          </AppText>
        )
      )}
      <View style={{ flex: 1 }} />
      <View>
        <IconButton
          icon={Bell}
          label={urgent ? `${t.notifications} (${urgent})` : t.notifications}
          onPress={() => navigationRef.isReady() && navigationRef.navigate('Notifications')}
        />
        {urgent > 0 && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 9,
              right: 10,
              width: 9,
              height: 9,
              borderRadius: 5,
              backgroundColor: c.danger,
              borderWidth: 2,
              borderColor: c.bg,
            }}
          />
        )}
      </View>
      <Avatar onPress={() => goToTab('Profile')} />
    </View>
  );
}
