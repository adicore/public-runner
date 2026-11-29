// scripts/backup-repos.js
// Engine otomatis untuk membackup (mirror) repository GitHub utama ke akun GitHub cadangan.
// Dijalankan melalui GitHub Actions pada repo publik public-runner (Node.js 24 ESM).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const TARGET_REPO = String(process.env.TARGET_REPO || '').trim();
const SOURCE_OWNER = String(process.env.SOURCE_OWNER || 'adicore').trim();
const SOURCE_PAT = String(process.env.SOURCE_PAT || '').trim();
const BACKUP_OWNER = String(process.env.BACKUP_OWNER || '').trim();
const BACKUP_PAT = String(process.env.BACKUP_PAT || '').trim();

function maskSecret(secret) {
  if (secret) {
    console.log(`::add-mask::${secret}`);
  }
}

function buildBasicAuthHeader(pat) {
  const token = Buffer.from(`x-access-token:${pat}`, 'utf8').toString('base64');
  return `AUTHORIZATION: basic ${token}`;
}

function runGit(args, cwd, extraHeader = '') {
  const fullArgs = [];
  if (extraHeader) {
    fullArgs.push('-c', `http.https://github.com/.extraheader=${extraHeader}`);
  }
  fullArgs.push(...args);

  return execFileSync('git', fullArgs, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024
  });
}

function listRefs(bareDir, refPrefix) {
  // Menggunakan git for-each-ref agar selalu mengembalikan exit code 0 meskipun jumlah branch/tag = 0
  const output = runGit(['for-each-ref', '--format=%(refname)', refPrefix], bareDir).trim();
  return output ? output.split(/\r?\n/).filter(Boolean) : [];
}

async function githubApi(endpoint, pat, options = {}) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    method: options.method || 'GET',
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${pat}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'public-runner-repo-backup',
      ...(options.body ? { 'Content-Type': 'application/json' } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  return { ok: res.ok, status: res.status, data };
}

async function ensureBackupRepoExists(repoName, sourceInfo) {
  const check = await githubApi(`/repos/${encodeURIComponent(BACKUP_OWNER)}/${encodeURIComponent(repoName)}`, BACKUP_PAT);
  if (check.ok) {
    console.log(`[BACKUP] Repo tujuan ${BACKUP_OWNER}/${repoName} sudah tersedia (private: ${Boolean(check.data?.private)}).`);
    return;
  }

  if (check.status !== 404) {
    throw new Error(`Gagal memeriksa repo tujuan ${BACKUP_OWNER}/${repoName} (HTTP ${check.status}): ${JSON.stringify(check.data)}`);
  }

  console.log(`[BACKUP] Repo tujuan ${BACKUP_OWNER}/${repoName} belum ada. Membuat repository baru (private)...`);

  // Cek apakah BACKUP_OWNER adalah akun personal milik BACKUP_PAT atau sebuah Organization
  const me = await githubApi('/user', BACKUP_PAT);
  if (!me.ok || !me.data?.login) {
    throw new Error(`Token BACKUP_GH_PAT tidak valid atau gagal membaca profil akun cadangan (HTTP ${me.status}).`);
  }

  const isPersonalAccount = me.data.login.toLowerCase() === BACKUP_OWNER.toLowerCase();
  const createEndpoint = isPersonalAccount
    ? '/user/repos'
    : `/orgs/${encodeURIComponent(BACKUP_OWNER)}/repos`;

  const payload = {
    name: repoName,
    description: sourceInfo?.description || `Automated mirror backup of ${SOURCE_OWNER}/${repoName}`,
    private: true,
    has_issues: false,
    has_projects: false,
    has_wiki: false,
    auto_init: false
  };

  const created = await githubApi(createEndpoint, BACKUP_PAT, {
    method: 'POST',
    body: payload
  });

  if (!created.ok) {
    throw new Error(`Gagal membuat repo tujuan ${BACKUP_OWNER}/${repoName} (HTTP ${created.status}): ${JSON.stringify(created.data)}`);
  }

  console.log(`[BACKUP] Berhasil membuat repo private ${BACKUP_OWNER}/${repoName}.`);
}

