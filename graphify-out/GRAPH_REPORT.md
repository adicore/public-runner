# Graph Report - scan  (2026-12-31)

## Corpus Check
- 52 files · ~25,404 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 1290 nodes · 1533 edges · 57 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.67)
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
- env
- audit-usage.js
- env
- env
- env
- backup-d1-data.js
- backup-repos.js
- run_graphify.py
- steps
- nuke-client.yml
- sync-graphify.js
- env
- env
- smoke-test.js
- with
- steps
- with
- env
- env
- sync-cloudflare-to-gdrive.js
- env
- env
- updates
- with
- AGENTS.md - public-runner (GitHub Actions Hub)
- deploy-travego.yml
- steps
- onboarding-deploy.yml
- security.md — Standar Keamanan
- audit-repos
- env
- variants
- client_payload
- persist_mode
- with
- engineering.md — Standar Rekayasa & Kualitas
- central-security-audit.yml
- env
- steps
- with
- steps
- resolve-variants
- Skills — public-runner
- Central Security Audit via `public-runner`
- repos
- deploy-all
- bug-hunter (public-runner)
- sync-contract-check (public-runner)
- workflow-security-audit (public-runner)

## God Nodes (most connected - your core abstractions)
1. `env` - 21 edges
2. `env` - 18 edges
3. `env` - 18 edges
4. `with` - 16 edges
5. `main()` - 15 edges
6. `env` - 14 edges
7. `env` - 13 edges
8. `env` - 13 edges
9. `env` - 13 edges
10. `runBackup()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Kontrol Keamanan yang Tidak Boleh Dilemahkan atau Dihapus` --references--> `emit_summary()`  [INFERRED]
  skills/graphify-guard/SKILL.md → scripts/run_graphify.py
- `Pipeline Graphify lokal (script & workflow)` --references--> `logSanitizedCliSummary()`  [INFERRED]
  AGENTS.md → scripts/sync-graphify.js
- `Pipeline Graphify lokal (script & workflow)` --references--> `emit_summary()`  [INFERRED]
  AGENTS.md → scripts/run_graphify.py
- `Kontrol Keamanan yang Tidak Boleh Dilemahkan atau Dihapus` --references--> `logSanitizedCliSummary()`  [INFERRED]
  skills/graphify-guard/SKILL.md → scripts/sync-graphify.js

## Import Cycles
- None detected.

## Communities (57 total, 0 thin omitted)

### Community 0 - "check-secret-patterns.js"
Cohesion: 0.08
Nodes (44): auditRoots(), baselineMatches(), collectWorkflowFiles(), isPinnedAction(), loadBaseline(), main(), MIN_NODE_MAJOR, parseArgs() (+36 more)

### Community 1 - "env"
Cohesion: 0.04
Nodes (47): cancel-in-progress, group, CURRENT_REPO_NAME, EVENT_NAME, INPUT_REPO_NAME, PAYLOAD_REPO_NAME, RCLONE_CONFIG_GDRIVE_SCOPE, RCLONE_CONFIG_GDRIVE_TOKEN (+39 more)

### Community 2 - "env"
Cohesion: 0.04
Nodes (47): concurrency, cancel-in-progress, group, CURRENT_REPO_NAME, EVENT_NAME, GH_OWNER, GITHUB_TOKEN, GRAPHIFY_TARGET_DIR (+39 more)

### Community 3 - "env"
Cohesion: 0.04
Nodes (44): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_PUBLIC_REPO (+36 more)

### Community 4 - "env"
Cohesion: 0.04
Nodes (44): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, CF_GLOBAL_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GITHUB_RUN_ID (+36 more)

### Community 5 - "env"
Cohesion: 0.05
Nodes (42): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+34 more)

### Community 6 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 7 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 8 - "env"
Cohesion: 0.05
Nodes (42): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, GITHUB_RUN_ID (+34 more)

### Community 9 - "audit-usage.js"
Cohesion: 0.05
Nodes (38): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+30 more)

### Community 10 - "env"
Cohesion: 0.05
Nodes (40): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (+32 more)

### Community 11 - "env"
Cohesion: 0.05
Nodes (39): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_OWNER, GITHUB_PAT, MASS_UPDATE_PASSWORD (+31 more)

### Community 12 - "env"
Cohesion: 0.05
Nodes (38): concurrency, cancel-in-progress, group, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, MASS_UPDATE_PASSWORD, PUSAT_DIR, PUSAT_WORKER_URL (+30 more)

