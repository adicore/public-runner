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

## Dokumen standar wajib
- `design.md` — standar UI/antislop. Wajib untuk tugas yang menyentuh tampilan.
- `security.md` — standar keamanan. Wajib untuk semua tugas backend, auth, API, input, workflow, dan fitur baru.
- `engineering.md` — standar rekayasa & kualitas. Wajib untuk semua perubahan kode.

## Pemetaan tugas → dokumen
- Migrasi/tweak UI: baca `design.md`.
- Fitur baru: baca `design.md`, `security.md`, `engineering.md`.
- Perbaikan celah keamanan: baca `security.md`, `engineering.md`; baca `design.md` jika menyentuh UI.
- Bug fix: baca `engineering.md`; baca `security.md` jika terkait auth/input/data.
- Workflow/deploy (`public-runner`): baca `security.md` dan `engineering.md` di `public-runner`.

## Aturan wajib saat tugas fitur/keamanan
- Jangan mengubah file terlarang: `src/templates/github-templates.js` (travego), `src/client-worker-bundled.js` (pusat), `dashboard-assets/**`, `dist/**`, workflow/deploy tanpa izin.
- Jangan menjalankan deploy/sync/obfuscate.
- Jangan menyalin secret ke laporan/jawaban.
- Sebelum implementasi fitur baru atau perbaikan keamanan yang berisiko: tulis rencana singkat (risiko, file terdampak, cara uji, rollback), lalu implementasikan jika sudah jelas; jika ambigu, tanyakan dulu.
- Setelah selesai: laporkan file diubah, risiko, cara uji, dan konfirmasi checklist `security.md` + `engineering.md`.