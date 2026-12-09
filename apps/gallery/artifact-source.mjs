import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";

const publicPackages = [
  { name: "@ole/ui", workspace: "packages/ui" },
  { name: "@ole/subject-tools", workspace: "packages/subject-tools" },
];
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function resolveGalleryPackages(root, importer) {
  const require = createRequire(importer);
  const styles = {
    "@ole/ui": require.resolve("@ole/ui/styles/theme-workbench.css"),
    "@ole/subject-tools": require.resolve("@ole/subject-tools/styles.css"),
  };
  return publicPackages.map(({ name, workspace }) => {
    const workspaceRoot = resolve(root, workspace);
    const packageStyle = styles[name];
    const installedRoot = realpathSync(resolve(dirname(packageStyle), name === "@ole/ui" ? ".." : "."));
    const manifestPath = join(installedRoot, "package.json");
    const installedManifest = json(manifestPath);
    return {
      name, workspaceRoot, installedRoot, manifestPath,
      provenance: {
        name, version: installedManifest.version,
        mode: installedRoot === realpathSync(workspaceRoot) ? "workspace" : "artifact",
        manifestSha256: digest(readFileSync(manifestPath)),
        fileCount: null, filesSha256: null, verified: null,
      },
    };
  });
}

function compiledTypes(manifest, outDir) {
  const aliases = {};
  for (const [subpath, value] of Object.entries(manifest.exports ?? {})) {
    if (typeof value !== "object" || typeof value?.types !== "string" || !value.types.startsWith("./dist/")) continue;
    const alias = subpath === "." ? manifest.name : manifest.name + subpath.slice(1);
    aliases[alias] = [join(outDir, value.types.slice("./dist/".length))];
  }
  return aliases;
}

function compile(workspaceRoot, outDir, paths) {
  const configPath = join(workspaceRoot, "tsconfig.json");
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) throw new Error("tsconfig 无法读取");
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, workspaceRoot, undefined, configPath);
  if (parsed.errors.length) throw new Error("tsconfig 存在编译错误");
  const options = { ...parsed.options, outDir, ...(paths && { paths, pathsBasePath: workspaceRoot }) };
  const program = ts.createProgram(parsed.fileNames, options);
  const errors = ts.getPreEmitDiagnostics(program).filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error);
  if (errors.length || program.emit().emitSkipped) {
    throw new Error(errors.length ? ts.flattenDiagnosticMessageText(errors[0].messageText, " ") : "未生成编译制品");
  }
}

function collectFiles(root, relative, output, { ignoreDependencies = false } = {}) {
  const full = join(root, relative);
  const type = lstatSync(full);
  if (type.isSymbolicLink()) throw new Error(`制品含链接 ${relative}`);
  if (type.isFile()) {
    output.set(relative, digest(readFileSync(full)));
    return;
  }
  if (!type.isDirectory()) throw new Error(`制品文件类型不可用 ${relative}`);
  for (const entry of readdirSync(full)) {
    if (!relative && ignoreDependencies && entry === "node_modules") continue;
    collectFiles(root, relative ? `${relative}/${entry}` : entry, output);
  }
}

function publicFiles(workspaceRoot, manifest, expectedRoot) {
  const files = new Map();
  collectFiles(workspaceRoot, "package.json", files);
  for (const name of manifest.files) {
    if (!/^[\w./-]+$/.test(name) || name.split("/").includes("..") || name.startsWith("/")) {
      throw new Error(`制品清单路径不可用 ${name}`);
    }
    collectFiles(name === "dist" ? expectedRoot : workspaceRoot, name, files);
  }
  return files;
}

export function compareArtifactFiles(expected, actual) {
  const keys = [...new Set([...expected.keys(), ...actual.keys()])].sort();
  return keys.filter((name) => expected.get(name) !== actual.get(name));
}

export function verifyGalleryArtifacts(packages) {
  // Keep emitted declarations under the dependency tree so TypeScript resolves their peers.
  const dependencies = realpathSync(resolve(packages[0].workspaceRoot, "../../node_modules"));
  const expectedDir = mkdtempSync(join(dependencies, ".ole-gallery-packages-"));
  let publicTypes;
  try {
    for (const entry of packages) {
      const { workspaceRoot, installedRoot, provenance } = entry;
      const manifest = json(join(workspaceRoot, "package.json"));
      const expectedRoot = join(expectedDir, manifest.name.split("/").at(-1));
      const output = join(expectedRoot, "dist");
      try {
        if (provenance.version !== manifest.version) throw new Error("版本与检出不一致");
        compile(workspaceRoot, output, publicTypes);
        if (entry.name === "@ole/ui") {
          execFileSync(process.execPath, [join(workspaceRoot, "scripts/build-logo-assets.mjs"), output], { cwd: workspaceRoot });
          publicTypes = compiledTypes(manifest, output);
        }

        const expected = publicFiles(workspaceRoot, manifest, expectedRoot);
        const actual = new Map();
        if (provenance.mode === "artifact") {
          collectFiles(installedRoot, "", actual, { ignoreDependencies: true });
        } else {
          for (const name of ["package.json", ...manifest.files]) collectFiles(installedRoot, name, actual);
        }
        const changed = compareArtifactFiles(expected, actual);
        if (changed.length) throw new Error(`公开制品字节或清单不同 ${changed.slice(0, 3).join("、")}`);
        provenance.verified = true;
        provenance.fileCount = actual.size;
        provenance.filesSha256 = digest(JSON.stringify([...actual].sort(([a], [b]) => a.localeCompare(b))));
      } catch (error) {
        provenance.verified = false;
        return `${entry.name} ${error instanceof Error ? error.message : String(error)}`;
      }
    }
    return null;
  } finally {
    const resolved = realpathSync(expectedDir);
    if (dirname(resolved) === dependencies && resolved === expectedDir) {
      rmSync(resolved, { recursive: true, force: true });
    }
  }
}
