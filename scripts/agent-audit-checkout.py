#!/usr/bin/env python3
"""Make a shallow local checkout without copying source Git configuration."""
import pathlib
import re
import subprocess
import sys


def git(directory: pathlib.Path, *args: str, capture: bool = False) -> str:
    result = subprocess.run(
        ['git', '-C', str(directory), *args], check=True,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return result.stdout.decode('utf-8').strip() if capture else ''


def checkout(source: pathlib.Path, target: pathlib.Path, commit: str) -> None:
    source = source.resolve(strict=True)
    target = target.resolve(strict=True)
    if not source.is_dir() or not target.is_dir() or any(target.iterdir()) or source == target:
        raise ValueError('source must exist and destination must be an empty directory')
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('commit must be a full lowercase SHA-1')
    git(source, 'cat-file', '-e', f'{commit}^{{commit}}')
    git(target, '-c', 'init.defaultBranch=agent-audit-temp', 'init', '--quiet')
    # A filesystem path as the one-shot fetch source creates no persistent remote.
    # No source .git/config, credential helper, URL, or alternate object path is copied.
    git(target, '-c', 'protocol.file.allow=always', 'fetch', '--depth=1', '--no-tags',
        '--quiet', str(source), commit)
    git(target, 'checkout', '--quiet', '--detach', 'FETCH_HEAD')
    if git(target, 'rev-parse', 'HEAD', capture=True) != commit:
        raise ValueError('unexpected checkout commit')
    if git(target, 'remote', capture=True):
        raise ValueError('temporary checkout must not contain a remote')
    if (target / '.git/objects/info/alternates').exists():
        raise ValueError('temporary checkout must not use object alternates')
    config = git(target, 'config', '--local', '--list', capture=True)
    keys = [line.split('=', 1)[0].lower() for line in config.splitlines()]
    if any(key.startswith(('remote.', 'credential.', 'http.')) for key in keys):
        raise ValueError('temporary checkout contains disallowed Git configuration')
    if git(target, 'status', '--porcelain', capture=True):
        raise ValueError('temporary fixed checkout must be clean before the patch')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('usage: agent-audit-checkout.py LOCAL_SOURCE EMPTY_TARGET FULL_COMMIT')
    try:
        checkout(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3])
    except (ValueError, OSError, subprocess.CalledProcessError):
        # Do not print Git configuration, URLs, or subprocess output.
        print('BASELINE_CHECKOUT_FAILED', file=sys.stderr)
        raise SystemExit(1)
    print('BASELINE_CHECKOUT_OK local_fetch=true remote=none')
