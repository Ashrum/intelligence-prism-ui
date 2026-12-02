import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const postcss = createRequire(import.meta.resolve("vite/package.json"))("postcss");
const startingPoint = "4a040886c5e43c3812552b0f8d4aa1f577352d0e";
const phase0 = "45e81fd3422ffc7d594d64bf73d07be378b144a1";
const phase1 = "68f4d8e7b1bf0c1b7bcf0518c9e085a993b76b4e";
const approvedLock = "c773cc45ea1df206fef3243ac5dfa884ea6e2dfc8b2d17e1d53a6475ea826e43";
const frozen = ["scripts/audit-gallery-harness.mjs", "docs/gallery-audit-v2.json", "docs/legacy-anchors.lock.json"];
const admitted = new Set([
  "scripts/check-gallery-harness-scope.mjs", "apps/gallery/vite.config.ts", "apps/gallery/scene-source.mjs",
  ...[
    "app.tsx", "gallery-shell.tsx", "gallery-index.tsx", "teacher-topbar-demo.tsx", "showcase-frame.tsx",
    "styles.css", "pack-a-demos.tsx", "chart-loading-demo.tsx", "loading-states-demo.tsx",
    "layout-fixtures.tsx", "inline-submission-demo.tsx", "fixture-selection.tsx",
    "forms-paper-pilots.css", "data-texture-demo.tsx", "data-texture-demo.css", "gallery-keyboard.ts", "gallery-routes.ts",
    "gallery-harness.css", "main.tsx", "navigation-demos.tsx", "pack-e-fixtures.tsx", "gallery-catalog.ts",
  ].map((file) => "apps/gallery/src/" + file),
  ...[
    "gallery-index-browser.mjs", "harness-pilots-browser.mjs", "harness-forms-paper-browser.mjs",
    "harness-chart-queue-browser.mjs", "chart-loading-browser.mjs", "loading-states-browser.mjs",
    "loading-interactions-browser.mjs", "chapter-tree-browser.mjs",
  ].map((file) => "apps/gallery/test/" + file),
]);

const migrationPaths = new Set([
  "scripts/check-gallery-harness-scope.mjs", "apps/gallery/vite.config.ts",
  ...[
    "app.tsx", "demo-section.tsx", "showcase-frame.tsx", "gallery-routes.ts", "gallery-shell.tsx",
    "gallery-index.tsx", "gallery-catalog.ts", "gallery-harness.css", "gallery-filters.ts",
    "gallery-filters.css", "layout-fixtures.tsx", "pack-e-fixtures.tsx", "gallery-stream.css", "gallery-stream.tsx",
    "gallery-embedded.tsx", "gallery-sandbox.tsx", "chapter-tree-demo.tsx", "chart-loading-demo.tsx",
    "control-demos.tsx", "data-texture-demo.tsx", "exam-stepper-demo.tsx", "feedback-demos.tsx", "pack-a-demos.tsx",
    "file-upload-demo.tsx", "grading-timeline-demo.tsx", "navigation-demos.tsx", "pack-b-demos.tsx",
    "pack-e-answer.tsx", "pack-e-approval.tsx", "pack-e-attachments.tsx", "pack-e-component-demos.tsx",
    "pack-e-conversation.tsx", "pack-e-paper.tsx", "pack-e-teaching-input.tsx", "pack-e-work-surface.tsx",
    "paper-sortable-demo.tsx", "reui-data-table-demo.tsx", "teacher-topbar-demo.tsx", "wave-two-demos.tsx",
  ].map((name) => "apps/gallery/src/" + name),
  ...[
    "harness-migration-browser.mjs", "harness-filters-browser.mjs", "harness-isolation-browser.mjs",
    "gallery-index-browser.mjs", "message-attachment-browser.mjs", "chapter-tree-browser.mjs", "harness-pilots-browser.mjs",
    "harness-forms-paper-browser.mjs",
  ].map((name) => "apps/gallery/test/" + name),
]);

