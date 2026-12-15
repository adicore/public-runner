// scripts/backup-repos.js
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SOURCE_OWNER = String(process.env.SOURCE_OWNER || '').trim();
const SOURCE_PAT = String(process.env.SOURCE_PAT || '').trim();
const BACKUP_OWNER = String(process.env.BACKUP_OWNER || '').trim();
const BACKUP_PAT = String(process.env.BACKUP_PAT || '').trim();
const RAW_TARGET_REPO = String(process.env.TARGET_REPO || '').trim();
const RAW_MANIFEST_JSON = String(process.env.BACKUP_MANIFEST_JSON || '').trim();

const REPO_NAME_REGEX = /^[A-Za-z0-9._-]+$/;

function parseRepoTargets() {
  const seen = new Set();
  const targets = [];

  const addRepo = (rawName) => {
    const clean = String(rawName || '').trim();
    if (!clean || seen.has(clean)) return;
    if (!REPO_NAME_REGEX.test(clean)) {
      throw new Error(`Nama repository tidak valid: "${clean}"`);
    }
    seen.add(clean);
    targets.push(clean);
  };

  if (RAW_MANIFEST_JSON) {
    try {
      const manifest = JSON.parse(RAW_MANIFEST_JSON);
      if (Array.isArray(manifest?.repos)) {
        for (const item of manifest.repos) {
          addRepo(item);
        }
      }
    } catch (err) {
      console.warn(`[WARN] Gagal mem-parsing BACKUP_MANIFEST_JSON, fallback ke TARGET_REPO: ${err.message}`);
    }
  }

  if (targets.length === 0 && RAW_TARGET_REPO) {
    for (const item of RAW_TARGET_REPO.split(',')) {
      addRepo(item);
    }
  }

  return targets;
}

function buildGitHubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'public-runner-repo-mirror-backup'
  };
}

function buildGitAuthHeader(token) {
  const basicAuth = Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
  return `AUTHORIZATION: basic ${basicAuth}`;
}

function sanitizeLogText(text) {
  let output = String(text || '');
  for (const secret of [SOURCE_PAT, BACKUP_PAT]) {
    if (secret) {
      output = output.split(secret).join('***');
    }
  }
  return output;
}

function runGit(args, options = {}) {
  try {
    return execFileSync('git', args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      ...options
    });
  } catch (err) {
    const stderr = sanitizeLogText(err?.stderr || '');
    const stdout = sanitizeLogText(err?.stdout || '');
    const msg = sanitizeLogText(err?.message || 'Git command failed');
    throw new Error([msg, stderr, stdout].filter(Boolean).join(' | '));
  }
}

async function fetchJsonSafe(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  return { res, data, text };
}

async function verifySourceRepo(repoName) {
  const url = `https://api.github.com/repos/${encodeURIComponent(SOURCE_OWNER)}/${encodeURIComponent(repoName)}`;
  const { res, data, text } = await fetchJsonSafe(url, {
    headers: buildGitHubHeaders(SOURCE_PAT)
  });

  if (!res.ok) {
    throw new Error(
      `Repo sumber ${SOURCE_OWNER}/${repoName} tidak dapat diakses (HTTP ${res.status}): ${text.slice(0, 300)}`
    );
  }

  return data;
}

