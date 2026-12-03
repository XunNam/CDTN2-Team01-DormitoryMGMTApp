import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createManifest, accountsCsv } from '../../../tools/demo-data.mjs';
import { initializeDatabase } from '../../../tools/demo-init.mjs';
import { createApp } from '../../../dist/src/app.js';

test('demo initializes atomically, retains changes, protects foreign data and authenticates every account', { timeout: 180000 }, async () => {
  process.env.DEMO_MODE = 'true';
  assert.ok(process.env.TEST_DATABASE_URL, 'Use a dedicated PostgreSQL test namespace');
  const url = new URL(process.env.TEST_DATABASE_URL);
  const setup = new pg.Client({ connectionString: url.toString() });
  const namespace = `codex_review_demo_${randomBytes(8).toString('hex')}`;
  await setup.connect();
  try {
    const current = (await setup.query('SELECT current_schema() AS schema,current_database() AS db')).rows[0];
    assert.ok(current.schema.startsWith('codex_review_') || /test/i.test(current.db), 'Refusing application namespace');
    await setup.query(`CREATE SCHEMA "${namespace}"`);
  } finally { await setup.end(); }
  url.searchParams.set('options', `-c search_path=${namespace},pg_catalog`);
  const pool = new pg.Pool({ connectionString: url.toString() });
  const schema = await readFile(new URL('../../../../SQL/schema.sql', import.meta.url), 'utf8');
  const manifest = createManifest();
  let server;
  let app;
  try {
    const client = await pool.connect();
    try {
      const competing = await pool.connect();
      try {
        const results = await Promise.all([
          initializeDatabase(client, manifest, schema), initializeDatabase(competing, manifest, schema),
        ]);
        assert.deepEqual(results.map(r => r.seeded).sort(), [false, true]);
      } finally { competing.release(); }
      const counts = (await client.query(`SELECT
        (SELECT count(*)::integer FROM staff_accounts WHERE role='ADMIN') AS admins,
        (SELECT count(*)::integer FROM staff_accounts WHERE role='BQL') AS managers,
        (SELECT count(*)::integer FROM student_accounts) AS students,
        (SELECT count(*)::integer FROM rooms) AS rooms,
        (SELECT count(*)::integer FROM residence_records WHERE status='ALLOCATED') AS allocated,
        (SELECT count(*)::integer FROM applications WHERE status='APPROVED') AS approved,
        (SELECT count(*)::integer FROM student_profiles p WHERE NOT EXISTS
          (SELECT 1 FROM applications a WHERE a.student_id=p.id)) AS unregistered`)).rows[0];
      assert.deepEqual(counts, { admins: 1, managers: 1, students: 50, rooms: 20, allocated: 40, approved: 40, unregistered: 10 });
      assert.equal((await client.query('SELECT count(*)::integer AS n FROM room_availability WHERE available_places<0')).rows[0].n, 0);
      assert.equal((await client.query(`SELECT count(*)::integer AS n FROM residence_records rr JOIN rooms r ON r.id=rr.room_id
        JOIN student_profiles p ON p.id=rr.student_id WHERE r.gender<>p.gender`)).rows[0].n, 0);
      const hashes = (await client.query('SELECT password_hash FROM student_accounts UNION ALL SELECT password_hash FROM staff_accounts')).rows;
      assert.equal(new Set(hashes.map(r => r.password_hash)).size, 52);
      for (const row of hashes) {
        assert.equal(Buffer.from(row.password_hash.split('$')[5], 'base64').length, 64);
      }
      const bql = manifest.accounts.find(a => a.role === 'BQL');
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query('SELECT pg_advisory_xact_lock(724006,1)');
      await client.query("UPDATE registration_period SET status='CLOSED',updated_by=$1 WHERE id=1", [bql.id]);
      await client.query('COMMIT');
      assert.deepEqual(await initializeDatabase(client, manifest, schema), { seeded: false });
      assert.equal((await client.query('SELECT status FROM registration_period WHERE id=1')).rows[0].status, 'CLOSED');
      await assert.rejects(initializeDatabase(client, createManifest(), schema), /Refusing to seed/);
      // A partial insert failure must roll back. Run against another empty namespace.
      const failureNamespace = `${namespace}_rollback`;
      await client.query(`CREATE SCHEMA "${failureNamespace}"`);
      await client.query(`SET search_path TO "${failureNamespace}",pg_catalog`);
      const broken = createManifest();
      broken.accounts[3].profileId = broken.accounts[2].profileId;
      await assert.rejects(initializeDatabase(client, broken, schema), e => e.code === '23505');
      assert.equal((await client.query("SELECT count(*)::integer AS n FROM pg_class WHERE relnamespace=current_schema()::regnamespace AND relkind='r'")).rows[0].n, 0);
      await client.query(`SET search_path TO "${namespace}",pg_catalog`);
    } finally { client.release(); }

    const csv = accountsCsv(manifest);
    assert.equal(csv.trim().split('\r\n').length, 53);
    assert.equal((csv.match(/Chưa đăng ký/g) ?? []).length, 10);
    app = createApp({ pool, sessionSecret: randomBytes(48).toString('hex'), appOrigin: 'http://localhost:3000', secureCookies: false });
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    for (const account of manifest.accounts) {
      let response = await fetch(`${origin}/api/v1/auth/csrf`);
      assert.equal(response.status, 200);
      let cookie = response.headers.get('set-cookie').split(';')[0];
      const token = (await response.json()).data.csrfToken;
      response = await fetch(`${origin}/api/v1/auth/login`, { method: 'POST',
        headers: { Cookie: cookie, Origin: 'http://localhost:3000', 'Content-Type': 'application/json', 'X-CSRF-Token': token },
        body: JSON.stringify({ accountType: account.role === 'SV' ? 'STUDENT' : 'STAFF', identifier: account.identifier, password: account.password }) });
      assert.equal(response.status, 200, `login ${account.identifier}`);
      assert.equal((await response.json()).data.role, account.role);
      cookie = response.headers.get('set-cookie').split(';')[0];
      response = await fetch(`${origin}/api/v1/auth/me`, { headers: { Cookie: cookie } });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).data.role, account.role);
      response = await fetch(`${origin}/api/v1/auth/csrf`, { headers: { Cookie: cookie } });
      const newToken = (await response.json()).data.csrfToken;
      response = await fetch(`${origin}/api/v1/auth/logout`, { method: 'POST',
        headers: { Cookie: cookie, Origin: 'http://localhost:3000', 'Content-Type': 'application/json', 'X-CSRF-Token': newToken }, body: '{}' });
      assert.equal(response.status, 204);
    }
    assert.equal((await pool.query('SELECT count(*)::integer AS n FROM sessions')).rows[0].n, 0);
    console.log('52 real HTTP logins PASS; counts, allocation, replay preservation, foreign DB refusal and rollback PASS.');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    app?.locals.sessionStore.close?.();
    await pool.end();
  }
});
