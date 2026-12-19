import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Ellipse, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Palette } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useTheme } from '@/hooks/useTheme';
import { useAppSelector } from '@/redux/hooks';
import { vehicleBodyStyle } from '@/domain/bodyStyle';
import { plateDisplay, vehicleDisplayName } from '@/utils/vehicle';
import type { Vehicle } from '@/types/vehicle';

const colors = [
  { name: 'Silver', value: '#A6B3C5' },
  { name: 'Pearl white', value: '#F4F6F9' },
  { name: 'Dark blue', value: '#254D91' },
  { name: 'Black', value: '#313945' },
  { name: 'Red', value: '#BD373E' },
  { name: 'Green', value: '#39725C' },
];

export function CarStudio({ vehicle }: { vehicle: Vehicle }) {
  const { c } = useTheme();
  const account = useAppSelector((s) => s.auth.user?.id ?? 'guest');
  const [visible, setVisible] = useState(false);
  const [color, setColor] = useState(colors[0].value);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const key = 'riyalog:carStudio:' + account + ':' + vehicle.id;
  const shape = vehicleBodyStyle(vehicle);
  const body = shape === 'suv' || shape === 'van' || shape === 'kei'
    ? 'M34 124 L43 86 Q50 76 65 74 L86 43 Q91 37 108 37 H240 Q255 38 273 64 L285 84 Q305 91 316 111 L316 137 H29 Z'
    : shape === 'hatchback'
      ? 'M34 126 L42 97 Q49 88 68 83 L108 55 Q127 46 147 47 H215 Q246 50 264 81 L287 92 Q312 103 316 125 L316 138 H30 Z'
      : shape === 'pickup'
        ? 'M33 127 L42 92 H126 L157 48 H219 Q239 51 264 92 L288 96 Q310 103 317 122 V137 H29 Z'
        : 'M34 126 L43 100 Q52 91 90 86 L129 57 Q149 46 180 46 H209 Q237 49 269 83 L296 96 Q313 104 317 126 V137 H29 Z';
  if (['motorcycle', 'scooter', 'threeWheeler'].includes(shape)) return null;

  const open = async () => {
    setBusy(true);
    setMessage('');
    try {
      const saved = await AsyncStorage.getItem(key);
      setColor(colors.find((entry) => entry.value === saved)?.value ?? colors[0].value);
    } catch {
      setColor(colors[0].value);
      setMessage('Could not load the saved color.');
    } finally {
      setVisible(true);
      setBusy(false);
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      await AsyncStorage.setItem(key, color);
      setMessage('Saved on this device.');
    } catch {
      setMessage('Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button label="Car Studio" icon={Palette} variant="secondary" loading={busy && !visible} onPress={open} fullWidth />
      <Sheet visible={visible} onClose={() => setVisible(false)} title="Car Studio"
        subtitle="Body-style preview only. Uploaded photos stay unchanged."
        footer={<Button label="Save color" loading={busy} onPress={save} />}>
        <View style={{ gap: 12 }}>
          <AppText variant="bodyStrong">{vehicleDisplayName(vehicle)}</AppText>
          <View accessibilityLabel={'Illustration, registration ' + vehicle.registrationNumber}
            style={{ borderRadius: 18, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
            <Svg width="100%" height={190} viewBox="0 0 344 174" role="img" aria-label={'Vehicle preview with registration ' + vehicle.registrationNumber}>
              <Ellipse cx="172" cy="145" rx="137" ry="15" fill="#131B29" opacity={0.22} />
              <Path d={body} fill={color} stroke="#233348" strokeWidth="2.5" />
              <Path d={shape === 'pickup' ? 'M144 86 L164 54 H216 Q233 58 252 86 Z' :
                'M87 79 L123 56 Q142 46 164 48 H208 Q233 50 257 83 Z'}
                fill="#23354C" stroke="#4D6480" strokeWidth="2" />
              <Path d="M45 115 H296" stroke="#FFFFFF" strokeOpacity={0.38} strokeWidth="2" />
              {[80, 244].map((x) => <React.Fragment key={x}>
                <Circle cx={x} cy={134} r={23} fill="#1B2634" />
                <Circle cx={x} cy={134} r={12} fill="#B5C1CE" />
                <Circle cx={x} cy={134} r={5} fill="#596D81" />
              </React.Fragment>)}
              <Path d="M283 103 L308 108 L312 118 H287 Z" fill="#E4F5FF" />
              <Rect x={270} y={121} width={58} height={13} rx={2} fill="#FAFCFF" stroke="#253348" />
              <SvgText x={299} y={130} fontSize={vehicle.registrationNumber.length > 11 ? 5 : 7} fontWeight="700" fill="#151F2E" textAnchor="middle">
                {plateDisplay(vehicle.registrationNumber)}
              </SvgText>
            </Svg>
          </View>
          <AppText variant="label">Body color</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {colors.map((option) => (
              <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.name}
                accessibilityState={{ checked: color === option.value }}
                onPress={() => { setColor(option.value); setMessage(''); }}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderRadius: 12,
                  padding: 8, minHeight: 44, borderColor: color === option.value ? c.accent : c.border,
                }}>
                <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: option.value, borderWidth: 1, borderColor: c.border }} />
                <AppText variant="caption">{option.name}</AppText>
              </Pressable>
            ))}
          </View>
          <AppText variant="caption" color="textMuted">Your saved registration number appears on the plate. Color is saved on this device only.</AppText>
          {!!message && <AppText variant="caption" accessibilityLiveRegion="polite">{message}</AppText>}
        </View>
      </Sheet>
    </>
  );
}
