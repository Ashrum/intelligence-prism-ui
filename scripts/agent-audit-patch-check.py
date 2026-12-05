#!/usr/bin/env python3
"""Validate a code-only Git patch; no instruction or provenance files are accepted."""
import pathlib
import subprocess
import sys

DENIED_SUFFIXES = ('.md', '.markdown', '.mdc', '.rst', '.adoc', '.rules', '.txt')
DENIED_NAMES = {'.cursorrules', '.npmrc', '.gitconfig', 'license', 'licence', 'notice', 'copying', 'authors'}


def check(patch: pathlib.Path) -> list[str]:
    raw = subprocess.check_output(['git', 'apply', '--numstat', '-z', str(patch)])
    paths = []
    for row in raw.split(b'\0'):
        if not row:
            continue
        fields = row.split(b'\t', 2)
        if len(fields) != 3 or not all(x.isdigit() for x in fields[:2]):
            raise ValueError('binary, rename, or malformed patch entry')
        path = fields[2].decode('utf-8')
        p = pathlib.PurePosixPath(path)
        lowered = path.lower()
        if (not path or p.is_absolute() or '\\' in path or '..' in p.parts or
            any(part in ('.git', '.cursor', '.agents', '.codex') for part in p.parts) or
            p.name.lower() in DENIED_NAMES or p.name.lower().startswith('.env') or
            lowered.endswith(DENIED_SUFFIXES)):
            raise ValueError(f'patch changes disallowed path: {path}')
        paths.append(path)
    if not paths or len(paths) != len(set(paths)):
        raise ValueError('patch must contain unique code paths')
    return paths


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: agent-audit-patch-check.py CODE_PATCH')
    try:
        paths = check(pathlib.Path(sys.argv[1]).resolve(strict=True))
    except (ValueError, UnicodeError, subprocess.CalledProcessError, OSError) as error:
        print(f'PATCH_REJECTED: {error}', file=sys.stderr)
        raise SystemExit(1)
    print(f'PATCH_OK code_paths={len(paths)}')
