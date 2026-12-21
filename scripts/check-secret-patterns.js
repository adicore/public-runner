// scripts/check-secret-patterns.js
// Pemindai rahasia ringan tanpa dependency eksternal:
// - File sensitif yang tidak boleh ikut ter-commit (.dev.vars, .env*, clients.json, *.pem, *.key)
// - Pola token/private key yang jelas berisiko (GitHub, AWS, Slack, private key)
// - Assignment variabel sensitif dengan nilai literal panjang
// Output HANYA memuat repo, path relatif, nomor baris, dan nama rule.
// Nilai yang cocok tidak pernah dicetak, disimpan, atau dimasukkan ke pesan error.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'graphify-out',
  'archive',
  'backup',
  'coverage',
  '.wrangler',
  'security-reports',
  'd1_data_backup',
  'gdrive_cf_export',
  'gdrive_repo_backup',
]);
const SKIP_FILE_RE = /^(?:package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock)$/i;
const TEXT_EXT_RE = /\.(?:js|mjs|cjs|jsx|ts|tsx|json|ya?ml|toml|sql|html?|css|scss|py|rb|go|rs|java|kt|sh|bash|ps1|ini|xml|txt|md)$/i;
const MAX_SCAN_BYTES = 1024 * 1024;

const TOKEN_RULES = [
  {
    rule: 'github_token',
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})\b/,
  },
  {
    rule: 'aws_access_key',
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  },
  {
    rule: 'slack_token',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/,
  },
];

const PRIVATE_KEY_BLOCK_RE = /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----(?:\\n|\r?\n|\s|["'`+,]){0,24}[A-Za-z0-9+/]{32,}/;
const SENSITIVE_ASSIGNMENT_KEYS = [
  'CLOUDFLARE_API_TOKEN',
  'CF_GLOBAL_KEY',
  'CF_API_TOKEN',
  'GH_PAT',
  'SYNC_PAT',
  'GDRIVE_TOKEN_JSON',
  'D1_BACKUP_ENCRYPTION_KEY',
  'TELEGRAM_BOT_TOKEN',
  'DISCORD_WEBHOOK_URL',
  'BREVO_API_KEY',
];
const KEY_PATTERN = `(${SENSITIVE_ASSIGNMENT_KEYS.join('|')})`;
const VALUE_PATTERN = "([A-Za-z0-9_\\-+/=.@]{20,})";
const QUOTED_ASSIGNMENT_RE = new RegExp(`\\b${KEY_PATTERN}\\b\\s*[:=]\\s*(['"])([A-Za-z0-9_\\-+/=.@]{20,})\\2`, 'g');
const ENV_LINE_ASSIGNMENT_RE = new RegExp(`^\\s*(?:export\\s+)?${KEY_PATTERN}\\s*=\\s*${VALUE_PATTERN}\\s*(?:#.*)?$`);

export function isSensitiveFileName(filePath) {
  const base = path.posix.basename(String(filePath || '').replace(/\\/g, '/')).toLowerCase();
  if (base === '.dev.vars' || base === 'clients.json' || base === '.env') return true;
  if (base.startsWith('.env.') && !/^\.env\.(?:example|sample|template|dist)$/.test(base)) return true;
  if (/\.(?:pem|key|p12|pfx)$/.test(base)) return true;
  if (/^id_(?:rsa|dsa|ecdsa|ed25519)$/.test(base)) return true;
  return false;
}

function looksLikePlaceholder(value) {
  const v = String(value || '').trim();
  if (!v || v.length < 20) return true;
  if (/^(?:your[-_]|example|changeme|change[-_]me|placeholder|dummy|sample|test[-_]?(?:token|key|secret))/i.test(v)) return true;
  if (/^[xX.*_-]+$/.test(v)) return true;
  if (/<[^>]+>/.test(v) || /^\$\{|\$\{\{/.test(v)) return true;
  return false;
}

export function scanTextContent(content, fileLabel = 'file') {
  const findings = [];
  const text = String(content || '');
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const { rule, regex } of TOKEN_RULES) {
      if (regex.test(line)) {
        findings.push({ file: fileLabel, line: index + 1, rule });
      }
    }
    QUOTED_ASSIGNMENT_RE.lastIndex = 0;
    let match;
    while ((match = QUOTED_ASSIGNMENT_RE.exec(line)) !== null) {
      const key = match[1];
      const value = match[3];
      if (!looksLikePlaceholder(value)) {
        findings.push({ file: fileLabel, line: index + 1, rule: `hardcoded_${key.toLowerCase()}` });
      }
    }
    const envMatch = line.match(ENV_LINE_ASSIGNMENT_RE);
    if (envMatch && !looksLikePlaceholder(envMatch[2])) {
      findings.push({ file: fileLabel, line: index + 1, rule: `hardcoded_${envMatch[1].toLowerCase()}` });
    }
  }

  const privateKeyMatch = text.match(PRIVATE_KEY_BLOCK_RE);
  if (privateKeyMatch) {
    const line = text.slice(0, privateKeyMatch.index).split(/\r?\n/).length;
    if (!findings.some((f) => f.file === fileLabel && f.line === line && f.rule === 'private_key_block')) {
      findings.push({ file: fileLabel, line, rule: 'private_key_block' });
    }
  }

  return findings;
}

function isSafeRelativePath(relativePath) {
  const normalized = String(relativePath || '').replace(/\\/g, '/');
  if (!normalized || normalized.startsWith('/') || normalized.includes('\0')) return false;
  return !normalized.split('/').some((part) => part === '..' || part === '');
}

function walkFiles(root, acc = [], relDir = '') {
  const dir = relDir ? path.join(root, relDir) : root;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return acc;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const rel = relDir ? path.join(relDir, entry.name) : entry.name;
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      walkFiles(root, acc, rel);
    } else if (entry.isFile()) {
      acc.push(rel.replace(/\\/g, '/'));
    }
  }
  return acc;
}

export function listRepositoryFiles(root, { trackedOnly = true } = {}) {
  const absRoot = path.resolve(root);
  if (trackedOnly && fs.existsSync(path.join(absRoot, '.git'))) {
    try {
      const output = execFileSync('git', ['-C', absRoot, 'ls-files', '-z'], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return output
        .split('\0')
        .filter(Boolean)
        .map((item) => item.replace(/\\/g, '/'))
        .filter(isSafeRelativePath)
        .sort();
    } catch (_) {
      // Fallback ke filesystem jika git tidak tersedia.
    }
  }
  return walkFiles(absRoot).sort();
}

function shouldScanContent(relativePath) {
  if (SKIP_FILE_RE.test(path.posix.basename(relativePath))) return false;
  if (isSensitiveFileName(relativePath)) return false;
  return TEXT_EXT_RE.test(relativePath);
}

export function scanRepository(root, { trackedOnly = true } = {}) {
  const absRoot = path.resolve(root);
  const files = listRepositoryFiles(absRoot, { trackedOnly });
  const findings = [];
  let scanned = 0;

  for (const relativePath of files) {
    const base = path.posix.basename(relativePath);
    if (SKIP_FILE_RE.test(base)) continue;
    const fullPath = path.resolve(absRoot, relativePath);
    const relCheck = path.relative(absRoot, fullPath);
    if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) continue;

    if (isSensitiveFileName(relativePath)) {
      findings.push({ file: relativePath, line: 0, rule: 'tracked_sensitive_file' });
      continue;
    }
    if (!shouldScanContent(relativePath)) continue;

    let stat;
    try {
      stat = fs.lstatSync(fullPath);
    } catch (_) {
      continue;
    }
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_SCAN_BYTES) continue;

    let buffer;
    try {
      buffer = fs.readFileSync(fullPath);
    } catch (_) {
      continue;
    }
    if (buffer.includes(0)) continue;
    scanned += 1;
    findings.push(...scanTextContent(buffer.toString('utf8'), relativePath));
  }

  return { root: absRoot, scanned, findings };
}

