// scripts/verify-api-contract.js
// Verifikasi kontrak statis lintas repo:
// 1. Endpoint pusat yang dipanggil dari dashboard_travego harus terdaftar di dispatch dashboard-pusat.
// 2. Endpoint mutasi lintas repo wajib punya pemeriksaan auth di server.
// 3. Header keamanan wajib tersedia di kedua Worker dan CORS pusat tidak wildcard.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'graphify-out', 'archive']);

function walkFiles(dir, predicate, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, acc);
    } else if (entry.isFile() && predicate(full)) {
      acc.push(full);
    }
  }
  return acc;
}

function lineOfIndex(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

export function extractTravegoCentralEndpoints(travegoRoot) {
  const srcDir = path.join(travegoRoot, 'src');
  const files = walkFiles(srcDir, (f) => /\.(js|mjs)$/i.test(f));
  const found = new Map();
  const pattern = /\$\{([^}]+)\}\/((?:v1|api)\/[A-Za-z0-9_.\-/]+)/g;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const expr = match[1];
      const route = '/' + match[2].replace(/\/{2,}/g, '/');
      if (!/central|pusat/i.test(expr) && !route.startsWith('/v1/')) continue;
      const rel = path.relative(travegoRoot, file).replace(/\\/g, '/');
      const after = content.slice(match.index, match.index + 500);
      const methodMatch = after.match(/method:\s*['"](GET|POST|PUT|PATCH|DELETE)['"]/i);
      const defaultMethod = route === '/api/sync-client-owner-email' ? 'POST' : 'GET';
      const method = methodMatch ? methodMatch[1].toUpperCase() : defaultMethod;
      const key = `${route}|${method}`;
      if (!found.has(key)) {
        found.set(key, { route, method, source: `${rel}:${lineOfIndex(content, match.index)}` });
      }
    }
  }

  return Array.from(found.values()).sort((a, b) => a.route.localeCompare(b.route) || a.method.localeCompare(b.method));
}

function routeOccurrences(indexContent, route) {
  const results = [];
  const needles = route.endsWith('/')
    ? [`startsWith('${route}')`, `startsWith("${route}")`]
    : [`'${route}'`, `"${route}"`];
  for (const needle of needles) {
    let from = 0;
    while (true) {
      const pos = indexContent.indexOf(needle, from);
      if (pos === -1) break;
      results.push(pos);
      from = pos + needle.length;
    }
  }
  return results;
}

