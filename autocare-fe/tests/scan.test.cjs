const { test } = require('node:test');
const assert = require('node:assert/strict');
const read = require('./readFixture.cjs');
const { recognize, validDay } = require('../src/scan/recognize.ts');
const { guestResult } = require('../src/scan/confirmation.ts');
const parse = (...lines) => recognize(lines.map((text) => ({ text, confidence: 95 })));
test('packaged OCR decodes six JPEGs without a provider', async () => {
  const meter = await read('meter');
  assert.equal(meter.kind, 'meter');
  assert.equal(meter.mileage, '84512');
  assert.ok(meter.sources.mileage.width > 0);
  const service = await read('service');
  assert.equal(service.kind, 'service');
  assert.equal(service.plate, 'WP CAB-1234');
  assert.equal(service.date, '2026-12-18');
  assert.equal(service.cost, '18500.00');
  assert.equal(service.mileage, '84512');
  assert.equal(service.nextKm, '89512');
  assert.deepEqual(service.categories, ['OIL_CHANGE']);
  const licence = await read('licence');
  assert.equal(licence.kind, 'licence');
  assert.equal(licence.date, '2027-12-31');
  const driver = await read('driver');
  assert.equal(driver.kind, 'driver');
  assert.equal(driver.date, '2029-08-31');
  assert.equal(driver.plate, '');
  for (const script of ['si', 'ta']) {
    const bilingual = await read(script);
    assert.equal(bilingual.kind, 'licence');
    assert.equal(bilingual.date, '2028-12-31');
  }
});
test('unknown, competing, multilingual, date and unit cases', () => {
  assert.equal(parse('Grocery receipt', 'Total 234.00').kind, undefined);
  assert.equal(parse('REVENUE LICENCE', 'Driving licence').kind, undefined);
  assert.equal(parse('ආදායම් බලපත්‍රය', 'කල් ඉකුත් 2029-11-10').date, '2029-11-10');
  assert.equal(parse('ஓட்டுநர் உரிமம்', 'காலாவதி 2029-11-10').kind, 'driver');
  assert.equal(parse('REVENUE LICENSE', 'Valid until 31-12-2027').plate, '');
  assert.equal(parse('Revenue licence', 'Issue date: 30/10/2026').date, '');
  const ambiguous = parse('Revenue licence', 'Valid to 03/04/2027');
  assert.equal(ambiguous.date, '');
  assert.deepEqual(ambiguous.dates, ['2027-04-03', '2027-03-04']);
  assert.equal(validDay('2027-02-29'), false);
  assert.equal(validDay('2028-02-29'), true);
  assert.equal(parse('TRIP 123.4 km', 'Range 200 km', '100 km/h').mileage, '');
  assert.equal(parse('ODO 123.4 km').mileage, '');
  assert.equal(parse('ODO 123,4 km').mileage, '');
  assert.equal(parse('084512').kind, 'meter');
  assert.equal(parse('084512').sources.mileage.confidence, 0);
  assert.equal(parse('Service bill', 'Odometer', '84512').mileage, '84512');
  assert.equal(parse('Next service mileage: 95000 km').mileage, '');
  assert.equal(parse('TOTAL 84512 km').mileage, '84512');
  assert.equal(parse('ODO 100 mi').mileage, '161');
  assert.equal(parse('ODO 100 mi').miles, true);
  assert.equal(parse('Service bill', 'Next service 10000 km', 'Subtotal 30').mileage, '');
  assert.equal(parse('ODO 12345 km', 'ODO 23456 km').mileage, '');
  assert.equal(parse('Service invoice', 'Subtotal 500', 'Tax 50', 'Grand total 550.50').cost, '550.50');
});
test('guest effects stay separate and reject conflicting data', () => {
  const v = { id: 'v', registrationNumber: 'ABC-1234', mileage: 100, licenseExpiry: '2027-03-01' };
  const meta = { requestId: 'x', registration: v.registrationNumber };
  const driver = guestResult(
    v,
    { ...meta, kind: 'driver', photo: 'jpeg', expiry: '2028-01-01', reminderTitle: 'Personal' },
    []
  );
  assert.equal(driver.vehicle.licenseExpiry, v.licenseExpiry);
  assert.equal(driver.document.type, 'DRIVING_LICENCE');
  assert.equal(driver.reminder.dueDate, '2028-01-01');
  const date = guestResult(v, { ...meta, kind: 'licence', expiry: '2028-03-01', expectedExpiry: v.licenseExpiry }, []);
  assert.equal(date.vehicle.licenseExpiry, '2028-03-01');
  assert.equal(date.document, undefined);
  const bill = {
    ...meta,
    kind: 'service',
    record: { mileage: 120, cost: 555, serviceDate: '2025-01-01' },
    photo: 'jpeg',
  };
  const saved = guestResult(v, bill, []);
  assert.equal(saved.record.id, saved.document.recordId);
  assert.equal(saved.vehicle.mileage, 100);
  assert.equal(guestResult(v, { ...bill, expectedMileage: 100 }, []).vehicle.mileage, 120);
  assert.throws(() => guestResult(v, bill, [saved.record]), /conflict/);
  assert.throws(() => guestResult(v, { ...meta, kind: 'meter', mileage: 112, expectedMileage: 90 }, []), /conflict/);
  assert.equal(v.mileage, 100);
});

