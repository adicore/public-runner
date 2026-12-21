// scripts/smoke-test.js
// Smoke test pasca-deploy (read-only, tanpa credential):
// - status HTTP rute utama
// - security headers wajib (CSP, nosniff, Referrer-Policy, anti-framing)
// - CORS tidak memantulkan origin asing / tidak wildcard
// - file sensitif (.dev.vars, wrangler.toml, *.md, graphify-out) harus 403/404
// Output hanya berisi status/header name; tidak pernah mencetak body atau token.
import { pathToFileURL } from 'node:url';

export const SENSITIVE_PROBE_PATHS = [
  '/.dev.vars',
  '/.env',
  '/wrangler.toml',
  '/AGENTS.md',
  '/README.md',
  '/graphify-out/graph.json',
];

export const DEFAULT_PROFILES = {
  pusat: {
    routes: [
      { path: '/', expectStatus: [200], expectContentType: 'html' },
      { path: '/v1/health', expectStatus: [200], expectContentType: 'json' },
      { path: '/api/admin/get-clients', expectStatus: [401, 403], authFailClosed: true },
    ],
  },
  travego: {
    routes: [
      { path: '/', expectStatus: [200], expectContentType: 'html' },
    ],
  },
};

const ROGUE_ORIGIN = 'https://smoke-rogue.invalid';

export function normalizeBaseUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  let url;
  try {
    url = new URL(value);
  } catch (_) {
    throw new Error('URL target tidak valid.');
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error('URL target harus http/https.');
  if (url.username || url.password) throw new Error('URL target tidak boleh mengandung kredensial.');
  url.hash = '';
  url.search = '';
  return url.toString().replace(/\/+$/, '');
}

function readAccessPair(clientIdRaw, clientSecretRaw) {
  const clientId = String(clientIdRaw || '').trim();
  const clientSecret = String(clientSecretRaw || '').trim();
  if (!clientId && !clientSecret) return null;
  if (!clientId || !clientSecret) {
    throw new Error('Access client ID dan client secret harus diisi berpasangan.');
  }
  return { accessClientId: clientId, accessClientSecret: clientSecret };
}

export function buildTargetsFromEnv(env = process.env) {
  const targets = [];

  if (env.SMOKE_TARGETS_JSON && env.SMOKE_TARGETS_JSON.trim()) {
    let parsed;
    try {
      parsed = JSON.parse(env.SMOKE_TARGETS_JSON);
    } catch (_) {
      throw new Error('SMOKE_TARGETS_JSON bukan JSON yang valid.');
    }
    if (!Array.isArray(parsed)) throw new Error('SMOKE_TARGETS_JSON harus berupa array.');
    for (const item of parsed) {
      const baseUrl = normalizeBaseUrl(item?.baseUrl || item?.url);
      if (!baseUrl) continue;
      const profile = item.profile === 'pusat' || item.profile === 'travego' ? item.profile : 'travego';
      const access = readAccessPair(item.accessClientId, item.accessClientSecret);
      targets.push({
        name: String(item.name || profile).trim().slice(0, 40),
        baseUrl,
        profile,
        allowedOrigin: item.allowedOrigin ? String(item.allowedOrigin).trim() : '',
        routes: Array.isArray(item.routes) ? item.routes : undefined,
        ...(access || {}),
      });
    }
    return targets;
  }

  const pusatUrl = normalizeBaseUrl(env.SMOKE_PUSAT_URL || env.PUSAT_API_URL || '');
  if (pusatUrl) {
    const access = readAccessPair(
      env.SMOKE_PUSAT_ACCESS_CLIENT_ID || env.CF_ACCESS_CLIENT_ID,
      env.SMOKE_PUSAT_ACCESS_CLIENT_SECRET || env.CF_ACCESS_CLIENT_SECRET
    );
    targets.push({
      name: 'pusat',
      baseUrl: pusatUrl,
      profile: 'pusat',
      allowedOrigin: String(env.SMOKE_PUSAT_ALLOWED_ORIGIN || '').trim(),
      ...(access || {}),
    });
  }

  const travegoUrl = normalizeBaseUrl(env.SMOKE_TRAVEGO_URL || '');
  if (travegoUrl) {
    targets.push({
      name: 'travego',
      baseUrl: travegoUrl,
      profile: 'travego',
      allowedOrigin: String(env.SMOKE_TRAVEGO_ALLOWED_ORIGIN || '').trim(),
    });
  }

  const extraUrl = normalizeBaseUrl(env.SMOKE_EXTRA_TARGET_URL || '');
  if (extraUrl) {
    const profile = env.SMOKE_EXTRA_TARGET_PROFILE === 'pusat' ? 'pusat' : 'travego';
    targets.push({
      name: String(env.SMOKE_EXTRA_TARGET_NAME || 'extra').trim().slice(0, 40) || 'extra',
      baseUrl: extraUrl,
      profile,
      allowedOrigin: String(env.SMOKE_EXTRA_TARGET_ALLOWED_ORIGIN || '').trim(),
    });
  }

  return targets;
}

