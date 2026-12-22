---
name: bug-hunter
description: Deteksi bug pada GitHub Actions YAML, scripts/*.js, dan scripts/*.py di public-runner (quoting shell, exit code, path/symlink, error handling GitHub/Cloudflare API, concurrency, dan mismatch nama env var). Gunakan saat workflow gagal atau sebelum merge perbaikan script.
---

# bug-hunter (public-runner)

Identifikasi akar masalah dan bug tersembunyi pada `.github/workflows/*.yml`, `scripts/*.js`, dan `scripts/*.py` tanpa mengeksekusi workflow produksi.

## Rujukan & Batas

- Baca `engineering.md` dan `AGENTS.md` (serta `security.md` bila terkait secret/auth/input).
- Gunakan `graphify-out/GRAPH_REPORT.md` untuk melacak workflow mana yang memanggil script terkait (scope hanya `public-runner`).
- Jangan menjalankan workflow, deploy, sync, atau mengubah trigger/secret tanpa instruksi eksplisit.

## Langkah Pemeriksaan

1. **Workflow YAML (`.github/workflows/*.yml`)**
   - Cek shell error handling (`set -euo pipefail` pada bash step yang menjalankan beberapa perintah).
   - Cek quoting variabel shell (`"$VAR"`) terutama path yang bisa berisi spasi atau karakter khusus.
   - Cek blok `concurrency:` agar dua run pada target repo yang sama tidak saling menimpa (mis. push `graphify-out/` atau sync aset).
   - Cek konsistensi nama env var di blok `env:` workflow vs yang dibaca `process.env.*` / `os.environ` di dalam `scripts/*`.
   - Cek kondisi `if:` agar kegagalan langkah penting tidak terlewat atau tersamarkan `continue-on-error: true`.
   - Cek sintaks `paths-ignore:` dan trigger `repository_dispatch` / `workflow_dispatch`.

2. **Node.js & Python Scripts (`scripts/*.js`, `scripts/*.py`)**
   - Cek `git` command edge case (mis. repo kosong tanpa tags/refs, `show-ref` exit code 1, detached HEAD, non-fast-forward push).
   - Cek pemanggilan async tanpa `await`, `fetch` tanpa cek `res.ok`, rate limit GitHub API (`403`/`429`), dan pagination API.
   - Cek error handling file system (file tidak ada, izin baca, path traversal, symlink).
   - Cek sanitasi error output agar stack trace atau stderr yang gagal tetap jelas tanpa membocorkan token.

3. **Format Laporan & Verifikasi**
   - Cantumkan file, baris/step, skenario gagal, akar masalah, perbaikan minimal, dan cara uji lokal/dry-run yang aman (mis. `node --check`, `python3 -m py_compile`, atau linting YAML).
