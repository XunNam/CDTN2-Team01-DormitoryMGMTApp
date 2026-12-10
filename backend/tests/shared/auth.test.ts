import assert from 'node:assert/strict';
import test from 'node:test';
import session from 'express-session';
import argon2 from 'argon2';
import type { Pool, PoolClient } from 'pg';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../src/app.js';
import { Argon2Limiter } from '../../src/shared/auth/rate-limit.js';
import * as authService from '../../src/shared/auth/service.js';
import * as validation from '../../src/shared/auth/validation.js';
import { SafeSessionStore } from '../../src/shared/auth/session-store.js';
import { validateServerEnv } from '../../src/shared/http/env.js';

test('HTTPS tunnel preserves secure cookies and rejects a foreign browser origin', async () => {
  const origin = 'https://viettel-idc.buitheanh.dev';
  const app = createApp({ pool: {} as Pool, sessionSecret: 'x'.repeat(40), appOrigin: origin,
    secureCookies: true, trustProxy: true, sessionStore: new session.MemoryStore() });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(r => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const csrf = await fetch(`${base}/api/v1/auth/csrf`, { headers: { 'X-Forwarded-Proto': 'https' } });
    assert.equal(csrf.status, 200);
    const cookie = csrf.headers.get('set-cookie')!;
    assert.match(cookie, /; Secure/);
    assert.match(cookie, /; HttpOnly/);
    const rejected = await fetch(`${base}/api/v1/auth/logout`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://foreign.example', 'X-Forwarded-Proto': 'https' }, body: '{}' });
    assert.equal(rejected.status, 403);
    assert.equal((await rejected.json()).error.code, 'ORIGIN_FORBIDDEN');
    const accepted = await fetch(`${base}/api/v1/auth/logout`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: cookie.split(';')[0], 'X-Forwarded-Proto': 'https' }, body: '{}' });
    assert.equal(accepted.status, 204);
  } finally { await new Promise<void>((r, j) => server.close(e => e ? j(e) : r())); }
});

