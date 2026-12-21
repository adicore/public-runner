import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  auditRoots,
  isPinnedAction,
  loadBaseline,
  parseNodeMajor,
  scanWorkflowContent,
} from '../scripts/check-actions-pinning.js';

const PIN = '11bd71901bbe5b1630ceea73d27597364c9af683';

test('isPinnedAction requires a 40-char commit SHA', () => {
  assert.equal(isPinnedAction(`actions/checkout@${PIN}`), true);
  assert.equal(isPinnedAction('actions/checkout@v4'), false);
  assert.equal(isPinnedAction('actions/checkout@main'), false);
  assert.equal(isPinnedAction('./local-action'), true);
  assert.equal(isPinnedAction('actions/checkout@1234'), false);
  assert.equal(parseNodeMajor('24.x'), 24);
  assert.equal(parseNodeMajor('v20'), 20);
  assert.equal(parseNodeMajor('24'), 24);
  assert.equal(parseNodeMajor('lts/*'), null);
});

test('scanWorkflowContent flags unpinned actions, Node < 24 and missing permissions', () => {
  const wf = `
name: Test
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@${PIN} # v4
        with:
          node-version: '20'
`;
  const violations = scanWorkflowContent(wf, 'test.yml');
  const rules = violations.map((v) => v.rule).sort();
  assert.deepEqual(rules, ['missing_permissions', 'node_version_eol', 'unpinned_action']);
  assert.equal(violations.find((v) => v.rule === 'unpinned_action').match, 'actions/checkout@v4');
});

test('scanWorkflowContent accepts pinned actions with explicit job/top permissions', () => {
  const wf = `
name: Safe
on: [push]
permissions: {}
jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@${PIN} # v4.2.2
      - uses: actions/setup-node@${PIN} # v4.4.0
        with:
          node-version: '24.x'
      - uses: ./local-action
`;
  assert.deepEqual(scanWorkflowContent(wf, 'safe.yml'), []);

  const jobPermsOnly = `
name: JobPerms
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@${PIN}
`;
  assert.deepEqual(scanWorkflowContent(jobPermsOnly, 'job.yml'), []);

  const dangerous = `
name: Dangerous
on:
  pull_request_target:
    types: [opened]
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@${PIN}
`;
  const dangerousViolations = scanWorkflowContent(dangerous, 'danger.yml');
  assert.equal(
    dangerousViolations.some((v) => v.rule === 'dangerous_trigger' && v.match === 'pull_request_target'),
    true
  );

  const writeAll = `
name: Bad
on: [push]
permissions: write-all
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@${PIN}
`;
  const bad = scanWorkflowContent(writeAll, 'bad.yml');
  assert.equal(bad.some((v) => v.rule === 'write_all_permissions'), true);
});

test('auditRoots moves baselined violations out of blocking set', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pinning-test-'));
  try {
    const wfDir = path.join(tmp, '.github', 'workflows');
    fs.mkdirSync(wfDir, { recursive: true });
    fs.writeFileSync(path.join(wfDir, 'legacy.yml'), `
name: Legacy
on: [push]
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@${PIN}
        with:
          node-version: '24.x'
`);
    const baselinePath = path.join(tmp, 'baseline.json');
    fs.writeFileSync(baselinePath, JSON.stringify({
      entries: [{ file: 'legacy.yml', rule: 'unpinned_action', match: 'actions/checkout@v4', reason: 'uji' }],
    }));
    const baseline = loadBaseline(baselinePath);
    const result = auditRoots({ roots: [tmp], baseline });
    assert.equal(result.blocking.length, 0);
    assert.equal(result.baselined.length, 1);
    assert.equal(result.staleBaseline.length, 0);

    const strict = auditRoots({ roots: [tmp], baseline: [] });
    assert.equal(strict.blocking.length, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
