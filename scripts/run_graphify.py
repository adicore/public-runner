#!/usr/bin/env python3
"""
public-runner/scripts/run_graphify.py

Menjalankan paket graphifyy secara otomatis dan lokal (tanpa LLM/API key)
di atas salinan repo yang sudah disaring (.graphifyignore + hard-exclude file sensitif).
Seluruh stdout/stderr mentah dari CLI dibungkam agar nama file, path, atau potongan
kode repo privat tidak pernah tercetak di log publik GitHub Actions.
"""

from __future__ import annotations

from functools import lru_cache
import importlib.metadata
import importlib.util
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import time

# Batas keamanan salinan input untuk pemindaian
MAX_SCAN_FILE_BYTES = 2 * 1024 * 1024
MAX_SCAN_TOTAL_FILES = 10_000
HELP_TIMEOUT_SEC = 20
TOTAL_CLI_BUDGET_SEC = 240

HARD_EXCLUDE_DIRS = {
    ".git",
    ".github",
    "node_modules",
    "dist",
    "__pycache__",
    ".venv",
    "venv",
    ".pytest_cache",
    ".mypy_cache",
}

FORBIDDEN_FILE_PATTERNS = [
    re.compile(r"^\.env(\..+)?$", re.IGNORECASE),
    re.compile(r"^\.dev\.vars(\..+)?$", re.IGNORECASE),
    re.compile(r"^clients\.json$", re.IGNORECASE),
    re.compile(r"^\.git$", re.IGNORECASE),
    re.compile(r"^\.gitconfig$", re.IGNORECASE),
    re.compile(r"^\.npmrc$", re.IGNORECASE),
    re.compile(r"^id_rsa", re.IGNORECASE),
    re.compile(r"\.(pem|key|p12|pfx)$", re.IGNORECASE),
]

TRANSIENT_OUT_NAMES = {
    "__pycache__",
    ".pytest_cache",
    ".DS_Store",
    "Thumbs.db",
}

# Direktori root di dalam graphify-out/ yang dilarang di-commit (sesuai AGENTS.md)
EXCLUDED_OUT_ROOT_DIRS = {
    "cache",
}

ROOT_OUTPUT_CANDIDATES = {
    "graph.json",
    "graph.html",
    "graph.md",
    "graph_report.md",
    "manifest.json",
}

CANDIDATE_SUBCOMMANDS = [
    "update",
    "extract",
    "build",
    "scan",
    "index",
]

ALLOWLIST_CAPS_SUBCOMMANDS = [
    "update",
    "extract",
    "build",
    "graph",
    "scan",
    "index",
    "run",
    "analyze",
    "export",
    "report",
    "init",
    "query",
    "install",
]

SAFE_LOCAL_FLAGS = [
    "--no-llm",
    "--code-only",
    "--ast-only",
    "--skip-llm",
    "--no-semantic",
    "--offline",
    "--local",
]

ALLOWED_OUTPUT_FLAGS = [
    "--output",
    "--out",
    "-o",
]

VERSION_RE = re.compile(r"^[0-9][0-9A-Za-z.+-]{0,23}$")
TARGET_DIR_RE = re.compile(r"^[A-Za-z0-9_-]{1,32}$")


def emit_summary(**fields: str) -> None:
    parts = ["[GRAPHIFY-CLI]"]
    for key, val in fields.items():
        clean_key = re.sub(r"[^a-z_]", "", str(key).lower())
        clean_val = re.sub(r"[^A-Za-z0-9.,:_-]", "", str(val))
        if clean_key and clean_val:
            parts.append(f"{clean_key}={clean_val}")
    line = " ".join(parts)[:195]
    sys.stdout.write(line + "\n")
    sys.stdout.flush()


def is_forbidden_name(name: str) -> bool:
    return any(pat.search(name) for pat in FORBIDDEN_FILE_PATTERNS)


