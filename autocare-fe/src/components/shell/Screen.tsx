import { AmbientBackdrop } from '@/components/ui/AmbientBackdrop';
import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { size, space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';
import { TopBar } from './TopBar';

export interface ScreenProps {
  title?: string;
  subtitle?: string;
  /** Show a back arrow instead of the brand mark (nested screens and forms). */
  back?: boolean;
  crumbs?: string[];
  /** Narrow, centred column for forms. */
  narrow?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

/**
 * Standard page: safe area, scroll, centred max-width column, top bar, page title.
 * Leaves room at the bottom for the floating action button on phones.
 */
export function Screen({ title, subtitle, back, crumbs, narrow, actions, children, footer, refreshing, onRefresh }: ScreenProps) {
  const { c } = useTheme();
  const { isMobile, bp } = useBreakpoint();
  const hPad = isMobile ? space[4] : bp === 'tablet' ? space[6] : space[10];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <AmbientBackdrop />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: isMobile ? 112 : space[12], flexGrow: 1 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.accent} /> : undefined}
      >
        <View
          nativeID="main-content"
          style={{
            width: '100%',
            maxWidth: narrow ? size.formMaxWidth + hPad * 2 : size.contentMaxWidth + hPad * 2,
            alignSelf: 'center',
            paddingHorizontal: hPad,
            paddingTop: isMobile ? space[2] : space[6],
          }}
        >
          <TopBar back={back} crumbs={crumbs} />
          {(title || actions) && (
            <View
              style={{
                flexDirection: isMobile ? 'column' : 'row',
                alignItems: isMobile ? 'stretch' : 'flex-end',
                justifyContent: 'space-between',
                gap: space[3],
                marginBottom: space[5],
              }}
            >
              <View style={{ flexShrink: 1 }}>
                {title && (
                  <AppText variant="display" accessibilityRole="header" aria-level={1}>
                    {title}
                  </AppText>
                )}
                {subtitle && (
                  <AppText variant="body" color="textMuted" style={{ marginTop: space[1] }}>
                    {subtitle}
                  </AppText>
                )}
              </View>
              {actions}
            </View>
          )}
          {children}
          {footer && <View style={{ marginTop: space[4] }}>{footer}</View>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Two columns on desktop (main + aside), stacked on phones and tablets. */
export function TwoColumn({ main, aside, asideWidth = 400 }: { main: React.ReactNode; aside: React.ReactNode; asideWidth?: number }) {
  const { isDesktop } = useBreakpoint();
  if (!isDesktop) {
    return (
      <View>
        {main}
        {aside}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: space[8], alignItems: 'flex-start' }}>
      <View style={{ flex: 1, minWidth: 0 }}>{main}</View>
      <View style={{ width: asideWidth }}>{aside}</View>
    </View>
  );
}
