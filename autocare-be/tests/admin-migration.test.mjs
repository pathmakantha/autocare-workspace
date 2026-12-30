// Migration 20261226180000_admin_web: audit triggers, a bounded wait for locks, recovery after a
// failed attempt, and the rollback in docs/ADMIN_WEB.md. Works in databases of its own, which it
// creates next to BILLING_TEST_DATABASE_URL and drops afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { lockTools } from './helpers/locks.mjs';
const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');

const databaseUrl = process.env.BILLING_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)) throw new Error('BILLING_TEST_DATABASE_URL must be a local throwaway database');
const NAME = '20261226180000_admin_web';
const client = (url) => new PrismaClient({ datasources: { db: { url } }, log: [] });
const prismaCli = (url, ...args) => new Promise((resolve) => {
  execFile(process.execPath, [require.resolve('prisma/build/index.js'), ...args], { cwd: new URL('../', import.meta.url), env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url } }, (error, stdout, stderr) => resolve({ ok: !error, text: stdout + stderr }));
});

test('admin site migration', { skip: databaseUrl ? false : 'BILLING_TEST_DATABASE_URL is not set' }, async (t) => {
  const name = `admin_migration_${randomBytes(4).toString('hex')}`;
  const url = Object.assign(new URL(databaseUrl), { pathname: `/${name}` }).href;
  const server = client(databaseUrl);
  await server.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
  const db = client(url);
  const folder = mkdtempSync(join(tmpdir(), 'admin-migration-'));
  t.after(async () => {
    await db.$disconnect();
    await server.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    await server.$disconnect();
    rmSync(folder, { recursive: true, force: true });
  });
  const audit = (reason) => db.$executeRaw`INSERT INTO "AdminAuditLog" (id, "actorId", "targetId", action, reason, before, after) VALUES (${reason}, 'a', 't', 'X', ${reason}, '{}', '{}')`;
  const applied = async () => (await db.$queryRaw`SELECT finished_at, rolled_back_at FROM "_prisma_migrations" WHERE migration_name = ${NAME}`);
  const sessionTable = async () => (await db.$queryRaw`SELECT to_regclass('"AdminSession"')::text AS name`)[0].name;

  // The database as the previous release left it.
  cpSync(new URL('../prisma', import.meta.url), folder, { recursive: true });
  rmSync(join(folder, 'migrations', NAME), { recursive: true });
  const old = await prismaCli(url, 'migrate', 'deploy', '--schema', join(folder, 'schema.prisma'));
  assert.ok(old.ok, old.text);
  await audit('before');

  await t.test('a busy table makes it give up after lock_timeout and leave nothing behind; it can then be repeated', async () => {
    const release = await lockTools(db).hold((tx) => tx.$executeRaw`LOCK TABLE "AdminAuditLog" IN ROW EXCLUSIVE MODE`);
    const limited = `${url}${url.includes('?') ? '&' : '?'}options=${encodeURIComponent('-c lock_timeout=500ms')}`;
    const attempt = await prismaCli(limited, 'migrate', 'deploy');
    await release();
    assert.equal(attempt.ok, false);
    assert.match(attempt.text, /lock timeout/);
    assert.equal(await sessionTable(), null);
    assert.equal((await prismaCli(limited, 'migrate', 'deploy')).ok, false, 'blocked until the failure is acknowledged');
    const resolved = await prismaCli(url, 'migrate', 'resolve', '--rolled-back', NAME);
    assert.ok(resolved.ok, resolved.text);
    const again = await prismaCli(limited, 'migrate', 'deploy');
    assert.ok(again.ok, again.text);
    assert.equal(await sessionTable(), '"AdminSession"');
  });

  await t.test('audit entries can be added but not changed, deleted or truncated', async () => {
    await audit('after');
    await assert.rejects(db.$executeRaw`UPDATE "AdminAuditLog" SET reason = 'x'`, /cannot be changed/);
    await assert.rejects(db.$executeRaw`DELETE FROM "AdminAuditLog" WHERE id = 'before'`, /cannot be changed/);
    await assert.rejects(db.$executeRaw`TRUNCATE "AdminAuditLog"`, /cannot be changed/);
    await assert.rejects(db.$executeRaw`INSERT INTO "AdminAuditLog" (id, "actorId", "targetId", action, reason, before, after) VALUES ('before', 'a', 't', 'X', 'x', '{}', '{}') ON CONFLICT (id) DO UPDATE SET reason = 'x'`, /cannot be changed/);
    assert.deepEqual((await db.$queryRaw`SELECT reason FROM "AdminAuditLog" ORDER BY reason`).map((r) => r.reason), ['after', 'before']);
  });

  await t.test('the documented rollback keeps the audit log and the migration can run again', async () => {
    const [sql] = readFileSync(new URL('../../docs/ADMIN_WEB.md', import.meta.url), 'utf8').match(/(?<=```sql\n)BEGIN;[\s\S]*?COMMIT;(?=\n```)/);
    const statements = sql.split(';').map((s) => s.replace(/^\s*--.*$/gm, '').trim()).filter((s) => s && s !== 'BEGIN' && s !== 'COMMIT');
    await db.$transaction(statements.map((s) => db.$executeRawUnsafe(s)));
    assert.equal(await sessionTable(), null);
    assert.equal((await applied()).length, 0);
    assert.equal((await db.$queryRaw`SELECT count(*)::int AS n FROM "AdminAuditLog"`)[0].n, 2);
    const again = await prismaCli(url, 'migrate', 'deploy');
    assert.ok(again.ok, again.text);
    assert.equal(await sessionTable(), '"AdminSession"');
    assert.match((await prismaCli(url, 'migrate', 'status')).text, /up to date/);
    await assert.rejects(db.$executeRaw`DELETE FROM "AdminAuditLog"`, /cannot be changed/);
  });
});
