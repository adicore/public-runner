# Graph Report - scan  (2026-12-21)

## Corpus Check
- 46 files · ~23,109 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 1215 nodes · 1437 edges · 46 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.62)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- check-secret-patterns.js
- env
- env
- env
- env
- env
- env
- env
- audit-usage.js
- env
- sync-graphify.js
- env
- env
- with
- sync-cloudflare-to-gdrive.js
- steps
- run_graphify.py
- nuke-client.yml
- env
- env
- env
- smoke-test.js
- with
- steps
- steps
- with
- backup-d1-data.js
- env
- backup-repos.js
- env
- env
- updates
- onboarding-deploy.yml
- security.md — Standar Keamanan
- audit-repos
- client_payload
- persist_mode
- with
- engineering.md — Standar Rekayasa & Kualitas
- central-security-audit.yml
- env
- steps
- with
- steps
- Central Security Audit via `public-runner`
- repos

## God Nodes (most connected - your core abstractions)
1. `env` - 21 edges
2. `env` - 18 edges
3. `env` - 18 edges
4. `main()` - 15 edges
5. `env` - 14 edges
6. `env` - 13 edges
7. `env` - 13 edges
8. `runBackup()` - 13 edges
9. `SafeSyncError` - 13 edges
10. `env` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Pipeline Graphify lokal (script & workflow)` --references--> `emit_summary()`  [INFERRED]
  AGENTS.md → scripts/run_graphify.py
- `Pipeline Graphify lokal (script & workflow)` --references--> `logSanitizedCliSummary()`  [INFERRED]
  AGENTS.md → scripts/sync-graphify.js

## Import Cycles
- None detected.

## Communities (46 total, 0 thin omitted)

### Community 0 - "check-secret-patterns.js"
Cohesion: 0.08
Nodes (41): auditRoots(), baselineMatches(), collectWorkflowFiles(), isPinnedAction(), loadBaseline(), main(), MIN_NODE_MAJOR, parseArgs() (+33 more)

### Community 1 - "env"
Cohesion: 0.04
Nodes (47): concurrency, cancel-in-progress, group, CURRENT_REPO_NAME, EVENT_NAME, GH_OWNER, GITHUB_TOKEN, GRAPHIFY_TARGET_DIR (+39 more)

### Community 2 - "env"
Cohesion: 0.04
Nodes (44): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_PUBLIC_REPO (+36 more)

### Community 3 - "env"
Cohesion: 0.04
Nodes (44): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, CF_GLOBAL_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GITHUB_RUN_ID (+36 more)

### Community 4 - "env"
Cohesion: 0.05
Nodes (42): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+34 more)

### Community 5 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 6 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 7 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 8 - "audit-usage.js"
Cohesion: 0.05
Nodes (38): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+30 more)

### Community 9 - "env"
Cohesion: 0.05
Nodes (40): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+32 more)

### Community 10 - "sync-graphify.js"
Cohesion: 0.09
Nodes (37): AGENTS.md - public-runner (GitHub Actions Hub), Alur utama, Aturan untuk agen, Aturan wajib saat tugas fitur/keamanan, Dokumen standar wajib, graphify (Graphify Cloud MCP), Graphify local output, Pemetaan tugas -> dokumen (+29 more)

### Community 11 - "env"
Cohesion: 0.05
Nodes (39): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, MASS_UPDATE_PASSWORD (+31 more)

### Community 12 - "env"
Cohesion: 0.05
Nodes (38): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, MASS_UPDATE_PASSWORD, PUSAT_DIR, PUSAT_WORKER_URL (+30 more)

### Community 13 - "with"
Cohesion: 0.05
Nodes (36): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+28 more)

### Community 14 - "sync-cloudflare-to-gdrive.js"
Cohesion: 0.07
Nodes (34): RFC-4180, concurrency, cancel-in-progress, group, jobs, sync-schema, name, on (+26 more)

### Community 15 - "steps"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, CI, WRANGLER_SEND_METRICS, jobs, supply-chain-audit, name (+27 more)

### Community 16 - "run_graphify.py"
Cohesion: 0.13
Nodes (19): build_attempts(), build_safe_scan_dir(), capture_help_text(), detect_flag(), detect_graphify_version(), detect_subcommands(), emit_summary(), find_cli_prefix() (+11 more)

### Community 17 - "nuke-client.yml"
Cohesion: 0.06
Nodes (33): concurrency, cancel-in-progress, group, description, required, type, confirm_nuke, job_id (+25 more)

### Community 18 - "env"
Cohesion: 0.06
Nodes (32): name, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CLOUDFLARE_ACCOUNT_ID (+24 more)

### Community 19 - "env"
Cohesion: 0.06
Nodes (32): runs-on, steps, BACKUP_MANIFEST_JSON, BACKUP_OWNER, BACKUP_PAT, EVENT_NAME, INPUT_REPOS, SOURCE_OWNER (+24 more)

### Community 20 - "env"
Cohesion: 0.06
Nodes (32): CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, EVENT_NAME, GITHUB_OWNER, GITHUB_PAT, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_URL (+24 more)

### Community 21 - "smoke-test.js"
Cohesion: 0.10
Nodes (28): concurrency, cancel-in-progress, group, jobs, name, on, workflow_dispatch, workflow_run (+20 more)

### Community 22 - "with"
Cohesion: 0.06
Nodes (30): concurrency, cancel-in-progress, group, name, permissions, runs-on, steps, timeout-minutes (+22 more)

### Community 23 - "steps"
Cohesion: 0.06
Nodes (30): concurrency, cancel-in-progress, group, RCLONE_CONFIG_GDRIVE_SCOPE, RCLONE_CONFIG_GDRIVE_TOKEN, RCLONE_CONFIG_GDRIVE_TYPE, REPO_NAME, repo_name (+22 more)

### Community 24 - "steps"
Cohesion: 0.07
Nodes (27): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN (+19 more)

### Community 25 - "with"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, GH_OWNER, GH_PAT, jobs, sync-assets, name (+19 more)

### Community 26 - "backup-d1-data.js"
Cohesion: 0.18
Nodes (21): assertPassphrase(), BACKUP_FILE_RE, BACKUP_MAGIC, buildBackupFileName(), buildCfHeaders(), CF_API_BASE, cfFetchJson(), decryptBackupBuffer() (+13 more)

### Community 27 - "env"
Cohesion: 0.10
Nodes (20): SMOKE_PUSAT_ACCESS_CLIENT_ID, SMOKE_PUSAT_ACCESS_CLIENT_SECRET, SMOKE_PUSAT_ALLOWED_ORIGIN, SMOKE_PUSAT_URL, SMOKE_TRAVEGO_ALLOWED_ORIGIN, SMOKE_TRAVEGO_URL, smoke-test, if (+12 more)

### Community 28 - "backup-repos.js"
Cohesion: 0.18
Nodes (18): BACKUP_OWNER, BACKUP_PAT, backupSingleRepo(), buildGitAuthHeader(), buildGitHubHeaders(), ensureBackupRepoExists(), fetchJsonSafe(), hasAnyGitRefs() (+10 more)

### Community 29 - "env"
Cohesion: 0.11
Nodes (18): CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, CLIENT_PAYLOAD, GITHUB_PAT, INPUT_WORKER_NAME, MASS_UPDATE_PASSWORD, PREFIX_D1, PREFIX_DLQ (+10 more)

### Community 30 - "env"
Cohesion: 0.12
Nodes (16): CF_EMAIL, CF_GLOBAL_KEY, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, PERSONAL_WORKERS, RCLONE_CONFIG_GDRIVE_SCOPE, RCLONE_CONFIG_GDRIVE_TOKEN, RCLONE_CONFIG_GDRIVE_TYPE (+8 more)

### Community 31 - "updates"
Cohesion: 0.13
Nodes (14): npm-minor-patch, patterns, update-types, day, interval, time, timezone, updates (+6 more)

### Community 32 - "onboarding-deploy.yml"
Cohesion: 0.18
Nodes (10): concurrency, cancel-in-progress, group, jobs, name, on, repository_dispatch, permissions (+2 more)

### Community 33 - "security.md — Standar Keamanan"
Cohesion: 0.18
Nodes (10): API & logging, Autentikasi & otorisasi, Checklist wajib sebelum selesai, Cloudflare Workers, GitHub Actions / public-runner, Guardrail untuk agen AI, Input & output, Prinsip (+2 more)

### Community 34 - "audit-repos"
Cohesion: 0.20
Nodes (10): name, permissions, runs-on, strategy, timeout-minutes, audit-repos, repo, contents (+2 more)

### Community 35 - "client_payload"
Cohesion: 0.20
Nodes (10): description, required, type, client_payload, worker_name, workflow_dispatch, description, required (+2 more)

### Community 36 - "persist_mode"
Cohesion: 0.22
Nodes (9): persist_mode, on, schedule, workflow_dispatch, default, description, required, cron (+1 more)

### Community 37 - "with"
Cohesion: 0.22
Nodes (9): with, if-no-files-found, name, path, persist-credentials, ref, repository, retention-days (+1 more)

### Community 38 - "engineering.md — Standar Rekayasa & Kualitas"
Cohesion: 0.25
Nodes (7): Alur kerja, Definition of Done, engineering.md — Standar Rekayasa & Kualitas, Perubahan data & API, Prinsip kerja, Struktur & kode, Testing & verifikasi

### Community 39 - "central-security-audit.yml"
Cohesion: 0.29
Nodes (6): concurrency, cancel-in-progress, group, jobs, name, permissions

### Community 40 - "env"
Cohesion: 0.29
Nodes (7): AUDIT_TOKEN, GH_TOKEN, INPUT_REPOS, PERSIST_MODE, TARGET_REPO, TARGET_SHA, env

### Community 41 - "steps"
Cohesion: 0.29
Nodes (7): runs-on, steps, timeout-minutes, deploy-client, name, run, uses

### Community 42 - "with"
Cohesion: 0.29
Nodes (7): with, cache, node-version, persist-credentials, ref, repository, token

### Community 43 - "steps"
Cohesion: 0.33
Nodes (6): steps, id, if, name, run, uses

### Community 44 - "Central Security Audit via `public-runner`"
Cohesion: 0.50
Nodes (3): Cara Menjalankan, Central Security Audit via `public-runner`, Prasyarat Secret di `public-runner`

### Community 45 - "repos"
Cohesion: 0.50
Nodes (4): repos, default, description, required

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 754 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Pipeline Graphify lokal (script & workflow)` connect `sync-graphify.js` to `run_graphify.py`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `check-secret-patterns.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08345428156748912 - nodes in this community are weakly interconnected._
- **Why does `emit_summary()` connect `run_graphify.py` to `sync-graphify.js`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._