@lru_cache(maxsize=256)
def _glob_to_regex(pat: str) -> re.Pattern[str]:
    """Konversi pola glob ala .gitignore menjadi regex full-match ('*' dan '?' tidak melintasi '/')."""
    i = 0
    n = len(pat)
    out: list[str] = ["^"]
    while i < n:
        ch = pat[i]
        if ch == "*":
            if i + 1 < n and pat[i + 1] == "*":
                if i + 2 < n and pat[i + 2] == "/":
                    out.append("(?:.*/)?")
                    i += 3
                else:
                    out.append(".*")
                    i += 2
            else:
                out.append("[^/]*")
                i += 1
        elif ch == "?":
            out.append("[^/]")
            i += 1
        elif ch == "[":
            j = i + 1
            if j < n and pat[j] in ("!", "^"):
                j += 1
            if j < n and pat[j] == "]":
                j += 1
            while j < n and pat[j] != "]":
                j += 1
            if j >= n:
                out.append(r"\[")
                i += 1
            else:
                cls = pat[i + 1 : j]
                if cls.startswith("!"):
                    cls = "^" + cls[1:]
                cls = cls.replace("\\", "\\\\")
                out.append(f"[{cls}]")
                i = j + 1
        else:
            out.append(re.escape(ch))
            i += 1
    out.append("$")
    return re.compile("".join(out))


def parse_graphifyignore(repo_dir: Path) -> list[tuple[bool, bool, str]]:
    """
    Mengembalikan list rule: (is_dir_only, is_anchored, pattern_posix).
    Mendukung komentar #, baris kosong, trailing /, leading /, dan glob ala .gitignore.
    """
    ignore_file = repo_dir / ".graphifyignore"
    if not ignore_file.is_file() or ignore_file.is_symlink():
        return []
    rules: list[tuple[bool, bool, str]] = []
    try:
        raw = ignore_file.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return []
    for raw_line in raw.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or line.startswith("!"):
            continue
        line = line.replace("\\", "/")
        dir_only = line.endswith("/")
        if dir_only:
            line = line.rstrip("/")
        anchored = line.startswith("/")
        if anchored:
            line = line.lstrip("/")
        if not anchored and "/" in line and not line.startswith("**/"):
            anchored = True
        line = re.sub(r"(?:\*\*/)+", "**/", line)
        if line:
            rules.append((dir_only, anchored, line))
    return rules


def matches_ignore(rel_posix: str, is_dir: bool, rules: list[tuple[bool, bool, str]]) -> bool:
    norm_rel = rel_posix.strip("/")
    if not norm_rel:
        return False
    parts = PurePosixPath(norm_rel).parts
    base_name = parts[-1]
    for dir_only, anchored, pat in rules:
        rx = _glob_to_regex(pat)
        if anchored or "/" in pat:
            if rx.match(norm_rel) and (not dir_only or is_dir):
                return True
            for idx in range(1, len(parts)):
                if rx.match("/".join(parts[:idx])):
                    return True
            continue
        if rx.match(base_name) and (not dir_only or is_dir):
            return True
        if any(rx.match(seg) for seg in parts[:-1]):
            return True
    return False


