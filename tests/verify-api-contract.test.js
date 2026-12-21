import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildPublicSummary,
  extractTravegoCentralEndpoints,
  formatContractOutput,
  pusatRouteSupports,
  verifyApiContract,
} from '../scripts/verify-api-contract.js';

function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-test-'));
  const travego = path.join(root, 'dashboard_travego');
  const pusat = path.join(root, 'dashboard-pusat');

  write(path.join(travego, 'src', 'api', 'settings.js'), `
export async function sync(env, pusatUrl) {
  const res = await fetch(\`\${pusatUrl}/api/sync-client-owner-email\`, { method: "POST" });
  return res;
}
`);
  write(path.join(travego, 'src', 'api', 'tools.js'), `
export async function read(centralBase) {
  await fetch(\`\${centralBase}/v1/templates\`, { headers: {} });
  await fetch(\`\${centralBase}/v1/templates/detail/\${encodeURIComponent("x")}\`);
  return true;
}
`);
  write(path.join(travego, 'src', 'api', 'headers.js'), `
export const H = {
  "Content-Security-Policy": "default-src 'self'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};
`);

  write(path.join(pusat, 'worker', 'index.js'), `
function isProtectedAdminRoute(pathname) {
  const adminExactRoutes = new Set(['/api/admin/get-clients', '/api/internal/master-data']);
  return adminExactRoutes.has(pathname);
}
function isProtectedClientCatalogRoute(pathname) {
  return pathname === '/v1/templates';
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/sync-client-owner-email' && request.method === 'POST') {
      response = await handleSyncClientOwnerEmail(request, env);
    } else if (url.pathname === '/v1/templates' && request.method === 'GET') {
      response = await list();
    } else if (url.pathname.startsWith('/v1/templates/detail/') && request.method === 'GET') {
      response = await detail();
    }
  }
};
`);
  write(path.join(pusat, 'worker', 'routes', 'clients.js'), `
export async function handleSyncClientOwnerEmail(request, env) {
  const adminCheck = await verifyAdminRequest(request, env, rawBody);
  const verified = await verifyHs256Jwt(token, secret);
  return { adminCheck, verified };
}
`);
  write(path.join(pusat, 'worker', 'utils', 'response.js'), `
export const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=()'
};
`);
  write(path.join(pusat, 'wrangler.toml'), `
[vars]
ALLOWED_ORIGINS = "https://register.myadmin.web.id"
`);
  return { root, travego, pusat };
}

test('extractTravegoCentralEndpoints finds cross-repo calls with methods', () => {
  const fixture = createFixture();
  try {
    const endpoints = extractTravegoCentralEndpoints(fixture.travego);
    const keys = endpoints.map((e) => `${e.method} ${e.route}`).sort();
    assert.deepEqual(keys, [
      'GET /v1/templates',
      'GET /v1/templates/detail/',
      'POST /api/sync-client-owner-email',
    ]);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('verifyApiContract passes on aligned fixture and fails when route/auth/wildcard breaks', () => {
  const fixture = createFixture();
  try {
    const ok = verifyApiContract({ travegoRoot: fixture.travego, pusatRoot: fixture.pusat });
    assert.equal(ok.ok, true, JSON.stringify(ok.failures));
    assert.equal(ok.endpoints.length, 3);

    // wildcard CORS harus ditolak
    write(path.join(fixture.pusat, 'wrangler.toml'), '[vars]\nALLOWED_ORIGINS = "*"\n');
    const wildcard = verifyApiContract({ travegoRoot: fixture.travego, pusatRoot: fixture.pusat });
    assert.equal(wildcard.ok, false);
    assert.equal(wildcard.failures.some((f) => f.name.includes('wildcard')), true);

    // route pusat dihapus -> kontrak gagal
    write(path.join(fixture.pusat, 'wrangler.toml'), '[vars]\nALLOWED_ORIGINS = "https://register.myadmin.web.id"\n');
    const index = fs.readFileSync(path.join(fixture.pusat, 'worker', 'index.js'), 'utf8');
    write(path.join(fixture.pusat, 'worker', 'index.js'), index.replace("/v1/templates' && request.method === 'GET'", "/v1/templates-old' && request.method === 'GET'"));
    const broken = verifyApiContract({ travegoRoot: fixture.travego, pusatRoot: fixture.pusat });
    assert.equal(broken.ok, false);
    assert.equal(broken.failures.some((f) => f.name.includes('/v1/templates')), true);

    // handler tanpa verifikasi auth -> gagal
    write(path.join(fixture.pusat, 'worker', 'routes', 'clients.js'), 'export async function handleSyncClientOwnerEmail() { return {}; }');
    const noAuth = verifyApiContract({ travegoRoot: fixture.travego, pusatRoot: fixture.pusat });
    assert.equal(noAuth.failures.some((f) => f.name.includes('sync-client-owner-email')), true);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('pusatRouteSupports checks prefix routes and required method', () => {
  const index = `
    if (url.pathname.startsWith('/v1/templates/detail/') && request.method === 'GET') {}
    if (url.pathname === '/api/sync-client-owner-email' && request.method === 'POST') {}
  `;
  assert.equal(pusatRouteSupports(index, '/v1/templates/detail/', 'GET'), true);
  assert.equal(pusatRouteSupports(index, '/v1/templates/detail/', 'POST'), false);
  assert.equal(pusatRouteSupports(index, '/api/sync-client-owner-email', 'POST'), true);
  assert.equal(pusatRouteSupports(index, '/api/not-found', 'GET'), false);
});

test('output default menyamarkan nama rute dan path repo privat, verbose menampilkan detail', () => {
  const fixture = createFixture();
  try {
    const result = verifyApiContract({ travegoRoot: fixture.travego, pusatRoot: fixture.pusat });
    const output = formatContractOutput(result).join('\n');
    assert.equal(output.includes('/v1/templates'), false);
    assert.equal(output.includes('sync-client-owner-email'), false);
    assert.equal(output.includes('src/api/'), false);
    assert.equal(output.includes('worker/'), false);
    assert.equal(output.includes('[CONTRACT] endpoints=3'), true);

    const summary = JSON.stringify(buildPublicSummary(result));
    assert.equal(summary.includes('/v1/templates'), false);
    assert.equal(summary.includes('sync-client-owner-email'), false);
    assert.equal(summary.includes('src/api/'), false);

    const verbose = formatContractOutput(result, { verbose: true }).join('\n');
    assert.equal(verbose.includes('/v1/templates'), true);
    assert.equal(verbose.includes('src/api/settings.js'), true);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
