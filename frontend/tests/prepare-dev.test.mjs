import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installedRuntime, prepareDev } from '../tools/prepare-dev.mjs';

const base = fileURLToPath(new URL('../../.qa/', import.meta.url));
const runtime = { next: '16.5.1', react: '19.3.0', reactDom: '19.3.0', bundledReact: 'new-canary', bundledReactDom: 'new-canary' };
function fixture() {
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, 'dev-runtime-'));
}
test('runtime change removes old dev chunks but preserves production files and local settings', () => {
  const directory = fixture();
  try {
    fs.mkdirSync(path.join(directory, '.next/dev/static'), { recursive: true });
    fs.writeFileSync(path.join(directory, '.next/dev/static/old-react.js'), 'old-canary');
    fs.writeFileSync(path.join(directory, '.next/BUILD_ID'), 'production-build');
    fs.writeFileSync(path.join(directory, '.env'), 'private-test-settings');
    assert.equal(prepareDev(directory, runtime), true);
    assert.equal(fs.existsSync(path.join(directory, '.next/dev')), false);
    assert.equal(fs.readFileSync(path.join(directory, '.next/BUILD_ID'), 'utf8'), 'production-build');
    assert.equal(fs.readFileSync(path.join(directory, '.env'), 'utf8'), 'private-test-settings');
    fs.mkdirSync(path.join(directory, '.next/dev'), { recursive: true });
    fs.writeFileSync(path.join(directory, '.next/dev/fresh'), 'fresh');
    assert.equal(prepareDev(directory, runtime), false);
    assert.equal(fs.readFileSync(path.join(directory, '.next/dev/fresh'), 'utf8'), 'fresh');
    assert.equal(prepareDev(directory, { ...runtime, next: '16.5.2' }), true);
    assert.equal(fs.existsSync(path.join(directory, '.next/dev/fresh')), false);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
test('mismatched app or vendored React fails before deleting the cache', () => {
  const directory = fixture();
  try {
    fs.mkdirSync(path.join(directory, '.next/dev'), { recursive: true });
    fs.writeFileSync(path.join(directory, '.next/dev/keep'), 'keep');
    assert.throws(() => prepareDev(directory, { ...runtime, reactDom: '19.2.0' }), /do not match/);
    assert.throws(() => prepareDev(directory, { ...runtime, bundledReactDom: 'old-canary' }), /do not match/);
    assert.equal(fs.readFileSync(path.join(directory, '.next/dev/keep'), 'utf8'), 'keep');
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
test('a running dev lock blocks cache replacement', () => {
  const directory = fixture();
  try {
    fs.mkdirSync(path.join(directory, '.next/dev'), { recursive: true });
    fs.writeFileSync(path.join(directory, '.next/dev/lock'), '');
    assert.throws(() => prepareDev(directory, runtime), /Stop the existing/);
    assert.equal(fs.existsSync(path.join(directory, '.next/dev/lock')), true);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
test('installed app React pairs and bundled React pairs are consistent', () => {
  const actual = installedRuntime();
  assert.equal(actual.react, actual.reactDom);
  assert.equal(actual.bundledReact, actual.bundledReactDom);
});