def build_safe_scan_dir(repo_dir: Path, scan_dir: Path, target_dir: str) -> None:
    if scan_dir.exists():
        shutil.rmtree(scan_dir)
    scan_dir.mkdir(parents=True, exist_ok=True, mode=0o700)

    ignore_rules = parse_graphifyignore(repo_dir)
    repo_real = repo_dir.resolve()
    copied_files = 0

    for root, dirnames, filenames in os.walk(repo_real, followlinks=False):
        root_path = Path(root)
        rel_root = root_path.relative_to(repo_real)

        kept_dirs: list[str] = []
        for d in sorted(dirnames):
            full_d = root_path / d
            if full_d.is_symlink():
                continue
            if d in HARD_EXCLUDE_DIRS or d == target_dir or is_forbidden_name(d):
                continue
            rel_d = (rel_root / d).as_posix() if rel_root != Path(".") else d
            if matches_ignore(rel_d, True, ignore_rules):
                continue
            kept_dirs.append(d)
        dirnames[:] = kept_dirs

        for fname in sorted(filenames):
            full_f = root_path / fname
            if full_f.is_symlink():
                continue
            if is_forbidden_name(fname):
                continue
            rel_f = (rel_root / fname).as_posix() if rel_root != Path(".") else fname
            if fname != ".graphifyignore" and matches_ignore(rel_f, False, ignore_rules):
                continue
            try:
                st = full_f.lstat()
            except OSError:
                continue
            if not full_f.is_file() or st.st_size > MAX_SCAN_FILE_BYTES:
                continue
            copied_files += 1
            if copied_files > MAX_SCAN_TOTAL_FILES:
                raise RuntimeError("SCAN_FILE_LIMIT")
            dest_f = scan_dir / rel_f
            dest_f.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(full_f, dest_f)

    # Salin output graphify-out sebelumnya hanya bila cache/ pendukungnya ikut ada
    # agar mode inkremental tidak membaca manifest.json tanpa cache AST (yang tidak di-commit).
    old_out = repo_real / target_dir
    old_cache = old_out / "cache"
    has_old_cache = old_cache.exists() and not old_cache.is_symlink() and old_cache.is_dir()
    if old_out.exists() and not old_out.is_symlink() and old_out.is_dir() and has_old_cache:
        dest_out = scan_dir / target_dir
        for root, dirnames, filenames in os.walk(old_out, followlinks=False):
            rpath = Path(root)
            rel_r = rpath.relative_to(old_out)
            dirnames[:] = [
                d for d in sorted(dirnames)
                if not (rpath / d).is_symlink()
                and d not in TRANSIENT_OUT_NAMES
                and not is_forbidden_name(d)
            ]
            for fname in sorted(filenames):
                fp = rpath / fname
                if fp.is_symlink() or fname in TRANSIENT_OUT_NAMES or is_forbidden_name(fname):
                    continue
                rel_p = (rel_r / fname) if rel_r != Path(".") else Path(fname)
                df = dest_out / rel_p
                df.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(fp, df)


def get_safe_env(tmp_dir: Path) -> dict[str, str]:
    # Hanya teruskan environment minimal; tanpa PAT, GITHUB_TOKEN, atau API key LLM apa pun
    env = {
        "PATH": os.environ.get("PATH", "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"),
        "HOME": str(tmp_dir),
        "USER": os.environ.get("USER", "runner"),
        "LANG": "C.UTF-8",
        "LC_ALL": "C.UTF-8",
        "TMPDIR": str(tmp_dir),
        "PYTHONUTF8": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
        "NO_COLOR": "1",
        "TERM": "dumb",
    }
    ld_lib = os.environ.get("LD_LIBRARY_PATH")
    if ld_lib:
        env["LD_LIBRARY_PATH"] = ld_lib
    return env


def detect_graphify_version() -> str:
    for dist_name in ("graphifyy", "graphify"):
        try:
            ver = importlib.metadata.version(dist_name)
            if VERSION_RE.match(ver):
                return ver
            return "unknown"
        except importlib.metadata.PackageNotFoundError:
            continue
    return "missing"


def find_cli_prefix() -> list[str] | None:
    which_graphify = shutil.which("graphify")
    if which_graphify:
        return [which_graphify]

    py_bin_dir = Path(sys.executable).resolve().parent
    try:
        dist = importlib.metadata.distribution("graphifyy")
        for ep in dist.entry_points:
            if ep.group == "console_scripts":
                candidate = shutil.which(ep.name)
                if candidate:
                    return [candidate]
                local_bin = py_bin_dir / ep.name
                if local_bin.is_file() and os.access(local_bin, os.X_OK):
                    return [str(local_bin)]
    except importlib.metadata.PackageNotFoundError:
        pass

    if importlib.util.find_spec("graphify") is not None:
        return [sys.executable, "-m", "graphify"]

    return None


def capture_help_text(cmd: list[str], cwd: Path, env: dict[str, str]) -> str:
    try:
        res = subprocess.run(
            cmd,
            cwd=str(cwd),
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=HELP_TIMEOUT_SEC,
            text=True,
            errors="ignore",
        )
        return (res.stdout or "").lower()[:65536]
    except (OSError, subprocess.TimeoutExpired):
        return ""


