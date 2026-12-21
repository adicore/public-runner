import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  BACKUP_MAGIC,
  buildBackupFileName,
  buildCfHeaders,
  decryptBackupBuffer,
  encryptBackupBuffer,
  parseTargets,
  pollD1Export,
  pruneExpiredBackups,
  resolveDatabaseTargets,
  runBackup,
  sanitizeDatabaseName,
} from '../scripts/backup-d1-data.js';

const TEST_KEY = 'unit-test-backup-passphrase-0123456789';
const TEST_TOKEN = 'dummy-token-not-real';

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
}

test('encrypt/decrypt roundtrip with AES-256-GCM and rejects wrong key/corruption', () => {
  const plain = Buffer.from('-- D1 data dump\nINSERT INTO posts VALUES (1, "halo");\n');
  const encrypted = encryptBackupBuffer(plain, TEST_KEY);
  assert.equal(encrypted.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC), true);
  assert.equal(encrypted.includes(Buffer.from('halo')), false);

  const decrypted = decryptBackupBuffer(encrypted, TEST_KEY);
  assert.deepEqual(decrypted, plain);
  assert.notDeepEqual(encryptBackupBuffer(plain, TEST_KEY), encrypted);

  assert.throws(() => decryptBackupBuffer(encrypted, 'salah-key-0123456789abcdef'), /Gagal mendekripsi/);
  const corrupted = Buffer.from(encrypted);
  corrupted[corrupted.length - 1] ^= 0xff;
  assert.throws(() => decryptBackupBuffer(corrupted, TEST_KEY), /Gagal mendekripsi/);
  assert.throws(() => decryptBackupBuffer(Buffer.from('bukan-backup'), TEST_KEY), /Format file backup/);
  assert.throws(() => encryptBackupBuffer(plain, 'pendek'), /minimal/);
});

test('target and file name validation blocks path traversal', () => {
  assert.equal(sanitizeDatabaseName('data-clients'), 'data-clients');
  assert.throws(() => sanitizeDatabaseName('../evil'), /tidak valid/);
  assert.throws(() => sanitizeDatabaseName('a/b'), /tidak valid/);
  assert.deepEqual(parseTargets(''), ['data-clients', 'cms-database']);
  assert.deepEqual(parseTargets('data-clients, cms-database, data-clients'), ['data-clients', 'cms-database']);

  const name = buildBackupFileName('data-clients', new Date('2026-12-21T03:04:05.000Z'));
  assert.equal(name, 'd1-data-clients-20261221T030405Z.sql.gz.enc');
  assert.throws(() => buildBackupFileName('../x'), /tidak valid/);
});

test('buildCfHeaders memprioritaskan API token terbatas di atas Global API Key', () => {
  assert.equal(buildCfHeaders({}), null);
  const tokenHeaders = buildCfHeaders({ CLOUDFLARE_API_TOKEN: `Bearer ${TEST_TOKEN}` });
  assert.equal(tokenHeaders.Authorization, `Bearer ${TEST_TOKEN}`);
  const both = buildCfHeaders({
    CLOUDFLARE_API_TOKEN: TEST_TOKEN,
    CF_EMAIL: 'a@example.com',
    CF_GLOBAL_KEY: 'key-value',
  });
  assert.equal(both.Authorization, `Bearer ${TEST_TOKEN}`);
  assert.equal(both['X-Auth-Key'], undefined);
  const keyHeaders = buildCfHeaders({ CF_EMAIL: 'a@example.com', CF_GLOBAL_KEY: 'key-value' });
  assert.equal(keyHeaders['X-Auth-Email'], 'a@example.com');
  assert.equal(keyHeaders['X-Auth-Key'], 'key-value');
});

test('resolveDatabaseTargets matches name or UUID and fails for unknown target', () => {
  const dbs = [
    { uuid: '11111111-1111-1111-1111-111111111111', name: 'data-clients' },
    { uuid: '22222222-2222-2222-2222-222222222222', name: 'cms-database' },
  ];
  const resolved = resolveDatabaseTargets(dbs, ['data-clients', '22222222-2222-2222-2222-222222222222']);
  assert.equal(resolved.length, 2);
  assert.equal(resolved[1].name, 'cms-database');
  assert.throws(() => resolveDatabaseTargets(dbs, ['tidak-ada']), /tidak ditemukan/);
});

test('pollD1Export handles polling until complete', async () => {
  let calls = 0;
  const fetchImpl = async (url, options) => {
    calls += 1;
    assert.equal(options.method, 'POST');
    const body = JSON.parse(options.body);
    assert.equal(body.dump_options.no_schema, true);
    assert.equal(body.dump_options.no_data, false);
    if (calls === 1) {
      return jsonResponse({ success: true, status: 'polling', at_bookmark: 'bm-1' });
    }
    assert.equal(body.current_bookmark, 'bm-1');
    return jsonResponse({ success: true, status: 'complete', result: { signed_url: 'https://signed.example/export' } });
  };
  const result = await pollD1Export({
    accountId: 'acc',
    databaseId: 'db-id',
    headers: { Authorization: 'Bearer x' },
    fetchImpl,
    pollIntervalMs: 0,
    sleep: async () => {},
  });
  assert.equal(result.signedUrl, 'https://signed.example/export');
  assert.equal(result.attempts, 2);
});