test('digital display digits are read at in-between tilts', () => {
  const vm = require('node:vm');
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../scripts/display-reader.js'), 'utf8');
  const context = vm.createContext({});
  vm.runInContext(source, context);
  const [w, h] = [400, 300];
  const sevenSegments = { 2: 'abged', 3: 'abgcd', 5: 'afgcd' };
  // Segment ends in a 20 x 40 digit box, trimmed so neighbouring segments stay apart.
  const ends = { a: [2, 0, 18, 0], b: [20, 2, 20, 18], c: [20, 22, 20, 38], d: [2, 40, 18, 40], e: [0, 22, 0, 38], f: [0, 2, 0, 18], g: [2, 20, 18, 20] };
  for (const degrees of [-20, 0, 20]) {
    const gray = new Uint8Array(w * h).fill(170);
    const angle = (degrees * Math.PI) / 180;
    [...'3523'].forEach((digit, i) => {
      for (const s of sevenSegments[digit]) {
        const [x1, y1, x2, y2] = ends[s];
        for (let t = 0; t <= 1; t += 0.02) {
          const x = x1 + (x2 - x1) * t + i * 34 - 61, y = y1 + (y2 - y1) * t - 20;
          const px = Math.round(w / 2 + x * Math.cos(angle) - y * Math.sin(angle));
          const py = Math.round(h / 2 + x * Math.sin(angle) + y * Math.cos(angle));
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) gray[(py + dy) * w + px + dx] = 30;
        }
      }
    });
    const hit = context.displayReading(gray, w, h);
    assert.equal(hit?.value, '3523', degrees + ' degrees');
  }
});

test('the printed expiry month checks and orders revenue licence dates', () => {
  const licence = (...lines) => parse('Vehicle Revenue Licence', ...lines);
  assert.equal(licence('MAR 2028', 'Validity Period:', '15-03-2027 To 14:03 2028').date, '2028-03-14');
  assert.equal(licence('MAR 2028', 'BLN To 1403 2028 -').date, '2028-03-14');
  assert.equal(licence('MAR 2028', 'To 1404 2028').date, '');
  assert.equal(licence('To 1403 2028').date, '');
  assert.equal(licence('A12 APR 2027', 'Valid to 03/04/2027').date, '2027-04-03');
  assert.equal(licence('MAR 2028', 'To 14-03-2022').date, '');
  assert.equal(licence('MAR 2028', 'Signature & Date', '02-03-2027').date, '');
  assert.equal(licence('To 14:03 2028').plate, '');
  assert.equal(parse('Validity Period: VET Number:', 'Unladen/Gross Weight: 900 kg').kind, 'licence');
});

test('a workshop invoice and an insurance certificate are not misread', () => {
  const bill = (...lines) => parse('INVOICE', 'Lubricant service', 'Oil filter 2,150.00', ...lines);
  assert.equal(bill('GRAND TOTAL 7,300').cost, '');
  assert.equal(bill('GRAND TOTAL 17,300.50').cost, '17300.50');
  assert.equal(parse('Service invoice', 'Grand total 7,300').cost, '7300');
  assert.equal(bill('Reg WPABC-1234').plate, 'WP ABC-1234');
  assert.deepEqual(bill('MODEL MILEAGE / HOURS', '4711 COROLLA XYZ22-B').readings, []);
  assert.equal(bill('MODEL MILEAGE / HOURS', '4711 COROLLA 91250 km').mileage, '91250');
  assert.equal(bill('Reg SPC-1234').plate, 'SPC-1234');
  assert.equal(
    parse('Certificate of Insurance', 'Period of Cover 01-02-2027 to 31-01-2028', 'holder of a driving license').kind,
    undefined
  );
});
