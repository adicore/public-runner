# Graph Report - scan  (2026-12-18)

## Corpus Check
- 9 files · ~7,344 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: (none) 1)

## Summary
- 147 nodes · 249 edges · 8 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- run_graphify.py
- sync-graphify.js
- backup-repos.js
- sync-cloudflare-to-gdrive.js
- audit-usage.js
- security.md — Standar Keamanan
- AGENTS.md — public-runner (GitHub Actions Hub)
- engineering.md — Standar Rekayasa & Kualitas

## God Nodes (most connected - your core abstractions)
1. `main()` - 15 edges
2. `SafeSyncError` - 13 edges
3. `syncSingleRepo()` - 11 edges
4. `security.md — Standar Keamanan` - 10 edges
5. `AGENTS.md - public-runner (GitHub Actions Hub)` - 10 edges
6. `main()` - 8 edges
7. `build_safe_scan_dir()` - 8 edges
8. `backupSingleRepo()` - 8 edges
9. `build_attempts()` - 7 edges
10. `main()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `Pipeline Graphify lokal (script & workflow)` --references--> `logSanitizedCliSummary()`  [INFERRED]
  AGENTS.md → scripts/sync-graphify.js
- `Pipeline Graphify lokal (script & workflow)` --references--> `emit_summary()`  [INFERRED]
  AGENTS.md → scripts/run_graphify.py

## Import Cycles
- None detected.

## Communities (8 total, 0 thin omitted)

### Community 0 - "run_graphify.py"
Cohesion: 0.15
Nodes (18): build_attempts(), build_safe_scan_dir(), capture_help_text(), detect_flag(), detect_graphify_version(), detect_subcommands(), emit_summary(), find_cli_prefix() (+10 more)

### Community 1 - "sync-graphify.js"
Cohesion: 0.14
Nodes (26): ALLOWED_REPO_SET, ALLOWED_REPOS, buildSecretNeedleList(), dispatchGdriveSync(), ensureSafeOutDirParent(), failGlobal(), FORBIDDEN_FILENAME_PATTERNS, FORBIDDEN_TARGET_DIRS (+18 more)

### Community 2 - "backup-repos.js"
Cohesion: 0.15
Nodes (18): BACKUP_OWNER, BACKUP_PAT, backupSingleRepo(), buildGitAuthHeader(), buildGitHubHeaders(), ensureBackupRepoExists(), fetchJsonSafe(), hasAnyGitRefs() (+10 more)

### Community 3 - "sync-cloudflare-to-gdrive.js"
Cohesion: 0.18
Nodes (18): RFC-4180, buildCfHeaders(), CF_ACCOUNT_ID, CF_API_TOKEN, CF_EMAIL, CF_GLOBAL_KEY, cfFetchJson(), classifyBinding() (+10 more)

### Community 4 - "audit-usage.js"
Cohesion: 0.18
Nodes (12): dependencies, node-fetch@^3.3.2, name, type, version, node-fetch, ADMIN_PASSWORD, CF_ACCESS_CLIENT_ID (+4 more)

### Community 5 - "security.md — Standar Keamanan"
Cohesion: 0.18
Nodes (10): API & logging, Autentikasi & otorisasi, Checklist wajib sebelum selesai, Cloudflare Workers, GitHub Actions / public-runner, Guardrail untuk agen AI, Input & output, Prinsip (+2 more)

### Community 6 - "AGENTS.md — public-runner (GitHub Actions Hub)"
Cohesion: 0.18
Nodes (10): AGENTS.md - public-runner (GitHub Actions Hub), Alur utama, Aturan untuk agen, Aturan wajib saat tugas fitur/keamanan, Dokumen standar wajib, graphify (Graphify Cloud MCP), Graphify local output, Pemetaan tugas -> dokumen (+2 more)

### Community 7 - "engineering.md — Standar Rekayasa & Kualitas"
Cohesion: 0.25
Nodes (7): Alur kerja, Definition of Done, engineering.md — Standar Rekayasa & Kualitas, Perubahan data & API, Prinsip kerja, Struktur & kode, Testing & verifikasi

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 62 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Pipeline Graphify lokal (script & workflow)` connect `AGENTS.md — public-runner (GitHub Actions Hub)` to `run_graphify.py`, `sync-graphify.js`?**
  _High betweenness centrality (0.312) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `run_graphify.py` be split into smaller, more focused modules?**
  _Cohesion score 0.14919354838709678 - nodes in this community are weakly interconnected._
- **Why does `logSanitizedCliSummary()` connect `sync-graphify.js` to `AGENTS.md — public-runner (GitHub Actions Hub)`?**
  _High betweenness centrality (0.284) - this node is a cross-community bridge._
- **Should `sync-graphify.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13793103448275862 - nodes in this community are weakly interconnected._
- **Why does `emit_summary()` connect `run_graphify.py` to `AGENTS.md — public-runner (GitHub Actions Hub)`?**
  _High betweenness centrality (0.240) - this node is a cross-community bridge._