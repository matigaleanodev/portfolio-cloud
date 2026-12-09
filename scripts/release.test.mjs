import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRelease, planRelease, releaseNotes } from './release.mjs';

const changelog = `# Changelog

## Sin publicar

- Pendiente.

## 1.2.0

- Cambio real.

## 1.1.0

- Anterior.
`;
const lock = (version) => ({ version, packages: { '': { version } } });
const valid = {
  branch: 'release/1.2.0',
  pkg: { version: '1.2.0' },
  lock: lock('1.2.0'),
  changelog,
  tags: ['v1.1.0', 'v1.0.0'],
  mainVersion: '1.1.0',
};

test('releaseNotes toma solo la sección de la versión', () => {
  assert.equal(releaseNotes(changelog, '1.2.0'), '- Cambio real.');
  assert.equal(releaseNotes(changelog, '1.1.0'), '- Anterior.');
  assert.equal(releaseNotes(changelog, '9.0.0'), null);
  assert.equal(releaseNotes('## 1.0.0\n\n## 0.1.0\n\n- x\n', '1.0.0'), null);
});

test('checkRelease acepta una release coherente', () => {
  assert.deepEqual(checkRelease(valid), []);
});

test('checkRelease rechaza incoherencias', () => {
  for (const change of [
    { branch: 'release/1.2' },
    { branch: 'release/01.2.0' },
    { branch: 'release/v1.2.0' },
    { pkg: { version: '1.1.0' } },
    { lock: lock('1.1.0') },
    { lock: { version: '1.2.0', packages: { '': { version: '1.1.0' } } } },
    { changelog: '# Changelog\n' },
    { tags: ['v1.2.0'] },
    { tags: ['v1.10.0'] },
    { tags: ['v1.0.0'], mainVersion: '1.1.0' },
    {
      branch: 'release/0.0.0',
      pkg: { version: '0.0.0' },
      lock: lock('0.0.0'),
      changelog: '## 0.0.0\n\n- x\n',
      tags: [],
      mainVersion: '0.0.0',
    },
  ]) {
    assert.notDeepEqual(checkRelease({ ...valid, ...change }), [], JSON.stringify(change));
  }
});

test('planRelease es idempotente y no mueve tags', () => {
  const sha = 'a'.repeat(40);
  const other = 'b'.repeat(40);
  for (const [state, action] of [
    [{ version: '0.0.0' }, 'skip'],
    [{}, 'create'],
    [{ tagSha: sha }, 'create'],
    [{ tagSha: sha, release: 'published' }, 'skip'],
    [{ tagSha: other }, 'fail'],
    [{ tagSha: other, release: 'published' }, 'fail'],
    [{ release: 'published' }, 'fail'],
    [{ tagSha: sha, release: 'draft' }, 'fail'],
    [{ tags: ['v1.3.0'] }, 'fail'],
    [{ tags: ['v1.1.0'] }, 'create'],
  ]) {
    const plan = planRelease({ version: '1.2.0', sha, tagSha: '', release: '', ...state });
    assert.equal(plan.action, action, JSON.stringify(state));
  }
});