function parseArgs(argv) {
  const args = { roots: [], json: false, trackedOnly: true };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--root' && argv[i + 1]) {
      args.roots.push(argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--root=')) {
      args.roots.push(token.slice('--root='.length));
    } else if (token === '--json') {
      args.json = true;
    } else if (token === '--include-untracked') {
      args.trackedOnly = false;
    } else if (token === '--help' || token === '-h') {
      console.log('Usage: node scripts/check-secret-patterns.js [--root <repo>]... [--json] [--include-untracked]');
      process.exit(0);
    } else {
      throw new Error(`Argumen tidak dikenal: ${token}`);
    }
  }
  if (!args.roots.length) args.roots.push('.');
  return args;
}

export function auditSecretPatterns({ roots = ['.'], trackedOnly = true } = {}) {
  const results = [];
  for (const root of roots) {
    const absRoot = path.resolve(root);
    const repo = path.basename(absRoot);
    if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
      throw new Error(`Root tidak ditemukan: ${root}`);
    }
    const result = scanRepository(absRoot, { trackedOnly });
    results.push({
      repo,
      root: absRoot,
      scanned: result.scanned,
      findings: result.findings.map((item) => ({ ...item, repo })),
    });
  }
  const findings = results.flatMap((r) => r.findings);
  return { results, findings, ok: findings.length === 0 };
}

export function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(`[SECRETS] FAIL: ${err.message}`);
    process.exitCode = 1;
    return null;
  }

  let result;
  try {
    result = auditSecretPatterns({ roots: args.roots, trackedOnly: args.trackedOnly });
  } catch (err) {
    console.error(`[SECRETS] FAIL: ${err.message}`);
    process.exitCode = 1;
    return null;
  }

  if (args.json) {
    console.log(JSON.stringify({
      scanned_files: result.results.reduce((sum, r) => sum + r.scanned, 0),
      repositories: result.results.map((r) => ({ repo: r.repo, scanned: r.scanned, findings: r.findings.length })),
      findings: result.findings,
      ok: result.ok,
    }, null, 2));
  } else {
    for (const finding of result.findings) {
      const location = finding.line > 0 ? `${finding.file}:${finding.line}` : finding.file;
      console.log(`[FAIL] ${finding.repo}/${location} ${finding.rule}`);
    }
    const scanned = result.results.reduce((sum, r) => sum + r.scanned, 0);
    console.log(`[SECRETS] repos=${result.results.length} scanned=${scanned} findings=${result.findings.length}`);
  }

  if (!result.ok) process.exitCode = 1;
  return result;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main();
}
