# AGENTS.md - public-runner (GitHub Actions Hub)

## Peran repo
Pusat GitHub Actions untuk deploy, sinkronisasi, backup, audit, operasi massal, dan sinkronisasi Graphify untuk seluruh klien/proyek Cloudflare.

## Rujukan lintas repo (baca lebih dulu jika tersedia)
- `../docs/PRODUCT.md` - ruang lingkup produk, aktor, fitur inti per repo.
- `../docs/ARCHITECTURE.md` - alur deploy/sync, binding Cloudflare, kontrak lintas repo, Graphify.
- `../docs/ROADMAP.md` - status migrasi, backlog, known issues.
- Jika file di atas tidak ada (mis. repo di-clone terpisah), lanjutkan dengan `AGENTS.md` repo ini saja.
- Jangan menyalin isi `docs/*` ke repo ini.

## Alur utama
- `sync-travego-assets.yml` menyinkronkan `dashboard_travego/assets` -> `dashboard-assets`.
- `deploy-travego.yml` / `obfuscate-deploy.yml` mendeploy proyek klien.
- `deploy-pusat.yml` mendeploy panel pusat.
- Workflow `mass-*` menjalankan operasi massal ke klien.
- `nuke-client.yml` bersifat destruktif.
- `central-security-audit.yml` menjalankan Semgrep untuk `dashboard_travego` dan `dashboard-pusat`, lalu menyimpan `security-reports/` ke repo target memakai secret `SYNC_PAT` (lihat `CENTRAL_SECURITY_AUDIT.md`).
- `sync-graphify.yml` menjalankan `scripts/sync-graphify.js` -> `scripts/run_graphify.py` untuk membangun/memperbarui `graphify-out/` di repo target (`dashboard-pusat`, `dashboard_travego`, `public-runner`) secara lokal tanpa LLM dan mem-push hasilnya.
- `trigger-graphify.yml` berada di repo `dashboard_travego` dan `dashboard-pusat` untuk memicu `repository_dispatch` (`event_type: sync-graphify`) ke `public-runner`.

## Aturan untuk agen
- Baca dan pahami workflow sebelum mengedit file di `.github/workflows/` atau `scripts/`.
- Jangan menjalankan workflow, mengubah trigger, atau mengubah secret/variable tanpa instruksi eksplisit pengguna.
- Jangan menghapus atau melemahkan langkah verifikasi/audit (`drift-check.yml`, `verify-token-scopes.yml`, `audit-*.yml`).
- Perubahan pada workflow sinkronisasi/deploy harus mempertahankan nama workflow dan input yang sudah dipakai proyek lain, kecuali diminta eksplisit.
- Jangan mengubah `dashboard-assets/**`, `dashboard_travego/src/templates/github-templates.js`, atau `dashboard-pusat/src/client-worker-bundled.js` dan file bundle varian `dashboard-pusat/src/client-worker-*.js` secara manual dari repo ini. File bundle hanya ditulis oleh workflow deploy `deploy-travego.yml`.
- Jika tugas hanya migrasi UI di `dashboard_travego/assets`, jangan sentuh `public-runner` kecuali memang perlu menyesuaikan workflow sync/deploy.

## Dokumen standar wajib
- `design.md` - standar UI/antislop. Tidak ada di repo ini; tersedia di `dashboard_travego` dan `dashboard-pusat`. Wajib hanya untuk tugas yang menyentuh tampilan di repo tersebut.
- `security.md` - standar keamanan. Wajib untuk semua tugas backend, auth, API, input, workflow, dan fitur baru.
- `engineering.md` - standar rekayasa & kualitas. Wajib untuk semua perubahan kode.

## Pemetaan tugas -> dokumen
- Migrasi/tweak UI: baca `design.md` di repo yang bersangkutan (`dashboard_travego` atau `dashboard-pusat`).
- Fitur baru: baca `security.md`, `engineering.md`, dan `design.md` (jika menyentuh UI).
- Perbaikan celah keamanan: baca `security.md`, `engineering.md`; baca `design.md` jika menyentuh UI.
- Bug fix: baca `engineering.md`; baca `security.md` jika terkait auth/input/data.
- Workflow/deploy (`public-runner`): baca `security.md` dan `engineering.md` di `public-runner`.

## Aturan wajib saat tugas fitur/keamanan
- Jangan mengubah file terlarang: `src/templates/github-templates.js` (travego), `src/client-worker-*.js` (pusat; hanya workflow deploy), `dashboard-assets/**`, `dist/**`, workflow/deploy tanpa izin.
- Jangan menjalankan deploy/sync/obfuscate.
- Jangan menyalin secret ke laporan/jawaban.
- Sebelum implementasi fitur baru atau perbaikan keamanan yang berisiko: tulis rencana singkat (risiko, file terdampak, cara uji, rollback), lalu implementasikan jika sudah jelas; jika ambigu, tanyakan dulu.
- Setelah selesai: laporkan file diubah, risiko, cara uji, dan konfirmasi checklist `security.md` + `engineering.md`.

