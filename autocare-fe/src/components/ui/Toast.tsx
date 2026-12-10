import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleCheck, CircleAlert, Info } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { elevation, radius, size, space } from '@/design/tokens';
import { AppText } from './AppText';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {});

/** Success/error feedback after an action. Announced politely to screen readers. */
export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((message: string, kind: ToastKind = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind });
    timer.current = setTimeout(() => setToast(null), kind === 'error' ? 5000 : 3000);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && <ToastView key={toast.id} item={toast} />}
    </ToastContext.Provider>
  );
}

function ToastView({ item }: { item: ToastItem }) {
  const { c, dark } = useTheme();
  const { isMobile } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const anim = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (!reduced) Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [anim, reduced]);
  const Icon = item.kind === 'success' ? CircleCheck : item.kind === 'error' ? CircleAlert : Info;
  const iconColor = item.kind === 'success' ? c.successText : item.kind === 'error' ? c.dangerText : c.infoText;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: isMobile ? size.bottomBar + insets.bottom + space[4] : space[8],
        alignItems: 'center',
        paddingHorizontal: space[4],
      }}
    >
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
          maxWidth: 480,
          width: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          backgroundColor: dark ? c.surfaceAlt : '#142337',
          borderRadius: radius.input,
          paddingHorizontal: space[4],
          paddingVertical: space[3],
          ...elevation(3, c, dark),
        }}
      >
        <Icon size={20} color={dark ? iconColor : item.kind === 'error' ? '#F58A95' : item.kind === 'success' ? '#5FD3A1' : '#8FBCFA'} />
        <AppText variant="small" color="#FFFFFF" style={{ flex: 1 }}>
          {item.message}
        </AppText>
      </Animated.View>
    </View>
  );
}
