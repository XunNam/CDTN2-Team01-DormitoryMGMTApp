import { readFile, writeFile, rename, chmod, lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const marker = '# Managed by tools/setup-postgres-ubuntu.sh';
const configs = ['backend/.env', 'frontend/.env'];
const DB_PASSWORD_RE = /^[A-Za-z0-9_-]{32,128}$/;

export function validateOrigin(value) {
  const url = new URL(value);
  const loopbackHttp = url.protocol === 'http:' && url.port === '3000'
    && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  const httpsOrigin = url.protocol === 'https:' && url.port === '';
  if ((!loopbackHttp && !httpsOrigin) || url.username || url.password
      || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Use http://localhost:3000 for local access or an HTTPS tunnel origin such as https://viettel-idc.buitheanh.dev.');
  }
  return url.origin;
}

export async function readManagedDbPassword(directory) {
  const path = resolve(directory, 'backend/.env');
  let content;
  try {
    if (!(await lstat(path)).isFile()) return '';
    content = await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
  if (!content.startsWith(marker + '\n')) return '';
  for (const line of content.split(/\r?\n/)) {
    if (!line.startsWith('DATABASE_URL=')) continue;
    try {
      const parsed = new URL(line.slice('DATABASE_URL='.length));
      const user = decodeURIComponent(parsed.username);
      const password = decodeURIComponent(parsed.password);
      if (user === 'dormflow_app' && DB_PASSWORD_RE.test(password)) {
        return password;
      }
    } catch {
      return '';
    }
  }
  return '';
}

export async function preflight(directory, value) {
  const origin = validateOrigin(value);
  for (const name of configs) {
    try {
      const path = resolve(directory, name);
      if (!(await lstat(path)).isFile() || !(await readFile(path, 'utf8')).startsWith(marker + '\n')) {
        throw new Error(`${name} already exists and is not installer-managed. Back it up and move it aside before retrying.`);
      }
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  // Next gives .env.local/.env.development* higher priority than the generated .env.
  for (const name of ['frontend/.env.local', 'frontend/.env.development', 'frontend/.env.development.local']) {
    try {
      await lstat(resolve(directory, name));
      throw new Error(`${name} overrides demo settings. Back it up and move it aside before retrying.`);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return origin;
}

async function atomicConfig(name, content) {
  const path = resolve(root, name);
  const temporary = `${path}.${randomBytes(8).toString('hex')}.tmp`;
  await writeFile(temporary, content, { mode: 0o600, flag: 'wx' });
  await rename(temporary, path);
  await chmod(path, 0o600);
}

async function main() {
  const [first, second, third, fourth] = process.argv.slice(2);
  if (first === '--preflight') { await preflight(root, second); return; }
  if (first === '--read-db-password') {
    const existing = await readManagedDbPassword(root);
    if (existing) process.stdout.write(`${existing}\n`);
    return;
  }
  const origin = await preflight(root, first);
  if (!/^\d+$/.test(second ?? '') || Number(second) < 1 || Number(second) > 65535) throw new Error('Invalid PostgreSQL port.');
  const sslEnabled = third === 'on';
  const allowNewer = fourth === 'true' || process.env.DORMFLOW_ALLOW_NEWER_VERSIONS === 'true';
  const dbPassword = process.env.DORMFLOW_DB_PASSWORD ?? '';
  if (!DB_PASSWORD_RE.test(dbPassword)) {
    throw new Error('Missing or invalid DORMFLOW_DB_PASSWORD.');
  }
  const connection = new URL(`postgresql://dormflow_app@127.0.0.1:${second}/dormflow_demo`);
  connection.password = dbPassword;
  if (sslEnabled) {
    connection.searchParams.set('uselibpqcompat', 'true');
    connection.searchParams.set('sslmode', 'require');
  }
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: connection.href, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    const version = Number((await client.query('SHOW server_version_num')).rows[0].server_version_num);
    if (version < 180000) throw new Error('Connected PostgreSQL server must be version 18.');
    if (version >= 190000) {
      if (!allowNewer) {
        throw new Error('Connected PostgreSQL server is newer than locked PostgreSQL 18. Pass --allow-newer-versions to bypass at your own risk.');
      }
      console.warn('WARNING: Connected PostgreSQL server is newer than locked PostgreSQL 18 (--allow-newer-versions). Schema or runtime incompatibilities may occur.');
    }
    try { await lstat(resolve(root, 'demo-output/manifest.json')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const objects = await client.query(`SELECT count(*)::int AS n FROM pg_class
        WHERE relnamespace='public'::regnamespace AND relkind IN ('r','v','m','S','f','p')`);
      if (objects.rows[0].n > 0) {
        const anyAppRows = await client.query(`SELECT (
          EXISTS (SELECT 1 FROM staff_accounts) OR EXISTS (SELECT 1 FROM student_profiles)
          OR EXISTS (SELECT 1 FROM buildings) OR EXISTS (SELECT 1 FROM rooms)
          OR EXISTS (SELECT 1 FROM applications) OR EXISTS (SELECT 1 FROM residence_records)
          OR EXISTS (SELECT 1 FROM registration_period WHERE status <> 'CLOSED' OR updated_by IS NOT NULL)
        ) AS has_rows`);
        if (anyAppRows.rows[0].has_rows) {
          throw new Error('Existing database has no matching manifest. Restore its original demo-output backup. Password hashes cannot recover the original CSV. No data was reset.');
        }
      }
    }
  } finally { await client.end(); }
  process.env.DATABASE_URL = connection.href;
  process.env.DEMO_INIT = 'true';
  process.env.DEMO_OUTPUT_DIR = resolve(root, 'demo-output');
  const { run } = await import('./demo-init.mjs');
  await run();
  const { sessionSecret } = JSON.parse(await readFile(resolve(root, 'demo-output/runtime.json'), 'utf8'));
  if (typeof sessionSecret !== 'string' || sessionSecret.length < 32) throw new Error('Invalid demo runtime secret.');
  for (const file of ['manifest.json', 'accounts.csv', 'runtime.json']) {
    await chmod(resolve(root, 'demo-output', file), 0o600);
  }
  const tunnel = new URL(origin).protocol === 'https:';
  await atomicConfig('backend/.env', `${marker}\nNODE_ENV=development\nHOST=127.0.0.1\nPORT=3001\nAPP_ORIGIN=${origin}\nDATABASE_URL=${connection.href}\nSESSION_SECRET=${sessionSecret}\nCOOKIE_SECURE=${tunnel}\nTRUST_PROXY=${tunnel}\nDEMO_MODE=false\n`);
  await atomicConfig('frontend/.env', `${marker}\nAPP_ORIGIN=${origin}\nBACKEND_ORIGIN=http://127.0.0.1:3001\nNEXT_PUBLIC_DEMO_MODE=false\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.code ? `Ubuntu demo setup failed (${error.code}). Check service, permissions and connectivity.` : error.message);
    process.exitCode = 1;
  });
}
