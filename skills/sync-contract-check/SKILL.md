---
name: sync-contract-check
description: Validasi kontrak lintas repo yang melalui public-runner (nama workflow, input workflow_dispatch, event_type dan client_payload repository_dispatch, pemetaan secret SYNC_PAT/GH_PAT, central-security-audit.yml, dan batas file read-only repo target). Gunakan sebelum mengubah interface workflow atau script lintas repo.
---

# sync-contract-check (public-runner)

Jaga kompatibilitas kontrak otomasi antara `public-runner` dengan `dashboard-pusat`, `dashboard_travego`, `dashboard-assets`, dan `Travel-Meta`.

## Prinsip

- Baca `graphify-out/GRAPH_REPORT.md` dan `AGENTS.md` (scope hanya `public-runner`).
- Jangan mengubah nama workflow, nama input, `event_type`, atau nama secret yang sudah dipakai repo lain tanpa instruksi eksplisit.
- Jangan menyentuh file terlarang di repo target: `dashboard-assets/**`, `dashboard_travego/src/templates/github-templates.js`, dan `dashboard-pusat/src/client-worker-*.js` (semua bundle build: `client-worker-bundled.js`, `client-worker-v1_blog.js`, `client-worker-v2_travel.js`, `client-worker-v3_ecommerce.js`; hanya workflow deploy yang boleh menulis).

## Checklist Kontrak Lintas Repo

1. **Kontrak `repository_dispatch`**
   - `event_type: sync-graphify`: dipicu oleh `.github/workflows/trigger-graphify.yml` di `dashboard_travego` (memakai `secrets.GH_PAT`) dan `dashboard-pusat` (memakai `secrets.SYNC_PAT` / `GH_PAT`), membawa `client_payload.repo_name`.
   - `event_type: sync-repo-to-gdrive`: dipicu oleh `scripts/sync-graphify.js` bila ada perubahan (`UPDATED`) ke `reusable-gdrive-sync.yml` memakai `SYNC_PAT`.
   - Verifikasi nama field payload di pengirim dan penerima persis sama.

2. **Kontrak `workflow_dispatch` & Env Var Script**
   - `central-security-audit.yml` (`CENTRAL_SECURITY_AUDIT.md`): input `repos` (`dashboard_travego,dashboard-pusat`), `persist_mode` (`direct` atau `pr`), secret `SYNC_PAT`, output `security-reports/semgrep-latest.json` dan `security-reports/SEMGREP_TRIAGE.md`.
   - `sync-travego-assets.yml`: sumber `dashboard_travego/assets` -> target `dashboard-assets`.
   - Cocokkan setiap `env:` pada workflow dengan variabel yang dibaca di `scripts/*.js` dan `scripts/*.py` (mis. `backup-repos-to-github.yml` <-> `scripts/backup-repos.js`).

3. **Pemetaan Secret (Tanpa Membaca Nilai)**
   - Pastikan referensi nama secret konsisten dan tidak mencampur nama variabel yang berbeda antara workflow YAML dan script.
   - Jangan pernah menampilkan, menyalin, atau menambahkan fallback hardcoded untuk secret apa pun.

4. **Laporan**
   - Sajikan tabel status (`MATCH` / `MISMATCH` / `UNVERIFIED`) untuk setiap pasangan pengirim-penerima, input/payload, dan nama secret.
