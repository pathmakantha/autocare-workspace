import { AddContext } from '@/scan/ScanEntry';
import { Photo } from '@/scan/photo';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { elevation, radius, size, space } from '@/design/tokens';
import { FORM_ROUTES, TAB_FOR_ROUTE } from '@/navigation/types';
import { navigationRef } from '@/navigation/navigationRef';
import { AppText } from '@/components/ui/AppText';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { useCurrentRoute } from './RouteContext';
import { Sidebar } from './Sidebar';
import { BottomBar } from './BottomBar';
import { AddRecordSheet } from './AddRecordSheet';
import { MileageSheet } from './MileageSheet';

/**
 * Chrome around the signed-in stack: sidebar (tablet/desktop) or bottom bar (phone),
 * plus the floating "Add record" action and its sheets.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { c, dark } = useTheme();
  const t = useUi();
  const insets = useSafeAreaInsets();
  const { isMobile, isDesktop } = useBreakpoint();
  const route = useCurrentRoute();
  const [addOpen, setAddOpen] = useState(false);
  const [mileageOpen, setMileageOpen] = useState(false);

  const [homeVehicle, setHomeVehicle] = useState<string>();
  const pending = useRef<Photo | null>(null);
  const open = () => setAddOpen(true);
  const inApp = !!route && !!TAB_FOR_ROUTE[route];
  const showFab = inApp && !isDesktop && route !== 'Subscription' && !FORM_ROUTES.includes(route!);
  const params = navigationRef.isReady()
    ? (navigationRef.getCurrentRoute()?.params as { vehicleId?: string } | undefined)
    : undefined;
  const contextVehicleId = route === 'Home' ? homeVehicle : params?.vehicleId;

  useEffect(() => {
    if (!inApp) {
      pending.current = null;
      setHomeVehicle(undefined);
      setAddOpen(false);
      setMileageOpen(false);
    }
  }, [inApp]);
  if (!inApp) return <>{children}</>;

  return (
    <AddContext.Provider value={{ open, setHomeVehicle, pending }}>
      <View style={{ flex: 1, flexDirection: isMobile ? 'column' : 'row', backgroundColor: c.bg }}>
        {!isMobile && <Sidebar onAddRecord={open} />}
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
        {isMobile && <BottomBar />}

        {showFab && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.addRecord}
            onPress={open}
            style={(s) => {
              const st = s as InteractionState;
              return [
                {
                  position: 'absolute',
                  right: space[4],
                  bottom: (isMobile ? size.bottomBar + insets.bottom : insets.bottom) + space[4],
                  minHeight: size.fab,
                  paddingHorizontal: space[5],
                  borderRadius: radius.pill,
                  backgroundColor: st.pressed || st.hovered ? c.primaryPressed : c.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[2],
                  ...elevation(3, c, dark),
                } as ViewStyle,
                focusRing(st, c),
                webCursor(),
              ];
            }}
          >
            <Plus size={22} color={c.onPrimary} strokeWidth={2.4} />
            <AppText variant="bodyStrong" color={c.onPrimary} maxFontSizeMultiplier={1.2}>
              {t.addRecord}
            </AppText>
          </Pressable>
        )}

        <AddRecordSheet
          visible={addOpen}
          onClose={() => setAddOpen(false)}
          onUpdateMileage={() => setMileageOpen(true)}
          contextVehicleId={contextVehicleId}
        />
        <MileageSheet visible={mileageOpen} onClose={() => setMileageOpen(false)} vehicleId={contextVehicleId} />
      </View>
    </AddContext.Provider>
  );
}
