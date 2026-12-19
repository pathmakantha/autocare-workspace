import React from 'react';
import { Image, View } from 'react-native';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';

const logo = require('../../../assets/brand/riyalog-icon.png');

export function BrandIcon({ size = 44 }: { size?: number }) {
  return <Image source={logo} accessible={false} aria-hidden style={{ width: size, height: size }} resizeMode="contain" />;
}

export function BrandMark({ compact }: { compact?: boolean }) {
  const { appName } = useUi();
  return (
    <View accessibilityRole="header" accessibilityLabel={appName} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
      <BrandIcon />
      {!compact && (
        <AppText variant="h2" weight="bold" aria-hidden style={{ letterSpacing: -0.6 }}>
          {appName}
        </AppText>
      )}
    </View>
  );
}
