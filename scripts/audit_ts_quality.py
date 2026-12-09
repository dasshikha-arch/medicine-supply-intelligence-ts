"""Static hard-gate quality auditor for the Full-Stack Strict TypeScript repository."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAX_FILE_LINES = 250
MAX_LINE_LENGTH = 100
BANNED_PATTERNS = (
    (re.compile(r"(:\s*any\b|<any>|as\s+any\b|\bany\[\])"), "forbidden 'any' type"),
    (re.compile(r"as\s+unknown\s+as"), "forbidden unsafe double cast"),
    (re.compile(r"@ts-ignore|@ts-expect-error"), "forbidden TS suppression comment"),
    (re.compile(r"eslint-disable"), "forbidden eslint-disable comment"),
    (re.compile(r"\bconsole\.log\s*\("), "forbidden console.log in production code"),
    (re.compile(r"dangerouslySetInnerHTML"), "forbidden dangerouslySetInnerHTML"),
    (re.compile(r"\b(TODO|FIXME)\b"), "forbidden leftover TODO/FIXME"),
)


def _audit_json_configs() -> list[str]:
    """Verify all JSON configuration files parse cleanly."""
    violations: list[str] = []
    for name in ("package.json", "tsconfig.json", "tsconfig.server.json", ".eslintrc.json", ".prettierrc"):
        path = ROOT / name
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            violations.append(f"{name}: invalid JSON ({exc})")
    return violations


def _audit_ts_file(path: Path) -> list[str]:
    """Check file length, line length, banned patterns, and JSDoc header."""
    violations: list[str] = []
    rel = path.relative_to(ROOT).as_posix()
    lines = path.read_text(encoding="utf-8").splitlines()
    if len(lines) > MAX_FILE_LINES:
        violations.append(f"{rel}: file length {len(lines)} > {MAX_FILE_LINES}")
    if not lines or not lines[0].strip().startswith("/**"):
        violations.append(f"{rel}:1: missing module JSDoc header")
    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        is_tailwind_class = stripped.startswith('className="') or stripped.startswith("className={`")
        if len(line) > MAX_LINE_LENGTH and not stripped.startswith("import ") and not is_tailwind_class:
            violations.append(f"{rel}:{idx}: line length {len(line)} > {MAX_LINE_LENGTH}")
        for pattern, message in BANNED_PATTERNS:
            if pattern.search(line):
                violations.append(f"{rel}:{idx}: {message}")
    return violations


def main() -> int:
    """Audit all production TypeScript/TSX files and JSON configs."""
    violations = _audit_json_configs()
    for ts_file in sorted((ROOT / "src").rglob("*.ts*")):
        if "__tests__" in ts_file.parts:
            continue
        violations.extend(_audit_ts_file(ts_file))
    if violations:
        print("TYPESCRIPT QUALITY AUDIT FAILED:")
        for item in violations:
            print(f"  - {item}")
        return 1
    print("TYPESCRIPT QUALITY AUDIT PASSED: 0 violations across all production TS/TSX files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
