# Central Security Audit via `public-runner`

Workflow ini memindahkan eksekusi Semgrep audit untuk `dashboard_travego` dan `dashboard-pusat` ke repo `public-runner`.

## Prasyarat Secret di `public-runner`
Tambahkan secret **`AUDIT_GITHUB_TOKEN`** (Fine-grained PAT atau GitHub App installation token) dengan akses ke `adicore/dashboard_travego` dan `adicore/dashboard-pusat`:
- Repository permissions:
  - **Contents**: Read & Write (untuk checkout repo target dan push/PR `security-reports/`)
  - **Pull requests**: Read & Write (jika memakai `persist_mode: pr`)

## Cara Menjalankan
1. Buka tab **Actions** di repo `adicore/public-runner`.
2. Pilih **Central Security Audit (Dashboard System)**.
3. Klik **Run workflow**:
   - `repos`: `dashboard_travego,dashboard-pusat` (atau salah satu)
   - `persist_mode`: `pr` (disarankan agar tidak bentrok branch protection `main`) atau `direct`
4. Hasil tersimpan di **Artifacts** (`security-reports-<repo>-<run_id>`) dan dikirim ke folder `security-reports/` repo target.
