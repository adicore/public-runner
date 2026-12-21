// scripts/backup-d1-data.js
// Backup ISI DATA D1 (bukan hanya skema) untuk Worker inti:
// 1. Export data-only via Cloudflare D1 export API (polling, no_schema=true).
// 2. Kompresi gzip + enkripsi AES-256-GCM (key dari secret D1_BACKUP_ENCRYPTION_KEY).
// 3. Tulis file terenkripsi + manifest (sha256) ke folder output; data mentah tidak pernah ditulis ke disk.
// 4. Prune file backup lokal lebih tua dari retensi (default 30 hari).
// Log hanya memuat nama database, ukuran, dan nama file; tidak pernah isi data/secret.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const CF_API_BASE = 'https://api.cloudflare.com/client/v4';
export const BACKUP_MAGIC = Buffer.from('D1BK1', 'ascii');
export const BACKUP_FILE_RE = /^d1-[A-Za-z0-9._-]+-\d{8}T\d{6}Z\.sql\.gz\.enc$/;
const MIN_KEY_LENGTH = 16;
const DEFAULT_TARGETS = 'data-clients,cms-database';
const DEFAULT_RETENTION_DAYS = 30;
const DEFAULT_MAX_BYTES = 256 * 1024 * 1024;

export function sanitizeDatabaseName(raw) {
  const value = String(raw || '').trim();
  if (!value) throw new Error('Nama database kosong.');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(value)) {
    throw new Error(`Nama database tidak valid: ${value.slice(0, 100)}`);
  }
  return value;
}

export function parseTargets(raw) {
  const list = String(raw || DEFAULT_TARGETS)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const unique = [];
  for (const item of list) {
    const clean = sanitizeDatabaseName(item);
    if (!unique.includes(clean)) unique.push(clean);
  }
  if (!unique.length) throw new Error('D1_BACKUP_TARGETS tidak berisi target.');
  return unique;
}

export function buildBackupFileName(databaseName, date = new Date()) {
  const clean = sanitizeDatabaseName(databaseName);
  const stamp = date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return `d1-${clean}-${stamp}.sql.gz.enc`;
}

function assertPassphrase(passphrase) {
  const value = String(passphrase || '');
  if (value.length < MIN_KEY_LENGTH) {
    throw new Error(`D1_BACKUP_ENCRYPTION_KEY wajib diisi minimal ${MIN_KEY_LENGTH} karakter.`);
  }
  return value;
}