test('Short demo passwords are accepted only for explicit non-production demo staff pairs', () => {
  const previousDemo = process.env.DEMO_MODE;
  const previousEnv = process.env.NODE_ENV;
  try {
    delete process.env.DEMO_MODE;
    process.env.NODE_ENV = 'development';
    assert.throws(() => validation.login({}, { accountType: 'STAFF', identifier: 'admin', password: 'admin' }));
    process.env.DEMO_MODE = 'true';
    for (const identifier of ['admin', 'bql']) {
      assert.equal(validation.login({}, { accountType: 'STAFF', identifier, password: identifier }).identifier, identifier);
      assert.throws(() => validation.login({}, { accountType: 'STUDENT', identifier, password: identifier }));
    }
    assert.throws(() => validation.login({}, { accountType: 'STAFF', identifier: 'other', password: 'admin' }));
    assert.throws(() => validation.login({}, { accountType: 'STAFF', identifier: 'admin', password: 'bql' }));
    assert.throws(() => validation.changePassword({}, { currentPassword: '12345678', newPassword: 'admin' }));
    assert.equal(validation.changePassword({}, { currentPassword: 'admin', newPassword: '12345678' }).newPassword, '12345678');
    process.env.NODE_ENV = 'production';
    assert.throws(() => validation.login({}, { accountType: 'STAFF', identifier: 'admin', password: 'admin' }));
    assert.throws(() => validation.changePassword({}, { currentPassword: 'admin', newPassword: '12345678' }));
  } finally {
    if (previousDemo === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = previousDemo;
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
  }
});

test('Auth password boundaries use Unicode code points without trimming and reject unknown keys',()=>{
  const password='😀'.repeat(128);
  assert.equal(validation.login({}, {accountType:'STUDENT',identifier:' sv001 ',password}).password,password);
  assert.equal(validation.login({}, {accountType:'STAFF',identifier:' Staff.Name ',password:' 123456 '}).identifier,'staff.name');
  assert.throws(()=>validation.login({}, {accountType:'STAFF',identifier:'staff',password:'😀'.repeat(129)}));
  assert.throws(()=>validation.login({}, {accountType:'STAFF',identifier:'staff',password:'12345678',role:'ADMIN'}));
  assert.throws(()=>validation.changePassword({accountId:'other'}, {currentPassword:'12345678',newPassword:'87654321'}));
});
test('Session store failures are 503 without leaking raw storage errors',async()=>{
  const backend=new session.MemoryStore();
  backend.get=(_sid,cb)=>cb(new Error('sensitive storage query'));
  backend.set=(_sid,_data,cb)=>cb?.(new Error('sensitive storage query'));
  backend.destroy=(_sid,cb)=>cb?.(new Error('sensitive storage query'));
  const safe=new SafeSessionStore(backend);
  for(const invoke of [
    (cb:(e:any)=>void)=>safe.get('id',cb),
    (cb:(e:any)=>void)=>safe.set('id',{} as session.SessionData,cb),
    (cb:(e:any)=>void)=>safe.destroy('id',cb),
  ]) await new Promise<void>(resolve=>invoke(e=>{assert.equal(e.status,503);assert.equal(e.code,'SERVICE_UNAVAILABLE');assert.doesNotMatch(e.message,/sensitive/);resolve();}));
  const app=createApp({pool:{} as Pool,sessionSecret:'x'.repeat(40),appOrigin:'http://localhost:3000',secureCookies:false,sessionStore:backend});
  const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));
  try {
    const r=await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/auth/csrf`);
    assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/sensitive storage query/);
  } finally {
    app.locals.closeRateLimiters?.();
    await new Promise<void>((r,j)=>server.close(e=>e?j(e):r()));
  }
});

test('changePassword verifies current password outside global advisory lock', async () => {
  const accountId = '11111111-1111-4111-8111-111111111111';
  const hash = await argon2.hash('ValidPass#2026', authService.passwordOptions);
  const events: string[] = [];
  const client = {
    query: async (sql: string) => {
      events.push(`client:${sql.split(/\s+/)[0]}`);
      if (sql.includes('UPDATE staff_accounts')) return { rows: [{ session_version: 2 }] };
      if (sql.includes('staff_accounts')) {
        return { rows: [{ id: accountId, role: 'ADMIN', identifier: 'admin', display_name: 'Admin',
          student_id: null, password_hash: hash, is_locked: false, session_version: 1 }] };
      }
      return { rows: [] };
    },
    release: () => { events.push('release'); },
  } as unknown as PoolClient;
  const pool = {
    query: async () => {
      events.push('pool:prelock-select');
      return { rows: [{ id: accountId, role: 'ADMIN', identifier: 'admin', display_name: 'Admin',
        student_id: null, password_hash: hash, is_locked: false, session_version: 1 }] };
    },
    connect: async () => {
      events.push('pool:connect');
      return client;
    },
  } as unknown as Pool;
  const identity = { actorKind: 'STAFF' as const, accountId, sessionVersion: 1, lastSeenAt: Date.now() };
  await assert.rejects(
    authService.changePassword(pool, identity, { currentPassword: 'WrongPassword#1', newPassword: 'NewPassword#2026' }),
    (err: unknown) => (err as { code?: string }).code === 'PASSWORD_INCORRECT',
  );
  assert.deepEqual(events, ['pool:prelock-select']);
  const nextVersion = await authService.changePassword(pool, identity, { currentPassword: 'ValidPass#2026', newPassword: 'NewPassword#2026' });
  assert.equal(nextVersion, 2);
  assert.equal(events[1], 'pool:prelock-select');
  assert.equal(events[2], 'pool:connect');
});

test('Auth rate limits block brute force, anonymous CSRF flooding and password spam with 429', async () => {
  const accountId = '22222222-2222-4222-8222-222222222222';
  const hash = await argon2.hash('CorrectPass#2026', authService.passwordOptions);
  const pool = {
    query: async (sql: string) => {
      if (sql.includes('staff_accounts')) {
        return { rows: [{ id: accountId, role: 'BQL', identifier: 'bql', display_name: 'BQL',
          student_id: null, password_hash: hash, is_locked: false, session_version: 1 }] };
      }
      return { rows: [] };
    },
    connect: async () => ({
      query: async (sql: string) => {
        if (sql.includes('staff_accounts')) {
          return { rows: [{ id: accountId, role: 'BQL', identifier: 'bql', display_name: 'BQL',
            student_id: null, password_hash: hash, is_locked: false, session_version: 1 }] };
        }
        return { rows: [] };
      },
      release: () => undefined,
    }),
  } as unknown as Pool;
  let storeWrites = 0;
  const store = new session.MemoryStore();
  const origSet = store.set.bind(store);
  store.set = (sid, data, cb) => { storeWrites += 1; origSet(sid, data, cb); };
  const app = createApp({
    pool,
    sessionSecret: 'x'.repeat(40),
    appOrigin: 'http://localhost:3000',
    secureCookies: false,
    trustProxy: true,
    sessionStore: store,
    rateLimits: {
      loginPerIp: { windowMs: 60_000, max: 50 },
      loginFailedPerAccount: { windowMs: 60_000, max: 2 },
      csrfNewSessionPerIp: { windowMs: 60_000, max: 2 },
      changePasswordPerAccount: { windowMs: 60_000, max: 1 },
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(r => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    // 1. CSRF new-session limit blocks anonymous flooding before saving to session store
    const c1 = await fetch(`${base}/api/v1/auth/csrf`, { headers: { 'X-Forwarded-For': '198.51.100.10' } });
    assert.equal(c1.status, 200);
    const cookie1 = c1.headers.get('set-cookie')!.split(';')[0];
    const token1 = (await c1.json()).data.csrfToken;
    const c2 = await fetch(`${base}/api/v1/auth/csrf`, { headers: { 'X-Forwarded-For': '198.51.100.10' } });
    assert.equal(c2.status, 200);
    const writesBeforeBlock = storeWrites;
    const c3 = await fetch(`${base}/api/v1/auth/csrf`, { headers: { 'X-Forwarded-For': '198.51.100.10' } });
    assert.equal(c3.status, 429);
    assert.ok(Number(c3.headers.get('retry-after')) >= 1);
    assert.equal(storeWrites, writesBeforeBlock);
    // Existing session is NOT counted against new-session CSRF creation limit
    const cExisting = await fetch(`${base}/api/v1/auth/csrf`, { headers: { Cookie: cookie1, 'X-Forwarded-For': '198.51.100.10' } });
    assert.equal(cExisting.status, 200);

    // 2. Per-account failed login limit blocks after 2 failures across different proxy chains (1-hop & 2-hop)
    for (const xff of ['9.9.9.9, 203.0.113.5', '9.9.9.9, 203.0.113.6, 127.0.0.1']) {
      const bad = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { Cookie: cookie1, Origin: 'http://localhost:3000', 'Content-Type': 'application/json',
          'X-CSRF-Token': token1, 'X-Forwarded-For': xff },
        body: JSON.stringify({ accountType: 'STAFF', identifier: 'bql', password: 'WrongPassword#1' }),
      });
      assert.equal(bad.status, 401);
    }
    const blocked = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Cookie: cookie1, Origin: 'http://localhost:3000', 'Content-Type': 'application/json',
        'X-CSRF-Token': token1, 'X-Forwarded-For': '203.0.113.7' },
      body: JSON.stringify({ accountType: 'STAFF', identifier: 'bql', password: 'CorrectPass#2026' }),
    });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).error.code, 'TOO_MANY_REQUESTS');

    // 3. Per-IP login limit respects loopback proxy chain (203.0.113.50 vs spoofed 9.9.9.9)
    const cAdmin = await fetch(`${base}/api/v1/auth/csrf`, { headers: { 'X-Forwarded-For': '198.51.100.99' } });
    const cookieA = cAdmin.headers.get('set-cookie')!.split(';')[0];
    const tokenA = (await cAdmin.json()).data.csrfToken;
    const okLogin = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Cookie: cookieA, Origin: 'http://localhost:3000', 'Content-Type': 'application/json',
        'X-CSRF-Token': tokenA, 'X-Forwarded-For': '203.0.113.50, 127.0.0.1' },
      body: JSON.stringify({ accountType: 'STAFF', identifier: 'admin', password: 'WrongPassword#1' }),
    });
    assert.equal(okLogin.status, 401);

    // 4. change-password rate limit (max: 1)
    const loginGood = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Cookie: cookieA, Origin: 'http://localhost:3000', 'Content-Type': 'application/json',
        'X-CSRF-Token': tokenA, 'X-Forwarded-For': '203.0.113.51' },
      body: JSON.stringify({ accountType: 'STAFF', identifier: 'bql', password: 'WrongPassword#1' }),
    });
    // Seed a logged-in session for change-password test via store
    assert.equal(loginGood.status, 429);
    const sid = 'cp-rate-limit-sid';
    await new Promise<void>((resolve, reject) => origSet(sid, {
      cookie: { originalMaxAge: 1800000, expires: new Date(Date.now() + 1800000), httpOnly: true, secure: false, sameSite: 'lax' },
      identity: { actorKind: 'STAFF', accountId, sessionVersion: 1, lastSeenAt: Date.now() },
      csrfToken: 'b'.repeat(64),
    }, err => err ? reject(err) : resolve()));
    const { createHmac } = await import('node:crypto');
    const sig = createHmac('sha256', 'x'.repeat(40)).update(sid).digest('base64').replace(/=+$/, '');
    const cpCookie = `dormflow.sid=${encodeURIComponent(`s:${sid}.${sig}`)}`;
    const cp1 = await fetch(`${base}/api/v1/auth/change-password`, {
      method: 'POST',
      headers: { Cookie: cpCookie, Origin: 'http://localhost:3000', 'Content-Type': 'application/json', 'X-CSRF-Token': 'b'.repeat(64) },
      body: JSON.stringify({ currentPassword: 'WrongPassword#1', newPassword: 'NewPassword#2026' }),
    });
    assert.equal(cp1.status, 422);
    const cp2 = await fetch(`${base}/api/v1/auth/change-password`, {
      method: 'POST',
      headers: { Cookie: cpCookie, Origin: 'http://localhost:3000', 'Content-Type': 'application/json', 'X-CSRF-Token': 'b'.repeat(64) },
      body: JSON.stringify({ currentPassword: 'WrongPassword#1', newPassword: 'NewPassword#2026' }),
    });
    assert.equal(cp2.status, 429);
  } finally {
    app.locals.closeRateLimiters?.();
    await new Promise<void>((r, j) => server.close(e => e ? j(e) : r()));
  }
});

test('Argon2Limiter bounds concurrency and rejects queue overflow with 503', async () => {
  const limiter = new Argon2Limiter(1, 1);
  let releaseFirst!: () => void;
  const firstDone = new Promise<void>(resolve => { releaseFirst = resolve; });
  const first = limiter.run(async () => { await firstDone; return 'first'; });
  const queued = limiter.run(async () => 'second');
  await assert.rejects(
    limiter.run(async () => 'overflow'),
    err => (err as { status?: number; code?: string }).status === 503 && (err as { code?: string }).code === 'SERVICE_UNAVAILABLE',
  );
  releaseFirst();
  assert.deepEqual(await Promise.all([first, queued]), ['first', 'second']);
});

test('validateServerEnv enforces hardened production configuration', () => {
  const baseProd: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://dormflow_app:StrongRandomPass123@127.0.0.1:5432/dormflow_demo?uselibpqcompat=true&sslmode=require',
    SESSION_SECRET: 's'.repeat(40),
    APP_ORIGIN: 'https://viettel-idc.buitheanh.dev',
    COOKIE_SECURE: 'true',
    TRUST_PROXY: 'true',
    DEMO_MODE: 'false',
  };
  const valid = validateServerEnv(baseProd);
  assert.equal(valid.secureCookies, true);
  assert.equal(valid.trustProxy, true);

  assert.throws(() => validateServerEnv({ ...baseProd, DEMO_MODE: 'true' }), /DEMO_MODE/);
  assert.throws(() => validateServerEnv({ ...baseProd, APP_ORIGIN: 'http://localhost:3000' }), /HTTPS/);
  assert.throws(() => validateServerEnv({ ...baseProd, COOKIE_SECURE: 'false' }), /COOKIE_SECURE/);
  assert.throws(() => validateServerEnv({ ...baseProd, DATABASE_URL: 'postgresql://postgres:secret@127.0.0.1:5432/dormflow_demo' }), /postgres/);
  assert.throws(() => validateServerEnv({ ...baseProd, DATABASE_URL: 'postgresql://dormflow_app:postgres@adminpostgres@127.0.0.1:5432/dormflow_demo' }), /demo database/);
  assert.throws(() => validateServerEnv({ ...baseProd, DATABASE_URL: 'postgresql://dormflow_app:StrongRandomPass123@db.internal:5432/dormflow_demo' }), /sslmode/);
  const remoteTls = validateServerEnv({ ...baseProd, DATABASE_URL: 'postgresql://dormflow_app:StrongRandomPass123@db.internal:5432/dormflow_demo?sslmode=verify-full', TRUST_PROXY_HOPS: '2' });
  assert.equal(remoteTls.trustProxy, 2);
});