### Community 13 - "backup-d1-data.js"
Cohesion: 0.10
Nodes (32): concurrency, cancel-in-progress, group, jobs, name, on, schedule, workflow_dispatch (+24 more)

### Community 14 - "backup-repos.js"
Cohesion: 0.08
Nodes (34): runs-on, repos, jobs, backup, name, on, schedule, workflow_dispatch (+26 more)

### Community 15 - "run_graphify.py"
Cohesion: 0.13
Nodes (20): Pipeline Graphify lokal (script & workflow), build_attempts(), build_safe_scan_dir(), capture_help_text(), detect_flag(), detect_graphify_version(), detect_subcommands(), emit_summary() (+12 more)

### Community 16 - "steps"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, CI, WRANGLER_SEND_METRICS, jobs, supply-chain-audit, name (+27 more)

### Community 17 - "nuke-client.yml"
Cohesion: 0.06
Nodes (33): concurrency, cancel-in-progress, group, description, required, type, confirm_nuke, job_id (+25 more)

### Community 18 - "sync-graphify.js"
Cohesion: 0.11
Nodes (31): ALLOWED_REPO_SET, ALLOWED_REPOS, buildSecretNeedleList(), dispatchGdriveSync(), ensureSafeOutDirParent(), failGlobal(), FORBIDDEN_FILENAME_PATTERNS, FORBIDDEN_TARGET_DIRS (+23 more)

### Community 19 - "env"
Cohesion: 0.06
Nodes (32): concurrency, cancel-in-progress, group, CF_EMAIL, CF_GLOBAL_KEY, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, PERSONAL_WORKERS (+24 more)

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
Cohesion: 0.07
Nodes (27): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN (+19 more)

### Community 24 - "with"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, GH_OWNER, GH_PAT, jobs, sync-assets, name (+19 more)

### Community 25 - "env"
Cohesion: 0.10
Nodes (21): name, runs-on, steps, timeout-minutes, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, D1_BACKUP_ENCRYPTION_KEY, D1_BACKUP_RETENTION_DAYS (+13 more)

### Community 26 - "env"
Cohesion: 0.10
Nodes (20): SMOKE_PUSAT_ACCESS_CLIENT_ID, SMOKE_PUSAT_ACCESS_CLIENT_SECRET, SMOKE_PUSAT_ALLOWED_ORIGIN, SMOKE_PUSAT_URL, SMOKE_TRAVEGO_ALLOWED_ORIGIN, SMOKE_TRAVEGO_URL, smoke-test, if (+12 more)

### Community 27 - "sync-cloudflare-to-gdrive.js"
Cohesion: 0.18
Nodes (18): RFC-4180, buildCfHeaders(), CF_ACCOUNT_ID, CF_API_TOKEN, CF_EMAIL, CF_GLOBAL_KEY, cfFetchJson(), classifyBinding() (+10 more)

### Community 28 - "env"
Cohesion: 0.11
Nodes (18): CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, CLIENT_PAYLOAD, GITHUB_PAT, INPUT_WORKER_NAME, MASS_UPDATE_PASSWORD, PREFIX_D1, PREFIX_DLQ (+10 more)

### Community 29 - "env"
Cohesion: 0.12
Nodes (16): steps, BACKUP_MANIFEST_JSON, BACKUP_OWNER, BACKUP_PAT, EVENT_NAME, INPUT_REPOS, SOURCE_OWNER, SOURCE_PAT (+8 more)

### Community 30 - "updates"
Cohesion: 0.13
Nodes (14): npm-minor-patch, patterns, update-types, day, interval, time, timezone, updates (+6 more)

### Community 31 - "with"
Cohesion: 0.14
Nodes (14): with, accountId, apiToken, cache, command, if-no-files-found, name, node-version (+6 more)

### Community 32 - "AGENTS.md - public-runner (GitHub Actions Hub)"
Cohesion: 0.17
Nodes (11): AGENTS.md - public-runner (GitHub Actions Hub), Alur utama, Aturan untuk agen, Aturan wajib saat tugas fitur/keamanan, Build, Sync & Aset Multi-Varian, Dokumen standar wajib, graphify (Graphify Cloud MCP), Graphify local output (+3 more)

### Community 33 - "deploy-travego.yml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, jobs, mass-deploy-clients, needs, runs-on, timeout-minutes (+3 more)

### Community 34 - "steps"
Cohesion: 0.24
Nodes (12): steps, upload-variant-bundles, steps, steps, id, name, run, uses (+4 more)

