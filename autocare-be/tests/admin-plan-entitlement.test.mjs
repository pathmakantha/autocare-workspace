import test from 'node:test';
import assert from 'node:assert/strict';
import { entitlement, unlockedVehicleIds } from '../dist/utils/planEntitlement.js';

const now = Date.parse('2026-12-21T00:00:00Z');
const future = new Date(now + 86400000);
const past = new Date(now - 86400000);
const base = { proUntil: null, homePlusUntil: null, manualPlanUntil: null, vehicleLimitOverride: null };
test('existing Free and Home accounts preserve limits', () => {
  assert.deepEqual(entitlement(base, undefined, now), { pro: false, tier: 'free', limit: 1 });
  assert.deepEqual(entitlement({ ...base, proUntil: future }, undefined, now), { pro: true, tier: 'home', limit: 3 });
});
test('Home Plus grant raises capacity and expires', () => {
  const u = { ...base, proUntil: future, homePlusUntil: future, manualPlanUntil: future };
  assert.deepEqual(entitlement(u, undefined, now), { pro: true, tier: 'homePlus', limit: 10 });
  assert.deepEqual(entitlement(u, undefined, future.getTime()), { pro: false, tier: 'free', limit: 1 });
});
test('custom override wins while grant is active and cannot survive expiry', () => {
  const u = { ...base, proUntil: future, manualPlanUntil: future, vehicleLimitOverride: 5 };
  assert.equal(entitlement(u, undefined, now).limit, 5);
  assert.equal(entitlement({ ...u, manualPlanUntil: past }, undefined, now).limit, 3);
  assert.equal(entitlement({ ...u, proUntil: past, manualPlanUntil: past }, undefined, now).limit, 1);
});
test('Free override remains Free-only; catalog limits apply otherwise', () => {
  const u = { ...base, vehicleLimitOverride: 2 };
  assert.equal(entitlement(u, undefined, now).limit, 2);
  assert.equal(entitlement({ ...u, proUntil: future }, { free: 1, home: 4, homePlus: 12 }, now).limit, 4);
});
test('downgrades preserve IDs and prioritize the primary vehicle without deleting data', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(unlockedVehicleIds(ids, 'b', true, 3), ids);
  assert.deepEqual(unlockedVehicleIds(ids, 'b', false, 1), ['b']);
  assert.deepEqual(unlockedVehicleIds(ids, 'b', false, 2), ['b', 'a']);
  assert.deepEqual(ids, ['a', 'b', 'c', 'd', 'e']);
});
