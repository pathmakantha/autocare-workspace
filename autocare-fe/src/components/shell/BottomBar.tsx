import { glass } from '@/design/glass';
import React from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { size, space } from '@/design/tokens';
import { TAB_FOR_ROUTE, TabRoute } from '@/navigation/types';
import { goToTab } from '@/navigation/navigationRef';
import { AppText } from '@/components/ui/AppText';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';
import { NAV_ITEMS } from './navItems';
import { useCurrentRoute } from './RouteContext';

/** Native-style tab bar for phones. */
export function BottomBar() {
  const { c } = useTheme();
  const t = useUi();
  const insets = useSafeAreaInsets();
  const route = useCurrentRoute();
  const activeTab = route ? TAB_FOR_ROUTE[route] : undefined;

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        ...glass(c, 'strong'),
        borderWidth: 0,
        borderTopWidth: 1,
        paddingBottom: insets.bottom,
        minHeight: size.bottomBar + insets.bottom,
      }}
    >
      {NAV_ITEMS.filter((i) => !i.sidebarOnly).map((item) => {
        const active = item.route === activeTab;
        const Icon = item.icon;
        const color = active ? c.accent : c.textMuted;
        return (
          <Pressable
            key={item.route}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label(t)}
            onPress={() => goToTab(item.route as TabRoute)}
            style={(s) => [
              {
                flex: 1,
                minHeight: size.bottomBar,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                paddingHorizontal: space[1],
              } as ViewStyle,
              focusRing(s as InteractionState, c, -2),
              webCursor(),
            ]}
          >
            <Icon size={24} color={color} strokeWidth={active ? 2.3 : 1.9} />
            <AppText
              variant="caption"
              color={color}
              weight={active ? 'semibold' : 'medium'}
              style={{ fontSize: 12 }}
              maxFontSizeMultiplier={1.2}
              // A tab is one fifth of the width: shrink a long label, never break the word.
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {(item.shortLabel ?? item.label)(t)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
