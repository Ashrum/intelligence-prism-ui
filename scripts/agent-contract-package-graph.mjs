import assert from "node:assert/strict";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";

const [mode, root, third] = process.argv.slice(2);
assert(root && third && ["walk", "lock-diff"].includes(mode),
  "usage: agent-contract-package-graph.mjs walk <consumer> <npm ls JSON> | lock-diff <original consumer> <candidate consumer>");

const ui = "node_modules/@ole/ui";
const readJson = (path) => JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
const lockOf = (folder) => readJson(join(folder, "package-lock.json"));
const dependenciesOf = (packageJson) => ({
  ...packageJson.peerDependencies, ...packageJson.dependencies, ...packageJson.optionalDependencies,
});

function candidates(from, name) {
  const paths = [];
  for (let scope = from; scope !== "."; scope = scope ? posix.dirname(scope) : ".") {
    if (posix.basename(scope) !== "node_modules") paths.push(posix.join(scope, "node_modules", name));
  }
  return [...paths, posix.join("node_modules", name)];
}

function lockClosure(lock) {
  const visited = new Set();
  function walk(path) {
    if (visited.has(path)) return;
    visited.add(path);
    const entry = lock.packages[path];
    assert(entry && !entry.link, `Missing or linked lock entry: ${path}`);
    for (const name of Object.keys(dependenciesOf(entry))) {
      const target = candidates(path, name).find((candidate) => lock.packages[candidate]);
      if (target) walk(target);
    }
  }
  walk(ui);
  return visited;
}

function runLockDiff() {
  const before = lockOf(root);
  const after = lockOf(third);
  const previousManifest = readJson(join(root, "package.json"));
  const currentManifest = readJson(join(third, "package.json"));
  const candidateDeclaration = currentManifest.dependencies["@ole/ui"];
  assert.equal(previousManifest.dependencies["@ole/ui"], "0.6.3");
  assert(candidateDeclaration.startsWith("file:") && candidateDeclaration.endsWith(".tgz"));
  assert.equal(before.packages[ui].version, "0.6.3");
  assert.equal(after.packages[ui].version, "0.7.0");
  assert.equal(before.packages[ui].integrity, "sha1-Ryc9Q/S7kI/jQjvAwuIa7NR3R5M=");
  assert.equal(after.packages[""].dependencies["@ole/ui"], candidateDeclaration);
  currentManifest.dependencies["@ole/ui"] = previousManifest.dependencies["@ole/ui"];
  assert.deepEqual(currentManifest, previousManifest, "Unexpected candidate manifest change");
  after.packages[""].dependencies["@ole/ui"] = before.packages[""].dependencies["@ole/ui"];
  assert.deepEqual(after.packages[""], before.packages[""], "Unexpected root lock change");
  const { packages: oldPackages, ...oldHeader } = before;
  const { packages: newPackages, ...newHeader } = after;
  assert.deepEqual(newHeader, oldHeader, "Unexpected lock header change");

  const allowed = new Set([...lockClosure(before), ...lockClosure(after)]);
  const changed = [];
  for (const path of new Set([...Object.keys(oldPackages), ...Object.keys(newPackages)])) {
    if (isDeepStrictEqual(oldPackages[path], newPackages[path])) continue;
    changed.push(path);
    assert(allowed.has(path), `Lock change outside @ole/ui dependency closure: ${path}`);
  }
  console.log(JSON.stringify({ candidateDeclaration, changed, closure: Array.from(allowed).sort() }, null, 2));
}

function rejectsRadix(name, path) {
  assert(!/^(?:radix-ui$|@radix-ui\/)/i.test(name), `Radix dependency: ${name} (${path})`);
}

function matchesPlatform(list, value) {
  if (!list?.length) return true;
  const conditions = typeof list === "string" ? [list] : list;
  const allowed = conditions.filter((condition) => !condition.startsWith("!"));
  return !conditions.includes(`!${value}`) && (!allowed.length || allowed.includes(value) || allowed.includes("any"));
}