async function ensureBackupRepoExists(repoName, sourceMeta) {
  const checkUrl = `https://api.github.com/repos/${encodeURIComponent(BACKUP_OWNER)}/${encodeURIComponent(repoName)}`;
  const { res: checkRes, text: checkText } = await fetchJsonSafe(checkUrl, {
    headers: buildGitHubHeaders(BACKUP_PAT)
  });

  if (checkRes.ok) {
    return;
  }

  if (checkRes.status !== 404) {
    throw new Error(
      `Gagal memeriksa repo tujuan ${BACKUP_OWNER}/${repoName} (HTTP ${checkRes.status}): ${checkText.slice(0, 300)}`
    );
  }

  console.log(`[BACKUP] Repo tujuan ${BACKUP_OWNER}/${repoName} belum ada. Membuat repository backup otomatis...`);

  const payload = {
    name: repoName,
    description: sourceMeta?.description
      ? `[Mirror Backup] ${sourceMeta.description}`.slice(0, 350)
      : `Mirror backup dari ${SOURCE_OWNER}/${repoName}`,
    private: true,
    has_issues: false,
    has_projects: false,
    has_wiki: false,
    auto_init: false
  };

  // Cek apakah BACKUP_OWNER adalah akun user terautentikasi atau organization
  const meRes = await fetchJsonSafe('https://api.github.com/user', {
    headers: buildGitHubHeaders(BACKUP_PAT)
  });
  const authenticatedLogin = String(meRes?.data?.login || '').trim().toLowerCase();
  const isUserAccount = authenticatedLogin && authenticatedLogin === BACKUP_OWNER.toLowerCase();

  const createUrl = isUserAccount
    ? 'https://api.github.com/user/repos'
    : `https://api.github.com/orgs/${encodeURIComponent(BACKUP_OWNER)}/repos`;

  const { res: createRes, text: createText } = await fetchJsonSafe(createUrl, {
    method: 'POST',
    headers: {
      ...buildGitHubHeaders(BACKUP_PAT),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!createRes.ok && createRes.status !== 422) {
    throw new Error(
      `Gagal membuat repo tujuan ${BACKUP_OWNER}/${repoName} (HTTP ${createRes.status}): ${createText.slice(0, 300)}`
    );
  }
}

function pruneUnsupportedGitHubRefs(mirrorDir) {
  const refsRaw = runGit(['show-ref'], { cwd: mirrorDir });
  const lines = refsRaw.split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    const refName = parts[1] || '';
    if (
      refName.startsWith('refs/pull/') ||
      refName.startsWith('refs/environments/') ||
      refName.startsWith('refs/remotes/')
    ) {
      runGit(['update-ref', '-d', refName], { cwd: mirrorDir });
    }
  }
}

function hasAnyGitRefs(mirrorDir) {
  try {
    const refsRaw = runGit(['show-ref'], { cwd: mirrorDir }).trim();
    return Boolean(refsRaw);
  } catch {
    return false;
  }
}

async function backupSingleRepo(repoName) {
  console.log('==================================================');
  console.log(`[BACKUP] Memulai mirror backup: ${SOURCE_OWNER}/${repoName} -> ${BACKUP_OWNER}/${repoName}`);
  console.log('==================================================');

  const sourceMeta = await verifySourceRepo(repoName);
  await ensureBackupRepoExists(repoName, sourceMeta);

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), `gh-backup-${repoName}-`));
  const mirrorDir = path.join(tempRoot, `${repoName}.git`);

  try {
    const sourceUrl = `https://github.com/${encodeURIComponent(SOURCE_OWNER)}/${encodeURIComponent(repoName)}.git`;
    const backupUrl = `https://github.com/${encodeURIComponent(BACKUP_OWNER)}/${encodeURIComponent(repoName)}.git`;

    runGit([
      '-c',
      `http.https://github.com/.extraheader=${buildGitAuthHeader(SOURCE_PAT)}`,
      'clone',
      '--mirror',
      sourceUrl,
      mirrorDir
    ]);

    if (!hasAnyGitRefs(mirrorDir)) {
      console.log(`[SKIP] ${SOURCE_OWNER}/${repoName} masih kosong (belum ada commit/branch).`);
      return { repo: repoName, status: 'skipped', reason: 'Repository kosong' };
    }

    pruneUnsupportedGitHubRefs(mirrorDir);

    runGit(
      [
        '-c',
        `http.https://github.com/.extraheader=${buildGitAuthHeader(BACKUP_PAT)}`,
        'push',
        '--mirror',
        '--prune',
        backupUrl
      ],
      { cwd: mirrorDir }
    );

    console.log(`[OK] Mirror backup berhasil: ${SOURCE_OWNER}/${repoName} -> ${BACKUP_OWNER}/${repoName}`);
    return { repo: repoName, status: 'success' };
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

async function main() {
  if (!SOURCE_OWNER || !SOURCE_PAT || !BACKUP_OWNER || !BACKUP_PAT) {
    console.error('[ERROR] Environment wajib (SOURCE_OWNER, SOURCE_PAT, BACKUP_OWNER, BACKUP_PAT) belum lengkap.');
    process.exit(1);
  }

  let targets = [];
  try {
    targets = parseRepoTargets();
  } catch (err) {
    console.error(`[ERROR] Konfigurasi daftar repository tidak valid: ${err.message}`);
    process.exit(1);
  }

  if (targets.length === 0) {
    console.error('[ERROR] Tidak ada target repository yang ditemukan dari BACKUP_MANIFEST_JSON maupun TARGET_REPO.');
    process.exit(1);
  }

  console.log(`[INFO] Ditemukan ${targets.length} repository target: ${targets.join(', ')}`);

  const results = [];
  for (const repoName of targets) {
    try {
      const result = await backupSingleRepo(repoName);
      results.push(result);
    } catch (err) {
      const safeMsg = sanitizeLogText(err?.message || String(err));
      console.error(`[ERROR] Backup gagal untuk ${repoName}: ${safeMsg}`);
      results.push({ repo: repoName, status: 'failed', error: safeMsg });
    }
  }

  const succeeded = results.filter((r) => r.status === 'success').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;
  const failed = results.filter((r) => r.status === 'failed');

  console.log('==================================================');
  console.log(`[SUMMARY] Total: ${results.length} | Berhasil: ${succeeded} | Dilewati: ${skipped} | Gagal: ${failed.length}`);
  console.log('==================================================');

  if (failed.length > 0) {
    process.exit(1);
  }
}

main();