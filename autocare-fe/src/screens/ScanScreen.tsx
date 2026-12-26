import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CircleCheck } from 'lucide-react-native';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { ScanEntry, useAddRecord } from '@/scan/ScanEntry';
import { PhotoPreview } from '@/scan/PhotoPreview';
import { Photo, Crop, transform } from '@/scan/photo';
import { ScanOutput } from '@/scan/recognize';
import { Reader } from '@/scan/Reader';
import { Review } from '@/scan/Review';

export default function ScanScreen() {
  const { pending } = useAddRecord();
  const t = useUi();
  const s = t.scan;
  const toast = useToast();
  const { c } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Scan'>>();
  const [photo, setPhoto] = useState(pending.current);
  const [result, setResult] = useState<ScanOutput>();
  const finish = useCallback((output: ScanOutput) => setResult((previous) => previous ?? output), []);
  const [changing, setChanging] = useState(false);
  const [picking, setPicking] = useState(false);
  const [saved, setSaved] = useState<{ vehicleId: string; summary: string }>();
  useEffect(() => {
    pending.current = null;
  }, [pending]);
  useEffect(() => {
    if (!photo || result) return;
    const timer = setTimeout(() => setResult({ error: true }), 55000);
    return () => clearTimeout(timer);
  }, [photo, result]);
  const start = (next: Photo) => {
    setPicking(false);
    setPhoto(next);
    setResult(undefined);
    setSaved(undefined);
  };
  const change = async (crop?: Crop) => {
    if (!photo || changing) return;
    setChanging(true);
    try {
      start(await transform(photo, crop));
    } catch {
      toast(s.invalid, 'error');
    } finally {
      setChanging(false);
    }
  };
  if (saved)
    return (
      <Screen back narrow title={t.saved}>
        <View style={{ gap: 18 }}>
          <CircleCheck size={40} color={c.successText} />
          <AppText accessibilityLiveRegion="polite" variant="title">
            {saved.summary}
          </AppText>
          <Button
            label={t.viewVehicle}
            onPress={() => navigation.replace('VehicleDetail', { vehicleId: saved.vehicleId })}
          />
          <Button variant="secondary" label={s.another} onPress={() => setSaved(undefined)} />
        </View>
      </Screen>
    );
  if (!photo || process.env.EXPO_PUBLIC_PHOTO_SCAN === 'off')
    return (
      <Screen back narrow>
        {process.env.EXPO_PUBLIC_PHOTO_SCAN === 'off' ? (
          <AppText>{t.featureUnavailableBody}</AppText>
        ) : (
          <ScanEntry onPhoto={start} />
        )}
      </Screen>
    );
  if (!result)
    return (
      <Screen narrow back title={s.reading}>
        <View style={{ gap: 14 }}>
          <PhotoPreview photo={photo} reading change={change} replace={() => setPicking(true)} />
          <Reader image={photo.base64} onResult={finish} />
          <ActivityIndicator accessibilityLabel={s.reading} color={c.accent} />
          <AppText align="center" color="textMuted">
            {s.local}
          </AppText>
          <Button label={s.manual} variant="secondary" onPress={() => setResult({ lines: [] })} />
          <Button label={t.cancel} variant="ghost" onPress={() => navigation.goBack()} />
        </View>
      </Screen>
    );
  return (
    <>
      <Review
        photo={photo}
        result={result}
        contextId={route.params?.vehicleId}
        changing={changing}
        replace={() => setPicking(true)}
        transform={change}
        onSaved={(vehicleId, summary) => {
          setSaved({ vehicleId, summary });
          setPhoto(null);
          setResult(undefined);
        }}
      />
      <Sheet visible={picking} title={s.replace} onClose={() => setPicking(false)}>
        {picking && <ScanEntry onPhoto={start} />}
      </Sheet>
    </>
  );
}
