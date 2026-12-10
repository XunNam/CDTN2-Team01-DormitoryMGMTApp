import { createApp } from './app.js';
import { createPool } from './shared/db/pool.js';
import { validateServerEnv } from './shared/http/env.js';

const config = validateServerEnv(process.env);
const pool = createPool(config.databaseUrl);
try { await pool.query('SELECT 1'); }
catch { await pool.end(); throw new Error('Cannot connect to PostgreSQL. Check the local DATABASE_URL and database service.'); }
const app = createApp({
  pool,
  sessionSecret: config.sessionSecret,
  appOrigin: config.appOrigin,
  secureCookies: config.secureCookies,
  trustProxy: config.trustProxy,
});
const server = app.listen(config.port, config.host, () => { process.stdout.write(`DormFlow API listening at http://${config.host}:${config.port}\n`); });
async function stop(): Promise<void> {
  server.close(async () => {
    app.locals.closeRateLimiters?.();
    app.locals.sessionStore.close?.();
    await pool.end();
    process.exitCode = 0;
  });
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