export function validateSecurityHeaders(headers) {
  const missing = [];
  const get = (name) => String(headers.get(name) || '').trim();
  if (!get('content-security-policy')) missing.push('Content-Security-Policy');
  if (get('x-content-type-options').toLowerCase() !== 'nosniff') missing.push('X-Content-Type-Options');
  if (!get('referrer-policy')) missing.push('Referrer-Policy');
  const csp = get('content-security-policy').toLowerCase();
  if (!get('x-frame-options') && !csp.includes('frame-ancestors')) missing.push('X-Frame-Options/CSP frame-ancestors');
  return missing;
}

export function validateCorsHeaders(headers, allowedOrigin = '') {
  const acao = String(headers.get('access-control-allow-origin') || '').trim();
  const problems = [];
  if (acao === '*') problems.push('Access-Control-Allow-Origin wildcard');
  if (acao && acao.toLowerCase() === ROGUE_ORIGIN) problems.push('origin asing dipantulkan');
  if (allowedOrigin) {
    const normalized = String(allowedOrigin).replace(/\/+$/, '').toLowerCase();
    if (!acao || acao.replace(/\/+$/, '').toLowerCase() !== normalized) {
      problems.push('origin allowlist tidak dikembalikan');
    }
  }
  return problems;
}

function contentTypeMatches(headers, expected) {
  const ct = String(headers.get('content-type') || '').toLowerCase();
  if (expected === 'html') return ct.includes('text/html');
  if (expected === 'json') return ct.includes('application/json');
  return true;
}

export function isCloudflareAccessRedirect(res) {
  if (!res || res.status < 300 || res.status >= 400) return false;
  const location = String(res.headers?.get?.('location') || '').trim();
  if (!location) return false;
  try {
    const parsed = new URL(location, 'https://smoke.invalid');
    return (
      parsed.hostname.toLowerCase().endsWith('.cloudflareaccess.com') ||
      parsed.pathname.toLowerCase().includes('/cdn-cgi/access/login')
    );
  } catch (_) {
    return /cloudflareaccess\.com|\/cdn-cgi\/access\/login/i.test(location);
  }
}

function buildAccessHeaders(target) {
  const clientId = String(target?.accessClientId || '').trim();
  const clientSecret = String(target?.accessClientSecret || '').trim();
  if (!clientId || !clientSecret) return {};
  return {
    'CF-Access-Client-Id': clientId,
    'CF-Access-Client-Secret': clientSecret,
  };
}

function accessRedirectDetail(res, hasAccessToken) {
  const hint = hasAccessToken
    ? 'service token ditolak atau tidak diizinkan policy Access'
    : 'konfigurasikan SMOKE_PUSAT_ACCESS_CLIENT_ID/SECRET (CF_ACCESS_CLIENT_ID/SECRET)';
  return `status=${res.status} redirect ke Cloudflare Access (${hint})`;
}

