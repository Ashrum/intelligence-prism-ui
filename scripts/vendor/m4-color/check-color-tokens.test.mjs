import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';

const load = createRequire(import.meta.url);
const entry = new URL('./check-color-tokens.mjs', import.meta.url).href;
const file = 'src/probe.tsx';
const positive = 'export const Link = () => <a href="#abc" className="text-muted-foreground">跳转</a>;';
const cases = [
  ['palette', 'M4_COLOR_LITERAL', 'className="dark:hover:bg-red-500/50"'],
  ['shadow', 'M4_COLOR_LITERAL', 'className="drop-shadow-[0_1px_1px_#0008]"'],
  ['old-blue', 'M4_OLD_BLUE', 'style={{color: "rgb(78, 177, 217)"}}'],
  ['brand-raw', 'M4_PRIMITIVE_TOKEN', 'style={{color: "var(--ole-accent-blue-brand-raw)"}}'],
  ['unknown', 'M4_UNKNOWN_TOKEN', 'style={{color: "var(--ole-fake)"}}'],
];
const css = ':root {\n --ole-text-primary: black;\n --ole-accent-blue-brand-raw: blue;\n}\n';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'ole-color-gate-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  const git = (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=Fixture',
    '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgSign=false', ...args], { encoding: 'utf8' }).trim();
  git('init', '--quiet');
  write('package.json', '{"private":true}\n');
  write('tokens.css', css);
  write('src/existing.css', '.panel { color: #aba; }\n');
  git('add', 'src', 'package.json', 'tokens.css');
  git('commit', '-qm', 'fixture');
  const ts = process.env.M4_TYPESCRIPT || load.resolve('typescript');
  mkdirSync(join(root, 'node_modules'), { recursive: true });
  symlinkSync(resolve(dirname(ts), '..'), join(root, 'node_modules/typescript'), 'junction');
  function run(opts = {}) {
    const settings = { repo: root, role: 'workbench', tokenCss: join(root, 'tokens.css'), base: 'HEAD', ...opts };
    const runner = 'import {main} from ' + JSON.stringify(entry) +
      '; process.exitCode = main(JSON.parse(process.argv[1]));';
    return spawnSync(process.execPath, ['--input-type=module', '-e', runner, JSON.stringify(settings)],
      { encoding: 'utf8' });
  }
  return { write, git, run };
}

test('M4-COLOR reports the exact rule and source line with a failing exit for each negative fixture', (t) => {
  const { write, run } = fixture(t);
  write(file, positive);
  const clean = run();
  assert.equal(clean.status, 0, clean.stderr);
  const diagnostics = [];
  for (const [id, rule, attr] of cases) {
    write(file, positive + '\n\nexport const Probe = () => <span ' + attr + ' />;\n');
    const result = run();
    assert.equal(result.status, 1, result.stderr);
    const actual = /^(M4_[A-Z_]+) (src\/probe\.tsx):(\d+):(\d+) /m.exec(result.stderr);
    assert.ok(actual, result.stderr);
    assert.deepEqual(actual.slice(1, 4), [rule, file, '3']);
    assert.ok(Number(actual[4]) > 0);
    diagnostics.push({ id, rule: actual[1], file: actual[2], line: Number(actual[3]) });
  }
  // Gallery consumes only the verified diagnostic metadata, never the invalid style.
  if (process.env.M4_COLOR_FIXTURE_REPORT) {
    writeFileSync(process.env.M4_COLOR_FIXTURE_REPORT, JSON.stringify(diagnostics, null, 2) + '\n');
  }
});

test('workbench compares legacy debt per path and rule, and strictly checks migrated areas and new files', (t) => {
  const { write, git, run } = fixture(t);
  const original = git('rev-parse', 'HEAD');
  const check = (expected, opts = {}) => {
    const result = run({ base: original, ...opts });
    assert.equal(result.status, expected, result.stderr + result.stdout);
    return result.stderr;
  };
  check(0);
  assert.match(check(1, {strictPaths: ['src/existing.css']}), /M4_COLOR_LITERAL src\/existing.css:1:/);
  assert.match(check(1, {strictPaths: ['src/']}), /M4_COLOR_LITERAL src\/existing.css:1:/);
  write('src/existing.css', '.panel { color: #aba; }\n.note { color: #cdf; }\n');
  assert.match(check(1), /M4_COLOR_LITERAL src\/existing.css:2:/);
  write('src/existing.css', '.panel { color: var(--ole-text-primary); }\n');
  check(0);
  write('src/new.css', '.note { color: #aba; }\n');
  assert.match(check(1), /M4_COLOR_LITERAL src\/new.css:1:/);
  git('add', 'src/new.css');
  assert.match(check(1), /M4_COLOR_LITERAL src\/new.css:1:/);
  write('src/new.css', '.note { color: var(--ole-text-primary); }\n');
  check(0);
  git('add', 'src');
  git('commit', '-qm', 'retire legacy debt');
  write('src/existing.css', '.panel { color: #aba; }\n');
  assert.match(check(1, {base: 'HEAD'}), /M4_COLOR_LITERAL src\/existing.css:1:/);
  assert.equal(run({base: 'does-not-exist'}).status, 1);
});

test('all UI source roots are strict, including existing stylesheet declarations and Gallery JSX', (t) => {
  const { write, git, run } = fixture(t);
  const roots = ['apps/gallery/src/probe.tsx', 'packages/ui/src/probe.tsx', 'packages/ui/styles/probe.css'];
  const opts = {role: 'ui-system'};
  write(roots[0], positive);
  write(roots[1], 'export const label = "提交";');
  write(roots[2], '.label { color: var(--ole-text-primary); }');
  git('add', 'apps', 'packages');
  git('commit', '-qm', 'UI baseline');
  const clean = run(opts);
  assert.equal(clean.status, 0, clean.stderr);
  write(roots[0], 'export const Example = () => <b className="bg-blue-500" />;');
  write(roots[1], 'export const Example = () => <b style={{color: "var(--ole-accent-blue-brand-raw)"}} />;');
  write(roots[2], '.label {\n color: #4EB1D9;\n background: var(--ole-fake);\n}');
  const actual = run(opts);
  assert.equal(actual.status, 1);
  for (const [rule, path, line] of [
    ['M4_COLOR_LITERAL', roots[0], 1], ['M4_PRIMITIVE_TOKEN', roots[1], 1],
    ['M4_OLD_BLUE', roots[2], 2], ['M4_UNKNOWN_TOKEN', roots[2], 3],
  ]) assert.ok(actual.stderr.includes(rule + ' ' + path + ':' + line + ':'), actual.stderr);
});
