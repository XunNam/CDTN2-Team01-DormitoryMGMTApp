const PUBLIC_DEMO_DB_PASSWORDS = new Set([
  'postgres@adminpostgres',
  'local-demo-database-only',
]);

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const SECURE_SSL_MODES = new Set(['require', 'verify-ca', 'verify-full']);

export interface ServerConfig {
  databaseUrl: string;
  sessionSecret: string;
  appOrigin: string;
  nodeEnv: string | undefined;
  port: number;
  host: string;
  secureCookies: boolean;
  trustProxy: boolean | number;
}

export function validateDatabaseUrlForProduction(databaseUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }
  const username = decodeURIComponent(parsed.username);
  const password = decodeURIComponent(parsed.password);
  if (username === 'postgres') {
    throw new Error('Production must not connect to PostgreSQL as superuser postgres.');
  }
  if (PUBLIC_DEMO_DB_PASSWORDS.has(password)) {
    throw new Error('Production must not use public demo database credentials.');
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const socketHost = parsed.searchParams.get('host') ?? '';
  const isLoopback = hostname
    ? LOOPBACK_HOSTS.has(hostname)
    : socketHost.startsWith('/') || LOOPBACK_HOSTS.has(socketHost.toLowerCase());
  if (!isLoopback) {
    const sslMode = parsed.searchParams.get('sslmode');
    if (!sslMode || !SECURE_SSL_MODES.has(sslMode)) {
      throw new Error('Production remote PostgreSQL connections require sslmode=require, verify-ca, or verify-full.');
    }
  }
}

export function validateServerEnv(env: NodeJS.ProcessEnv): ServerConfig {
  const { DATABASE_URL, SESSION_SECRET, APP_ORIGIN, NODE_ENV } = env;
  if (!DATABASE_URL || !SESSION_SECRET || SESSION_SECRET.length < 32 || !APP_ORIGIN) {
    throw new Error('DATABASE_URL, APP_ORIGIN and SESSION_SECRET (at least 32 characters) are required.');
  }
  let originUrl: URL;
  try {
    originUrl = new URL(APP_ORIGIN);
  } catch {
    throw new Error('APP_ORIGIN must be a valid HTTP(S) origin.');
  }
  if (!['http:', 'https:'].includes(originUrl.protocol)) {
    throw new Error('APP_ORIGIN must use http: or https:.');
  }

  const port = Number(env.PORT ?? 3001);
  const host = env.HOST ?? '127.0.0.1';
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535.');
  }

  let trustProxy: boolean | number = env.TRUST_PROXY === 'true';
  if (trustProxy && env.TRUST_PROXY_HOPS !== undefined && env.TRUST_PROXY_HOPS !== '') {
    const hops = Number(env.TRUST_PROXY_HOPS);
    if (!Number.isInteger(hops) || hops < 1 || hops > 5) {
      throw new Error('TRUST_PROXY_HOPS must be an integer from 1 to 5.');
    }
    trustProxy = hops;
  }

  if (NODE_ENV === 'production') {
    if (env.COOKIE_SECURE !== 'true') {
      throw new Error('Production requires COOKIE_SECURE=true.');
    }
    if (env.DEMO_MODE === 'true') {
      throw new Error('Production must not enable DEMO_MODE=true.');
    }
    if (originUrl.protocol !== 'https:') {
      throw new Error('Production requires an HTTPS APP_ORIGIN.');
    }
    validateDatabaseUrlForProduction(DATABASE_URL);
  }

  return {
    databaseUrl: DATABASE_URL,
    sessionSecret: SESSION_SECRET,
    appOrigin: originUrl.origin,
    nodeEnv: NODE_ENV,
    port,
    host,
    secureCookies: env.COOKIE_SECURE === 'true',
    trustProxy,
  };
}
