import { randomBytes } from 'node:crypto';
import { chmod, link, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createManifest, validateManifest, seedDemo, accountsCsv } from './demo-data.mjs';

async function createOnce(path, contents) {
  const temporary = `${path}.${randomBytes(8).toString('hex')}.tmp`;
  await writeFile(temporary, contents, { flag: 'wx', mode: 0o600 });
  try {
    // Link a complete file atomically, without replacing an existing manifest.
    await link(temporary, path);
  } finally { await unlink(temporary); }
}

export async function initializeDatabase(client, manifest, schemaSql) {
  await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  try {
    await client.query('SELECT pg_advisory_xact_lock(724006,1)');
    const objects = await client.query(`SELECT count(*)::integer AS n FROM pg_class
      WHERE relnamespace=current_schema()::regnamespace AND relkind IN ('r','v','m','S','f','p')`);
    if (objects.rows[0].n === 0) {
      // Keep the original snapshot's contents in the same atomic initialization.
      await client.query(schemaSql.replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, ''));
    }
    const result = await seedDemo(client, manifest);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

export async function run() {
  if ((process.env.DEMO_INIT !== 'true' && process.env.DEMO_MODE !== 'true') || !process.env.DATABASE_URL) {
    throw new Error('Demo initialization requires DEMO_INIT=true and a dedicated DATABASE_URL');
  }
  const output = resolve(process.env.DEMO_OUTPUT_DIR ?? '/demo-output');
  await mkdir(output, { recursive: true, mode: 0o700 });
  await chmod(output, 0o700);
  const file = resolve(output, 'manifest.json');
  let manifest;
  try { manifest = JSON.parse(await readFile(file, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Cannot read demo manifest. Restore the original file.');
    manifest = createManifest();
    // Exclusive creation ensures a second initializer cannot replace credentials.
    try { await createOnce(file, JSON.stringify(manifest, null, 2)); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      manifest = JSON.parse(await readFile(file, 'utf8'));
    }
  }
  validateManifest(manifest);
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    const schema = await readFile(new URL('../../SQL/schema.sql', import.meta.url), 'utf8');
    const result = await initializeDatabase(client, manifest, schema);
    const csv = resolve(output, `accounts.${randomBytes(8).toString('hex')}.tmp`);
    await writeFile(csv, accountsCsv(manifest), { mode: 0o600 });
    await rename(csv, resolve(output, 'accounts.csv'));
    try {
      await createOnce(resolve(output, 'runtime.json'), JSON.stringify({ version: 2, sessionSecret: randomBytes(48).toString('hex') }));
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const runtimePath = resolve(output, 'runtime.json');
      const runtime = JSON.parse(await readFile(runtimePath, 'utf8'));
      if (runtime.version !== 2) {
        // Older runtime files were accidentally published. Rotate once, without touching business data.
        const temporary = `${runtimePath}.${randomBytes(8).toString('hex')}.tmp`;
        await writeFile(temporary, JSON.stringify({ version: 2, sessionSecret: randomBytes(48).toString('hex') }), { mode: 0o600 });
        await rename(temporary, runtimePath);
      }
    }
    console.log(result.seeded ? 'Demo initialized: 52 accounts, 20 rooms, 40 allocations, 10 unregistered students.'
      : 'Existing demo retained. Initial credential list exported.');
  } finally { await client.end(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(error => {
    // Never print connection strings, SQL values, passwords or hashes.
    console.error(`Demo initialization failed (${error.code ?? 'DEMO_INIT_FAILED'}). ${error.code ? 'Check database connectivity and permissions.' : error.message}`);
    process.exitCode = 1;
  });
}
