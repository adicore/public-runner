# AGENTS.md — public-runner (GitHub Actions Hub)

## Peran repo
Pusat GitHub Actions untuk deploy, sinkronisasi, backup, audit, dan operasi massal seluruh klien/proyek Cloudflare.

## Alur utama
- `sync-travego-assets.yml` menyinkronkan `dashboard_travego/assets` → `dashboard-assets`.
- `deploy-travego.yml` / `obfuscate-deploy.yml` mendeploy proyek klien.
- `deploy-pusat.yml` mendeploy panel pusat.
- Workflow `mass-*` menjalankan operasi massal ke klien.
- `nuke-client.yml` bersifat destruktif.

## Aturan untuk agen
- Baca dan pahami workflow sebelum mengedit file di `.github/workflows/` atau `scripts/`.
- Jangan menjalankan workflow, mengubah trigger, atau mengubah secret/variable tanpa instruksi eksplisit pengguna.
- Jangan menghapus atau melemahkan langkah verifikasi/audit (`drift-check.yml`, `verify-token-scopes.yml`, `audit-*.yml`).
- Perubahan pada workflow sinkronisasi/deploy harus mempertahankan nama workflow dan input yang sudah dipakai proyek lain, kecuali diminta eksplisit.
- Jangan mengubah `dashboard-assets/**`, `dashboard_travego/src/templates/github-templates.js`, atau `dashboard-pusat/src/client-worker-bundled.js` dari repo ini.
- Jika tugas hanya migrasi UI di `dashboard_travego/assets`, jangan sentuh `public-runner` kecuali memang perlu menyesuaikan workflow sync/deploy.