function runWalk() {
  const npmTree = readJson(third);
  assert(!npmTree.problems?.length, `npm ls reported problems: ${npmTree.problems?.join(", ")}`);
  assert.equal(npmTree.dependencies?.["@ole/ui"]?.version, "0.7.0", "npm ls must report candidate @ole/ui");
  const consumer = realpathSync(root);
  const { packages } = lockOf(consumer);
  const known = new Map();
  const edges = [];

  function visit(path, edgeName) {
    if (known.has(path)) return;
    const installed = resolve(consumer, path);
    const real = realpathSync(installed);
    assert.equal(real, installed, `Resolved dependency is linked: ${path}`);
    const manifest = readJson(join(installed, "package.json"));
    const locked = packages[path];
    assert(locked && !locked.link, `Manifest has no installation lock: ${path}`);
    assert.equal(manifest.version, locked.version, `Lock/manifest version mismatch: ${path}`);
    assert.equal(manifest.name, locked.name ?? edgeName, `Lock/manifest package name mismatch: ${path}`);
    rejectsRadix(manifest.name, path);
    known.set(path, { name: manifest.name, version: manifest.version, installed });

    const bundleConfig = manifest.bundleDependencies ?? manifest.bundledDependencies ?? [];
    const bundled = bundleConfig === true ? Object.keys(manifest.dependencies ?? {}) : bundleConfig || [];
    const dependencies = { ...Object.fromEntries(bundled.map((name) => [name, "*"])), ...dependenciesOf(manifest) };
    for (const [name, spec] of Object.entries(dependencies)) {
      rejectsRadix(name, path);
      const alias = /^npm:((?:@[^/]+\/)?[^@]+)(?:@.*)?$/.exec(spec)?.[1];
      if (alias) rejectsRadix(alias, path);
      const categories = [
        manifest.dependencies?.[name] && "dependency", manifest.peerDependencies?.[name] && "peer",
        manifest.optionalDependencies?.[name] && "optional", bundled.includes(name) && "bundled",
      ].filter(Boolean);
      const scopes = candidates(path, name);
      const lockedPath = scopes.find((candidate) => packages[candidate]);
      const installedPath = scopes.find((candidate) => existsSync(join(consumer, candidate, "package.json")));
      const lockedManifest = packages[lockedPath];
      if (lockedManifest?.name) rejectsRadix(lockedManifest.name, lockedPath);
      const edge = { from: path, name, alias, spec, categories, locked: lockedPath, installed: installedPath };
      if (installedPath) {
        assert.equal(installedPath, lockedPath, `Installed ${name} resolves somewhere other than its lock: ${path}`);
        visit(installedPath, alias ?? name);
        assert.equal(known.get(installedPath).name, alias ?? name, `Dependency alias resolves to another package: ${path}/${name}`);
      } else if (manifest.peerDependenciesMeta?.[name]?.optional && !categories.includes("dependency")) {
        edge.skipped = "optional peer absent";
      } else {
        assert(categories.includes("optional") && lockedManifest, `Required or unaccounted dependency missing: ${path}/${name}`);
        const platform = { os: process.platform, cpu: process.arch };
        const exclusions = Object.entries(platform).filter(([key, value]) => !matchesPlatform(lockedManifest[key], value));
        assert(exclusions.length, `Optional dependency has no verified platform skip: ${path}/${name}`);
        edge.skipped = Object.fromEntries(exclusions.map(([key, value]) => [key, { current: value, locked: lockedManifest[key] }]));
      }
      edges.push(edge);
    }
  }

  visit(ui, "@ole/ui");
  console.log(JSON.stringify({ platform: process.platform, arch: process.arch, packages: Object.fromEntries(known), edges }, null, 2));
}

if (mode === "lock-diff") runLockDiff();
else runWalk();
