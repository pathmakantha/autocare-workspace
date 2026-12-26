// Runs once per image, in isolation. Only the normalized JPEG and recognized lines
// cross the bridge. TSV gives us per-line bounds and word confidence for review.
function bytes(base64) {
  const raw = atob(base64);
  const data = new Uint8Array(raw.length);
  for (let i = 0; i < data.length; i++) data[i] = raw.charCodeAt(i);
  return data;
}
async function readPhoto(base64) {
  const core = await TesseractCore({ wasmBinary: bytes(binary), TesseractProgress() {}, print() {}, printErr() {} });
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
    if (pix.d === 32 && !first.some(l => /invoice|licen[cs]e|service|receipt|trip|mph|km\s*\/|miles/i.test(l.text))) {
      const scale = Math.max(1, Math.ceil(Math.max(pix.w,pix.h)/800));
      const w = Math.floor(pix.w/scale), h = Math.floor(pix.h/scale);
      const gray = new Uint8Array(w*h);
      for(let y=0;y<h;y++) for(let x=0;x<w;x++)
        gray[y*w+x]=(core.HEAPU32[(pix.data>>>2)+y*scale*pix.wpl+x*scale]>>>16)&255;
      const hit = displayReading(gray,w,h);
      if(hit && hit.count>=2) return [{text:hit.value,confidence:65,x:hit.x*scale,y:hit.y*scale,width:hit.width*scale,height:hit.height*scale}];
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
