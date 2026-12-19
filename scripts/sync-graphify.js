// public-runner/scripts/sync-graphify.js
// Menjalankan run_graphify.py (graphifyy lokal tanpa secret LLM/CLI manual)
// secara terisolasi di runner GitHub dan menyimpan output graphify-out/
// ke masing-masing repo tanpa membocorkan log sensitif di repo publik.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUN_GRAPHIFY_SCRIPT = path.join(SCRIPT_DIR, 'run_graphify.py');

const ALLOWED_REPOS = ['dashboard-pusat', 'dashboard_travego', 'public-runner'];
const ALLOWED_REPO_SET = new Set(ALLOWED_REPOS);
const FORBIDDEN_TARGET_DIRS = new Set([
  '.git',
  '.github',
  'src',
  'worker',
  'assets',
  'public',
  'templates',
  'dist',
  'scripts',
  'migrations',
  'node_modules',
  'admin',
  'docs',
]);

const MAX_FILES = 500;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
const MAX_SCAN_FILE_BYTES = 5 * 1024 * 1024;
const CLI_TIMEOUT_MS = 300_000;
const GIT_TIMEOUT_MS = 60_000;
const DISPATCH_TIMEOUT_MS = 15_000;

const SAFE_CLI_SUMMARY_RE = /^\[GRAPHIFY-CLI\] (?:[a-z_]+=[A-Za-z0-9.,:_-]+ ?)+$/;

const FORBIDDEN_FILENAME_PATTERNS = [
  /^\.env(\..+)?$/i,
  /^\.dev\.vars(\..+)?$/i,
  /^clients\.json$/i,
  /^\.git$/i,
  /^\.gitconfig$/i,
  /^\.npmrc$/i,
  /^id_rsa/i,
  /\.(pem|key|p12|pfx)$/i,
];

const SECRET_VALUE_PATTERNS = [
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\bgho_[A-Za-z0-9]{20,}\b/,
  /\bghs_[A-Za-z0-9]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bsk-[A-Za-z0-9_-]{24,}\b/,
  /\bBearer\s+[A-Za-z0-9\-._~+/]{20,}/,
];

class SafeSyncError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function logEvent(slotLabel, stage, status, code) {
  const parts = ['[GRAPHIFY]', `slot=${slotLabel}`, `stage=${stage}`, `status=${status}`];
  if (code) parts.push(`code=${code}`);
  process.stdout.write(parts.join(' ') + '\n');
}

function logSanitizedCliSummary(rawStdout) {
  if (!rawStdout) return;
  const lines = String(rawStdout).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return;
  const last = lines[lines.length - 1];
  if (last.length <= 200 && SAFE_CLI_SUMMARY_RE.test(last)) {
    process.stdout.write(last + '\n');
  }
}

function failGlobal(code) {
  process.stdout.write(`[GRAPHIFY] stage=init status=FAIL code=${code}\n`);
  process.exit(1);
}

function validateOwner(rawOwner) {
  const owner = String(rawOwner || 'adicore').trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner)) {
    throw new SafeSyncError('INVALID_OWNER');
  }
  return owner;
}

function validateTargetDir(rawDir) {
  const dir = String(rawDir || 'graphify-out').trim();
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(dir)) {
    throw new SafeSyncError('INVALID_TARGET_DIR');
  }
  if (FORBIDDEN_TARGET_DIRS.has(dir.toLowerCase())) {
    throw new SafeSyncError('FORBIDDEN_TARGET_DIR');
  }
  return dir;
}

function resolveTargets() {
  const eventName = String(process.env.EVENT_NAME || '').trim();
  let requested = '';

  if (eventName === 'repository_dispatch') {
    requested = String(process.env.PAYLOAD_REPO_NAME || '').trim();
  } else if (eventName === 'workflow_dispatch') {
    requested = String(process.env.INPUT_REPO_NAME || '').trim();
  } else if (eventName === 'push') {
    requested = String(process.env.CURRENT_REPO_NAME || '').trim();
  } else {
    throw new SafeSyncError('UNSUPPORTED_EVENT');
  }

  if (requested === 'all' && eventName === 'workflow_dispatch') {
    return [...ALLOWED_REPOS];
  }

  if (!ALLOWED_REPO_SET.has(requested)) {
    throw new SafeSyncError('INVALID_TARGET_REPO');
  }

  return [requested];
}

