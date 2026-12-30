const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const { scanSchema } = require('../dist/controllers/scan.controller');
const base = { requestId: randomUUID(), registration: 'WP CAB-1234' };

test('confirmations are strict, bounded and cannot write fields of another kind', () => {
  const ok = (d) => scanSchema.safeParse({ ...base, ...d }).success;
  assert.ok(ok({ kind: 'meter', mileage: 100, expectedMileage: 10 }));
  assert.ok(!ok({ kind: 'meter', mileage: 10, expectedMileage: 100 }));
  assert.ok(!ok({ kind: 'meter', mileage: 11, expectedMileage: 10, licenseExpiry: '2029-12-31' }));
  assert.ok(!ok({ kind: 'licence', expiry: '2029-02-29', expectedExpiry: null, override: false }));
  assert.ok(!ok({ kind: 'licence', expiry: '2029-02-28', override: false }));
  assert.ok(!ok({ kind: 'driver', expiry: '2030-01-02', expectedExpiry: null, reminderTitle: 'Personal' }));
  assert.ok(!ok({ kind: 'receipt', photo: 'data:application/pdf;base64,AAAA' }));
  assert.ok(!ok({ kind: 'receipt', photo: 'data:image/jpeg;base64,AAAA' }));
});

// Opt in against a disposable, migrated, local database. No connection to the application DB.
test(
  'real JPEG → OCR → reviewed fields → authenticated HTTP → PostgreSQL',
  {
    skip: !process.env.SCAN_TEST_DATABASE_URL,
  },
  async (t) => {
    const url = new URL(process.env.SCAN_TEST_DATABASE_URL);
    assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname));
    const { PrismaClient } = require('@prisma/client');
    const client = new PrismaClient({ datasourceUrl: url.href });
    const db = require('../dist/prisma').default;
    // The API client reads DATABASE_URL on first connection.
    assert.equal(process.env.DATABASE_URL, process.env.SCAN_TEST_DATABASE_URL);
    const read = require('../../autocare-fe/tests/readFixture.cjs');
    const { signToken } = require('../dist/utils/jwt');
    const { createApp } = require('../dist/app');
    const server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const user = await client.user.create({ data: { name: 'Scan test', email: randomUUID() + '@example.invalid' } });
    t.after(async () => {
      server.close();
      await client.user.delete({ where: { id: user.id } });
      await client.$disconnect();
      await db.$disconnect();
    });
    const vehicle = await client.vehicle.create({
      data: {
        name: 'Aqua',
        brand: 'Toyota',
        model: 'Aqua',
        vehicleType: 'CAR',
        registrationNumber: base.registration,
        year: 2019,
        mileage: 84150,
        userId: user.id,
      },
    });
    const address = 'http://127.0.0.1:' + server.address().port + '/api/vehicles/' + vehicle.id + '/scan-confirmations';
    const token = signToken({ userId: user.id, tokenVersion: 0 });
    async function post(d, status = 200, auth = true) {
      const res = await fetch(address, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ ...base, requestId: randomUUID(), ...d }),
      });
      const data = await res.json();
      assert.equal(res.status, status, data.message);
      return data;
    }
    const meter = await read('meter');
    const m = { kind: meter.kind, mileage: Number(meter.mileage) + 1, expectedMileage: 84150 };
    await post(m, 401, false);
    await post({ ...m, registration: 'WRONG' }, 409);
    assert.equal((await post(m)).vehicle.mileage, 84513);
    await post({ ...m, mileage: 90000 }, 409);
    const b = await read('service');
    const bill = {
      kind: b.kind,
      requestId: randomUUID(),
      record: {
        serviceType: 'Oil change',
        categories: b.categories,
        cost: Number(b.cost) - 100,
        serviceDate: b.date,
        mileage: +b.mileage,
        garageName: b.garage,
      },
      allowDuplicate: false,
      photo: b.photo,
    };
    const [first, replay] = await Promise.all([post(bill), post(bill)]);
    assert.equal(first.record.id, replay.record.id);
    assert.equal(first.document.recordId, first.record.id);
    assert.equal(first.vehicle.mileage, 84513);
    assert.equal(first.record.cost, 18400);
    assert.equal(first.document.fileData, undefined);
    assert.equal((await client.document.findUniqueOrThrow({ where: { id: first.document.id } })).fileData, b.photo);
    await post({ ...bill, allowDuplicate: true }, 409);
    await post({ ...bill, requestId: randomUUID() }, 409);
    const second = {
      ...bill,
      requestId: randomUUID(),
      record: { ...bill.record, mileage: 88000 },
      expectedMileage: 84513,
    };
    assert.equal((await post(second)).vehicle.mileage, 88000);
    // Force failure after a requested vehicle update. No partial writes can remain.
    await client.vehicle.update({ where: { id: vehicle.id }, data: { mileage: 85000 } });
    await post({ ...second, requestId: randomUUID(), expectedMileage: 85000 }, 409);
    assert.equal((await client.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } })).mileage, 85000);
    const l = await read('licence');
    const dateOnly = await post({ kind: l.kind, expiry: l.date, expectedExpiry: null, override: false });
    assert.equal(dateOnly.vehicle.licenseExpiry, '2027-12-31');
    assert.equal(dateOnly.document, undefined);
    const archive = await post({ kind: l.kind, expiry: '2024-12-31', photo: l.photo, override: false });
    assert.equal(archive.vehicle.licenseExpiry, l.date);
    assert.equal(archive.document.extractedExpiry, '2024-12-31');
    const driver = await read('driver');
    const personal = await post({
      kind: driver.kind,
      expiry: driver.date,
      photo: driver.photo,
      reminderTitle: 'Personal licence',
    });
    assert.equal(personal.vehicle.licenseExpiry, l.date);
    assert.equal(personal.reminder.dueDate, driver.date);
    assert.equal(personal.document.type, 'DRIVING_LICENCE');
    assert.equal(await client.maintenanceRecord.count({ where: { vehicleId: vehicle.id } }), 2);
    assert.equal(await client.expense.count({ where: { vehicleId: vehicle.id } }), 0);
    assert.equal(await client.document.count({ where: { vehicleId: vehicle.id } }), 4);
  }
);
