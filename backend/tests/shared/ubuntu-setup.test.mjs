import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { preflight, readManagedDbPassword, validateOrigin } from '../../tools/setup-ubuntu-demo.mjs';
import { createManifest, validateManifest, accountsCsv } from '../../tools/demo-data.mjs';

test('Ubuntu demo accepts loopback HTTP and HTTPS tunnel origins and rejects unsafe configuration', () => {
  assert.equal(validateOrigin('http://127.0.0.1:3000/'), 'http://127.0.0.1:3000');
  assert.equal(validateOrigin('http://localhost:3000'), 'http://localhost:3000');
  assert.equal(validateOrigin('https://viettel-idc.buitheanh.dev/'), 'https://viettel-idc.buitheanh.dev');
  for (const value of ['http://192.0.2.1:3000/', 'https://demo.test:3000', 'http://demo.test', 'http://user:pass@demo.test:3000',
    'http://demo.test:3000/path', 'http://demo.test:3000/?x=1', 'http://demo.test:3000/#fragment',
    'http://demo.test:3000\nDEMO_MODE=false']) assert.throws(() => validateOrigin(value));
});

test('preflight protects existing configuration and rejects Next environment overrides', async () => {
  const base = fileURLToPath(new URL('../../../.qa/', import.meta.url));
  await mkdir(base, { recursive: true });
  const directory = await mkdtemp(join(base, 'ubuntu-preflight-'));
  try {
    await mkdir(join(directory, 'backend'));
    await mkdir(join(directory, 'frontend'));
    assert.equal(await preflight(directory, 'http://localhost:3000'), 'http://localhost:3000');
    const privateConfig = 'DATABASE_URL=do-not-replace\n';
    await writeFile(join(directory, 'backend/.env'), privateConfig);
    await assert.rejects(preflight(directory, 'http://localhost:3000'), /already exists/);
    assert.equal(await readFile(join(directory, 'backend/.env'), 'utf8'), privateConfig);
    await writeFile(join(directory, 'backend/.env'), '# Managed by tools/setup-postgres-ubuntu.sh\n');
    await preflight(directory, 'http://localhost:3000');
    for (const file of ['.env.local', '.env.development', '.env.development.local']) {
      const path = join(directory, 'frontend', file);
      await writeFile(path, 'NEXT_PUBLIC_DEMO_MODE=false');
      await assert.rejects(preflight(directory, 'http://localhost:3000'), /overrides demo settings/);
      await rm(path);
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('reused demo generator assigns strong random passwords to all 52 accounts and keeps legacy v2 compatibility', () => {
  const first = createManifest();
  const second = createManifest();
  for (const manifest of [first, second]) {
    validateManifest(manifest);
    const students = manifest.accounts.filter(a => a.role === 'SV');
    assert.equal(students.length, 50);
    assert.equal(new Set(students.map(a => a.identifier)).size, 50);
    assert.equal(students.filter(a => a.roomId).length, 40);
    assert.equal(manifest.rooms.length, 20);
    assert.deepEqual(
      manifest.rooms.map(r => r.code),
      Array.from({ length: 20 }, (_, i) => `I.01.${String(i + 1).padStart(2, '0')}`),
    );
    for (const room of manifest.rooms) {
      assert.match(room.code, /^I\.\d{2}\.\d{2}$/);
    }
    assert.deepEqual(manifest.accounts.slice(0, 2).map(a => a.identifier), ['admin', 'bql']);
    for (const account of manifest.accounts) {
      assert.match(account.password, /^Demo-[A-Za-z0-9_-]{16}$/);
      assert.notEqual(account.password, account.identifier);
    }
    for (const account of students) {
      assert.match(account.identifier, /^[a-z]+$/);
      assert.doesNotMatch(account.displayName, /Sinh viên minh họa/);
    }
    assert.equal(accountsCsv(manifest).trim().split('\r\n').length, 53);
  }
  assert.notDeepEqual(first.accounts.slice(0, 2).map(a => a.password), second.accounts.slice(0, 2).map(a => a.password));
  assert.notDeepEqual(first.accounts.map(a => a.identifier), second.accounts.map(a => a.identifier));
  assert.throws(() => validateManifest({ ...first, accounts: [{ ...first.accounts[0], password: 'admin' }, ...first.accounts.slice(1)] }));
  const legacyV2 = {
    ...first,
    version: 2,
    accounts: [{ ...first.accounts[0], password: 'admin' }, { ...first.accounts[1], password: 'bql' }, ...first.accounts.slice(2)],
  };
  validateManifest(legacyV2);
});

test('readManagedDbPassword reuses installer-managed dormflow_app password and ignores legacy or unmanaged configs', async () => {
  const base = fileURLToPath(new URL('../../../.qa/', import.meta.url));
  await mkdir(base, { recursive: true });
  const directory = await mkdtemp(join(base, 'ubuntu-pw-'));
  try {
    await mkdir(join(directory, 'backend'));
    assert.equal(await readManagedDbPassword(directory), '');
    await writeFile(join(directory, 'backend/.env'), '# Managed by tools/setup-postgres-ubuntu.sh\nDATABASE_URL=postgresql://dormflow_app:ValidStrongPassword1234567890abcd@127.0.0.1:5432/dormflow_demo\n');
    assert.equal(await readManagedDbPassword(directory), 'ValidStrongPassword1234567890abcd');
    await writeFile(join(directory, 'backend/.env'), '# Managed by tools/setup-postgres-ubuntu.sh\nDATABASE_URL=postgresql://postgres:postgres%40adminpostgres@127.0.0.1:5432/dormflow_demo\n');
    assert.equal(await readManagedDbPassword(directory), '');
  } finally { await rm(directory, { recursive: true, force: true }); }
});
