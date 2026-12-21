import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  auditSecretPatterns,
  isSensitiveFileName,
  scanRepository,
  scanTextContent,
} from '../scripts/check-secret-patterns.js';

test('isSensitiveFileName flags secret-bearing files but allows safe examples', () => {
  assert.equal(isSensitiveFileName('.dev.vars'), true);
  assert.equal(isSensitiveFileName('nested/.env'), true);
  assert.equal(isSensitiveFileName('.env.production'), true);
  assert.equal(isSensitiveFileName('clients.json'), true);
  assert.equal(isSensitiveFileName('certs/server.pem'), true);
  assert.equal(isSensitiveFileName('id_rsa'), true);

  assert.equal(isSensitiveFileName('.env.example'), false);
  assert.equal(isSensitiveFileName('.env.sample'), false);
  assert.equal(isSensitiveFileName('.env.template'), false);
  assert.equal(isSensitiveFileName('src/worker.js'), false);
});

test('scanTextContent detects token formats without returning the secret value', () => {
  const githubToken = `ghp_${'A'.repeat(36)}`;
  const awsKey = `AKIA${'B'.repeat(16)}`;
  const privateKeyHeader = `-----BEGIN ${'RSA '}PRIVATE KEY-----`;
  const privateKeyBody = 'M'.repeat(40);
  const content = [
    'const harmless = true;',
    `const token = "${githubToken}";`,
    `const aws = '${awsKey}';`,
    `const key = \`${privateKeyHeader}\\n${privateKeyBody}\`;`,
    'const good = process.env.GH_PAT;',
    'SYNC_PAT: ${{ secrets.SYNC_PAT }}',
    `const pemHeader = "${privateKeyHeader}";`,
  ].join('\n');

  const findings = scanTextContent(content, 'src/example.js');
  assert.deepEqual(
    findings.map((f) => `${f.line}:${f.rule}`),
    ['2:github_token', '3:aws_access_key', '4:private_key_block']
  );
  const serialized = JSON.stringify(findings);
  assert.equal(serialized.includes(githubToken), false);
  assert.equal(serialized.includes(awsKey), false);
  assert.equal(serialized.includes(privateKeyHeader), false);
  assert.equal(serialized.includes(privateKeyBody), false);
});

test('scanTextContent detects literal secret assignments and ignores placeholders', () => {
  const fakeValue = `real${'C'.repeat(30)}`;
  const content = [
    `CLOUDFLARE_API_TOKEN=${fakeValue}`,
    'GH_PAT=your-token-placeholder-here',
    'SYNC_PAT=${{ secrets.SYNC_PAT }}',
    'D1_BACKUP_ENCRYPTION_KEY="example-example-example-example"',
    "const envKey = CF_GLOBAL_KEY || legacyExistingGlobalKeyFromRequest;",
  ].join('\n');
  const findings = scanTextContent(content, 'config.txt');
  assert.deepEqual(findings, [
    { file: 'config.txt', line: 1, rule: 'hardcoded_cloudflare_api_token' },
  ]);
  assert.equal(JSON.stringify(findings).includes(fakeValue), false);
});

test('scanRepository reports tracked sensitive files and token patterns safely', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'secret-scan-'));
  try {
    fs.mkdirSync(path.join(root, 'src'), { recursive: true });
    const fakeToken = `ghp_${'D'.repeat(36)}`;
    fs.writeFileSync(path.join(root, 'src', 'config.js'), `const pat = '${fakeToken}';\n`);
    fs.writeFileSync(path.join(root, '.dev.vars'), `CLOUDFLARE_API_TOKEN=${'E'.repeat(40)}\n`);
    fs.writeFileSync(path.join(root, '.env.example'), 'CLOUDFLARE_API_TOKEN=your_token_here\n');
    fs.writeFileSync(path.join(root, 'README.md'), 'Dokumentasi tanpa rahasia.\n');

    const result = scanRepository(root, { trackedOnly: false });
    const rules = result.findings.map((f) => `${f.file}:${f.line}:${f.rule}`).sort();
    assert.deepEqual(rules, [
      '.dev.vars:0:tracked_sensitive_file',
      'src/config.js:1:github_token',
    ]);
    const serialized = JSON.stringify(result);
    assert.equal(serialized.includes(fakeToken), false);
    assert.equal(serialized.includes('E'.repeat(40)), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('auditSecretPatterns aggregates roots and fails when findings exist', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'secret-audit-'));
  try {
    fs.writeFileSync(path.join(root, 'notes.txt'), 'aman\n');
    const clean = auditSecretPatterns({ roots: [root], trackedOnly: false });
    assert.equal(clean.ok, true);
    assert.equal(clean.findings.length, 0);

    fs.writeFileSync(path.join(root, '.env'), 'SYNC_PAT=placeholder-not-used-in-code\n');
    const dirty = auditSecretPatterns({ roots: [root], trackedOnly: false });
    assert.equal(dirty.ok, false);
    assert.equal(dirty.findings.some((f) => f.rule === 'tracked_sensitive_file'), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
