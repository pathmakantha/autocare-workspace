import React from 'react';
import { View } from 'react-native';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Card } from './Card';

/** Form fields sit straight on the page on phones (full-screen form) and in a card on wider screens. */
export function FormCard({ children }: { children: React.ReactNode }) {
  const { isMobile } = useBreakpoint();
  return isMobile ? <View>{children}</View> : <Card>{children}</Card>;
}