function ensureSafeOutDirParent(repoDir, targetDir) {
  const repoReal = fs.realpathSync(repoDir);
  const outPath = path.resolve(repoReal, targetDir);
  if (!outPath.startsWith(repoReal + path.sep)) {
    throw new SafeSyncError('OUTPUT_PATH_TRAVERSAL');
  }
  if (fs.existsSync(outPath) && fs.lstatSync(outPath).isSymbolicLink()) {
    throw new SafeSyncError('OUTPUT_SYMLINK_BLOCKED');
  }
}

function runAutoGraphify(repoDir, workRoot, targetDir) {
  // Minimal allowlisted env: SYNC_PAT dan GITHUB_TOKEN sengaja tidak diteruskan
  const safeEnv = {
    PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    HOME: workRoot,
    USER: process.env.USER || 'runner',
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
    TMPDIR: workRoot,
    PYTHONUTF8: '1',
    PYTHONDONTWRITEBYTECODE: '1',
    GRAPHIFY_REPO_DIR: repoDir,
    GRAPHIFY_WORK_DIR: workRoot,
    GRAPHIFY_TARGET_DIR: targetDir,
  };
  if (process.env.LD_LIBRARY_PATH) {
    safeEnv.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH;
  }

  try {
    const out = execFileSync('python', [RUN_GRAPHIFY_SCRIPT], {
      cwd: repoDir,
      env: safeEnv,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
      timeout: CLI_TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
    });
    logSanitizedCliSummary(out);
  } catch (err) {
    logSanitizedCliSummary(err && err.stdout ? String(err.stdout) : '');
    if (err && err.killed) {
      throw new SafeSyncError('CLI_TIMEOUT');
    }
    const statusMap = {
      10: 'CLI_NOT_FOUND',
      11: 'SCAN_PREP_FAILED',
      12: 'UNSUPPORTED_CLI',
      13: 'CLI_NO_OUTPUT',
      14: 'CLI_TIMEOUT',
    };
    const code = (err && statusMap[err.status]) || 'CLI_RUN_FAILED';
    throw new SafeSyncError(code);
  }
}

function buildSecretNeedleList() {
  return [
    process.env.SYNC_PAT,
    process.env.GITHUB_TOKEN,
  ]
    .map((v) => String(v || '').trim())
    .filter((v) => v.length >= 8);
}

function validateOutputDir(repoDir, targetDir) {
  const repoReal = fs.realpathSync(repoDir);
  const outPath = path.resolve(repoReal, targetDir);
  if (!outPath.startsWith(repoReal + path.sep)) {
    throw new SafeSyncError('OUTPUT_PATH_TRAVERSAL');
  }
  if (!fs.existsSync(outPath)) {
    throw new SafeSyncError('EMPTY_OUTPUT_DIR');
  }
  if (fs.lstatSync(outPath).isSymbolicLink()) {
    throw new SafeSyncError('OUTPUT_SYMLINK_BLOCKED');
  }
  const rootReal = fs.realpathSync(outPath);
  if (!rootReal.startsWith(repoReal + path.sep)) {
    throw new SafeSyncError('OUTPUT_PATH_TRAVERSAL');
  }

  const secretNeedles = buildSecretNeedleList();
  let fileCount = 0;
  let totalBytes = 0;

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const name = entry.name;
      if (currentDir === rootReal && name.toLowerCase() === 'cache') {
        throw new SafeSyncError('FORBIDDEN_OUTPUT_CACHE_DIR');
      }
      if (FORBIDDEN_FILENAME_PATTERNS.some((re) => re.test(name))) {
        throw new SafeSyncError('FORBIDDEN_OUTPUT_FILE');
      }
      const fullPath = path.join(currentDir, name);
      const lst = fs.lstatSync(fullPath);
      if (lst.isSymbolicLink()) {
        throw new SafeSyncError('SYMLINK_BLOCKED');
      }
      const real = fs.realpathSync(fullPath);
      if (!real.startsWith(rootReal + path.sep)) {
        throw new SafeSyncError('OUTPUT_PATH_TRAVERSAL');
      }
      if (lst.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!lst.isFile()) {
        throw new SafeSyncError('UNSUPPORTED_FILE_TYPE');
      }
      fileCount += 1;
      if (fileCount > MAX_FILES) {
        throw new SafeSyncError('OUTPUT_TOO_MANY_FILES');
      }
      totalBytes += lst.size;
      if (totalBytes > MAX_TOTAL_BYTES) {
        throw new SafeSyncError('OUTPUT_SIZE_LIMIT');
      }
      if (lst.size <= MAX_SCAN_FILE_BYTES) {
        const buf = fs.readFileSync(fullPath);
        if (!buf.includes(0)) {
          const text = buf.toString('utf8');
          for (const pat of SECRET_VALUE_PATTERNS) {
            if (pat.test(text)) {
              throw new SafeSyncError('SECRET_PATTERN_BLOCKED');
            }
          }
          for (const needle of secretNeedles) {
            if (text.includes(needle)) {
              throw new SafeSyncError('TOKEN_LEAK_BLOCKED');
            }
          }
        }
      }
    }
  }

  walk(rootReal);
  if (fileCount === 0) {
    throw new SafeSyncError('EMPTY_OUTPUT_DIR');
  }
}