## Build, Sync & Aset Multi-Varian
- `dashboard_travego/.github/workflows/trigger-deploy.yml` membaca path file yang berubah via `scripts/resolve-deploy-variants.js` dan mengirim `client_payload.variants` ke `deploy-travego.yml`. Semua varian dibangun ke `dist/`, tetapi workflow hanya menulis/men-push `dashboard-pusat/src/client-worker-v2_travel.js` untuk perubahan khusus `v2_travel`, `dashboard-pusat/src/client-worker-v3_ecommerce.js` untuk perubahan khusus `v3_ecommerce`, dan semua file untuk perubahan kode bersama. File varian lain tidak ditimpa.
- `deploy-travego.yml` dan `scripts/mass-deploy-clients.js` (di `dashboard_travego`) wajib membangun dan mengirim bundle sesuai `dashboard_version` masing-masing klien (`v1_blog`, `v2_travel`, `v3_ecommerce`) + menjalankan leak check sebelum push/deploy. File `dashboard-pusat/src/client-worker-*.js` adalah hasil build otomatis; jangan diedit manual.
- `obfuscate-deploy.yml` dan `sync-travego-assets.yml` tidak boleh menimpa path aset `v1_blog` ketika menambahkan aset `variants/v2_travel/` dan `variants/v3_ecommerce/`.
- `sync-widget-templates.yml` (`TARGET_TEMPLATE_ID: 'tpl_blog_v1'`) **hanya** berlaku untuk `v1_blog`; jangan disinkronkan ke `v2_travel` atau `v3_ecommerce`.

## Pipeline Graphify lokal (script & workflow)
- File yang terkait pipeline Graphify: `scripts/run_graphify.py`, `scripts/sync-graphify.js`, `.github/workflows/sync-graphify.yml`.
- Jangan melemahkan atau menghapus:
 * sanitasi stdout/stderr CLI (`emit_summary`, `logSanitizedCliSummary`),
 * pemeriksaan secret leak (`SECRET_VALUE_PATTERNS`, `TOKEN_LEAK_BLOCKED`, `SYNC_PAT`/`GITHUB_TOKEN` tidak diteruskan ke CLI),
 * validasi path/symlink (`OUTPUT_PATH_TRAVERSAL`, `SYMLINK_BLOCKED`, `FORBIDDEN_TARGET_DIRS`),
 * allowlist repo (`ALLOWED_REPOS`) dan target dir (`graphify-out`).
- Jangan mengubah trigger/permission `sync-graphify.yml` tanpa instruksi eksplisit.
- Pastikan workflow deploy/sync lain (`deploy-*.yml`, `sync-travego-assets.yml`, `obfuscate-deploy.yml`, dll.) memiliki `paths-ignore: graphify-out/**` agar commit graph tidak memicu deploy ulang.
- `[skip ci]` pada pesan commit Graphify TIDAK menghentikan workflow GitHub Actions lain; `paths-ignore` di masing-masing workflow tetap wajib.
- Jangan mengedit manual file di `graphify-out/**` dan jangan commit `graphify-out/cache/`.

## graphify (Graphify Cloud MCP)
- Proyek ini terhubung ke Graphify Cloud melalui MCP server `graphify`.
- Untuk pertanyaan struktural - hubungan antar workflow, workflow mana yang memanggil script tertentu, alur deploy/sync/backup/audit/massal, input/output script, atau dampak perubahan workflow - gunakan output lokal `graphify-out/` sebagai sumber utama (lihat bagian `Graphify local output`), dan jadikan tool MCP `graphify` sebagai pelengkap/fallback saat terhubung dan kuota harian tersedia.
- Scope repo: HANYA `public-runner` (`.github/workflows/**` dan `scripts/**`). Jangan mencampur hasil graph dari `dashboard_travego` atau `dashboard-pusat`.
- Graph Graphify Cloud mengikuti branch default (`main`) yang sudah di-push. Untuk perubahan lokal yang belum di-commit/push, baca file lokal secara langsung.
- Temuan dari graph BUKAN izin untuk menjalankan atau mengubah workflow. Workflow berikut tetap berisiko tinggi/destruktif dan wajib instruksi eksplisit pengguna sebelum diedit atau dijalankan:
 * `nuke-client.yml`
 * `mass-push.yml`, `mass-purge-cache.yml`, `mass-token-scopes.yml`
 * `deploy-travego.yml`, `deploy-pusat.yml`, `obfuscate-deploy.yml`
 * `backup-repos-to-github.yml`, `sync-*.yml`, `drift-check.yml`, `onboarding-deploy.yml`
- Jangan pernah menyalin secret, token, credential, atau isi GitHub Secrets ke jawaban/laporan.
- Tetap patuhi aturan proyek: jangan mengedit `dashboard-assets/**`, `dashboard_travego/src/templates/github-templates.js`, `dashboard-pusat/src/client-worker-*.js`, atau melemahkan langkah audit/verifikasi tanpa izin.

## Graphify local output
- Snapshot graph kode tersedia di `graphify-out/GRAPH_REPORT.md` dan `graphify-out/graph.json` (diperbarui otomatis via GitHub Actions).
- Untuk pertanyaan arsitektur, alur data, atau relasi fungsi:
  1. PRIORITASKAN baca `graphify-out/GRAPH_REPORT.md` atau gunakan pencarian terbatas di `graphify-out/graph.json` (snapshot lokal tanpa kuota harian).
  2. Gunakan tool MCP `graphify` (Graphify Cloud) hanya sebagai pelengkap/fallback bila terhubung, kuota harian tersedia, atau butuh query relasi lintas-file secara live.
  3. Jika keduanya tidak mencakup perubahan lokal yang belum di-push, lakukan `grep`/baca file lokal secara langsung.
- Jangan mengedit file di dalam `graphify-out/**` secara manual.
- Jangan commit `graphify-out/cache/` jika ada.