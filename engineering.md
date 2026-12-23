# engineering.md — Standar Rekayasa & Kualitas

## Prinsip kerja
- Satu tugas = satu perubahan fokus. Jangan mencampur refactor besar dengan fitur.
- Jangan mengedit file generated/bundled (`dist/**`, `src/templates/github-templates.js`, `src/client-worker-bundled.js`, `src/client-worker-v1_blog.js`, `src/client-worker-v2_travel.js`, `src/client-worker-v3_ecommerce.js`) atau folder terlarang lain. File bundle di `dashboard-pusat/src/` hanya diperbarui oleh workflow deploy.
- Pertahankan kompatibilitas mundur API dan data kecuali diminta eksplisit.

## Perubahan data & API
- Migrasi D1 harus aditif (tambah kolom/tabel), tidak menghapus/mengganti kolom secara destruktif tanpa rencana rollback.
- Jangan mengubah nama field/endpoint yang dipakai client lain tanpa versi/kompatibilitas.
- Perubahan perilaku besar sebaiknya di balik feature flag atau dapat di-rollback.
- Untuk operasi massal: sediakan dry-run/konfirmasi dan catat audit log.

## Struktur & kode
- Vanilla JS modular; gunakan event delegation di shell/outlet; hindari global yang tidak perlu.
- Tidak ada `console.log` berisi PII/secret di produksi.
- Tangani error secara eksplisit; jangan menelan error tanpa log yang aman.
- Jangan menambah dependency baru tanpa alasan kuat dan izin pengguna.
- Jangan mengubah konfigurasi build/deploy (`wrangler.toml`, workflow, `build-sync.js`, obfuscator) saat tugas fitur/UI biasa.

## Testing & verifikasi
- Setiap fitur/perbaikan wajib punya cara uji: test otomatis bila ada, atau langkah manual yang jelas.
- Uji alur kritis: login/auth, create/update/delete, filter, pagination, aksi massal, error state.
- Jika menyentuh UI: cek keyboard, fokus, empty/loading/error state, dan kepatuhan `design.md`.
- Jika menyentuh keamanan: uji akses tanpa auth, akses lintas klien (IDOR), input tidak valid, dan pastikan error tidak bocor.

## Alur kerja
- Kerjakan di branch terpisah bila memungkinkan; jangan langsung mengubah produksi.
- Jangan menjalankan deploy/sync/obfuscate tanpa instruksi eksplisit.
- Laporkan perubahan: file yang diubah, ringkasan, risiko, cara uji, rollback.

## Definition of Done
- [ ] Fungsi lama tetap berjalan (regression dicek).
- [ ] Atribut fungsional (`id`, `name`, `data-action`, `data-id`, `href`, `fetch`, handler) tidak rusak.
- [ ] Kepatuhan `design.md` (jika UI) dan `security.md` (selalu).
- [ ] Tidak ada file terlarang yang disentuh.
- [ ] Tidak ada secret/credential di kode/laporan.
- [ ] Laporan perubahan + langkah uji disertakan.