def detect_subcommands(help_text: str, candidates: list[str]) -> list[str]:
    found: list[str] = []
    # Cari juga isi kurung kurawal argparse seperti {build,update,query}
    brace_tokens: set[str] = set()
    for match in re.finditer(r"\{([a-z0-9_,\s-]+)\}", help_text):
        for tok in match.group(1).split(","):
            t = tok.strip()
            if t:
                brace_tokens.add(t)

    for sub in candidates:
        if sub in brace_tokens:
            found.append(sub)
            continue
        pat = re.compile(rf"(?m)^[\s│|*•\-]{{0,16}}{re.escape(sub)}(?:\s|$|:|,|\[|\{{)")
        if pat.search(help_text):
            found.append(sub)
    return found


def detect_flag(help_text: str, candidates: list[str]) -> str | None:
    for flag in candidates:
        pat = re.compile(rf"(?<![a-z0-9-]){re.escape(flag)}(?![a-z0-9-])")
        if pat.search(help_text):
            return flag
    return None


def has_subcommand_section(help_text: str) -> bool:
    return bool(re.search(r"(?m)^\s*(?:commands|subcommands|positional arguments)\s*:", help_text) or "{" in help_text)


def snapshot_root_files(scan_dir: Path) -> dict[str, tuple[int, int]]:
    snap: dict[str, tuple[int, int]] = {}
    for entry in scan_dir.iterdir():
        if entry.is_file() and not entry.is_symlink():
            try:
                st = entry.stat()
                snap[entry.name] = (st.st_size, st.st_mtime_ns)
            except OSError:
                continue
    return snap


def has_nonempty_dir_output(out_dir: Path) -> bool:
    if not out_dir.exists() or out_dir.is_symlink() or not out_dir.is_dir():
        return False
    out_real = out_dir.resolve()
    for root, dirnames, filenames in os.walk(out_real, followlinks=False):
        rpath = Path(root)
        rel_r = rpath.relative_to(out_real)
        dirnames[:] = [
            d for d in dirnames
            if not (rpath / d).is_symlink()
            and d not in TRANSIENT_OUT_NAMES
            and not (rel_r == Path(".") and d.lower() in EXCLUDED_OUT_ROOT_DIRS)
            and not is_forbidden_name(d)
        ]
        for fname in filenames:
            fp = rpath / fname
            if (
                fp.is_symlink()
                or fname in TRANSIENT_OUT_NAMES
                or (rel_r == Path(".") and fname.lower() in EXCLUDED_OUT_ROOT_DIRS)
                or is_forbidden_name(fname)
            ):
                continue
            try:
                if fp.stat().st_size > 0:
                    return True
            except OSError:
                continue
    return False


def find_new_root_outputs(scan_dir: Path, before_snap: dict[str, tuple[int, int]]) -> list[Path]:
    found: list[Path] = []
    for entry in scan_dir.iterdir():
        if not entry.is_file() or entry.is_symlink():
            continue
        if entry.name.lower() not in ROOT_OUTPUT_CANDIDATES:
            continue
        try:
            st = entry.stat()
        except OSError:
            continue
        if st.st_size <= 0:
            continue
        prev = before_snap.get(entry.name)
        if prev is None or prev != (st.st_size, st.st_mtime_ns):
            found.append(entry)
    return found


