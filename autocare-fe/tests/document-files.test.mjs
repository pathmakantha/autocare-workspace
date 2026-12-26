import assert from 'node:assert/strict';
import test from 'node:test';
import { hasPdfSignature, isPdfSelection } from '../src/components/ui/pickImage.types.ts';

const pdfBase64 = Buffer.from('%PDF-1.7\n%test').toString('base64');

test('PDFs are recognised by MIME type or extension', () => {
  assert.equal(isPdfSelection('application/pdf', 'scan'), true);
  assert.equal(isPdfSelection('', 'Insurance.PDF'), true);
  assert.equal(isPdfSelection('image/png', 'card.png'), false);
});

test('only real PDF bytes pass the signature check', () => {
  assert.equal(hasPdfSignature(pdfBase64), true);
  assert.equal(hasPdfSignature(Buffer.from('<html>').toString('base64')), false);
});
