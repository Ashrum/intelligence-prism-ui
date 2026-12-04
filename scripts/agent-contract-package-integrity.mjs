import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, isAbsolute, join, resolve } from "node:path";

const [tarball, packReport, consumer] = process.argv.slice(2);
assert(tarball && isAbsolute(tarball) && packReport,
  "usage: node agent-contract-package-integrity.mjs <absolute .tgz> <npm pack JSON> [consumer root]");

const readJson = (path) => JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
const digest = (algorithm, bytes, encoding = "hex") => createHash(algorithm).update(bytes).digest(encoding);
const tar = (...args) => execFileSync("tar", args, { maxBuffer: 16 * 1024 ** 2, windowsHide: true });
const tarFile = (file) => tar("-xOf", tarball, `package/${file}`);
const bytes = readFileSync(tarball);
const sha256 = digest("sha256", bytes);
const integrity = `sha512-${digest("sha512", bytes, "base64")}`;
const [packed, ...otherPacks] = readJson(packReport);
assert.equal(otherPacks.length, 0, "One package must be packed");
assert.equal(packed.name, "@ole/ui");
assert.equal(packed.version, "0.7.0");
assert.equal(packed.filename, basename(tarball));
assert.equal(packed.integrity, integrity);
assert.equal(packed.shasum, digest("sha1", bytes));

const archiveEntries = tar("-tzf", tarball).toString().trim().split(/\r?\n/);
assert(archiveEntries.every((file) => file.startsWith("package/")), "Unexpected archive root");
const archivePaths = archiveEntries.map((file) => file.slice("package/".length));
assert.equal(new Set(archivePaths).size, archivePaths.length, "Duplicate archive entries");
assert.deepEqual([...archivePaths].sort(), packed.files.map(({ path }) => path).sort());
const archiveFiles = new Set(archivePaths);
const manifest = JSON.parse(tarFile("package.json"));
assert.equal(manifest.name, "@ole/ui");
assert.equal(manifest.version, "0.7.0");

const requiredDocs = [
  "LICENSE", "SOURCE.md", "PACK-E-UI.md", "PACK-E-SOURCES.json", "src/particles/LICENSE", "src/particles/SOURCE.md",
];
const pkgPaths = [
  ".", "./ai", "./scoped-overlays", "./styles/theme.css", "./styles/tokens.css",
  "./styles/theme-workbench.css", "./styles/ruler.css", "./styles/ai-task-state-chip.css",
];
assert.deepEqual(Object.keys(manifest.exports).sort(), pkgPaths.sort());
const entryFiles = Object.values(manifest.exports).flatMap((entry) => typeof entry === "string" ? [entry] : Object.values(entry));
const criticalFiles = ["package.json", ...requiredDocs, ...entryFiles.map((file) => file.replace(/^\.\//, ""))];
for (const file of criticalFiles) assert(archiveFiles.has(file), `Missing public or provenance file: ${file}`);
for (const file of archiveFiles) {
  const declaredFile = manifest.files.some((path) => file === path || file.startsWith(`${path}/`));
  const defaultFile = file === "package.json" || /^readme(?:\.|$)/i.test(file);
  assert(declaredFile || defaultFile, `Archive file violates package files policy: ${file}`);
  assert(!/(?:^|\/)(?:node_modules|test|tests|\.npmrc|\.env|\.git|\.DS_Store)(?:\/|$)/i.test(file), `Private artifact: ${file}`);
  assert(!/\.(?:tgz|log|tsbuildinfo)$/.test(file), `Build residue: ${file}`);
  assert(!/(?:^|\/)\.\.(?:\/|$)|\\/.test(file), `Unsafe archive path: ${file}`);
}

const fileHashes = Object.fromEntries(criticalFiles.map((file) => [file, digest("sha256", tarFile(file))]));
let lock;
let packageRoot;
if (consumer) {
  const consumerRoot = realpathSync(consumer);
  const packagePath = join(consumerRoot, "node_modules", "@ole", "ui");
  packageRoot = realpathSync(packagePath);
  assert.equal(packageRoot, packagePath, "Installed @ole/ui is a link or escapes the independent consumer");
  const consumerLock = readJson(join(consumerRoot, "package-lock.json"));
  lock = consumerLock.packages["node_modules/@ole/ui"];
  assert(lock && !lock.link, "Missing installation lock record, or linked package");
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.integrity, integrity);
  assert(lock.resolved.startsWith("file:"), "Consumer must use a file: tarball");
  const resolved = resolve(consumerRoot, lock.resolved.slice("file:".length));
  assert(existsSync(resolved), `Lock tarball is missing: ${resolved}`);
  assert.equal(realpathSync(resolved), realpathSync(tarball), "Lock resolved to another tarball");
  for (const [file, expected] of Object.entries(fileHashes)) {
    const path = join(packageRoot, file);
    const installed = realpathSync(path);
    assert.equal(installed, path, `Installed file is a link: ${file}`);
    assert.equal(digest("sha256", readFileSync(installed)), expected, `Installed file differs: ${file}`);
  }
}

console.log(JSON.stringify({ tarball, sha256, integrity, entries: archiveEntries, fileHashes, packageRoot, lock }, null, 2));
