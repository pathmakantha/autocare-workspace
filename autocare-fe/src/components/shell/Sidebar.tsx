import { glass } from '@/design/glass';
import React from 'react';
import { Pressable, ScrollView, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, size, space } from '@/design/tokens';
import { TAB_FOR_ROUTE, TabRoute } from '@/navigation/types';
import { goToTab, navigationRef } from '@/navigation/navigationRef';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { NAV_ITEMS } from './navItems';
import { useCurrentRoute } from './RouteContext';
import { BrandMark } from './BrandMark';

/**
 * Desktop: full sidebar with labels. Tablet: an icon rail with short labels underneath,
 * so content keeps most of a 768px screen.
 */
export function Sidebar({ onAddRecord }: { onAddRecord: () => void }) {
  const { c } = useTheme();
  const t = useUi();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useBreakpoint();
  const route = useCurrentRoute();
  const rail = !isDesktop;

  const isActive = (r: string) => {
    if (r === 'Documents') return route === 'Documents' || route === 'AddDocument';
    if (route === 'Documents' || route === 'AddDocument') return false;
    return route ? TAB_FOR_ROUTE[route] === r : false;
  };

  return (
    <View
      role="navigation"
      style={{
        width: rail ? size.sidebarRail : size.sidebar,
        ...glass(c, 'strong'),
        borderWidth: 0,
        borderRightWidth: 1,
        paddingTop: insets.top + space[6],
      }}
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: rail ? space[2] : space[4], paddingBottom: space[6] }}>
        <View style={{ alignItems: rail ? 'center' : 'flex-start', paddingHorizontal: rail ? 0 : space[1] }}>
          <BrandMark compact={rail} />
        </View>
        {!rail && (
          <AppText variant="overline" color="textMuted" style={{ marginTop: space[8], marginBottom: space[2], paddingHorizontal: space[3] }}>
            {t.workspace.toUpperCase()}
          </AppText>
        )}
        <View style={{ gap: space[1], marginTop: rail ? space[6] : 0 }}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.route);
            const Icon = item.icon;
            return (
              <Pressable
                key={item.route}
                accessibilityRole="link"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label(t)}
                onPress={() => {
                  if (item.route === 'Documents') {
                    navigationRef.isReady() && navigationRef.reset({ index: 0, routes: [{ name: 'Documents' }] });
                  } else goToTab(item.route as TabRoute);
                }}
                style={(s) => {
                  const st = s as InteractionState;
                  return [
                    {
                      flexDirection: rail ? 'column' : 'row',
                      alignItems: 'center',
                      gap: rail ? 2 : space[3],
                      minHeight: rail ? 60 : 52,
                      paddingHorizontal: rail ? space[1] : space[3],
                      borderRadius: radius.input,
                      justifyContent: rail ? 'center' : 'flex-start',
                      backgroundColor: active ? c.accentSoft : st.hovered ? c.surfaceAlt : 'transparent',
                    } as ViewStyle,
                    focusRing(st, c, 0),
                    webCursor(),
                  ];
                }}
              >
                <Icon size={24} color={active ? c.accent : c.textMuted} strokeWidth={active ? 2.3 : 1.9} />
                <AppText
                  variant={rail ? 'caption' : 'body'}
                  color={active ? 'accent' : 'textMuted'}
                  weight={active ? 'semibold' : 'medium'}
                  numberOfLines={1}
                  style={rail ? { fontSize: 11 } : undefined}
                >
                  {item.label(t)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {!rail && route !== 'Scan' && (
          <View style={{ marginTop: space[8] }}>
            <Button label={t.addRecord} icon={Plus} onPress={onAddRecord} size="md" />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
