---
name: workflow-security-audit
description: Audit keamanan GitHub Actions workflows (.github/workflows/*.yml) dan script otomasi (scripts/*.js, scripts/*.py) di public-runner berdasarkan security.md, AGENTS.md, dan rule Semgrep dashboard-system.yml. Gunakan sebelum mengubah workflow atau saat review keamanan CI/CD.
---

# workflow-security-audit (public-runner)

Audit workflow dan script di `public-runner` tanpa menjalankan workflow, tanpa mengubah trigger/secret, dan tanpa menyalin nilai secret ke laporan.

## Rujukan & Batas

- **Wajib dibaca:** `security.md`, `engineering.md`, `AGENTS.md`, serta `graphify-out/GRAPH_REPORT.md` untuk memetakan relasi workflow -> script (scope hanya `public-runner`).
- **Dilarang melemahkan audit/verifikasi:** `drift-check.yml`, `verify-token-scopes.yml`, `audit-*.yml`, `central-security-audit.yml`.
- **Workflow berisiko tinggi (hanya baca/audit kecuali ada izin eksplisit):** `nuke-client.yml`, `mass-push.yml`, `mass-purge-cache.yml`, `mass-token-scopes.yml`, `deploy-travego.yml`, `deploy-pusat.yml`, `obfuscate-deploy.yml`, `backup-repos-to-github.yml`, `sync-*.yml`, `drift-check.yml`, `onboarding-deploy.yml`.

## Checklist Pemeriksaan Keamanan

1. **Kepatuhan Rule Semgrep (`dashboard-system.yml`)**
   - `gh-actions-secret-echo` (CWE-532): dilarang mencetak nilai `secrets.*` dengan `echo` atau logger di workflow.
   - `gh-actions-mutable-action-ref` (CWE-829): pastikan semua `uses:` action eksternal di-pin ke commit SHA 40 karakter yang terverifikasi, bukan tag mutable seperti `@v4` atau `@main`.
   - `gh-actions-untrusted-run-interpolation` (CWE-78): jangan interpolasi langsung ekspresi `github.event.*` (issue, pull_request, comment, inputs, client_payload) di dalam blok `run:`; teruskan melalui blok `env:` terlebih dahulu.
   - `cf-exec-dynamic-input` (CWE-78): di `scripts/*.js`, hindari `.exec(...)` dengan template interpolation atau string concat; gunakan `execFile` / `spawn` dengan argumen array.
   - `js-hardcoded-private-key`, `js-hardcoded-github-token`, `js-hardcoded-secret-assignment` (CWE-798): cek kebocoran token GitHub, blok private key PEM, atau hardcoded secret (`SYNC_PAT`, `GH_PAT`, `GITHUB_PAT`, `CF_API_TOKEN`, `CF_GLOBAL_KEY`, `JWT_SECRET`, dll.).
   - `js-console-log-sensitive` (CWE-532): pastikan script tidak mencetak secret/env sensitif ke stdout/stderr.
   - `js-raw-path-strip-check` (CWE-22): pastikan validasi path menggunakan normalisasi kanonik dan allowlist prefix, bukan sekadar menghapus slash di awal.

2. **Permissions & Trigger Safety**
   - Pastikan `permissions:` menggunakan prinsip least privilege (default `contents: read`, tulis hanya pada job yang membutuhkan).
   - Waspadai trigger `pull_request_target` yang melakukan checkout kode PR tak terpercaya.
   - Pastikan `persist-credentials: false` bila job tidak perlu push ke repo.
   - Cek guard/konfirmasi pada workflow destruktif dan operasi massal (dry-run flag, allowlist repo/target).

3. **Keamanan Pipeline Audit (`central-security-audit.yml`)**
   - Pastikan token `SYNC_PAT` hanya dipakai sesuai scope (Contents Read & Write, Pull requests Read & Write bila `persist_mode: pr`) dan tidak diteruskan ke proses tak tepercaya.
   - Pastikan output `security-reports/` tidak pernah menyertakan nilai secret mentah.

4. **Pelaporan Temuan**
   - Kelompokkan (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) dengan path file, baris, ID rule/CWE, risiko, dan perbaikan.
   - Jangan pernah menampilkan nilai secret dalam jawaban atau laporan.