export function pusatRouteSupports(indexContent, route, method) {
  for (const pos of routeOccurrences(indexContent, route)) {
    const lineStart = indexContent.lastIndexOf('\n', pos);
    const lineEnd = indexContent.indexOf('\n', pos);
    const start = lineStart === -1 ? 0 : lineStart + 1;
    const end = lineEnd === -1 ? indexContent.length : lineEnd;
    let window = indexContent.slice(start, end);
    if (!/request\.method/.test(window) && end < indexContent.length) {
      const nextEnd = indexContent.indexOf('\n', end + 1);
      window += '\n' + indexContent.slice(end + 1, nextEnd === -1 ? indexContent.length : nextEnd);
    }
    const methods = new Set();
    for (const m of window.matchAll(/request\.method\s*===\s*['"]([A-Z]+)['"]/g)) {
      methods.add(m[1]);
    }
    if (methods.has(method)) return true;
  }
  return false;
}

export function verifyApiContract({ travegoRoot, pusatRoot }) {
  const checks = [];
  const addCheck = (name, ok, detail = '') => {
    checks.push({ name, ok: Boolean(ok), detail });
  };

  const pusatIndexPath = path.join(pusatRoot, 'worker', 'index.js');
  const pusatIndex = fs.existsSync(pusatIndexPath) ? fs.readFileSync(pusatIndexPath, 'utf8') : '';
  addCheck('pusat index tersedia', Boolean(pusatIndex), 'worker/index.js');

  const endpoints = extractTravegoCentralEndpoints(travegoRoot);
  addCheck('endpoint pusat dari travego terdeteksi', endpoints.length > 0, `${endpoints.length} endpoint`);

  for (const endpoint of endpoints) {
    const supported = pusatRouteSupports(pusatIndex, endpoint.route, endpoint.method);
    addCheck(
      `route ${endpoint.method} ${endpoint.route} ada di pusat`,
      supported,
      `dipanggil dari ${endpoint.source}`
    );
  }

  // Pastikan endpoint mutasi lintas repo memverifikasi admin atau JWT klien di server.
  const clientsRoutesPath = path.join(pusatRoot, 'worker', 'routes', 'clients.js');
  const clientsRoutes = fs.existsSync(clientsRoutesPath) ? fs.readFileSync(clientsRoutesPath, 'utf8') : '';
  const syncHandlerIdx = clientsRoutes.indexOf('export async function handleSyncClientOwnerEmail');
  const syncHandlerBody = syncHandlerIdx >= 0 ? clientsRoutes.slice(syncHandlerIdx, syncHandlerIdx + 9000) : '';
  addCheck(
    'handler /api/sync-client-owner-email memeriksa admin/JWT di server',
    Boolean(syncHandlerIdx >= 0 && /verifyAdminRequest/.test(syncHandlerBody) && /verifyHs256Jwt/.test(syncHandlerBody)),
    'worker/routes/clients.js'
  );

  const pusatResponsePath = path.join(pusatRoot, 'worker', 'utils', 'response.js');
  const pusatResponse = fs.existsSync(pusatResponsePath) ? fs.readFileSync(pusatResponsePath, 'utf8') : '';
  for (const header of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']) {
    addCheck(`security header pusat: ${header}`, pusatResponse.includes(header), 'worker/utils/response.js');
  }

  const pusatProtectedBlock = pusatIndex.slice(pusatIndex.indexOf('function isProtectedAdminRoute'), pusatIndex.indexOf('function isProtectedClientCatalogRoute'));
  addCheck('route admin pusat dilindungi fail-closed', pusatProtectedBlock.includes('/api/admin/get-clients') && pusatProtectedBlock.includes('/api/internal/master-data'), 'isProtectedAdminRoute');

  const travegoSrc = path.join(travegoRoot, 'src');
  const travegoSecurityText = walkFiles(travegoSrc, (f) => /\.(js|mjs)$/i.test(f))
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n');
  for (const header of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy']) {
    addCheck(`security header travego: ${header}`, travegoSecurityText.includes(header), 'src/**');
  }

  const pusatWranglerPath = path.join(pusatRoot, 'wrangler.toml');
  const pusatWrangler = fs.existsSync(pusatWranglerPath) ? fs.readFileSync(pusatWranglerPath, 'utf8') : '';
  addCheck('ALLOWED_ORIGINS pusat terkonfigurasi', /^\s*ALLOWED_ORIGINS\s*=\s*"[^"]+"/m.test(pusatWrangler), 'wrangler.toml');
  addCheck('CORS pusat tidak wildcard', !/^\s*(?:ALLOWED_ORIGINS|CORS_ALLOWED_ORIGINS)\s*=\s*"\*"/m.test(pusatWrangler), 'wrangler.toml');

  return {
    endpoints,
    checks,
    failures: checks.filter((c) => !c.ok),
    ok: checks.every((c) => c.ok),
  };
}

function sanitizeCheckForPublicLog(check, endpoints) {
  if (check.name.startsWith('route ')) {
    const index = endpoints.findIndex((endpoint) => check.name.includes(` ${endpoint.route} `));
    return {
      ok: check.ok,
      label: `route pusat #${index >= 0 ? index + 1 : '?'} sesuai kontrak`,
      detail: check.ok ? '' : 'route/method tidak ditemukan di pusat',
    };
  }
  if (check.name.includes('sync-client-owner-email')) {
    return {
      ok: check.ok,
      label: 'handler sinkronisasi owner email memeriksa admin/JWT di server',
      detail: check.ok ? '' : 'pemeriksaan auth tidak ditemukan',
    };
  }
  return { ok: check.ok, label: check.name, detail: '' };
}

export function buildPublicSummary(result) {
  return {
    ok: result.ok,
    endpoints: result.endpoints.length,
    checks: result.checks.length,
    failures: result.failures.length,
    results: result.checks.map((check) => {
      const safe = sanitizeCheckForPublicLog(check, result.endpoints);
      return { ok: safe.ok, name: safe.label, detail: safe.detail };
    }),
  };
}

export function formatContractOutput(result, { verbose = false } = {}) {
  const lines = [];
  if (verbose) {
    for (const check of result.checks) {
      lines.push(`[${check.ok ? 'PASS' : 'FAIL'}] ${check.name}${check.detail ? ` | ${check.detail}` : ''}`);
    }
  } else {
    for (const check of result.checks) {
      const safe = sanitizeCheckForPublicLog(check, result.endpoints);
      lines.push(`[${safe.ok ? 'PASS' : 'FAIL'}] ${safe.label}${safe.detail ? ` | ${safe.detail}` : ''}`);
    }
  }
  lines.push(`[CONTRACT] endpoints=${result.endpoints.length} checks=${result.checks.length} failures=${result.failures.length}`);
  return lines;
}

function parseArgs(argv) {
  const args = { travego: '', pusat: '', json: false, verbose: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--travego' && argv[i + 1]) {
      args.travego = argv[i + 1];
      i += 1;
    } else if (token === '--pusat' && argv[i + 1]) {
      args.pusat = argv[i + 1];
      i += 1;
    } else if (token === '--json') {
      args.json = true;
    } else if (token === '--verbose') {
      args.verbose = true;
    } else if (token === '--help' || token === '-h') {
      console.log('Usage: node scripts/verify-api-contract.js --travego <dir> --pusat <dir> [--json] [--verbose]');
      process.exit(0);
    } else {
      throw new Error(`Argumen tidak dikenal: ${token}`);
    }
  }
  if (!args.travego || !args.pusat) {
    throw new Error('--travego dan --pusat wajib diisi.');
  }
  return args;
}

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const result = verifyApiContract({
    travegoRoot: path.resolve(args.travego),
    pusatRoot: path.resolve(args.pusat),
  });
  if (args.json) {
    console.log(JSON.stringify(args.verbose ? result : buildPublicSummary(result), null, 2));
  } else {
    for (const line of formatContractOutput(result, { verbose: args.verbose })) {
      console.log(line);
    }
  }
  if (!result.ok) process.exitCode = 1;
  return result;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main();
}
