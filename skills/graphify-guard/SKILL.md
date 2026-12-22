---
name: graphify-guard
description: Penjaga integritas pipeline Graphify lokal di public-runner (scripts/run_graphify.py, scripts/sync-graphify.js, .github/workflows/sync-graphify.yml, reusable-gdrive-sync.yml, serta aturan paths-ignore di workflow deploy/sync). Gunakan setiap kali ada tugas yang menyentuh Graphify atau workflow deploy/sync.
---

# graphify-guard (public-runner)

Pastikan keamanan, isolasi path, sanitasi log, dan pencegahan loop CI pada pipeline Graphify di `public-runner`.

## File Kritis Pipeline

- `scripts/run_graphify.py`
- `scripts/sync-graphify.js`
- `.github/workflows/sync-graphify.yml`
- `.github/workflows/reusable-gdrive-sync.yml`

**Larangan Keras:** Jangan mengubah file-file di atas tanpa instruksi eksplisit pengguna yang menyebut file/path tersebut.

## Kontrol Keamanan yang Tidak Boleh Dilemahkan atau Dihapus

1. **Sanitasi Output CLI:** pertahankan `emit_summary` (Python) dan `logSanitizedCliSummary` (JS) agar stdout/stderr CLI tidak membocorkan informasi sensitif.
2. **Pemeriksaan Secret Leak:** pertahankan `SECRET_VALUE_PATTERNS`, `TOKEN_LEAK_BLOCKED`, serta pastikan `SYNC_PAT` / `GITHUB_TOKEN` **tidak diteruskan** ke subprocess CLI Graphify.
3. **Validasi Path & Symlink:** pertahankan `OUTPUT_PATH_TRAVERSAL`, `SYMLINK_BLOCKED`, dan `FORBIDDEN_TARGET_DIRS`.
4. **Allowlist Repo & Direktori Target:** pertahankan `ALLOWED_REPOS` (`dashboard-pusat`, `dashboard_travego`, `public-runner`) dan target direktori `graphify-out` (jangan commit `graphify-out/cache/`).
5. **Trigger & Dispatch Google Drive:** pertahankan guard `UPDATED` sebelum `scripts/sync-graphify.js` mengirim `repository_dispatch` (`event_type: sync-repo-to-gdrive`) memakai `SYNC_PAT` ke `reusable-gdrive-sync.yml` (`--quiet`).

## Aturan `paths-ignore` pada Workflow Deploy & Sync

- Commit otomatis Graphify menggunakan `[skip ci]`, tetapi **`[skip ci]` tidak menghentikan seluruh workflow GitHub Actions lain**.
- Karena itu, setiap workflow deploy/sync (`deploy-*.yml`, `sync-travego-assets.yml`, `obfuscate-deploy.yml`, dll.) **wajib** memiliki:
  ```yaml
  paths-ignore:
    - 'graphify-out/**'
  ```
- Saat meninjau workflow baru atau modifikasi trigger push, tandai sebagai temuan bila `paths-ignore: graphify-out/**` hilang.

## Format Laporan

- Status masing-masing guard (`INTACT` / `WEAKENED` / `MISSING`), daftar workflow yang sudah/belum memiliki `paths-ignore: graphify-out/**`, serta risiko loop/kebocoran bila ditemukan pelanggaran.
