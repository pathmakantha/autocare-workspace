import assert from 'node:assert/strict';
import test from 'node:test';
import { formatNoteSelection, noteMaxLength, notePreview, readServiceNote, writeServiceNote } from '../src/domain/serviceNotes.ts';
import { byteLength, isHeicSelection } from '../src/components/ui/pickImage.types.ts';

test('older plain notes stay plain', () => {
  const plain = '- original\n**literal**';
  assert.deepEqual(readServiceNote(plain), { text: plain, formatted: false });
  assert.equal(writeServiceNote(plain, false), plain);
});

test('bold toggles and survives saving', () => {
  const first = formatNoteSelection('Oil change', { start: 0, end: 3 }, 'bold');
  assert.equal(first.value, '**Oil** change');
  const note = readServiceNote(writeServiceNote(first.value, true));
  assert.equal(note.formatted, true);
  assert.deepEqual(notePreview(note.text)[0].segments, [{ text: 'Oil', format: 'bold' }, { text: ' change' }]);
  assert.equal(formatNoteSelection(first.value, first.selection, 'bold').value, 'Oil change');
});

test('numbered lines format without altering the following line', () => {
  const result = formatNoteSelection('Oil\nFilter\nTyres', { start: 0, end: 11 }, 'numbered');
  assert.equal(result.value, '1. Oil\n2. Filter\nTyres');
  assert.equal(notePreview(result.value)[1].marker, '2. ');
});

test('saved formatted text fits the existing API length, and blank stays blank', () => {
  assert.equal(writeServiceNote('a'.repeat(noteMaxLength(true)), true).length, 2000);
  assert.equal(writeServiceNote(' ', true), '');
});

test('HEIC/HEIF works with empty browser MIME, and padding is not counted as file data', () => {
  assert.equal(isHeicSelection('', 'PHOTO.HEIC'), true);
  assert.equal(isHeicSelection('image/heif', 'photo'), true);
  assert.equal(isHeicSelection('image/svg+xml', 'photo.svg'), false);
  assert.equal(byteLength('YQ=='), 1);
  assert.equal(byteLength('YWE='), 2);
});
