import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { colorTokenNames, scanColorSource } from './color-rules.mjs';

const scopes = {
  'ui-system': ['packages/ui/src', 'packages/ui/styles', 'apps/gallery/src'],
  workbench: ['src', 'server'],
};
const sourceFile = /\.(?:[cm]?[jt]sx?|css)$/i;
const generated = 'packages/ui/styles/tokens.css';

function git(repo, ...args) {
  return execFileSync('git', ['--no-optional-locks', '-C', repo, ...args], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
}

function within(file, paths) {
  return paths.some((path) => file === path || file.startsWith(path + '/'));
}

// A rename is a new path. Debt belongs to one file and rule and cannot travel.
// Comparing against the actual merge base also retires debt removed upstream.
function excess(before, after) {
  const findings = [];
  for (const rule of new Set(after.map((issue) => issue.rule))) {
    const old = before.filter((issue) => issue.rule === rule);
    const current = after.filter((issue) => issue.rule === rule);
    const increase = current.length - old.length;
    if (increase <= 0) continue;
    const remaining = new Map();
    for (const { detail } of old) remaining.set(detail, (remaining.get(detail) ?? 0) + 1);
    const additions = current.filter(({ detail }) => {
      const count = remaining.get(detail);
      if (!count) return true;
      remaining.set(detail, count - 1);
      return false;
    });
    findings.push(...additions.slice(-increase));
  }
  return findings;
}

/** Shared by the two consumer entry points, using their installed TypeScript. */
export function main({ repo, role, tokenCss, strictPaths = [], base }) {
  if (!Object.hasOwn(scopes, role)) throw new Error('Unknown M4-COLOR repository role');
  strictPaths = strictPaths.map((path) => path.replace(/\/+$/, ''));
  if (strictPaths.some((path) => !within(path, scopes[role]) || path.split('/').some((part) => !part || part === '.' || part === '..'))) {
    throw new Error('Invalid M4-COLOR strict source path');
  }
  repo = realpathSync(repo);
  if (realpathSync(git(repo, 'rev-parse', '--show-toplevel').trim()) !== repo) {
    throw new Error('M4-COLOR requires a Git checkout root');
  }
  const ts = createRequire(join(repo, 'package.json'))('typescript');
  const canonicalCss = readFileSync(tokenCss, 'utf8');
  const tokenNames = colorTokenNames(canonicalCss);
  if (!tokenNames.has('--ole-text-primary')) throw new Error('Invalid @ole/ui token stylesheet');
  const scan = (file, text) => scanColorSource({ file, text, tokenNames, ts });
  const failures = [];
  let original;
  let changes;
  let baselineFiles;
  if (role === 'workbench') {
    if (!base || base.startsWith('-')) throw new Error('A valid workbench merge-base is required');
    original = git(repo, 'rev-parse', '--verify', '--end-of-options', base + '^{commit}').trim();
    git(repo, 'merge-base', '--is-ancestor', original, 'HEAD');
    changes = new Set(git(repo, 'diff', '--no-ext-diff', '--no-renames', '--name-only', '-z', original, '--', ...scopes[role]).split('\0'));
    baselineFiles = new Set(git(repo, 'ls-tree', '-r', '--name-only', '-z', original, '--', ...scopes[role]).split('\0'));
  }
  const paths = git(repo, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate', '--', ...scopes[role])
    .split('\0').filter((file) => sourceFile.test(file));
  let strict = 0, compared = 0, inherited = 0;
  for (const file of paths) {
    const path = resolve(repo, file);
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile() || realpathSync(path) !== path) throw new Error('Unsupported source path: ' + file);
    let diagnostics;
    if (role === 'ui-system' && file === generated) {
      if (readFileSync(path, 'utf8') !== canonicalCss) throw new Error('Generated stylesheet differs from token inventory');
      diagnostics = scan(file, canonicalCss).filter((issue) => issue.rule === 'M4_OLD_BLUE');
      strict++;
    } else if (role === 'ui-system' || within(file, strictPaths) || !baselineFiles.has(file)) {
      diagnostics = scan(file, readFileSync(path, 'utf8'));
      strict++;
    } else if (changes.has(file)) {
      diagnostics = excess(scan(file, git(repo, 'show', original + ':' + file)), scan(file, readFileSync(path, 'utf8')));
      compared++;
    } else {
      inherited++;
      continue;
    }
    for (const issue of diagnostics) failures.push({ ...issue, file });
  }
  if (strict + compared + inherited === 0) throw new Error('Empty M4-COLOR source scope');
  for (const { rule, file, line, column, detail } of failures) {
    console.error(rule + ' ' + file + ':' + line + ':' + column + ' ' + detail);
  }
  console.log('[' + (failures.length ? 'FAIL' : 'PASS') + '] M4-COLOR ' + role +
    ' strict=' + strict + ' compared=' + compared + ' unchanged=' + inherited +
    ' violations=' + failures.length + (original ? ' base=' + original : ''));
  return failures.length ? 1 : 0;
}