function gitIn(repo) {
  return (...args) => execFileSync("git", ["--no-optional-locks", "-C", repo, ...args], { maxBuffer: 32 * 1024 * 1024 });
}

function paths(bytes) {
  return bytes.toString("utf8").split("\0").filter(Boolean);
}

function diff(git, ...args) {
  // No rename detection means a move records both the removed and added path.
  const records = paths(git("diff", "--no-ext-diff", "--no-renames", "--name-status", "-z", ...args));
  assert.equal(records.length % 2, 0, "Invalid Git name-status output");
  return records.filter((_, index) => index % 2 === 1);
}

function checkFiles(files, allowed, layer) {
  const rejected = files.filter((name) => !allowed.has(name));
  assert.deepEqual(rejected, [], layer + " contains paths outside the approved scope");
}

function validateWorktree(git, candidate, allowed) {
  const staged = diff(git, "--cached", "HEAD", "--");
  const unstaged = diff(git, "--");
  const untracked = paths(git("ls-files", "--others", "--exclude-standard", "-z"));
  checkFiles(staged, allowed, "Staged change");
  checkFiles(unstaged, allowed, "Unstaged change");
  checkFiles(untracked, allowed, "Untracked files");
  assert.deepEqual(paths(git("ls-files", "-v", "-z")).filter((record) => /^[a-zS] /.test(record)), [],
    "Worktree validation cannot use an index with hidden tracked changes");
  assert.equal(git("rev-parse", "HEAD").toString().trim(), candidate, "Worktree HEAD differs from --candidate");
  assert.deepEqual({ staged, unstaged, untracked }, { staged: [], unstaged: [], untracked: [] }, "Candidate worktree must be clean");
}

const gallerySlots = new Set(["stage", "showcase-header", "sandbox-controls", "meta"]);
const geometryProperties = new Set([
  "getBoundingClientRect", "getClientRects", "getComputedStyle", "devicePixelRatio",
  "innerWidth", "innerHeight", "clientWidth", "clientHeight", "scrollWidth", "scrollHeight", "offsetWidth", "offsetHeight",
]);