### Community 35 - "onboarding-deploy.yml"
Cohesion: 0.18
Nodes (10): concurrency, cancel-in-progress, group, jobs, name, on, repository_dispatch, permissions (+2 more)

### Community 36 - "security.md — Standar Keamanan"
Cohesion: 0.18
Nodes (10): API & logging, Autentikasi & otorisasi, Checklist wajib sebelum selesai, Cloudflare Workers, GitHub Actions / public-runner, Guardrail untuk agen AI, Input & output, Prinsip (+2 more)

### Community 37 - "audit-repos"
Cohesion: 0.20
Nodes (10): name, permissions, runs-on, strategy, timeout-minutes, audit-repos, repo, contents (+2 more)

### Community 38 - "env"
Cohesion: 0.20
Nodes (10): CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, DEPLOY_VARIANTS, DISPATCH_VARIANTS, GH_OWNER, GH_PAT, INPUT_VARIANTS, MASS_UPDATE_PASSWORD (+2 more)

### Community 39 - "variants"
Cohesion: 0.20
Nodes (10): variants, on, repository_dispatch, workflow_dispatch, types, default, description, required (+2 more)

### Community 40 - "client_payload"
Cohesion: 0.20
Nodes (10): description, required, type, client_payload, worker_name, workflow_dispatch, description, required (+2 more)

### Community 41 - "persist_mode"
Cohesion: 0.22
Nodes (9): persist_mode, on, schedule, workflow_dispatch, default, description, required, cron (+1 more)

### Community 42 - "with"
Cohesion: 0.22
Nodes (9): with, if-no-files-found, name, path, persist-credentials, ref, repository, retention-days (+1 more)

### Community 43 - "engineering.md — Standar Rekayasa & Kualitas"
Cohesion: 0.25
Nodes (7): Alur kerja, Definition of Done, engineering.md — Standar Rekayasa & Kualitas, Perubahan data & API, Prinsip kerja, Struktur & kode, Testing & verifikasi

### Community 44 - "central-security-audit.yml"
Cohesion: 0.29
Nodes (6): concurrency, cancel-in-progress, group, jobs, name, permissions

### Community 45 - "env"
Cohesion: 0.29
Nodes (7): AUDIT_TOKEN, GH_TOKEN, INPUT_REPOS, PERSIST_MODE, TARGET_REPO, TARGET_SHA, env

### Community 46 - "steps"
Cohesion: 0.29
Nodes (7): runs-on, steps, timeout-minutes, deploy-client, name, run, uses

### Community 47 - "with"
Cohesion: 0.29
Nodes (7): with, cache, node-version, persist-credentials, ref, repository, token

### Community 48 - "steps"
Cohesion: 0.33
Nodes (6): steps, id, if, name, run, uses

### Community 49 - "resolve-variants"
Cohesion: 0.40
Nodes (5): resolve-variants, variants, outputs, runs-on, timeout-minutes

### Community 50 - "Skills — public-runner"
Cohesion: 0.40
Nodes (4): Cara Menautkan ke `AGENTS.md` (Opsional), Daftar Skill, Skills — public-runner, Workflow Berisiko Tinggi (Jangan Diubah/Dijalankan Tanpa Instruksi Eksplisit)

### Community 51 - "Central Security Audit via `public-runner`"
Cohesion: 0.50
Nodes (3): Cara Menjalankan, Central Security Audit via `public-runner`, Prasyarat Secret di `public-runner`

### Community 52 - "repos"
Cohesion: 0.50
Nodes (4): repos, default, description, required

### Community 53 - "deploy-all"
Cohesion: 0.50
Nodes (4): needs, runs-on, timeout-minutes, deploy-all

### Community 54 - "bug-hunter (public-runner)"
Cohesion: 0.50
Nodes (3): bug-hunter (public-runner), Langkah Pemeriksaan, Rujukan & Batas

### Community 55 - "sync-contract-check (public-runner)"
Cohesion: 0.50
Nodes (3): Checklist Kontrak Lintas Repo, Prinsip, sync-contract-check (public-runner)

### Community 56 - "workflow-security-audit (public-runner)"
Cohesion: 0.50
Nodes (3): Checklist Pemeriksaan Keamanan, Rujukan & Batas, workflow-security-audit (public-runner)

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 801 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `logSanitizedCliSummary()` connect `sync-graphify.js` to `run_graphify.py`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `check-secret-patterns.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07832080200501253 - nodes in this community are weakly interconnected._
- **Why does `emit_summary()` connect `run_graphify.py` to `sync-graphify.js`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.044326241134751775 - nodes in this community are weakly interconnected._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Should `env` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._