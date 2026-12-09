import { glass } from '@/design/glass';
import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { elevation, radius, space } from '@/design/tokens';
import { useUi } from '@/hooks/useUi';
import { AppText } from './AppText';
import { IconButton } from './Button';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Desktop dialog width. */
  width?: number;
}

/**
 * Bottom sheet on phones, centred dialog on tablet/desktop. Escape and the backdrop
 * close it; react-native-web's Modal traps focus inside while it is open.
 */
export function Sheet({ visible, onClose, title, subtitle, children, footer, width = 520 }: SheetProps) {
  const { c, dark } = useTheme();
  const { isMobile } = useBreakpoint();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const t = useUi();

  return (
    <Modal
      visible={visible}
      transparent
      onRequestClose={onClose}
      animationType={reduced ? 'none' : isMobile ? 'slide' : 'fade'}
      statusBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: isMobile ? 'flex-end' : 'center', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.close}
          onPress={onClose}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.overlay }}
        />
        <View
          accessibilityViewIsModal
          aria-modal
          role="dialog"
          aria-label={title}
          style={{
            width: isMobile ? '100%' : width,
            maxWidth: '100%',
            maxHeight: isMobile ? '90%' : '85%',
            ...glass(c, 'strong'),
            borderWidth: 1,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            borderBottomLeftRadius: isMobile ? 0 : radius.sheet,
            borderBottomRightRadius: isMobile ? 0 : radius.sheet,
            paddingBottom: isMobile ? Math.max(insets.bottom, space[4]) : space[5],
            ...elevation(3, c, dark),
          }}
        >
          {isMobile && (
            <View style={{ alignItems: 'center', paddingTop: space[2] }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong }} />
            </View>
          )}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              paddingHorizontal: space[5],
              paddingTop: space[4],
              paddingBottom: space[2],
              gap: space[3],
            }}
          >
            <View style={{ flex: 1 }}>
              <AppText variant="h2" accessibilityRole="header">
                {title}
              </AppText>
              {!!subtitle && (
                <AppText variant="small" color="textMuted" style={{ marginTop: space[1] }}>
                  {subtitle}
                </AppText>
              )}
            </View>
            <IconButton icon={X} label={t.close} onPress={onClose} />
          </View>
          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: space[5], paddingTop: space[2], paddingBottom: space[2] }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: space[5], paddingTop: space[3], gap: space[2] }}>{footer}</View>}
        </View>
      </View>
    </Modal>
  );
}