function makeGitEnv(token) {
  const basic = Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
  return {
    PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    HOME: process.env.HOME || '/tmp',
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
    GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
  };
}

function runGit(args, cwd, gitEnv, errorCode) {
  try {
    return execFileSync('git', args, {
      cwd,
      env: gitEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      timeout: GIT_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch {
    throw new SafeSyncError(errorCode);
  }
}

function getRepoToken(repoName) {
  if (repoName === 'public-runner') {
    const ghToken = String(process.env.GITHUB_TOKEN || '').trim();
    if (!ghToken) throw new SafeSyncError('MISSING_GITHUB_TOKEN');
    return ghToken;
  }
  const syncPat = String(process.env.SYNC_PAT || '').trim();
  if (!syncPat) throw new SafeSyncError('MISSING_SYNC_PAT');
  return syncPat;
}

function validateRunnerRepo(rawRepo) {
  const repo = String(rawRepo || 'public-runner').trim();
  if (repo === '.' || repo === '..' || !/^[A-Za-z0-9._-]{1,100}$/.test(repo)) {
    return null;
  }
  return repo;
}

async function dispatchGdriveSync({ owner, runnerRepo, repoName, slotLabel }) {
  const syncPat = String(process.env.SYNC_PAT || '').trim();
  if (!syncPat) {
    logEvent(slotLabel, 'gdrive', 'WARN', 'MISSING_SYNC_PAT');
    return;
  }
  if (!runnerRepo) {
    logEvent(slotLabel, 'gdrive', 'WARN', 'INVALID_RUNNER_REPO');
    return;
  }

  const url = `https://api.github.com/repos/${owner}/${runnerRepo}/dispatches`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${syncPat}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'public-runner-graphify-sync',
      },
      body: JSON.stringify({
        event_type: 'sync-repo-to-gdrive',
        client_payload: { repo_name: repoName },
      }),
      signal: AbortSignal.timeout(DISPATCH_TIMEOUT_MS),
    });

    if (res.body) {
      res.body.cancel().catch(() => {});
    }

    if (!res.ok) {
      logEvent(slotLabel, 'gdrive', 'WARN', `DISPATCH_HTTP_${res.status}`);
      return;
    }

    logEvent(slotLabel, 'gdrive', 'OK', 'DISPATCHED');
  } catch (err) {
    const code = err && err.name === 'TimeoutError' ? 'DISPATCH_TIMEOUT' : 'DISPATCH_FAILED';
    logEvent(slotLabel, 'gdrive', 'WARN', code);
  }
}