function usesPrivateSlot(selector) {
  // Attribute presence, partial and reverse matches also target implementation slots.
  return [...selector.matchAll(/\[\s*data-slot\b([^\]]*)\]/gi)].some(([, attribute]) => {
    const exact = attribute.trim().match(/^=\s*["']?([\w-]+)["']?$/);
    return !exact || !gallerySlots.has(exact[1]);
  });
}

function missingTokens(value, declared) {
  return [...value.matchAll(/(?:\bvar)?\(\s*(--ole-[\w-]+)/g)]
    .map(([, token]) => token).filter((token) => !declared.has(token));
}

function styleFindings(file, source, declared) {
  source = source.replaceAll("\r\n", "\n");
  const findings = [];
  if (file.endsWith(".css")) {
    const css = postcss.parse(source, { from: file });
    css.walkRules((rule) => {
      if (usesPrivateSlot(rule.selector)) findings.push("Private slot override: " + rule.toString());
      if (rule.selectors.some((selector) => /^(?::root|html\b|body\b|\*)(?:$|[\s.#:[>+~])/i.test(selector))) {
        findings.push("Global style override: " + rule.toString());
      }
    });
    css.walkDecls((declaration) => {
      if (declaration.important) findings.push("Cascade priority override: " + declaration.toString());
      if (declaration.prop.startsWith("--ole-")) findings.push("Public token override: " + declaration.toString());
      for (const token of missingTokens(declaration.value, declared)) findings.push("Unknown M2 token: " + token);
    });
  } else {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    function visit(node) {
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        const target = node.left;
        const key = ts.isPropertyAccessExpression(target) ? target.name
          : ts.isElementAccessExpression(target) ? target.argumentExpression : undefined;
        if (key && geometryProperties.has(key.text)) findings.push("Geometry override: " + target.getText(tree));
      }
      if (ts.isCallExpression(node) && /^(Object|Reflect)\.defineProperty$/.test(node.expression.getText(tree))) {
        const key = node.arguments[1];
        if (key && ts.isStringLiteral(key) && geometryProperties.has(key.text)) {
          findings.push("Geometry override: " + node.getText(tree));
        }
      }
      if (ts.isJsxAttribute(node) && ["className", "style"].includes(node.name.getText(tree)) && node.initializer) {
        const text = node.initializer.getText(tree);
        if (usesPrivateSlot(text)) findings.push("Private slot override: " + text);
        if (/!\s*important\b/i.test(text) || (node.name.getText(tree) === "className"
          && /(?:[\s"'`:]![a-z[-]|[\w\])%]![\s"'`])/.test(text))) {
          findings.push("Cascade priority override: " + text);
        }
        if (/['"]--ole-[\w-]+['"]\s*:/.test(text)) findings.push("Public token override: " + text);
        for (const token of missingTokens(text, declared)) findings.push("Unknown M2 token: " + token);
      }
      node.forEachChild(visit);
    }
    visit(tree);
  }
  return findings;
}

function treeFile(git, revision, path) {
  const [entry] = paths(git("ls-tree", "-z", revision, "--", path));
  if (!entry) return "";
  const match = entry.match(/^100(?:644|755) blob ([a-f0-9]{40})\t/);
  assert.ok(match, "Expected a regular tracked file: " + path);
  return git("cat-file", "blob", match[1]).toString();
}

function validateStyleChanges(git, baseline, candidate, changed) {
  const styles = ["tokens.css", "theme-workbench.css"]
    .map((file) => treeFile(git, baseline, "packages/ui/styles/" + file)).join("\n");
  const declared = new Set([...styles.matchAll(/(--ole-[\w-]+)\s*:/g)].map((match) => match[1]));
  assert.ok(declared.has("--ole-surface-layer-0"), "M2 token inventory is unavailable");
  for (const file of changed) {
    const after = treeFile(git, candidate, file);
    if (!/^apps\/gallery\/(?:src|test)\/.*\.(?:css|tsx?|mjs)$/.test(file)) continue;
    const before = styleFindings(file, treeFile(git, baseline, file), declared);
    for (const finding of styleFindings(file, after, declared)) {
      const prior = before.indexOf(finding);
      assert.ok(prior >= 0, `${file}: ${finding}`);
      before.splice(prior, 1);
    }
  }
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function validate(git, values, approved) {
  assert.ok(["1", "2"].includes(values.phase), "Only Phases 1 and 2 have an approved scope");
  const migration = values.phase === "2";
  const stageBase = migration ? approved.phase1 : approved.phase0;
  const allowed = migration ? migrationPaths : admitted;
  for (const name of ["base", "candidate"]) {
    assert.match(values[name] ?? "", /^[a-f0-9]{7,40}$/i, "Provide a Git commit for --" + name);
  }
  const resolve = (revision) => git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}").toString().trim();
  const base = resolve(values.base);
  const candidate = resolve(values.candidate);
  if (migration) assert.equal(base, stageBase, "Phase 2 requires the approved Phase 1 commit");
  else assert.ok([approved.startingPoint, stageBase].includes(base),
    "Expected the approved Phase 0 commit or the original starting point");
  const ancestor = git("merge-base", stageBase, candidate).toString().trim();
  assert.equal(ancestor, stageBase, "Candidate must descend from approved Phase " + (migration ? 1 : 0));

  checkFiles(diff(git, approved.startingPoint + "..." + candidate, "--"), new Set([...admitted, ...frozen, ...allowed]), "Cumulative change");
  const changed = diff(git, stageBase + "..." + candidate, "--");
  checkFiles(changed, allowed, "Phase " + values.phase + " change");
  if (migration) assert.deepEqual(diff(git, approved.phase0 + "..." + candidate, "--", ...frozen), [], "Frozen Phase 0 inputs changed");
  assert.equal(sha256(git("show", candidate + ":" + frozen[2])), approved.approvedLock, "Frozen legacy lock digest differs");
  validateWorktree(git, candidate, allowed);
  validateStyleChanges(git, stageBase, candidate, changed);
  return changed;
}

function selfTest() {
  const temp = realpathSync(tmpdir());
  const prefix = "ole-gallery-scope-";
  const repo = realpathSync(mkdtempSync(join(temp, prefix)));
  assert.equal(relative(temp, dirname(repo)), "", "Scope self-test must use its own temporary directory");
  assert.ok(basename(repo).startsWith(prefix));
  const git = gitIn(repo);
  const css = "apps/gallery/src/styles.css";
  const tsx = "apps/gallery/src/app.tsx";
  const unapproved = "apps/gallery/src/other.tsx";
  const inherited = ".other [data-slot='button-label'] { margin: 0; }\n";
  const validStyle = ".showcase { color: var(--ole-text-primary); }\n";

  function write(path, body) {
    const target = join(repo, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, body);
  }

  function commit() {
    git("add", "--all", "--");
    git("-c", "core.hooksPath=" + join(repo, "unused-hooks"), "-c", "commit.gpgsign=false",
      "commit", "--quiet", "-m", "G0 fixture");
    return git("rev-parse", "HEAD").toString().trim();
  }

  try {
    git("init", "--quiet", "--template=");
    assert.equal(relative(repo, realpathSync(git("rev-parse", "--show-toplevel").toString().trim())), "");
    git("config", "--local", "user.name", "Gallery scope self-test");
    git("config", "--local", "user.email", "gallery-scope@example.invalid");
    git("config", "--local", "core.autocrlf", "false");
    const tokenPath = "packages/ui/styles/tokens.css";
    write(tokenPath, ":root { --ole-surface-layer-0: Canvas; --ole-text-primary: CanvasText; }\n");
    write("packages/ui/styles/theme-workbench.css", "");
    write("packages/ui/package.json", "{}\n");
    write("package-lock.json", "{}\n");
    write(".gitignore", "dist/\n");
    write(unapproved, "export {};\n");
    write(css, inherited);
    write(tsx, "export {};\n");
    const start = commit();
    for (const file of frozen) write(file, "frozen\n");
    const phase = commit();
    write(css, inherited + validStyle);
    const clean = commit();
    const approved = { startingPoint: start, phase0: phase, phase1: clean, approvedLock: sha256("frozen\n") };
    const check = (candidate = clean, base = phase) => validate(git, { phase: "1", base, candidate }, approved);

    write("dist/index.html", "Ignored build output\n");
    assert.deepEqual(check(), [css]);
    assert.deepEqual(check(clean, start.slice(0, 12)), [css]);
    assert.throws(() => check(clean, clean), /Expected the approved Phase 0 commit/);
    assert.throws(() => check(clean, "HEAD"), /Provide a Git commit for --base/);
    assert.throws(() => check(start, start), /Candidate must descend from approved Phase 0/);
    assert.throws(() => check(phase), /Worktree HEAD differs from --candidate/);
    assert.throws(() => validate(git, { phase: "3", base: phase, candidate: clean }, approved), /Only Phases/);
    assert.throws(() => validate(git, { phase: "2", base: phase, candidate: clean }, approved), /requires the approved Phase 1/);
    const checkMigration = (candidate) => validate(git, { phase: "2", base: clean, candidate }, approved);
    write("apps/gallery/test/harness-migration-browser.mjs", "export {};\n");
    assert.deepEqual(checkMigration(commit()), ["apps/gallery/test/harness-migration-browser.mjs"]);
    write(frozen[0], "other audit\n");
    assert.throws(() => checkMigration(commit()), /Phase 2 change.*approved scope/);
    git("checkout", "--quiet", "--detach", clean);
    assert.throws(() => validate(git, { phase: "1", base: phase, candidate: clean }, { ...approved, approvedLock: "bad" }),
      /Frozen legacy lock digest differs/);

    function rejectCommit(change, reason) {
      change();
      assert.throws(() => check(commit()), reason);
      git("checkout", "--quiet", "--detach", clean);
    }

    rejectCommit(() => git("mv", "--", css, "apps/gallery/src/moved.css"), /Cumulative change.*approved scope/);
    rejectCommit(() => git("mv", "--", unapproved, "apps/gallery/src/data-texture-demo.tsx"), /Cumulative change.*approved scope/);
    rejectCommit(() => write("packages/ui/package.json", '{"version":"1.0.0"}\n'), /Cumulative change.*approved scope/);
    rejectCommit(() => write("package-lock.json", '{"lockfileVersion":3}\n'), /Cumulative change.*approved scope/);
    rejectCommit(() => write(tokenPath, ":root { --ole-text-primary: red; }\n"), /Cumulative change.*approved scope/);
    rejectCommit(() => write(frozen[2], "changed lock\n"), /Phase 1 change.*approved scope/);
    rejectCommit(() => write(css, inherited + ".showcase { margin: 0 ! IMPORTANT; }\n"), /Cascade priority override/);
    rejectCommit(() => write(css, inherited + ".showcase { --ole-text-primary: inherit; }\n"), /Public token override/);
    rejectCommit(() => write(css, inherited + ".showcase { color: var( --ole-unknown); }\n"), /Unknown M2 token/);
    rejectCommit(() => write(css, inherited + "html { margin: 0; }\n"), /Global style override/);
    rejectCommit(() => write(css, inherited.replace("margin: 0", "margin: 1px")), /Private slot override/);
    rejectCommit(() => write(tsx, '<div className="[&_[data-slot=button-label]]:block" />;\n'), /Private slot override/);
    rejectCommit(() => write(tsx, '<div className="p-4!" />;\n'), /Cascade priority override/);
    rejectCommit(() => write("apps/gallery/test/harness-pilots-browser.mjs",
      'Object.defineProperty(window, "innerWidth", { value: 320 });\n'), /Geometry override/);

    write(unapproved, "// local\n");
    assert.throws(() => check(), /Unstaged change.*approved scope/);
    git("add", "--", unapproved);
    assert.throws(() => check(), /Staged change.*approved scope/);
    git("restore", "--staged", "--worktree", "--", unapproved);
    write("untracked.txt", "local\n");
    assert.throws(() => check(), /Untracked files.*approved scope/);
    rmSync(join(repo, "untracked.txt"));
    write("apps/gallery/src/data-texture-demo.css", validStyle);
    assert.throws(() => check(), /Candidate worktree must be clean/);
    rmSync(join(repo, "apps/gallery/src/data-texture-demo.css"));
    write(css, inherited);
    assert.throws(() => check(), /Candidate worktree must be clean/);
    git("add", "--", css);
    assert.throws(() => check(), /Candidate worktree must be clean/);
    git("restore", "--staged", "--worktree", "--", css);
    git("update-index", "--assume-unchanged", "--", unapproved);
    assert.throws(() => check(), /index with hidden tracked changes/);
    git("update-index", "--no-assume-unchanged", "--", unapproved);
    assert.deepEqual(check(), [css]);
    console.log("G0 self-test PASS. Scope, frozen inputs, candidate identity, worktree layers, and CSS/JSX negatives verified.");
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

const { values } = parseArgs({ options: {
  phase: { type: "string" }, base: { type: "string" }, candidate: { type: "string" }, "self-test": { type: "boolean" },
} });
if (values["self-test"]) {
  assert.equal(Object.keys(values).length, 1, "Use --self-test by itself");
  selfTest();
} else {
  const changed = validate(gitIn(root), values, { startingPoint, phase0, phase1, approvedLock });
  console.log("G0 PASS. Frozen inputs match. Candidate worktree is clean. Phase " + values.phase + " paths:", changed.length);
  for (const path of changed) console.log(path);
}