export async function runTargetSmoke(target, { fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const profile = DEFAULT_PROFILES[target.profile] || DEFAULT_PROFILES.travego;
  const routes = Array.isArray(target.routes) && target.routes.length ? target.routes : profile.routes;
  const checks = [];
  const push = (name, ok, detail = '') => checks.push({ target: target.name, name, ok: Boolean(ok), detail });
  const accessHeaders = buildAccessHeaders(target);
  const hasAccessToken = Object.keys(accessHeaders).length > 0;

  const request = async (pathName, options = {}) => {
    const headers = { 'User-Agent': 'dashboard-system-smoke/1.0', ...accessHeaders, ...(options.headers || {}) };
    const res = await fetchImpl(`${target.baseUrl}${pathName}`, {
      method: options.method || 'GET',
      headers,
      redirect: options.redirect || 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res;
  };

  for (const route of routes) {
    const routePath = String(route.path || '/');
    try {
      const res = await request(routePath);
      if (isCloudflareAccessRedirect(res)) {
        if (route.authFailClosed) {
          push(`route ${routePath} status`, true, `status=${res.status} (dilindungi Cloudflare Access)`);
        } else {
          push(`route ${routePath} status`, false, accessRedirectDetail(res, hasAccessToken));
        }
        try { await res.body?.cancel?.(); } catch (_) {}
        continue;
      }
      const expected = Array.isArray(route.expectStatus) && route.expectStatus.length ? route.expectStatus : [200];
      const statusOk = expected.includes(res.status);
      push(`route ${routePath} status`, statusOk, `status=${res.status}`);
      if (route.expectContentType) {
        push(`route ${routePath} content-type`, contentTypeMatches(res.headers, route.expectContentType), `expect=${route.expectContentType}`);
      }
      if (!route.authFailClosed) {
        const missing = validateSecurityHeaders(res.headers);
        push(`route ${routePath} security headers`, missing.length === 0, missing.length ? `missing=${missing.join(',')}` : 'ok');
      }
      if (route.expectContentType === 'json' || route.expectContentType === 'html') {
        // Baca body seperlunya hanya untuk memastikan respons benar-benar bisa dikonsumsi.
        const text = await res.text();
        if (route.expectContentType === 'json') {
          let jsonOk = false;
          try {
            JSON.parse(text);
            jsonOk = true;
          } catch (_) {
            jsonOk = false;
          }
          push(`route ${routePath} body JSON valid`, jsonOk, jsonOk ? 'ok' : 'invalid JSON');
        } else {
          push(`route ${routePath} body HTML`, text.length > 0 && /<html|<!doctype/i.test(text), text.length > 0 ? 'ok' : 'empty');
        }
      } else {
        try { await res.body?.cancel?.(); } catch (_) {}
      }
    } catch (err) {
      push(`route ${routePath} request`, false, `error=${err?.name || 'FetchError'}`);
    }
  }

  // CORS: origin asing tidak boleh dipantulkan / wildcard.
  const corsRoute = target.profile === 'pusat' ? '/v1/health' : '/';
  try {
    const res = await request(corsRoute, { headers: { Origin: ROGUE_ORIGIN } });
    if (isCloudflareAccessRedirect(res)) {
      push('CORS origin asing ditolak', false, accessRedirectDetail(res, hasAccessToken));
    } else {
      const problems = validateCorsHeaders(res.headers, '');
      push('CORS origin asing ditolak', problems.length === 0, problems.length ? problems.join('; ') : 'ok');
    }
    try { await res.body?.cancel?.(); } catch (_) {}
  } catch (err) {
    push('CORS origin asing ditolak', false, `error=${err?.name || 'FetchError'}`);
  }

  if (target.allowedOrigin) {
    try {
      const res = await request(corsRoute, { headers: { Origin: target.allowedOrigin } });
      if (isCloudflareAccessRedirect(res)) {
        push('CORS origin allowlist', false, accessRedirectDetail(res, hasAccessToken));
      } else {
        const problems = validateCorsHeaders(res.headers, target.allowedOrigin);
        push('CORS origin allowlist', problems.length === 0, problems.length ? problems.join('; ') : 'ok');
      }
      try { await res.body?.cancel?.(); } catch (_) {}
    } catch (err) {
      push('CORS origin allowlist', false, `error=${err?.name || 'FetchError'}`);
    }
  }

  for (const probePath of SENSITIVE_PROBE_PATHS) {
    try {
      const res = await request(probePath, { redirect: 'manual' });
      const accessRedirect = isCloudflareAccessRedirect(res);
      const blocked = res.status === 403 || res.status === 404 || accessRedirect;
      push(`sensitive ${probePath}`, blocked, `status=${res.status}${accessRedirect ? ' (Cloudflare Access)' : ''}`);
      try { await res.body?.cancel?.(); } catch (_) {}
    } catch (err) {
      push(`sensitive ${probePath}`, false, `error=${err?.name || 'FetchError'}`);
    }
  }

  return checks;
}

export async function runSmoke(targets, options = {}) {
  const all = [];
  for (const target of targets) {
    const checks = await runTargetSmoke(target, options);
    all.push(...checks);
  }
  return {
    targets: targets.map((t) => ({ name: t.name, baseUrl: t.baseUrl, profile: t.profile })),
    checks: all,
    failures: all.filter((c) => !c.ok),
    ok: all.every((c) => c.ok),
  };
}

function parseArgs(argv) {
  const args = { dryRun: false, json: false, timeoutMs: 15000 };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--dry-run') args.dryRun = true;
    else if (token === '--json') args.json = true;
    else if (token === '--timeout-ms' && argv[i + 1]) {
      args.timeoutMs = Math.max(1000, Number(argv[i + 1]) || 15000);
      i += 1;
    } else if (token === '--help' || token === '-h') {
      console.log('Usage: node scripts/smoke-test.js [--dry-run] [--json] [--timeout-ms <ms>]');
      process.exit(0);
    } else {
      throw new Error(`Argumen tidak dikenal: ${token}`);
    }
  }
  return args;
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const args = parseArgs(argv);
  let targets;
  try {
    targets = buildTargetsFromEnv(env);
  } catch (err) {
    console.error(`[SMOKE] FAIL konfigurasi: ${err.message}`);
    process.exitCode = 1;
    return null;
  }

  if (!targets.length) {
    console.log('[SMOKE] SKIP: tidak ada target URL yang dikonfigurasi (SMOKE_PUSAT_URL / PUSAT_API_URL / SMOKE_TRAVEGO_URL).');
    return { targets: [], checks: [], failures: [], ok: true };
  }

  if (args.dryRun) {
    const plan = targets.map((t) => ({
      name: t.name,
      baseUrl: t.baseUrl,
      profile: t.profile,
      routes: (t.routes || DEFAULT_PROFILES[t.profile]?.routes || []).map((r) => r.path),
      sensitive_probes: SENSITIVE_PROBE_PATHS.length,
    }));
    console.log(JSON.stringify({ dry_run: true, targets: plan }, null, 2));
    return { dryRun: true, targets: plan, checks: [], failures: [], ok: true };
  }

  const result = await runSmoke(targets, { timeoutMs: args.timeoutMs });
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const check of result.checks) {
      if (!check.ok) {
        console.log(`[FAIL] ${check.target} | ${check.name} | ${check.detail}`);
      }
    }
    console.log(`[SMOKE] targets=${result.targets.length} checks=${result.checks.length} failures=${result.failures.length}`);
  }
  if (!result.ok) process.exitCode = 1;
  return result;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  await main();
}