async function syncSingleRepo({ repoName, slotLabel, owner, runnerRepo, targetDir, baseTemp }) {
  const workRoot = fs.mkdtempSync(path.join(baseTemp, 'r-'));
  const repoDir = path.join(workRoot, 'repo');

  let stage = 'auth';
  try {
    const token = getRepoToken(repoName);
    const gitEnv = makeGitEnv(token);
    const remoteUrl = `https://github.com/${owner}/${repoName}.git`;

    stage = 'clone';
    runGit(
      ['clone', '--quiet', '--depth=1', '--single-branch', '--branch', 'main', remoteUrl, 'repo'],
      workRoot,
      gitEnv,
      'GIT_CLONE_FAILED'
    );

    stage = 'cli';
    ensureSafeOutDirParent(repoDir, targetDir);
    runAutoGraphify(repoDir, workRoot, targetDir);

    stage = 'scan';
    validateOutputDir(repoDir, targetDir);

    stage = 'commit';
    runGit(['config', '--local', 'user.name', 'github-actions[bot]'], repoDir, gitEnv, 'GIT_CONFIG_FAILED');
    runGit(
      ['config', '--local', 'user.email', 'github-actions[bot]@users.noreply.github.com'],
      repoDir,
      gitEnv,
      'GIT_CONFIG_FAILED'
    );
    runGit(['add', '-A', '--', targetDir], repoDir, gitEnv, 'GIT_ADD_FAILED');

    const statusOut = runGit(['status', '--porcelain', '--', targetDir], repoDir, gitEnv, 'GIT_STATUS_FAILED');
    if (!statusOut.trim()) {
      logEvent(slotLabel, 'done', 'OK', 'NO_CHANGES');
      return true;
    }

    runGit(
      ['commit', '--quiet', '-m', 'chore(graphify): sync graph output [skip ci]'],
      repoDir,
      gitEnv,
      'GIT_COMMIT_FAILED'
    );

    stage = 'push';
    let pushed = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        runGit(['push', '--quiet', 'origin', 'HEAD:main'], repoDir, gitEnv, 'GIT_PUSH_FAILED');
        pushed = true;
        break;
      } catch {
        if (attempt === 1) break;
        runGit(['fetch', '--quiet', '--depth=1', 'origin', 'main'], repoDir, gitEnv, 'GIT_FETCH_FAILED');
        try {
          runGit(['rebase', '--quiet', 'origin/main'], repoDir, gitEnv, 'GIT_REBASE_FAILED');
        } catch {
          try {
            runGit(['rebase', '--abort'], repoDir, gitEnv, 'GIT_REBASE_ABORT_FAILED');
          } catch {}
          throw new SafeSyncError('GIT_PUSH_CONFLICT');
        }
      }
    }

    if (!pushed) {
      throw new SafeSyncError('GIT_PUSH_FAILED');
    }

    await dispatchGdriveSync({ owner, runnerRepo, repoName, slotLabel });

    logEvent(slotLabel, 'done', 'OK', 'UPDATED');
    return true;
  } catch (err) {
    const code = err instanceof SafeSyncError ? err.code : 'UNEXPECTED_ERROR';
    logEvent(slotLabel, stage, 'FAIL', code);
    return false;
  } finally {
    fs.rmSync(workRoot, { recursive: true, force: true });
  }
}

async function main() {
  let owner;
  let targetDir;
  let targets;
  let runnerRepo;

  try {
    owner = validateOwner(process.env.GH_OWNER);
    runnerRepo = validateRunnerRepo(process.env.CURRENT_REPO_NAME);
    targetDir = validateTargetDir(process.env.GRAPHIFY_TARGET_DIR);
    targets = resolveTargets();
    if (!fs.existsSync(RUN_GRAPHIFY_SCRIPT)) {
      throw new SafeSyncError('MISSING_RUNNER_SCRIPT');
    }
  } catch (err) {
    failGlobal(err instanceof SafeSyncError ? err.code : 'INIT_ERROR');
  }

  const runnerTemp = process.env.RUNNER_TEMP || '/tmp';
  const baseTemp = path.join(runnerTemp, 'graphify-work');
  fs.rmSync(baseTemp, { recursive: true, force: true });
  fs.mkdirSync(baseTemp, { recursive: true, mode: 0o700 });

  let allOk = true;
  try {
    for (let i = 0; i < targets.length; i++) {
      const ok = await syncSingleRepo({
        repoName: targets[i],
        slotLabel: `${i + 1}/${targets.length}`,
        owner,
        runnerRepo,
        targetDir,
        baseTemp,
      });
      if (!ok) allOk = false;
    }
  } finally {
    fs.rmSync(baseTemp, { recursive: true, force: true });
  }

  if (!allOk) {
    process.exit(1);
  }
}

main().catch(() => {
  failGlobal('FATAL_ERROR');
});
