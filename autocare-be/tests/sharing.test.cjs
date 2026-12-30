const { test } = require('node:test');
const assert = require('node:assert/strict');
const active = new Date('2099-01-01');
const expired = new Date('2020-01-01');
const recipient = { proUntil: null };
const shares = [true, false, true].map((canEdit, index) => ({
  recipient, canEdit,
  vehicle: { id: String(index), userId: 'owner', user: { name: 'Nimal' }, mileage: 12000 },
}));
const db = {
  vehicleShare: {
    findMany: async ({ where, select }) => {
      assert.equal(where.recipientId, 'friend');
      assert.ok(where.vehicle.user.proUntil.gt instanceof Date);
      assert.deepEqual(select.vehicle.include.user.select, { name: true });
      assert.equal(select.recipient.select.proUntil, true);
      return shares;
    },
    findFirst: async ({ where }) => {
      assert.equal(where.recipientId, 'friend');
      assert.equal(where.canEdit, true);
      assert.ok(where.vehicle.user.proUntil.gt instanceof Date);
      const share = shares[Number(where.vehicleId)];
      return share.canEdit && recipient.proUntil > where.recipient.proUntil.gt
        ? { id: 'grant', vehicleId: where.vehicleId } : null;
    },
  },
  vehicle: {
    findFirst: async () => null,
    update: async ({ where, data }) => {
      assert.ok(where.shares.some.recipient.proUntil.gt instanceof Date);
      assert.equal(where.shares.some.canEdit, true);
      assert.equal(where.shares.some.recipientId, 'friend');
      assert.ok(where.user.proUntil.gt instanceof Date);
      return data;
    },
  },
};
require.cache[require.resolve('../dist/prisma')] = { exports: db };
const { listSharedVehicles } = require('../dist/controllers/vehicleShare.controller');
const { updateVehicle } = require('../dist/controllers/vehicle.controller');
function captureResponse() {
  return {
    json(body) { this.body = body; },
    status(code) { this.code = code; return this; },
  };
}

for (const [plan, until, allowed] of [['Free', null, false], ['Expired', expired, false], ['Home', active, true]]) {
  test(plan + ' recipient sees three owner names and only permitted edits succeed', async () => {
    recipient.proUntil = until;
    const req = { userId: 'friend', body: { mileage: 13000 } };
    const response = captureResponse();
    await listSharedVehicles(req, response);
    const { vehicles } = response.body;
    assert.deepEqual(vehicles.map(v => v.canEdit), [allowed, false, allowed]);
    for (const vehicle of vehicles) {
      assert.equal(vehicle.ownerName, 'Nimal');
      assert.equal(vehicle.userId, undefined);
      assert.equal(vehicle.user, undefined);
      const result = captureResponse();
      await updateVehicle({ ...req, params: { id: vehicle.id } }, result);
      if (vehicle.canEdit) assert.equal(result.body.vehicle.mileage, 13000);
      else assert.equal(result.code, 404);
    }
  });
}
