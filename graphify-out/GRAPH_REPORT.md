# Graph Report - scan  (2026-12-20)

## Corpus Check
- 31 files · ~12,817 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 1004 nodes · 1092 edges · 35 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.68)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- env
- env
- env
- env
- env
- env
- env
- audit-usage.js
- env
- env
- backup-repos.js
- env
- with
- run_graphify.py
- nuke-client.yml
- env
- with
- env
- with
- steps
- sync-graphify.js
- steps
- with
- sync-cloudflare-to-gdrive.js
- central-security-audit.yml
- env
- env
- AGENTS.md - public-runner (GitHub Actions Hub)
- onboarding-deploy.yml
- security.md — Standar Keamanan
- client_payload
- engineering.md — Standar Rekayasa & Kualitas
- steps
- with
- Central Security Audit via `public-runner`

## God Nodes (most connected - your core abstractions)
1. `env` - 21 edges
2. `env` - 18 edges
3. `env` - 18 edges
4. `main()` - 15 edges
5. `env` - 14 edges
6. `env` - 13 edges
7. `env` - 13 edges
8. `SafeSyncError` - 13 edges
9. `env` - 11 edges
10. `with` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Pipeline Graphify lokal (script & workflow)` --references--> `emit_summary()`  [INFERRED]
  AGENTS.md → scripts/run_graphify.py
- `Pipeline Graphify lokal (script & workflow)` --references--> `logSanitizedCliSummary()`  [INFERRED]
  AGENTS.md → scripts/sync-graphify.js

## Import Cycles
- None detected.

## Communities (35 total, 0 thin omitted)

### Community 0 - "env"
Cohesion: 0.04
Nodes (47): concurrency, cancel-in-progress, group, CURRENT_REPO_NAME, EVENT_NAME, GH_OWNER, GITHUB_TOKEN, GRAPHIFY_TARGET_DIR (+39 more)

### Community 1 - "env"
Cohesion: 0.04
Nodes (44): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_PUBLIC_REPO (+36 more)

### Community 2 - "env"
Cohesion: 0.04
Nodes (44): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, CF_GLOBAL_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GITHUB_RUN_ID (+36 more)

### Community 3 - "env"
Cohesion: 0.05
Nodes (42): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+34 more)

### Community 4 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 5 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 6 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 7 - "audit-usage.js"
Cohesion: 0.05
Nodes (38): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+30 more)

### Community 8 - "env"
Cohesion: 0.05
Nodes (40): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+32 more)

### Community 9 - "env"
Cohesion: 0.05
Nodes (39): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, MASS_UPDATE_PASSWORD (+31 more)

### Community 10 - "backup-repos.js"
Cohesion: 0.07
Nodes (34): runs-on, repos, jobs, backup, name, on, schedule, workflow_dispatch (+26 more)

### Community 11 - "env"
Cohesion: 0.05
Nodes (38): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, MASS_UPDATE_PASSWORD, PUSAT_DIR, PUSAT_WORKER_URL (+30 more)

### Community 12 - "with"
Cohesion: 0.05
Nodes (36): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+28 more)

### Community 13 - "run_graphify.py"
Cohesion: 0.13
Nodes (19): build_attempts(), build_safe_scan_dir(), capture_help_text(), detect_flag(), detect_graphify_version(), detect_subcommands(), emit_summary(), find_cli_prefix() (+11 more)

### Community 14 - "nuke-client.yml"
Cohesion: 0.06
Nodes (33): concurrency, cancel-in-progress, group, description, required, type, confirm_nuke, job_id (+25 more)

### Community 15 - "env"
Cohesion: 0.06
Nodes (32): concurrency, cancel-in-progress, group, CF_EMAIL, CF_GLOBAL_KEY, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, PERSONAL_WORKERS (+24 more)

### Community 16 - "with"
Cohesion: 0.06
Nodes (32): name, permissions, runs-on, steps, strategy, timeout-minutes, AUDIT_TOKEN, GH_TOKEN (+24 more)

### Community 17 - "env"
Cohesion: 0.06
Nodes (32): CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, EVENT_NAME, GITHUB_OWNER, GITHUB_PAT, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_URL (+24 more)

### Community 18 - "with"
Cohesion: 0.06
Nodes (30): concurrency, cancel-in-progress, group, name, permissions, runs-on, steps, timeout-minutes (+22 more)

### Community 19 - "steps"
Cohesion: 0.06
Nodes (30): concurrency, cancel-in-progress, group, RCLONE_CONFIG_GDRIVE_SCOPE, RCLONE_CONFIG_GDRIVE_TOKEN, RCLONE_CONFIG_GDRIVE_TYPE, REPO_NAME, repo_name (+22 more)

### Community 20 - "sync-graphify.js"
Cohesion: 0.13
Nodes (27): Pipeline Graphify lokal (script & workflow), ALLOWED_REPO_SET, ALLOWED_REPOS, buildSecretNeedleList(), dispatchGdriveSync(), ensureSafeOutDirParent(), failGlobal(), FORBIDDEN_FILENAME_PATTERNS (+19 more)

### Community 21 - "steps"
Cohesion: 0.07
Nodes (27): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN (+19 more)

### Community 22 - "with"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, GH_OWNER, GH_PAT, jobs, sync-assets, name (+19 more)

### Community 23 - "sync-cloudflare-to-gdrive.js"
Cohesion: 0.16
Nodes (18): RFC-4180, buildCfHeaders(), CF_ACCOUNT_ID, CF_API_TOKEN, CF_EMAIL, CF_GLOBAL_KEY, cfFetchJson(), classifyBinding() (+10 more)

### Community 24 - "central-security-audit.yml"
Cohesion: 0.10
Nodes (19): concurrency, cancel-in-progress, group, persist_mode, repos, jobs, name, on (+11 more)

### Community 25 - "env"
Cohesion: 0.11
Nodes (18): CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, CLIENT_PAYLOAD, GITHUB_PAT, INPUT_WORKER_NAME, MASS_UPDATE_PASSWORD, PREFIX_D1, PREFIX_DLQ (+10 more)

### Community 26 - "env"
Cohesion: 0.12
Nodes (16): steps, BACKUP_MANIFEST_JSON, BACKUP_OWNER, BACKUP_PAT, EVENT_NAME, INPUT_REPOS, SOURCE_OWNER, SOURCE_PAT (+8 more)

### Community 27 - "AGENTS.md - public-runner (GitHub Actions Hub)"
Cohesion: 0.18
Nodes (10): AGENTS.md - public-runner (GitHub Actions Hub), Alur utama, Aturan untuk agen, Aturan wajib saat tugas fitur/keamanan, Dokumen standar wajib, graphify (Graphify Cloud MCP), Graphify local output, Pemetaan tugas -> dokumen (+2 more)

### Community 28 - "onboarding-deploy.yml"
Cohesion: 0.18
Nodes (10): concurrency, cancel-in-progress, group, jobs, name, on, repository_dispatch, permissions (+2 more)

### Community 29 - "security.md — Standar Keamanan"
Cohesion: 0.18
Nodes (10): API & logging, Autentikasi & otorisasi, Checklist wajib sebelum selesai, Cloudflare Workers, GitHub Actions / public-runner, Guardrail untuk agen AI, Input & output, Prinsip (+2 more)

### Community 30 - "client_payload"
Cohesion: 0.20
Nodes (10): description, required, type, client_payload, worker_name, workflow_dispatch, description, required (+2 more)

### Community 31 - "engineering.md — Standar Rekayasa & Kualitas"
Cohesion: 0.25
Nodes (7): Alur kerja, Definition of Done, engineering.md — Standar Rekayasa & Kualitas, Perubahan data & API, Prinsip kerja, Struktur & kode, Testing & verifikasi

### Community 32 - "steps"
Cohesion: 0.29
Nodes (7): runs-on, steps, timeout-minutes, deploy-client, name, run, uses

### Community 33 - "with"
Cohesion: 0.29
Nodes (7): with, cache, node-version, persist-credentials, ref, repository, token

### Community 34 - "Central Security Audit via `public-runner`"
Cohesion: 0.50
Nodes (3): Cara Menjalankan, Central Security Audit via `public-runner`, Prasyarat Secret di `public-runner`

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 661 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Pipeline Graphify lokal (script & workflow)` connect `sync-graphify.js` to `run_graphify.py`, `AGENTS.md - public-runner (GitHub Actions Hub)`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Why does `emit_summary()` connect `run_graphify.py` to `sync-graphify.js`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._