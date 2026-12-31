import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanWorkflowContent } from '../scripts/check-actions-pinning.js';
import { scanTextContent } from '../scripts/check-secret-patterns.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW_PATH = path.join(ROOT_DIR, '.github', 'workflows', 'reusable-gdrive-sync.yml');
const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');

test('reusable-gdrive-sync keeps existing dispatch contract and adds 6-hour cron', () => {
  assert.match(workflow, /^name: Sync Any Repo to Google Drive$/m);
  assert.match(workflow, /repository_dispatch:\s*\n\s+types:\s*\[sync-repo-to-gdrive\]/);
  assert.match(workflow, /workflow_dispatch:\s*\n\s+inputs:\s*\n\s+repo_name:/);
  assert.match(workflow, /schedule:\s*\n(?:\s+#.*\n)*\s+- cron:\s*'17 \*\/6 \* \* \*'/);
});

test('scheduled GDrive sync targets only the four non-deploy repos', () => {
  const match = workflow.match(/MATRIX='(\{"repo":\[[^']+\]\})'/);
  assert.ok(match, 'scheduled matrix literal must exist');
  assert.deepEqual(JSON.parse(match[1]), {
    repo: ['dashboard-assets', 'Travel-Meta', 'register', 'update']
  });
});

test('GDrive sync matrix uses per-repo concurrency and allowlisted repositories', () => {
  assert.match(workflow, /matrix:\s*\$\{\{\s*fromJSON\(needs\.prepare\.outputs\.matrix\)\s*\}\}/);
  assert.match(workflow, /concurrency:\s*\n\s+group:\s*gdrive-sync-\$\{\{\s*matrix\.repo\s*\}\}/);
  assert.equal(/^concurrency:/m.test(workflow), false, 'workflow-level concurrency would cancel matrix jobs');
  const allowlist = workflow.match(/case "\$REPO" in\s*\n\s*([^)\n]+)\)/);
  assert.ok(allowlist, 'repository allowlist case must exist');
  assert.deepEqual(
    allowlist[1].split('|').map((item) => item.trim()).sort(),
    ['dashboard-assets', 'dashboard-pusat', 'dashboard_travego', 'public-runner', 'register', 'Travel-Meta', 'update'].sort()
  );
});

test('GDrive sync workflow is pinned, secret-safe, and uses least-privilege permissions', () => {
  assert.deepEqual(scanWorkflowContent(workflow, 'reusable-gdrive-sync.yml'), []);
  assert.deepEqual(scanTextContent(workflow, 'reusable-gdrive-sync.yml'), []);
  assert.match(workflow, /^permissions:\s*\n\s+contents:\s*read$/m);
  assert.match(workflow, /token:\s*\$\{\{\s*secrets\.SYNC_PAT\s*\}\}/);
  assert.match(workflow, /RCLONE_CONFIG_GDRIVE_TOKEN:\s*\$\{\{\s*secrets\.GDRIVE_TOKEN_JSON\s*\}\}/);
});
