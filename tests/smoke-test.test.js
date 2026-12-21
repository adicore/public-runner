import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SENSITIVE_PROBE_PATHS,
  buildTargetsFromEnv,
  normalizeBaseUrl,
  runSmoke,
  runTargetSmoke,
  validateCorsHeaders,
  validateSecurityHeaders,
} from '../scripts/smoke-test.js';

const GOOD_SECURITY_HEADERS = {
  'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
};

function makeResponse(status, headers = {}, body = '') {
  return new Response(body, { status, headers });
}

test('normalizeBaseUrl rejects credentials and non-http protocols', () => {
  assert.equal(normalizeBaseUrl('https://example.com/'), 'https://example.com');
  assert.equal(normalizeBaseUrl('https://example.com/base?x=1#y'), 'https://example.com/base');
  assert.throws(() => normalizeBaseUrl('https://user:pass@example.com'), /kredensial/);
  assert.throws(() => normalizeBaseUrl('ftp://example.com'), /http/);
  assert.throws(() => normalizeBaseUrl('not a url'), /tidak valid/);
  assert.equal(normalizeBaseUrl(''), '');
});

test('buildTargetsFromEnv builds targets from env without leaking secrets', () => {
  const targets = buildTargetsFromEnv({
    SMOKE_PUSAT_URL: 'https://pusat.example/',
    SMOKE_PUSAT_ALLOWED_ORIGIN: 'https://register.example',
    SMOKE_TRAVEGO_URL: 'https://travego.example/',
  });
  assert.equal(targets.length, 2);
  assert.equal(targets[0].name, 'pusat');
  assert.equal(targets[0].baseUrl, 'https://pusat.example');
  assert.equal(targets[0].profile, 'pusat');
  assert.equal(targets[1].name, 'travego');
  assert.equal(buildTargetsFromEnv({}).length, 0);

  const jsonTargets = buildTargetsFromEnv({
    SMOKE_TARGETS_JSON: JSON.stringify([{ name: 'custom', baseUrl: 'https://x.example/', profile: 'pusat' }]),
  });
  assert.equal(jsonTargets.length, 1);
  assert.equal(jsonTargets[0].name, 'custom');
  assert.throws(() => buildTargetsFromEnv({ SMOKE_TARGETS_JSON: 'not-json' }), /JSON/);
});

test('header validators detect missing security headers and bad CORS', () => {
  assert.deepEqual(validateSecurityHeaders(new Headers(GOOD_SECURITY_HEADERS)), []);
  const missing = validateSecurityHeaders(new Headers({}));
  assert.equal(missing.includes('Content-Security-Policy'), true);
  assert.equal(missing.includes('X-Content-Type-Options'), true);

  assert.equal(validateCorsHeaders(new Headers({ 'access-control-allow-origin': '*' })).length > 0, true);
  assert.equal(validateCorsHeaders(new Headers({ 'access-control-allow-origin': 'https://smoke-rogue.invalid' })).length > 0, true);
  assert.equal(validateCorsHeaders(new Headers({}), 'https://register.example').length > 0, true);
  assert.equal(validateCorsHeaders(new Headers({ 'access-control-allow-origin': 'https://register.example' }), 'https://register.example').length, 0);
  assert.equal(validateCorsHeaders(new Headers({}), '').length, 0);
});

test('runTargetSmoke passes against a healthy pusat target', async () => {
  const target = {
    name: 'pusat',
    baseUrl: 'https://pusat.example',
    profile: 'pusat',
    allowedOrigin: 'https://register.example',
  };
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const parsed = new URL(url);
    const origin = options.headers?.Origin || '';
    calls.push({ path: parsed.pathname, origin });
    if (parsed.pathname === '/') {
      return makeResponse(200, { 'content-type': 'text/html; charset=utf-8', ...GOOD_SECURITY_HEADERS }, '<!doctype html><html>ok</html>');
    }
    if (parsed.pathname === '/v1/health') {
      const cors = origin === 'https://register.example'
        ? { 'access-control-allow-origin': origin }
        : {};
      return makeResponse(200, { 'content-type': 'application/json', ...GOOD_SECURITY_HEADERS, ...cors }, '{"status":"ok"}');
    }
    if (parsed.pathname === '/api/admin/get-clients') {
      return makeResponse(401, { 'content-type': 'application/json' }, '{"success":false,"error":"Unauthorized"}');
    }
    if (SENSITIVE_PROBE_PATHS.includes(parsed.pathname)) {
      return makeResponse(404, { 'content-type': 'text/plain' }, 'Not Found');
    }
    return makeResponse(404, {}, '');
  };

  const checks = await runTargetSmoke(target, { fetchImpl });
  assert.equal(checks.some((c) => !c.ok), false, JSON.stringify(checks.filter((c) => !c.ok)));
  assert.equal(checks.some((c) => c.name === 'CORS origin asing ditolak' && c.ok), true);
  assert.equal(checks.some((c) => c.name === 'CORS origin allowlist' && c.ok), true);
  assert.equal(calls.filter((c) => c.origin === 'https://smoke-rogue.invalid').length >= 1, true);
});

test('runTargetSmoke fails when sensitive file is exposed or headers are missing', async () => {
  const target = { name: 'travego', baseUrl: 'https://travego.example', profile: 'travego' };
  const fetchImpl = async (url) => {
    const parsed = new URL(url);
    if (parsed.pathname === '/') {
      return makeResponse(200, { 'content-type': 'text/html' }, '<html>ok</html>');
    }
    if (SENSITIVE_PROBE_PATHS.includes(parsed.pathname)) {
      return makeResponse(parsed.pathname === '/.dev.vars' ? 200 : 404, { 'content-type': 'text/plain' }, 'SECRET_SHOULD_NOT_BE_LOGGED');
    }
    return makeResponse(404, {}, '');
  };
  const checks = await runTargetSmoke(target, { fetchImpl });
  const failed = checks.filter((c) => !c.ok);
  assert.equal(failed.some((c) => c.name === 'sensitive /.dev.vars'), true);
  assert.equal(failed.some((c) => c.name === 'route / security headers'), true);
  assert.equal(failed.some((c) => c.detail.includes('SECRET_SHOULD_NOT_BE_LOGGED')), false);
});

test('runSmoke aggregates targets', async () => {
  const result = await runSmoke([], {});
  assert.equal(result.ok, true);
  assert.equal(result.checks.length, 0);
});