function deriveKey(passphrase, salt) {
  return crypto.scryptSync(passphrase, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

export function encryptBackupBuffer(plainBuffer, passphrase) {
  const key = assertPassphrase(passphrase);
  const plain = Buffer.isBuffer(plainBuffer) ? plainBuffer : Buffer.from(plainBuffer);
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const derived = deriveKey(key, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', derived, iv);
  cipher.setAAD(BACKUP_MAGIC);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  derived.fill(0);
  return Buffer.concat([BACKUP_MAGIC, salt, iv, tag, encrypted]);
}

export function decryptBackupBuffer(payload, passphrase) {
  const key = assertPassphrase(passphrase);
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const headerLength = BACKUP_MAGIC.length + 16 + 12 + 16;
  if (data.length < headerLength || !data.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC)) {
    throw new Error('Format file backup tidak dikenali.');
  }
  let offset = BACKUP_MAGIC.length;
  const salt = data.subarray(offset, offset + 16); offset += 16;
  const iv = data.subarray(offset, offset + 12); offset += 12;
  const tag = data.subarray(offset, offset + 16); offset += 16;
  const ciphertext = data.subarray(offset);
  const derived = deriveKey(key, salt);
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', derived, iv);
    decipher.setAAD(BACKUP_MAGIC);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch (_) {
    throw new Error('Gagal mendekripsi backup (key salah atau file korup).');
  } finally {
    derived.fill(0);
  }
}

export function buildCfHeaders(env = {}) {
  const headers = { 'Content-Type': 'application/json' };
  // Prioritas token terbatas (least privilege) di atas Global API Key.
  const token = String(env.CLOUDFLARE_API_TOKEN || env.CF_API_TOKEN || '')
    .replace(/^(Bearer\s+)+/i, '')
    .replace(/[\s'"]/g, '')
    .trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    return headers;
  }
  const email = String(env.CF_EMAIL || '').trim();
  const globalKey = String(env.CF_GLOBAL_KEY || '').trim();
  if (email && globalKey) {
    headers['X-Auth-Email'] = email;
    headers['X-Auth-Key'] = globalKey;
    return headers;
  }
  return null;
}

async function cfFetchJson(url, headers, options = {}, fetchImpl = fetch) {
  const res = await fetchImpl(url, { ...options, headers });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (_) {
    throw new Error(`Respons Cloudflare bukan JSON (HTTP ${res.status}).`);
  }
  if (!res.ok || data.success === false) {
    const detail = Array.isArray(data.errors)
      ? data.errors.slice(0, 3).map((e) => `${e.code || 'error'}: ${String(e.message || '').slice(0, 160)}`).join('; ')
      : `HTTP ${res.status}`;
    throw new Error(`Cloudflare API gagal: ${detail || `HTTP ${res.status}`}`);
  }
  return data;
}

export async function listD1Databases({ accountId, headers, fetchImpl = fetch }) {
  const results = [];
  let page = 1;
  let totalPages = 1;
  do {
    const data = await cfFetchJson(
      `${CF_API_BASE}/accounts/${encodeURIComponent(accountId)}/d1/database?per_page=100&page=${page}`,
      headers,
      {},
      fetchImpl
    );
    if (Array.isArray(data.result)) results.push(...data.result);
    totalPages = Number(data.result_info?.total_pages || 1);
    page += 1;
  } while (page <= totalPages && page <= 20);
  return results;
}

export function resolveDatabaseTargets(databases, targets) {
  const resolved = [];
  for (const target of targets) {
    const clean = sanitizeDatabaseName(target);
    const lower = clean.toLowerCase();
    const match = (databases || []).find((db) => {
      const id = String(db.uuid || db.id || '').toLowerCase();
      const name = String(db.name || '').toLowerCase();
      return id === lower || name === lower;
    });
    if (!match) throw new Error(`Database D1 tidak ditemukan untuk target: ${clean}`);
    const id = String(match.uuid || match.id || '');
    if (!id) throw new Error(`Database D1 tanpa UUID untuk target: ${clean}`);
    resolved.push({ target: clean, id, name: String(match.name || clean) });
  }
  return resolved;
}

export async function pollD1Export({
  accountId,
  databaseId,
  headers,
  fetchImpl = fetch,
  pollIntervalMs = 1500,
  maxAttempts = 120,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  let bookmark;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const body = {
      output_format: 'polling',
      dump_options: { no_schema: true, no_data: false, tables: [] },
    };
    if (bookmark) body.current_bookmark = bookmark;
    const data = await cfFetchJson(
      `${CF_API_BASE}/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/export`,
      headers,
      { method: 'POST', body: JSON.stringify(body) },
      fetchImpl
    );
    const status = String(data.status || data.result?.status || '').toLowerCase();
    if (status === 'complete') {
      const signedUrl = data.result?.signed_url || data.signed_url;
      if (!signedUrl) throw new Error('Export D1 selesai tanpa signed URL.');
      return { signedUrl, attempts: attempt };
    }
    if (status === 'error') {
      throw new Error(`Export D1 gagal: ${String(data.error || data.result?.error || 'unknown').slice(0, 160)}`);
    }
    bookmark = data.at_bookmark || data.result?.at_bookmark || bookmark;
    if (attempt < maxAttempts) await sleep(pollIntervalMs);
  }
  throw new Error('Export D1 melewati batas waktu polling.');
}

async function downloadSignedExport(signedUrl, fetchImpl, maxBytes) {
  const res = await fetchImpl(signedUrl, { method: 'GET' });
  if (!res.ok) throw new Error(`Gagal mengunduh export D1 (HTTP ${res.status}).`);
  const lengthHeader = Number(res.headers?.get?.('content-length') || 0);
  if (lengthHeader > maxBytes) {
    throw new Error(`Ukuran export D1 melebihi batas ${maxBytes} byte.`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error(`Ukuran export D1 melebihi batas ${maxBytes} byte.`);
  if (!buf.length) throw new Error('Export D1 kosong (0 byte).');
  return buf;
}

export function pruneExpiredBackups(outputDir, { retentionDays = DEFAULT_RETENTION_DAYS, now = new Date() } = {}) {
  const days = Number(retentionDays);
  if (!Number.isFinite(days) || days < 1) throw new Error('Retensi backup tidak valid.');
  const dir = path.resolve(outputDir);
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  const removed = [];
  if (!fs.existsSync(dir)) return removed;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !BACKUP_FILE_RE.test(entry.name)) continue;
    const full = path.join(dir, entry.name);
    try {
      const stat = fs.lstatSync(full);
      if (!stat.isFile() || stat.isSymbolicLink()) continue;
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(full);
        removed.push(entry.name);
      }
    } catch (_) {
      // File mungkin sudah terhapus; lanjutkan file lain.
    }
  }
  return removed;
}

function safeError(err) {
  const message = String(err?.message || err || 'unknown error').replace(/\s+/g, ' ').trim();
  return message.slice(0, 240);
}

export async function runBackup({
  env = process.env,
  fetchImpl = fetch,
  now = new Date(),
  log = (msg) => console.log(msg),
} = {}) {
  const accountId = String(env.CLOUDFLARE_ACCOUNT_ID || env.CF_ACCOUNT_ID || '').trim();
  if (!accountId) throw new Error('CLOUDFLARE_ACCOUNT_ID belum dikonfigurasi.');
  const headers = buildCfHeaders(env);
  if (!headers) throw new Error('CLOUDFLARE_API_TOKEN (atau CF_EMAIL + CF_GLOBAL_KEY) belum dikonfigurasi.');
  const passphrase = assertPassphrase(env.D1_BACKUP_ENCRYPTION_KEY);
  const targets = parseTargets(env.D1_BACKUP_TARGETS || DEFAULT_TARGETS);
  const retentionDays = Number(env.D1_BACKUP_RETENTION_DAYS || DEFAULT_RETENTION_DAYS);
  if (!Number.isFinite(retentionDays) || retentionDays < 1) throw new Error('D1_BACKUP_RETENTION_DAYS tidak valid.');
  const maxBytes = Number(env.D1_BACKUP_MAX_BYTES || DEFAULT_MAX_BYTES);
  const outputDir = path.resolve(env.D1_BACKUP_OUTPUT_DIR || './d1_data_backup');
  const pollIntervalMs = Number(env.D1_BACKUP_POLL_INTERVAL_MS || 1500);

  fs.mkdirSync(outputDir, { recursive: true });
  const databases = await listD1Databases({ accountId, headers, fetchImpl });
  const resolved = resolveDatabaseTargets(databases, targets);
  log(`[BACKUP] Memulai backup data D1 untuk ${resolved.length} database: ${resolved.map((d) => d.target).join(', ')}`);

  const entries = [];
  for (const db of resolved) {
    const { signedUrl } = await pollD1Export({
      accountId,
      databaseId: db.id,
      headers,
      fetchImpl,
      pollIntervalMs,
    });
    const plain = await downloadSignedExport(signedUrl, fetchImpl, maxBytes);
    const gzipped = zlib.gzipSync(plain, { level: 6 });
    const encrypted = encryptBackupBuffer(gzipped, passphrase);
    const fileName = buildBackupFileName(db.target, now);
    const filePath = path.join(outputDir, fileName);
    fs.writeFileSync(filePath, encrypted, { mode: 0o600 });
    const sha256 = crypto.createHash('sha256').update(encrypted).digest('hex');
    entries.push({
      database: db.name,
      target: db.target,
      file: fileName,
      created_at: now.toISOString(),
      bytes_encrypted: encrypted.length,
      sha256,
      algorithm: 'gzip+aes-256-gcm',
      retention_days: retentionDays,
    });
    log(`[BACKUP] database=${db.target} status=ok file=${fileName} bytes=${encrypted.length} sha256=${sha256.slice(0, 12)}…`);
  }

  const removed = pruneExpiredBackups(outputDir, { retentionDays, now });
  if (removed.length) log(`[BACKUP] prune=${removed.length} file lebih tua dari ${retentionDays} hari.`);

  const manifestPath = path.join(outputDir, 'manifest.json');
  const manifest = {
    schema_version: 1,
    generated_at: now.toISOString(),
    retention_days: retentionDays,
    encryption: 'aes-256-gcm',
    entries,
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  log(`[BACKUP] Selesai: ${entries.length} backup terenkripsi, manifest=${manifestPath}`);

  return { entries, removed, outputDir, manifest };
}

function parseArgs(argv) {
  const args = { dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--dry-run') args.dryRun = true;
    else if (token === '--help' || token === '-h') {
      console.log('Usage: node scripts/backup-d1-data.js [--dry-run]');
      process.exit(0);
    } else {
      throw new Error(`Argumen tidak dikenal: ${token}`);
    }
  }
  return args;
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  try {
    const args = parseArgs(argv);
    if (args.dryRun) {
      const targets = parseTargets(env.D1_BACKUP_TARGETS || DEFAULT_TARGETS);
      const retentionDays = Number(env.D1_BACKUP_RETENTION_DAYS || DEFAULT_RETENTION_DAYS);
      console.log(JSON.stringify({
        dry_run: true,
        targets,
        retention_days: retentionDays,
        output_dir: path.resolve(env.D1_BACKUP_OUTPUT_DIR || './d1_data_backup'),
        encryption: 'gzip+aes-256-gcm',
      }, null, 2));
      return { dryRun: true, targets };
    }
    return await runBackup({ env });
  } catch (err) {
    console.error(`[BACKUP] FAIL: ${safeError(err)}`);
    process.exitCode = 1;
    return null;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  await main();
}
