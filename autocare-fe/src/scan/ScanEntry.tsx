import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { Camera, ImagePlus } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { AppText } from '@/components/ui/AppText';
import { useUi } from '@/hooks/useUi';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { choosePhoto, Photo } from './photo';

export const AddContext = createContext<{
  open: () => void;
  setHomeVehicle: (value?: string) => void;
  pending: React.MutableRefObject<Photo | null>;
}>({ open: () => {}, setHomeVehicle: () => {}, pending: { current: null } });
export const useAddRecord = () => useContext(AddContext);

export function ScanEntry({ onPhoto }: { onPhoto: (p: Photo) => void }) {
  const t = useUi().scan;
  const { isDesktop, width } = useBreakpoint();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const choose = async (camera: boolean) => {
    setBusy(true);
    setError('');
    try {
      const photo = await choosePhoto(camera);
      if (photo && alive.current) onPhoto(photo);
    } catch (e) {
      setError(e instanceof Error && e.message === 'permission' ? t.denied : t.invalid);
    } finally {
      setBusy(false);
    }
  };
  const desktop = Platform.OS === 'web' && isDesktop;
  return (
    <View style={{ gap: 8, marginBottom: 12 }}>
      <AppText variant="title">{t.title}</AppText>
      <AppText variant="small" color="textMuted">
        {t.tip}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {!desktop && (
          <Button
            size="md"
            style={{ flex: 1, minWidth: width < 410 && t.camera.length > 13 ? '100%' : 132, paddingHorizontal: 8 }}
            icon={Camera}
            label={t.camera}
            disabled={busy}
            onPress={() => choose(true)}
          />
        )}
        <Button
          size="md"
          variant={desktop ? 'primary' : 'secondary'}
          style={{ flex: 1, minWidth: 120, paddingHorizontal: 8 }}
          icon={ImagePlus}
          label={t.library}
          disabled={busy}
          onPress={() => choose(false)}
        />
      </View>
      <AppText variant="caption" color="textMuted">
        {t.local}
      </AppText>
      {!!error && (
        <AppText color="dangerText" accessibilityRole="alert">
          {error}
        </AppText>
      )}
    </View>
  );
}
