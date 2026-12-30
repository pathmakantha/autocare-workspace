// Produce a lazy Metro asset, never import the WASM or the models into the app bundle.
// Both the browser worker and the native WebView run this exact offline program.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const dir = path.join(__dirname, '../assets/ocr');
const read = (name) => fs.readFileSync(path.join(__dirname, '../node_modules', name));
const models = {};
for (const lang of ['eng', 'sin', 'tam']) {
  models[lang] = read(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`).toString('base64');
}
// The SIMD build reads several times faster. Older phones without it use the plain one.
// Each script is only evaluated when chosen.
const engine = (name, file) =>
  `${name}: { load() { ${read('tesseract.js-core/' + file + '.js')}\n return TesseractCore; }, wasm: ` +
  JSON.stringify(zlib.gzipSync(read('tesseract.js-core/' + file + '.wasm'), { level: 9 }).toString('base64')) +
  ' },\n';
const source = [
  '/*! Tesseract.js core · Apache 2.0\n' +
    read('tesseract.js-core/LICENSE') +
    '\n@tesseract.js-data/{eng,sin,tam} · Balearica and contributors · MIT\n' +
    '\nfflate\n' +
    read('fflate/LICENSE') +
    '\n*/',
  read('fflate/umd/index.js'),
  'const engines = {' + engine('simd', 'tesseract-core-simd-lstm') + engine('plain', 'tesseract-core-lstm') + '}',
  'const models = ' + JSON.stringify(models),
  fs.readFileSync(path.join(__dirname, 'display-reader.js')),
  fs.readFileSync(path.join(__dirname, 'ocr-runtime.js')),
].join(';\n');
if (/<\/script/i.test(source)) throw new Error('Unexpected script terminator in OCR bundle');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(
  path.join(dir, 'reader.html'),
  '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'wasm-unsafe-eval\'"><script>' +
    source +
    '</script>'
);