def replace_repo_output(src_dir: Path | None, root_files: list[Path], repo_dir: Path, target_dir: str) -> int:
    repo_real = repo_dir.resolve()
    dest_dir = (repo_real / target_dir).resolve()
    if not str(dest_dir).startswith(str(repo_real) + os.sep):
        raise RuntimeError("OUTPUT_PATH_TRAVERSAL")
    if (repo_real / target_dir).is_symlink():
        raise RuntimeError("OUTPUT_SYMLINK_BLOCKED")

    # Pastikan hasil ada sebelum menghapus output lama
    tmp_stage = repo_real.parent / "out-stage"
    if tmp_stage.exists():
        shutil.rmtree(tmp_stage)
    tmp_stage.mkdir(parents=True, exist_ok=True, mode=0o700)
    stage_real = tmp_stage.resolve()

    try:
        count = 0
        if src_dir is not None and src_dir.exists() and not src_dir.is_symlink():
            src_real = src_dir.resolve()
            for root, dirnames, filenames in os.walk(src_real, followlinks=False):
                rpath = Path(root)
                rel_r = rpath.relative_to(src_real)
                dirnames[:] = [
                    d for d in sorted(dirnames)
                    if not (rpath / d).is_symlink()
                    and d not in TRANSIENT_OUT_NAMES
                    and not (rel_r == Path(".") and d.lower() in EXCLUDED_OUT_ROOT_DIRS)
                    and not is_forbidden_name(d)
                ]
                for fname in sorted(filenames):
                    fp = rpath / fname
                    if (
                        fp.is_symlink()
                        or fname in TRANSIENT_OUT_NAMES
                        or (rel_r == Path(".") and fname.lower() in EXCLUDED_OUT_ROOT_DIRS)
                        or is_forbidden_name(fname)
                    ):
                        continue
                    if not fp.is_file():
                        continue
                    rel_p = (rel_r / fname) if rel_r != Path(".") else Path(fname)
                    dest_f = (stage_real / rel_p).resolve()
                    if not str(dest_f).startswith(str(stage_real) + os.sep):
                        raise RuntimeError("OUTPUT_PATH_TRAVERSAL")
                    dest_f.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(fp, dest_f)
                    count += 1

        for rf in root_files:
            if (
                rf.is_symlink()
                or not rf.is_file()
                or rf.name.lower() in EXCLUDED_OUT_ROOT_DIRS
                or is_forbidden_name(rf.name)
            ):
                continue
            dest_f = (stage_real / rf.name).resolve()
            if not str(dest_f).startswith(str(stage_real) + os.sep):
                raise RuntimeError("OUTPUT_PATH_TRAVERSAL")
            shutil.copyfile(rf, dest_f)
            count += 1

        if count == 0:
            return 0

        if dest_dir.exists():
            shutil.rmtree(dest_dir)
        dest_dir.mkdir(parents=True, exist_ok=True)
        for root, dirnames, filenames in os.walk(stage_real, followlinks=False):
            rpath = Path(root)
            rel_r = rpath.relative_to(stage_real)
            for d in dirnames:
                (dest_dir / rel_r / d).mkdir(parents=True, exist_ok=True)
            for fname in filenames:
                shutil.copyfile(rpath / fname, dest_dir / rel_r / fname)

        return count
    finally:
        shutil.rmtree(tmp_stage, ignore_errors=True)


def build_attempts(
    cli_prefix: list[str],
    root_help: str,
    scan_dir: Path,
    target_dir: str,
    env: dict[str, str],
) -> tuple[list[tuple[str, list[str]]], str]:
    detected_caps = detect_subcommands(root_help, ALLOWLIST_CAPS_SUBCOMMANDS)
    detected_candidates = [c for c in CANDIDATE_SUBCOMMANDS if c in detected_caps]

    attempts: list[tuple[str, list[str]]] = []
    for sub in detected_candidates:
        sub_help = capture_help_text([*cli_prefix, sub, "--help"], scan_dir, env)
        safe_flag = detect_flag(sub_help, SAFE_LOCAL_FLAGS)
        out_flag = detect_flag(sub_help, ALLOWED_OUTPUT_FLAGS)

        extra_local = [safe_flag] if safe_flag else []
        if sub == "update":
            attempts.append((sub, [*cli_prefix, sub, ".", *extra_local]))
            attempts.append((sub, [*cli_prefix, sub, *extra_local]))
        elif out_flag:
            attempts.append((sub, [*cli_prefix, sub, ".", out_flag, target_dir, *extra_local]))
            attempts.append((sub, [*cli_prefix, sub, ".", *extra_local]))
        else:
            attempts.append((sub, [*cli_prefix, sub, ".", *extra_local]))
            attempts.append((sub, [*cli_prefix, sub, *extra_local]))

    # Hanya coba command root langsung (<cli> .) jika --help tidak mengharuskan subcommand
    if not attempts and not has_subcommand_section(root_help):
        safe_flag = detect_flag(root_help, SAFE_LOCAL_FLAGS)
        out_flag = detect_flag(root_help, ALLOWED_OUTPUT_FLAGS)
        extra = [safe_flag] if safe_flag else []
        if out_flag:
            attempts.append(("root", [*cli_prefix, ".", out_flag, target_dir, *extra]))
        attempts.append(("root", [*cli_prefix, ".", *extra]))

    caps_str = ",".join(detected_caps) if detected_caps else "none"
    return attempts, caps_str


