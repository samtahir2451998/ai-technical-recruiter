"""P05-01: fingerprints of every scenario folder (src/sandbox/scenarios/*/).

A published scenario version is immutable: change it by adding a new folder with a new version, never by editing the old one.
`python -I scripts/sandbox/lock-scenarios.py --check` (run in CI, "checks" job) fails when a folder no longer matches its
entry in catalog.lock.json. `--write` adds entries for new folders only and refuses to change an existing entry.
Line endings are normalised to LF and files are ordered by their POSIX path, so Windows and Linux give the same fingerprint.
"""
import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2] / "src" / "sandbox" / "scenarios"
LOCK = ROOT / "catalog.lock.json"
SKIP_DIRS = {"bin", "obj"}


def fingerprint(folder: pathlib.Path) -> str:
    lines = []
    files = [p for p in folder.rglob("*") if p.is_file() and not SKIP_DIRS.intersection(p.relative_to(folder).parts)]
    # Sort by the POSIX path string (ordinal): Windows Path objects sort case-insensitively, Linux ones do not.
    for f in sorted(files, key=lambda p: p.relative_to(folder).as_posix()):
        data = f.read_bytes().replace(b"\r\n", b"\n")
        lines.append(f"{f.relative_to(folder).as_posix()}\n{hashlib.sha256(data).hexdigest()}\n")
    return hashlib.sha256("".join(lines).encode()).hexdigest()


def current() -> dict:
    entries = {}
    for folder in sorted(p for p in ROOT.iterdir() if p.is_dir()):
        manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        entries[f"{manifest['id']}@{manifest['version']}"] = {"folder": folder.name, "sha256": fingerprint(folder)}
    return entries


def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else "--check"
    locked = json.loads(LOCK.read_text(encoding="utf-8")) if LOCK.exists() else {}
    now = current()
    problems = [f"{k}: folder changed after it was locked (add a new version instead)" for k, v in now.items() if k in locked and locked[k] != v]
    problems += [f"{k}: locked but its folder is missing" for k in locked if k not in now]
    if mode == "--write":
        if problems:
            print("\n".join(problems))
            return 1
        locked.update({k: v for k, v in now.items() if k not in locked})
        LOCK.write_text(json.dumps(dict(sorted(locked.items())), indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"locked {len(locked)} scenario versions")
        return 0
    problems += [f"{k}: not in catalog.lock.json (run with --write)" for k in now if k not in locked]
    print("\n".join(problems) if problems else f"PASS: {len(now)} scenario versions match catalog.lock.json")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
