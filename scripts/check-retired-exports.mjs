#!/usr/bin/env node
// Gate for the AGENTS.md retirement list: retired public components must not return to package or app sources.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const RETIRED = ['StageArtifactShell', 'LayoutSplitView', 'LayoutSplit', 'RubricScoreSummary', 'RubricPointItem', 'GradingProcessStepsTable'];
const RE = new RegExp('\\b(' + RETIRED.join('|') + ')\\b', 'g');
const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|css|json|md|mdx)$/;
export const ROOTS = ['packages', 'apps'];

export function scanText(path, text) {
  const out = [];
  text.split(/\r?\n/).forEach((line, idx) => { for (const m of line.matchAll(RE)) out.push({ path, line: idx + 1, name: m[1] }); });
  return out;
}

function walk(root, dir, acc) {
  let names; try { names = readdirSync(dir); } catch { return acc; }
  for (const name of names) {
    if (name === 'node_modules' || name === 'dist' || name === '.git') continue;
    const p = join(dir, name); const st = statSync(p);
    if (st.isDirectory()) walk(root, p, acc); else if (st.isFile()) acc.push(relative(root, p).split('\\').join('/'));
  }
  return acc;
}

export function listFiles(root, useGit) {
  if (useGit) return execFileSync('git', ['ls-files', '-z', '--', ...ROOTS], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  return ROOTS.flatMap((r) => walk(root, join(root, r), []));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--root');
  const root = i > -1 ? process.argv[i + 1] : process.cwd();
  const files = listFiles(root, i === -1).filter((f) => EXT.test(f));
  const v = files.flatMap((f) => scanText(f, readFileSync(join(root, f), 'utf8')));
  for (const x of v) console.error(x.path + ':' + x.line + ': retired component ' + x.name + ' (see AGENTS.md retirement list)');
  console.log('retired-exports files=' + files.length + ' violations=' + v.length);
  process.exit(v.length ? 1 : 0);
}
