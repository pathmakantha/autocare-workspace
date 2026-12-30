// Runs once per image, in isolation. Only the normalized JPEG and recognized lines
// cross the bridge. TSV gives us per-line bounds and word confidence for review.
function bytes(base64) {
  const raw = atob(base64);
  const data = new Uint8Array(raw.length);
  for (let i = 0; i < data.length; i++) data[i] = raw.charCodeAt(i);
  return data;
}
const DOCUMENT = /invoice|insurance|licen[cs]e|service|receipt|petrol|diesel|nozzle/i;

// Hand-held paper is often small, tilted and unevenly lit. Enlarge it, estimate the
// tilt from how sharply text rows separate, and even out the background.
function straighten(gray, w, h) {
  const step = Math.max(1, Math.ceil(Math.max(w, h) / 700));
  const points = [];
  for (let y = step; y < h - step; y += step) for (let x = step; x < w - step; x += step) {
    const edge = gray[(y - step) * w + x] + gray[(y + step) * w + x] - 2 * gray[y * w + x];
    if (edge > 40) points.push(x - w / 2, y - h / 2);
  }
  let tilt = 0, best = 0;
  for (let degrees = -12; degrees <= 12; degrees++) {
    const rows = new Float64Array(Math.ceil((w + h) / step) + 2);
    const sin = Math.sin(degrees * Math.PI / 180), cos = Math.cos(degrees * Math.PI / 180);
    for (let i = 0; i < points.length; i += 2) rows[Math.round((points[i + 1] * cos - points[i] * sin + (w + h) / 2) / step)]++;
    let score = 0;
    for (const n of rows) score += n * n;
    if (score > best * 1.02) { best = score; tilt = degrees; }
  }
  const scale = Math.max(1, 2000 / Math.max(w, h));
  const W = Math.round(w * scale), H = Math.round(h * scale);
  const sin = Math.sin(tilt * Math.PI / 180) / scale, cos = Math.cos(tilt * Math.PI / 180) / scale;
  const map = (x, y) => [w / 2 + (x - W / 2) * cos - (y - H / 2) * sin, h / 2 + (x - W / 2) * sin + (y - H / 2) * cos];
  const big = new Float32Array(W * H), sums = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) for (let x = 0, sum = 0; x < W; x++) {
    const [u, v] = map(x, y);
    const a = Math.max(0, Math.min(w - 1.001, u)), b = Math.max(0, Math.min(h - 1.001, v));
    const i = Math.floor(b) * w + Math.floor(a), p = a % 1, q = b % 1;
    const value = (gray[i] * (1 - p) + gray[i + 1] * p) * (1 - q) + (gray[i + w] * (1 - p) + gray[i + w + 1] * p) * q;
    big[y * W + x] = value;
    sum += value;
    sums[(y + 1) * (W + 1) + x + 1] = sums[y * (W + 1) + x + 1] + sum;
  }
  const out = new Uint8Array(W * H), r = 25;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = Math.max(0, x - r), t = Math.max(0, y - r), R = Math.min(W, x + r + 1), B = Math.min(H, y + r + 1);
    const mean = (sums[B * (W + 1) + R] - sums[t * (W + 1) + R] - sums[B * (W + 1) + l] + sums[t * (W + 1) + l]) / ((R - l) * (B - t));
    out[y * W + x] = Math.max(0, Math.min(255, (big[y * W + x] / (mean + 8) - 0.55) * 510));
  }
  const header = new TextEncoder().encode('P5\n' + W + ' ' + H + '\n255\n');
  const file = new Uint8Array(header.length + out.length);
  file.set(header);
  file.set(out, header.length);
  // Return line bounds in the coordinates of the photo the driver sees.
  const restore = (line) => {
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => map(line.x + a * line.width, line.y + b * line.height));
    const xs = corners.map((c) => Math.max(0, Math.min(w, c[0]))), ys = corners.map((c) => Math.max(0, Math.min(h, c[1])));
    const x = Math.min(...xs), y = Math.min(...ys);
    return { ...line, x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  };
  return { file, restore };
}

