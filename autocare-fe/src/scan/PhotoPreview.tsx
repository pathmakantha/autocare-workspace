import React, { useState } from 'react';
import { Image, Pressable, View, useWindowDimensions } from 'react-native';
import { Crop as CropIcon, RotateCw, ZoomIn } from 'lucide-react-native';
import { Sheet } from '@/components/ui/Sheet';
import { Button, IconButton } from '@/components/ui/Button';
import { AppText } from '@/components/ui/AppText';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { Crop, Photo } from './photo';
import { Line } from './recognize';

export function SourceLine({ photo, line }: { photo: Photo; line: Line }) {
  const [width, setWidth] = useState(0);
  const scale = Math.min(width / (line.width + 16), 58 / (line.height + 8));
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ overflow: 'hidden', marginBottom: 6, height: Math.max(24, (line.height + 8) * scale), borderRadius: 6 }}
    >
      {!!scale && (
        <Image
          accessible={false}
          source={{ uri: photo.uri }}
          style={{
            width: photo.width * scale,
            height: photo.height * scale,
            left: (8 - line.x) * scale,
            top: (4 - line.y) * scale,
          }}
        />
      )}
    </View>
  );
}

export function PhotoPreview({
  photo,
  change,
  replace,
  reading,
}: {
  photo: Photo;
  change: (crop?: Crop) => void;
  replace: () => void;
  reading: boolean;
}) {
  const t = useUi();
  const s = t.scan;
  const { c } = useTheme();
  const [mode, setMode] = useState<'zoom' | 'crop'>();
  const [corner, setCorner] = useState<{ x: number; y: number }>();
  const window = useWindowDimensions();
  const scale = Math.min((Math.min(window.width, 720) - 44) / photo.width, (window.height * 0.62) / photo.height);
  const close = () => {
    setMode(undefined);
    setCorner(undefined);
  };
  return (
    <View style={{ gap: 6, marginBottom: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={s.zoom}
        onPress={() => setMode('zoom')}
        style={{ backgroundColor: c.surfaceAlt, borderRadius: 14, overflow: 'hidden' }}
      >
        <Image
          resizeMode="contain"
          source={{ uri: photo.uri }}
          style={{ height: reading ? 220 : 130, width: '100%' }}
        />
        <View
          style={{
            position: 'absolute',
            right: 8,
            bottom: 8,
            backgroundColor: c.surface,
            borderRadius: 20,
            padding: 8,
          }}
        >
          <ZoomIn color={c.text} size={20} />
        </View>
      </Pressable>
      {!reading && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Button
            size="md"
            style={{ flex: 1, paddingHorizontal: 4 }}
            variant="ghost"
            label={s.replace}
            onPress={replace}
          />
          <IconButton label={s.rotate} icon={RotateCw} onPress={() => change()} />
          <IconButton label={s.crop} icon={CropIcon} onPress={() => setMode('crop')} />
        </View>
      )}
      <Sheet
        visible={!!mode}
        width={720}
        onClose={close}
        title={mode === 'crop' ? s.crop : s.zoom}
        subtitle={mode === 'crop' ? s.corners : undefined}
      >
        <Pressable
          disabled={mode !== 'crop'}
          onPress={(e) => {
            const { locationX, locationY } = e.nativeEvent;
            const x = Math.max(0, Math.min(photo.width, Math.round(locationX / scale)));
            const y = Math.max(0, Math.min(photo.height, Math.round(locationY / scale)));
            if (!corner) return setCorner({ x, y });
            const width = Math.abs(x - corner.x),
              height = Math.abs(y - corner.y);
            if (width < 24 || height < 24) return setCorner({ x, y });
            close();
            change({ originX: Math.min(x, corner.x), originY: Math.min(y, corner.y), width, height });
          }}
          style={{ alignSelf: 'center', width: photo.width * scale, height: photo.height * scale }}
        >
          <View pointerEvents="none">
            <Image source={{ uri: photo.uri }} style={{ width: photo.width * scale, height: photo.height * scale }} />
          </View>
          {corner && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: 16,
                height: 16,
                borderRadius: 8,
                backgroundColor: c.accent,
                borderColor: c.surface,
                borderWidth: 2,
                top: corner.y * scale - 8,
                left: corner.x * scale - 8,
              }}
            />
          )}
        </Pressable>
        <AppText variant="caption" color="textMuted">
          {mode === 'crop' && corner ? '1 / 2' : ''}
        </AppText>
      </Sheet>
    </View>
  );
}