def main() -> int:
    raw_repo = os.environ.get("GRAPHIFY_REPO_DIR", "").strip()
    raw_target = os.environ.get("GRAPHIFY_TARGET_DIR", "graphify-out").strip()
    raw_work = os.environ.get("GRAPHIFY_WORK_DIR", "").strip()

    if not raw_repo or not raw_work or not TARGET_DIR_RE.match(raw_target):
        emit_summary(code="INVALID_ARGS")
        return 11

    repo_dir = Path(raw_repo).resolve()
    work_dir = Path(raw_work).resolve()
    if not repo_dir.is_dir():
        emit_summary(code="MISSING_REPO_DIR")
        return 11

    ver = detect_graphify_version()
    cli_prefix = find_cli_prefix()
    if not cli_prefix:
        emit_summary(ver=ver, code="CLI_NOT_FOUND")
        return 10

    scan_dir = work_dir / "scan"
    cli_tmp = work_dir / "cli-tmp"
    cli_tmp.mkdir(parents=True, exist_ok=True, mode=0o700)
    env = get_safe_env(cli_tmp)

    try:
        build_safe_scan_dir(repo_dir, scan_dir, raw_target)
    except Exception:
        shutil.rmtree(scan_dir, ignore_errors=True)
        shutil.rmtree(cli_tmp, ignore_errors=True)
        emit_summary(ver=ver, code="SCAN_PREP_FAILED")
        return 11

    try:
        root_help = capture_help_text([*cli_prefix, "--help"], scan_dir, env)
        attempts, caps_str = build_attempts(cli_prefix, root_help, scan_dir, raw_target, env)

        if not attempts:
            emit_summary(ver=ver, caps=caps_str, code="UNSUPPORTED_CLI")
            return 12

        before_snap = snapshot_root_files(scan_dir)
        out_dir = scan_dir / raw_target
        deadline = time.monotonic() + TOTAL_CLI_BUDGET_SEC
        tried = 0
        timed_out = False

        for verb, cmd in attempts:
            remaining = deadline - time.monotonic()
            if remaining <= 2:
                timed_out = True
                break
            tried += 1
            try:
                res = subprocess.run(
                    cmd,
                    cwd=str(scan_dir),
                    env=env,
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=remaining,
                )
            except subprocess.TimeoutExpired:
                timed_out = True
                break
            except OSError:
                continue

            if res.returncode != 0:
                continue

            new_root_files = find_new_root_outputs(scan_dir, before_snap)
            has_dir = has_nonempty_dir_output(out_dir)
            if has_dir or new_root_files:
                copied = replace_repo_output(
                    out_dir if has_dir else None,
                    new_root_files,
                    repo_dir,
                    raw_target,
                )
                if copied > 0:
                    emit_summary(ver=ver, cmd=verb, files=str(copied), status="OK")
                    return 0

        if timed_out:
            emit_summary(ver=ver, tried=str(tried), caps=caps_str, code="CLI_TIMEOUT")
            return 14

        emit_summary(ver=ver, tried=str(tried), caps=caps_str, code="CLI_NO_OUTPUT")
        return 13
    finally:
        shutil.rmtree(scan_dir, ignore_errors=True)
        shutil.rmtree(cli_tmp, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
