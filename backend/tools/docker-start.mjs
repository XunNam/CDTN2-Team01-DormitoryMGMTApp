import { readFile } from 'node:fs/promises';

const { sessionSecret } = JSON.parse(await readFile('/demo-output/runtime.json', 'utf8'));
if (typeof sessionSecret !== 'string' || sessionSecret.length < 32) throw new Error('Missing demo session secret');
process.env.SESSION_SECRET = sessionSecret;
await import('../dist/src/server.js');
