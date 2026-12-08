import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const frontend = fileURLToPath(new URL('../', import.meta.url));

export function installedRuntime(directory = frontend) {
  const require = createRequire(path.join(directory, 'package.json'));
  return {
    next: require('next/package.json').version,
    react: require('react').version,
    reactDom: require('react-dom').version,
    bundledReact: require('next/dist/compiled/react').version,
    bundledReactDom: require('next/dist/compiled/react-dom').version,
  };
}

export function prepareDev(directory, runtime) {
  for (const value of Object.values(runtime)) {
    if (typeof value !== 'string' || !value) throw new Error('Cannot identify the installed frontend runtime. Run npm ci in frontend.');
  }
  if (runtime.react !== runtime.reactDom || runtime.bundledReact !== runtime.bundledReactDom) {
    throw new Error('React and React DOM versions do not match. Stop the app and run npm ci in frontend before starting dev.');
  }
  const root = fs.realpathSync(directory);
  const next = path.join(root, '.next');
  const dev = path.join(next, 'dev');
  const stamp = path.join(next, '.dormflow-dev-runtime.json');
  // Resolve existing paths before deleting anything, including symlinked caches.
  for (const target of [next, dev]) {
    if (!fs.existsSync(target)) continue;
    const relative = path.relative(root, fs.realpathSync(target));
    if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Refusing a Next.js cache outside this frontend directory.');
  }
  const signature = JSON.stringify(runtime);
  let previous;
  try { previous = fs.readFileSync(stamp, 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (previous === signature) return false;
  if (fs.existsSync(path.join(dev, 'lock'))) {
    throw new Error('Stop the existing Next dev process before refreshing its runtime cache.');
  }
  fs.rmSync(dev, { recursive: true, force: true });
  fs.mkdirSync(next, { recursive: true });
  const temporary = `${stamp}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, signature, { flag: 'wx' });
  fs.renameSync(temporary, stamp);
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (prepareDev(frontend, installedRuntime())) {
      console.log('[dev] Frontend runtime changed. Refreshed .next/dev; production build and database were kept.');
    }
  } catch (error) {
    console.error(`[dev] ${error.message}`);
    process.exitCode = 1;
  }
}