// A tiny module that only compiles where WebAssembly SIMD works.
const SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
async function loadEngine() {
  const start = ({ load, wasm }) =>
    load()({ wasmBinary: fflate.gunzipSync(bytes(wasm)), TesseractProgress() {}, print() {}, printErr() {} });
  return start(WebAssembly.validate(SIMD) ? engines.simd : engines.plain);
}

async function readPhoto(base64) {
  const core = await loadEngine();
  for (const lang of Object.keys(models)) {
    core.FS.writeFile('/' + lang + '.traineddata', fflate.gunzipSync(bytes(models[lang])));
  }
  const api = new core.TessBaseAPI();
  try {
    if (api.Init('/', 'eng+sin+tam', 1)) throw Error('init');
    core.FS.writeFile('/input', bytes(base64));
    if (api.SetImageFile(1, 0)) throw Error('image');
    api.SetSourceResolution(240);
    function lines(mode) {
      api.SetPageSegMode(mode);
      api.Recognize(null);
      const result = [];
      for (const row of api.GetTSVText(0).split('\n')) {
        const parts = row.split('\t');
        const [level, , , , , , x, y, width, height, confidence] = parts.map(Number);
        if (level === 4) result.push({ text: '', confidence: 100, x, y, width, height });
        if (level === 5 && result.length && parts[11]?.trim()) {
          const line = result[result.length - 1];
          line.text += (line.text ? ' ' : '') + parts[11].trim();
          line.confidence = Math.min(line.confidence, confidence);
        }
      }
      return result.filter((l) => l.text).slice(0, 250);
    }
    const first = lines(6);
    const pix = api.GetInputImage();
    if (pix.d === 32 && !first.some((l) => DOCUMENT.test(l.text) || /trip|mph|km\s*\/|miles/i.test(l.text))) {
      const sample = (scale) => {
        const w = Math.floor(pix.w / scale), h = Math.floor(pix.h / scale);
        const gray = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
          gray[y * w + x] = (core.HEAPU32[(pix.data >>> 2) + y * scale * pix.wpl + x * scale] >>> 16) & 255;
        return { gray, w, h };
      };
      // Patterned paper can look like one repeated digit, so ask for some variety.
      const display = ({ gray, w, h }, scale, digits) => {
        const hit = displayReading(gray, w, h);
        if (!hit || hit.count < 2 || new Set(hit.value).size < digits) return;
        return [{ text: hit.value, confidence: 65, x: hit.x * scale, y: hit.y * scale, width: hit.width * scale, height: hit.height * scale }];
      };
      const scale = Math.max(1, Math.ceil(Math.max(pix.w, pix.h) / 800));
      const found = display(sample(scale), scale, 2);
      if (found) return found;
      const full = sample(1);
      const paper = straighten(full.gray, full.w, full.h);
      core.FS.writeFile('/input', paper.file);
      // The printed labels on Sri Lankan licences include English, which reads fastest alone.
      api.End();
      if (api.Init('/', 'eng', 1)) throw Error('init');
      if (api.SetImageFile(1, 0)) throw Error('image');
      api.SetSourceResolution(240);
      const text = lines(3);
      if (text.some((l) => DOCUMENT.test(l.text) || /validity period|unladen/i.test(l.text))) return text.map(paper.restore);
      // Small LCD digits vanish in the reduced image of a whole dashboard.
      const small = display(full, 1, 3);
      if (small) return small;
      if (first.some((l) => /\d{2}/.test(l.text))) return first;
      core.FS.writeFile('/input', bytes(base64));
      api.End();
      if (api.Init('/', 'eng+sin+tam', 1)) throw Error('init');
      if (api.SetImageFile(1, 0)) throw Error('image');
      api.SetSourceResolution(240);
    }
    return first.some((l) => /\d{2}/.test(l.text)) ? first : lines(11);
  } finally {
    api.End();
    core.destroy(api);
  }
}
async function runScan(image) {
  const send = (data) =>
    self.ReactNativeWebView ? self.ReactNativeWebView.postMessage(JSON.stringify(data)) : self.postMessage(data);
  try {
    send({ lines: await readPhoto(image) });
  } catch {
    send({ error: true });
  }
}
if (typeof document === 'undefined') self.onmessage = (event) => runScan(event.data);