async function main() {
  maskSecret(SOURCE_PAT);
  maskSecret(BACKUP_PAT);

  if (!TARGET_REPO) {
    throw new Error('Environment variable TARGET_REPO wajib diisi.');
  }
  if (!SOURCE_PAT) {
    throw new Error('Secret SYNC_PAT belum diatur pada repository public-runner.');
  }
  if (!BACKUP_OWNER) {
    throw new Error('Secret BACKUP_GH_OWNER (username akun GitHub cadangan) belum diatur pada public-runner.');
  }
  if (!BACKUP_PAT) {
    throw new Error('Secret BACKUP_GH_PAT (Personal Access Token akun GitHub cadangan) belum diatur pada public-runner.');
  }

  console.log(`====================================================`);
  console.log(`[BACKUP] Memulai mirror backup: ${SOURCE_OWNER}/${TARGET_REPO} -> ${BACKUP_OWNER}/${TARGET_REPO}`);
  console.log(`====================================================`);

  // 1. Verifikasi repo sumber & ambil metadata (deskripsi)
  const sourceCheck = await githubApi(`/repos/${encodeURIComponent(SOURCE_OWNER)}/${encodeURIComponent(TARGET_REPO)}`, SOURCE_PAT);
  if (!sourceCheck.ok) {
    throw new Error(`Repo sumber ${SOURCE_OWNER}/${TARGET_REPO} tidak dapat diakses (HTTP ${sourceCheck.status}): ${JSON.stringify(sourceCheck.data)}`);
  }

  // 2. Pastikan repo tujuan ada di akun cadangan (otomatis buat sebagai private jika belum ada)
  await ensureBackupRepoExists(TARGET_REPO, sourceCheck.data);

  // 3. Clone bare repository sumber ke direktori sementara (mengunduh 100% seluruh riwayat commit, branch, & tag)
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), `backup-${TARGET_REPO}-`));
  const bareDir = path.join(tempRoot, `${TARGET_REPO}.git`);
  const sourceUrl = `https://github.com/${SOURCE_OWNER}/${TARGET_REPO}.git`;
  const backupUrl = `https://github.com/${BACKUP_OWNER}/${TARGET_REPO}.git`;

  const sourceHeader = buildBasicAuthHeader(SOURCE_PAT);
  const backupHeader = buildBasicAuthHeader(BACKUP_PAT);

  try {
    console.log(`[CLONE] Mengunduh seluruh branch, tag, dan riwayat commit dari ${SOURCE_OWNER}/${TARGET_REPO}...`);
    runGit(['clone', '--bare', sourceUrl, bareDir], tempRoot, sourceHeader);

    // Cek daftar branch & tag menggunakan git for-each-ref (aman saat tag kosong)
    const heads = listRefs(bareDir, 'refs/heads');
    const tags = listRefs(bareDir, 'refs/tags');
    console.log(`[INFO] Ditemukan ${heads.length} branch dan ${tags.length} tag pada ${SOURCE_OWNER}/${TARGET_REPO}.`);

    if (heads.length === 0 && tags.length === 0) {
      console.log(`[SKIP] Repository ${SOURCE_OWNER}/${TARGET_REPO} masih kosong (0 commit). Melewati proses push.`);
      return;
    }

    // 4. Push seluruh branches & tags beserta seluruh riwayat commit ke akun cadangan
    console.log(`[PUSH] Menyinkronkan semua branch, tag, dan riwayat commit ke ${BACKUP_OWNER}/${TARGET_REPO}...`);
    const pushArgs = ['push', '--prune', backupUrl];
    if (heads.length > 0) {
      pushArgs.push('+refs/heads/*:refs/heads/*');
    }
    if (tags.length > 0) {
      pushArgs.push('+refs/tags/*:refs/tags/*');
    }

    const pushOutput = runGit(pushArgs, bareDir, backupHeader);
    if (pushOutput.trim()) {
      console.log(pushOutput.trim());
    }

    console.log(`[SUCCESS] Backup ${SOURCE_OWNER}/${TARGET_REPO} -> ${BACKUP_OWNER}/${TARGET_REPO} selesai 100%!`);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`[ERROR] Backup gagal untuk ${TARGET_REPO}:`, err.message);
  process.exit(1);
});