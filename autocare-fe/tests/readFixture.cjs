// Execute the exact self-contained browser OCR program. The test context has no
// network, node process, or filesystem access from inside the worker program.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { recognize } = require('../src/scan/recognize.ts');
const html = fs.readFileSync(path.join(__dirname, '../assets/ocr/reader.html'), 'utf8');
const context = {
  atob,
  TextDecoder,
  TextEncoder,
  performance,
  console,
  setTimeout,
  clearTimeout,
  location: { href: 'blob:local' },
  importScripts() {
    throw Error('Unexpected external dependency');
  },
};
context.self = context;
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0], context);
module.exports = async function readFixture(name) {
  const base64 = fs.readFileSync(path.join(__dirname, 'fixtures', name + '.jpg')).toString('base64');
  const lines = await context.readPhoto(base64);
  return { ...recognize(lines), photo: 'data:image/jpeg;base64,' + base64 };
};
