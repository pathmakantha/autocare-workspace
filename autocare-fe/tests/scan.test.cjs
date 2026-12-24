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
