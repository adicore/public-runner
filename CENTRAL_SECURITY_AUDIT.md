# Central Security Audit via `public-runner`

Workflow ini memindahkan eksekusi Semgrep audit untuk `dashboard_travego` dan `dashboard-pusat` ke repo `public-runner`.

## Prasyarat Secret di `public-runner`
Tambahkan secret **`SYNC_PAT`** (Fine-grained PAT atau GitHub App installation token) dengan akses ke `adicore/dashboard_travego` dan `adicore/dashboard-pusat`:
- Repository permissions:
  - **Contents**: Read & Write (untuk checkout repo target dan push `security-reports/`)
  - **Pull requests**: Read & Write (jika memakai `persist_mode: pr`)

## Cara Menjalankan
1. Buka tab **Actions** di repo `adicore/public-runner`.
2. Pilih **Central Security Audit (Dashboard System)**.
3. Klik **Run workflow**:
   - `repos`: `dashboard_travego,dashboard-pusat` (atau salah satu)
   - `persist_mode`: `direct` (default; langsung commit dan push ke `main` repo target) atau `pr` (membuat pull request, berguna jika `main` dilindungi branch protection)
4. Hasil tersimpan di **Artifacts** (`security-reports-<repo>-<run_id>`) dan di folder `security-reports/` repo target (`semgrep-latest.json` dan `SEMGREP_TRIAGE.md`).