test('pruneExpiredBackups removes only old backup files with matching name', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd1-prune-'));
  try {
    const now = new Date('2026-12-21T00:00:00Z');
    const oldDate = new Date('2026-10-01T00:00:00Z');
    const oldBackup = path.join(dir, 'd1-data-clients-20261001T000000Z.sql.gz.enc');
    const newBackup = path.join(dir, 'd1-data-clients-20261220T000000Z.sql.gz.enc');
    const oldOther = path.join(dir, 'catatan-lama.txt');
    for (const file of [oldBackup, newBackup, oldOther]) fs.writeFileSync(file, 'x');
    fs.utimesSync(oldBackup, oldDate, oldDate);
    fs.utimesSync(oldOther, oldDate, oldDate);

    const removed = pruneExpiredBackups(dir, { retentionDays: 30, now });
    assert.deepEqual(removed, ['d1-data-clients-20261001T000000Z.sql.gz.enc']);
    assert.equal(fs.existsSync(oldBackup), false);
    assert.equal(fs.existsSync(newBackup), true);
    assert.equal(fs.existsSync(oldOther), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('runBackup exports, compresses, encrypts and writes manifest without logging secrets', async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'd1-backup-'));
  const logs = [];
  const sqlByDb = {
    '11111111-1111-1111-1111-111111111111': 'INSERT INTO clients VALUES (1, "rahasia-data-klien");\n',
    '22222222-2222-2222-2222-222222222222': 'INSERT INTO posts VALUES (1, "isi-postingan");\n',
  };
  const fetchImpl = async (url, options = {}) => {
    if (url.includes('/d1/database?') && (!options.method || options.method === 'GET')) {
      return jsonResponse({
        success: true,
        result: [
          { uuid: '11111111-1111-1111-1111-111111111111', name: 'data-clients' },
          { uuid: '22222222-2222-2222-2222-222222222222', name: 'cms-database' },
        ],
        result_info: { total_pages: 1 },
      });
    }
    const exportMatch = url.match(/\/d1\/database\/([^/]+)\/export$/);
    if (exportMatch) {
      const dbId = decodeURIComponent(exportMatch[1]);
      return jsonResponse({
        success: true,
        status: 'complete',
        result: { signed_url: `https://signed.example/${dbId}` },
      });
    }
    if (url.startsWith('https://signed.example/')) {
      const dbId = url.split('/').pop();
      return new Response(Buffer.from(sqlByDb[dbId]), { status: 200, headers: { 'content-type': 'application/sql' } });
    }
    throw new Error(`Unexpected URL in test: ${url}`);
  };

  try {
    const now = new Date('2026-12-21T03:04:05Z');
    const result = await runBackup({
      env: {
        CLOUDFLARE_ACCOUNT_ID: 'acc-test',
        CLOUDFLARE_API_TOKEN: TEST_TOKEN,
        D1_BACKUP_ENCRYPTION_KEY: TEST_KEY,
        D1_BACKUP_OUTPUT_DIR: outDir,
        D1_BACKUP_TARGETS: 'data-clients,cms-database',
        D1_BACKUP_POLL_INTERVAL_MS: '0',
        D1_BACKUP_RETENTION_DAYS: '30',
      },
      fetchImpl,
      now,
      log: (msg) => logs.push(msg),
    });
    assert.equal(result.entries.length, 2);
    assert.equal(fs.existsSync(path.join(outDir, 'manifest.json')), true);

    for (const entry of result.entries) {
      const full = path.join(outDir, entry.file);
      const encrypted = fs.readFileSync(full);
      const decryptedGzip = decryptBackupBuffer(encrypted, TEST_KEY);
      const plain = zlib.gunzipSync(decryptedGzip).toString('utf8');
      assert.equal(plain, sqlByDb[entry.file.includes('data-clients') ? '11111111-1111-1111-1111-111111111111' : '22222222-2222-2222-2222-222222222222']);
      assert.equal(encrypted.includes(Buffer.from('rahasia-data-klien')), false);
    }

    const manifest = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf8'));
    assert.equal(manifest.entries.length, 2);
    assert.equal(manifest.entries[0].algorithm, 'gzip+aes-256-gcm');
    assert.equal(manifest.entries[0].sha256.length, 64);
    assert.equal(JSON.stringify(manifest).includes(TEST_KEY), false);
    assert.equal(JSON.stringify(manifest).includes(TEST_TOKEN), false);

    const joinedLogs = logs.join('\n');
    assert.equal(joinedLogs.includes('rahasia-data-klien'), false);
    assert.equal(joinedLogs.includes('isi-postingan'), false);
    assert.equal(joinedLogs.includes(TEST_KEY), false);
    assert.equal(joinedLogs.includes(TEST_TOKEN), false);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
