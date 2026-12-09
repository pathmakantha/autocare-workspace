import { AmbientBackdrop } from '@/components/ui/AmbientBackdrop';
import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';
import { BrandMark } from './BrandMark';

/** Single-column layout for the sign-in side screens (password reset, set password). */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <AmbientBackdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: space[6] }} keyboardShouldPersistTaps="handled">
          <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center', gap: space[6] }}>
            <BrandMark />
            <View style={{ marginTop: space[6], gap: space[2] }}>
              <AppText variant="h1" accessibilityRole="header">
                {title}
              </AppText>
              {subtitle ? (
                <AppText variant="body" color="textMuted">
                  {subtitle}
                </AppText>
              ) : null}
            </View>
            <View>{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
