import React from 'react';
import { View } from 'react-native';
import { CarFront } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/design/tokens';
import { AppText } from '@/components/ui/AppText';

export function BrandMark({ compact }: { compact?: boolean }) {
  const { c, dark } = useTheme();
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel="AutoCare"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.input,
          backgroundColor: dark ? '#1C4A78' : '#123B63',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CarFront size={24} color="#FFFFFF" strokeWidth={2} />
      </View>
      {!compact && (
        <AppText variant="h2" weight="bold" style={{ letterSpacing: -0.6 }} accessibilityElementsHidden>
          AutoCare
        </AppText>
      )}
    </View>
  );
}
