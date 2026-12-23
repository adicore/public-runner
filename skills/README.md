# Skills — public-runner

Koleksi skill terstruktur untuk agen AI dan developer saat mengaudit, memperbaiki, atau memverifikasi workflow GitHub Actions dan script otomasi pada `public-runner`.

## Daftar Skill

| Skill | Lokasi | Fokus Utama |
|---|---|---|
| `workflow-security-audit` | `skills/workflow-security-audit/SKILL.md` | Audit keamanan `.github/workflows/*.yml` dan `scripts/**` (pin SHA, secret echo, script injection, permissions, workflow berisiko tinggi). |
| `bug-hunter` | `skills/bug-hunter/SKILL.md` | Deteksi bug shell/YAML/Node/Python, error handling API GitHub/Cloudflare, path/symlink handling, dan concurrency. |
| `graphify-guard` | `skills/graphify-guard/SKILL.md` | Penjaga integritas pipeline Graphify (`run_graphify.py`, `sync-graphify.js`, `sync-graphify.yml`, `reusable-gdrive-sync.yml`, dan `paths-ignore`). |
| `sync-contract-check` | `skills/sync-contract-check/SKILL.md` | Validasi kontrak `workflow_dispatch`/`repository_dispatch`, input/payload, secret lintas repo, dan batas repo read-only. |

## Workflow Berisiko Tinggi (Jangan Diubah/Dijalankan Tanpa Instruksi Eksplisit)

- Destruktif: `nuke-client.yml`
- Operasi massal: `mass-push.yml`, `mass-purge-cache.yml`, `mass-token-scopes.yml`
- Deploy & obfuscate: `deploy-travego.yml`, `deploy-pusat.yml`, `obfuscate-deploy.yml`, `onboarding-deploy.yml`
- Sync/backup/audit: `backup-repos-to-github.yml`, `sync-*.yml`, `drift-check.yml`, `verify-token-scopes.yml`, `audit-*.yml`

Jangan pernah mengubah repo target terlarang dari sini (`dashboard-assets/**`, `dashboard_travego/src/templates/github-templates.js`, `dashboard-pusat/src/client-worker-*.js`; file bundle hanya ditulis workflow deploy).

## Cara Menautkan ke `AGENTS.md` (Opsional)

File `AGENTS.md` tidak diubah otomatis pada branch ini. Saat merge ke `main`, tambahkan bagian berikut ke `AGENTS.md`:

```markdown
## Daftar Skill Repo
- `skills/workflow-security-audit/SKILL.md` — audit keamanan GitHub Actions dan script runner.
- `skills/bug-hunter/SKILL.md` — pencarian bug pada workflow YAML, Node.js, dan Python scripts.
- `skills/graphify-guard/SKILL.md` — penjaga sanitasi, secret-leak guard, dan `paths-ignore` pipeline Graphify.
- `skills/sync-contract-check/SKILL.md` — validasi kontrak dispatch/input/secret lintas repo.
```
