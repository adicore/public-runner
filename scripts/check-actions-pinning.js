// scripts/check-actions-pinning.js
// Auditor ringan untuk workflow GitHub Actions:
// - semua `uses:` wajib dipin ke commit SHA 40 karakter (kecuali aksi lokal `./`)
// - setiap workflow/job wajib punya `permissions` eksplisit dan tidak `write-all`
// - Node.js di setup-node minimal versi 24
// Tidak butuh dependency eksternal; output tidak pernah mencetak isi secret.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const MIN_NODE_MAJOR = 24;
const PINNED_ACTION_RE = /^[^@\s]+@[0-9a-fA-F]{40}$/;
const USES_RE = /^\s*(?:-\s*)?uses:\s*['"]?([^'"\s#]+)['"]?/;
const NODE_VERSION_RE = /^\s*node-version:\s*['"]?([^'"\s#]+)['"]?/;
const TOP_LEVEL_KEY_RE = /^([A-Za-z0-9_-]+):(?:\s*(.*))?$/;
const JOB_NAME_RE = /^(\s+)([A-Za-z0-9_-]+):\s*$/;
const JOB_PERMISSIONS_RE = /^(\s+)permissions:\s*(.*)$/;

function stripQuotes(value) {
  return String(value || '').trim().replace(/^['"]|['"]$/g, '');
}

export function isPinnedAction(ref) {
  const value = String(ref || '').trim();
  if (!value) return false;
  if (value.startsWith('./') || value.startsWith('../')) return true;
  return PINNED_ACTION_RE.test(value);
}

export function parseNodeMajor(rawVersion) {
  const match = String(rawVersion || '').trim().match(/^v?(\d+)(?:\.|$)/);
  return match ? Number(match[1]) : null;
}

export function scanWorkflowContent(content, fileLabel = 'workflow.yml') {
  const lines = String(content || '').split(/\r?\n/);
  const violations = [];
  const push = (line, rule, match, detail) => {
    violations.push({ file: fileLabel, line, rule, match, detail });
  };

  let hasTopPermissions = false;
  let hasWriteAll = false;
  let inJobs = false;
  let jobIndent = null;
  let currentJob = '';
  const jobs = new Set();
  const jobsWithPermissions = new Set();

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const lineNo = i + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (/^pull_request_target\s*:/.test(trimmed)) {
      push(lineNo, 'dangerous_trigger', 'pull_request_target', 'pull_request_target tidak diizinkan untuk workflow tanpa review ketat');
    }

    const usesMatch = rawLine.match(USES_RE);
    if (usesMatch) {
      const ref = stripQuotes(usesMatch[1]);
      if (!isPinnedAction(ref)) {
        push(lineNo, 'unpinned_action', ref, `action belum dipin ke SHA 40 karakter: ${ref}`);
      }
    }

    const nodeMatch = rawLine.match(NODE_VERSION_RE);
    if (nodeMatch) {
      const version = stripQuotes(nodeMatch[1]);
      const major = parseNodeMajor(version);
      if (major !== null && major < MIN_NODE_MAJOR) {
        push(lineNo, 'node_version_eol', version, `node-version ${version} di bawah ${MIN_NODE_MAJOR}`);
      }
    }

    const indent = rawLine.match(/^(\s*)/)[1].length;
    const topKeyMatch = rawLine.match(TOP_LEVEL_KEY_RE);

    if (indent === 0 && topKeyMatch) {
      const key = topKeyMatch[1];
      const rest = (topKeyMatch[2] || '').trim();
      if (key === 'permissions') {
        hasTopPermissions = true;
        if (/^write-all$/i.test(rest)) {
          hasWriteAll = true;
          push(lineNo, 'write_all_permissions', 'write-all', 'permissions write-all tidak diizinkan');
        }
      }
      inJobs = key === 'jobs';
      jobIndent = null;
      currentJob = '';
      continue;
    }

    if (!inJobs) continue;

    if (indent === 0) {
      inJobs = false;
      continue;
    }

    const jobNameMatch = rawLine.match(JOB_NAME_RE);
    if (jobIndent === null && jobNameMatch) {
      jobIndent = jobNameMatch[1].length;
      currentJob = jobNameMatch[2];
      jobs.add(currentJob);
      continue;
    }
    if (jobIndent !== null && indent === jobIndent && jobNameMatch) {
      currentJob = jobNameMatch[2];
      jobs.add(currentJob);
      continue;
    }

    const permMatch = rawLine.match(JOB_PERMISSIONS_RE);
    if (currentJob && permMatch && permMatch[1].length > (jobIndent ?? 0)) {
      jobsWithPermissions.add(currentJob);
      if (/^write-all$/i.test((permMatch[2] || '').trim())) {
        hasWriteAll = true;
        push(lineNo, 'write_all_permissions', 'write-all', `job ${currentJob} memakai permissions write-all`);
      }
    }
  }

  if (!hasTopPermissions) {
    if (!jobs.size) {
      push(0, 'missing_permissions', 'workflow', 'workflow tidak memiliki permissions eksplisit');
    } else {
      for (const job of jobs) {
        if (!jobsWithPermissions.has(job)) {
          push(0, 'missing_permissions', job, `workflow/job ${job} tidak memiliki permissions eksplisit`);
        }
      }
    }
  }

  return violations;
}

export function loadBaseline(baselinePath) {
  if (!baselinePath) return [];
  const abs = path.resolve(baselinePath);
  if (!fs.existsSync(abs)) return [];
  const parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
  const entries = Array.isArray(parsed) ? parsed : parsed?.entries;
  if (!Array.isArray(entries)) throw new Error('Baseline harus berupa array JSON atau objek dengan field entries[].');
  return entries;
}

function baselineMatches(entry, violation, repoLabel) {
  if (!entry || entry.rule !== violation.rule) return false;
  if (entry.file !== violation.file) return false;
  if (entry.match !== violation.match) return false;
  if (entry.repo && entry.repo !== repoLabel) return false;
  return true;
}

export function collectWorkflowFiles(rootDir) {
  const root = path.resolve(rootDir);
  const workflowsDir = path.join(root, '.github', 'workflows');
  if (!fs.existsSync(workflowsDir) || !fs.statSync(workflowsDir).isDirectory()) return [];
  return fs
    .readdirSync(workflowsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ya?ml)$/i.test(entry.name))
    .map((entry) => path.join(workflowsDir, entry.name))
    .sort();
}

