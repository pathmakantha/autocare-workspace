const PREFIX = '::riyalog-note-v1::\n';
export const MAX_SERVICE_NOTE_LENGTH = 2000;

export type NoteFormat = 'bold' | 'italic' | 'underline' | 'strike' | 'bullets' | 'numbered' | 'heading' | 'quote';
export type InlineFormat = Extract<NoteFormat, 'bold' | 'italic' | 'underline' | 'strike'>;
type Selection = { start: number; end: number };

const markers: Record<InlineFormat, string> = { bold: '**', italic: '*', underline: '__', strike: '~~' };

export function readServiceNote(stored: string) {
  return stored.startsWith(PREFIX)
    ? { text: stored.slice(PREFIX.length), formatted: true }
    : { text: stored, formatted: false };
}

export function noteMaxLength(formatted: boolean) {
  return MAX_SERVICE_NOTE_LENGTH - (formatted ? PREFIX.length : 0);
}

export function writeServiceNote(value: string, formatted: boolean) {
  const text = value.trim();
  return text && formatted ? PREFIX + text : text;
}

export function formatNoteSelection(text: string, range: Selection, format: NoteFormat) {
  const start = Math.min(range.start, text.length);
  const end = Math.min(Math.max(range.end, start), text.length);
  const marker = markers[format as InlineFormat];
  if (marker) {
    const active = text.slice(start - marker.length, start) === marker &&
      text.slice(end, end + marker.length) === marker;
    const from = active ? start - marker.length : start;
    const to = active ? end + marker.length : end;
    const wrap = active ? '' : marker;
    const value = text.slice(0, from) + wrap + text.slice(start, end) + wrap + text.slice(to);
    return { value, selection: { start: from + wrap.length, end: from + wrap.length + end - start } };
  }

  const from = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  const scan = end > start && text[end - 1] === '\n' ? end - 1 : end;
  const boundary = text.indexOf('\n', scan);
  const to = boundary === -1 ? text.length : boundary;
  const lines = text.slice(from, to).split('\n');
  const block = /^(- |\d+\. |# |> )/;
  const prefix = (i: number) => format === 'bullets' ? '- ' :
    format === 'numbered' ? (i + 1) + '. ' : format === 'heading' ? '# ' : '> ';
  const remove = lines.every((line, i) => line.startsWith(prefix(i)));
  const replacement = lines.map((line, i) => (remove ? '' : prefix(i)) + line.replace(block, '')).join('\n');
  const value = text.slice(0, from) + replacement + text.slice(to);
  const caret = from + replacement.length;
  return { value, selection: start === end ? { start: caret, end: caret } : { start: from, end: caret } };
}

export function notePreview(text: string) {
  const inline = /(\*\*([^\n]+?)\*\*|__([^\n]+?)__|~~([^\n]+?)~~|\*([^*\n]+?)\*)/g;
  return text.split('\n').map((line) => {
    const block = line.match(/^(# |> |- |\d+\. )/);
    const marker = block?.[0] ?? '';
    const body = line.slice(marker.length);
    const segments: { text: string; format?: InlineFormat }[] = [];
    let end = 0;
    for (const match of body.matchAll(inline)) {
      const start = match.index!;
      if (start > end) segments.push({ text: body.slice(end, start) });
      segments.push({
        text: match[2] ?? match[3] ?? match[4] ?? match[5],
        format: match[2] !== undefined ? 'bold' : match[3] !== undefined ? 'underline' : match[4] !== undefined ? 'strike' : 'italic',
      });
      end = start + match[0].length;
    }
    if (end !== body.length) segments.push({ text: body.slice(end) });
    return { marker, segments };
  });
}
