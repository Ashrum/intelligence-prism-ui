import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanText } from './check-retired-exports.mjs';

const CLI = fileURLToPath(new URL('./check-retired-exports.mjs', import.meta.url));
const tree = (files) => { const d = mkdtempSync(join(tmpdir(), 'retired-')); for (const [p, c] of Object.entries(files)) { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), c); } return d; };
const run = (root) => spawnSync(process.execPath, [CLI, '--root', root], { encoding: 'utf8' });

test('live split and grading primitives pass', () => assert.deepEqual(scanText('packages/ui/src/a.tsx', 'import { SplitReviewPane, ResizableHandle } from "x"; grading-monitor'), []));
test('retired export fails', () => assert.equal(scanText('packages/ui/src/index.ts', 'export { LayoutSplit } from "./split"')[0].name, 'LayoutSplit'));
test('LayoutSplitView is reported as itself', () => assert.equal(scanText('a.ts', 'LayoutSplitView')[0].name, 'LayoutSplitView'));
test('identifier substrings do not match', () => assert.deepEqual(scanText('a.ts', 'MyLayoutSplitter RubricPointItems'), []));
test('CLI passes clean packages and apps', () => { const r = run(tree({ 'packages/ui/src/a.tsx': 'SplitReviewPane', 'apps/gallery/src/b.ts': 'SourcesBar' })); assert.equal(r.status, 0, r.stderr); });
test('CLI fails a reintroduced gallery specimen', () => { const r = run(tree({ 'apps/gallery/src/s.tsx': '<StageArtifactShell />' })); assert.equal(r.status, 1); assert.match(r.stderr, /apps\/gallery\/src\/s\.tsx:1/); });
test('CLI ignores docs outside packages and apps', () => { const r = run(tree({ 'docs/legacy.json': '"LayoutSplit"', 'packages/ui/src/a.ts': 'ok' })); assert.equal(r.status, 0, r.stderr); });
test('CLI ignores dist output', () => { const r = run(tree({ 'packages/ui/dist/i.js': 'LayoutSplit', 'packages/ui/src/a.ts': 'ok' })); assert.equal(r.status, 0, r.stderr); });