export function auditRoots({ roots = ['.'], baseline = [] } = {}) {
  const violations = [];
  const scannedFiles = [];

  for (const rootInput of roots) {
    const root = path.resolve(rootInput);
    const repoLabel = path.basename(root);
    for (const absFile of collectWorkflowFiles(root)) {
      const relFile = path.relative(root, absFile).replace(/\\/g, '/').replace(/^\.github\/workflows\//, '');
      const content = fs.readFileSync(absFile, 'utf8');
      const found = scanWorkflowContent(content, relFile);
      scannedFiles.push({ root: repoLabel, file: relFile });
      for (const violation of found) {
        const baselined = baseline.some((entry) => baselineMatches(entry, violation, repoLabel));
        violations.push({ ...violation, repo: repoLabel, baselined });
      }
    }
  }

  const baselined = violations.filter((v) => v.baselined);
  const blocking = violations.filter((v) => !v.baselined);
  const staleBaseline = baseline.filter((entry) => {
    return !baselined.some((v) => baselineMatches(entry, v, v.repo));
  });

  return { scannedFiles, violations, baselined, blocking, staleBaseline };
}

function parseArgs(argv) {
  const args = { roots: [], baseline: '', json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--root' && argv[i + 1]) {
      args.roots.push(argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--root=')) {
      args.roots.push(token.slice('--root='.length));
    } else if (token === '--baseline' && argv[i + 1]) {
      args.baseline = argv[i + 1];
      i += 1;
    } else if (token.startsWith('--baseline=')) {
      args.baseline = token.slice('--baseline='.length);
    } else if (token === '--json') {
      args.json = true;
    } else if (token === '--help' || token === '-h') {
      console.log('Usage: node scripts/check-actions-pinning.js [--root <repo>]... [--baseline <file.json>] [--json]');
      process.exit(0);
    } else {
      throw new Error(`Argumen tidak dikenal: ${token}`);
    }
  }
  if (!args.roots.length) args.roots.push('.');
  return args;
}

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  let baseline = [];
  try {
    baseline = loadBaseline(args.baseline);
  } catch (err) {
    console.error(`[SUPPLY-CHAIN] Gagal membaca baseline: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  const result = auditRoots({ roots: args.roots, baseline });
  if (args.json) {
    console.log(JSON.stringify({
      scanned_workflows: result.scannedFiles.length,
      blocking: result.blocking,
      baselined: result.baselined,
      stale_baseline: result.staleBaseline,
    }, null, 2));
  } else {
    for (const v of result.blocking) {
      console.log(`[FAIL] ${v.repo}/${v.file}:${v.line} ${v.rule} | ${v.detail}`);
    }
    for (const v of result.baselined) {
      console.log(`[BASELINE] ${v.repo}/${v.file}:${v.line} ${v.rule} | ${v.match}`);
    }
    for (const entry of result.staleBaseline) {
      console.log(`[WARN] baseline tidak lagi terpakai: ${entry.file} ${entry.rule} ${entry.match}`);
    }
    console.log(`[SUPPLY-CHAIN] workflows=${result.scannedFiles.length} blocking=${result.blocking.length} baselined=${result.baselined.length}`);
  }

  if (result.blocking.length > 0) process.exitCode = 1;
  return result;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main();
}
