import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Platform, Text, TextInput, TextStyle, View } from 'react-native';
import { Bold, Heading, Italic, List, ListOrdered, Quote, Strikethrough, Underline } from 'lucide-react-native';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/design/tokens';
import { formatNoteSelection, NoteFormat, noteMaxLength, notePreview } from '@/domain/serviceNotes';
import { IconButton } from './Button';
import { AppText } from './AppText';
import { TextField } from './TextField';

const MIN_HEIGHT = 96;
const MAX_HEIGHT = 216;
const clamp = (h: number) => Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, h));
const inline: Record<string, TextStyle> = {
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  underline: { textDecorationLine: 'underline' },
  strike: { textDecorationLine: 'line-through' },
};

export function ServiceNotesField({ value, formatted, onChange }: {
  value: string;
  formatted: boolean;
  onChange: (value: string, formatted: boolean) => void;
}) {
  const t = useUi();
  const { c } = useTheme();
  const ref = useRef<TextInput>(null);
  const range = useRef({ start: value.length, end: value.length });
  const [selection, setSelection] = useState<{ start: number; end: number }>();
  const [height, setHeight] = useState(MIN_HEIGHT);
  const [notice, setNotice] = useState(false);

  const apply = (format: NoteFormat) => {
    const element = Platform.OS === 'web' ? ref.current as unknown as HTMLTextAreaElement | null : null;
    const selected = element && element.selectionStart != null && element.selectionEnd != null
      ? { start: element.selectionStart, end: element.selectionEnd }
      : range.current;
    const result = formatNoteSelection(value, selected, format);
    if (result.value.length > noteMaxLength(true)) {
      setNotice(true);
      return;
    }
    setNotice(false);
    range.current = result.selection;
    setSelection(result.selection);
    onChange(result.value, true);
    ref.current?.focus();
  };

  const measureWeb = useCallback(() => {
    const element = ref.current as unknown as HTMLTextAreaElement | null;
    if (!element?.style) return;
    const prior = element.style.height;
    const min = element.style.minHeight;
    element.style.minHeight = '0';
    element.style.height = '0';
    const next = clamp(element.scrollHeight + 2);
    element.style.height = prior;
    element.style.minHeight = min;
    setHeight(next);
  }, []);

  useLayoutEffect(() => {
    if (Platform.OS === 'web') measureWeb();
  }, [value, measureWeb]);

  // Release the selection after formatting so the caret can move freely.
  useLayoutEffect(() => {
    if (!selection) return;
    if (Platform.OS === 'web') {
      const element = ref.current as unknown as HTMLTextAreaElement | null;
      element?.setSelectionRange?.(selection.start, selection.end);
    }
    const timer = setTimeout(() => setSelection(undefined), 80);
    return () => clearTimeout(timer);
  }, [selection]);

  const toolbar = [
    ['bold', Bold, t.noteBold],
    ['italic', Italic, t.noteItalic],
    ['underline', Underline, t.noteUnderline],
    ['strike', Strikethrough, t.noteStrike],
    ['heading', Heading, t.noteHeading],
    ['bullets', List, t.noteBullets],
    ['numbered', ListOrdered, t.noteNumbered],
    ['quote', Quote, t.noteQuote],
  ] as const;

  return (
    <View>
      <View accessibilityRole="toolbar" accessibilityLabel={t.noteFormatting}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1], marginBottom: space[2] }}>
        {toolbar.map(([format, icon, label]) => (
          <IconButton key={format} icon={icon} label={label} onPress={() => apply(format)} />
        ))}
      </View>
      <TextField
        ref={ref}
        label={t.notes}
        optionalLabel={t.optional}
        value={value}
        onChangeText={(text) => { setNotice(false); onChange(text, formatted); }}
        onSelectionChange={({ nativeEvent }) => { range.current = nativeEvent.selection; }}
        selection={Platform.OS === 'web' ? undefined : selection}
        placeholder={t.notesPlaceholder}
        multiline
        maxLength={noteMaxLength(formatted)}
        scrollEnabled={height >= MAX_HEIGHT}
        onLayout={Platform.OS === 'web' ? measureWeb : undefined}
        onContentSizeChange={Platform.OS === 'web' ? undefined : ({ nativeEvent }) => setHeight(clamp(nativeEvent.contentSize.height))}
        hint={notice ? t.noteTooLong : undefined}
        style={[{ height, minHeight: MIN_HEIGHT, maxHeight: MAX_HEIGHT }, Platform.OS === 'web' ? ({ resize: 'none' } as object) : null]}
      />
      {formatted && !!value.trim() && (
        <View style={{ backgroundColor: c.surfaceAlt, padding: space[3], marginBottom: space[4], borderRadius: 10 }}>
          <AppText variant="caption" color="textMuted">{t.notePreview}</AppText>
          {notePreview(value).map(({ marker, segments }, index) => (
            <AppText key={index} variant={marker === '# ' ? 'bodyStrong' : 'body'}>
              {marker === '- ' ? '• ' : marker === '> ' ? '│ ' : marker === '# ' ? '' : marker}
              {segments.map((part, i) => <Text key={i} style={part.format ? inline[part.format] : undefined}>{part.text}</Text>)}
              {!segments.length && !marker && ' '}
            </AppText>
          ))}
        </View>
      )}
    </View>
  );
}
