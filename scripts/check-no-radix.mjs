import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const uiPath = "packages/ui";
const moduleFile = /\.(?:[cm]?[jt]sx?|css)(?:\.map)?$/;
const javascriptFile = /\.[cm]?js$/;
const declarationFile = /\.d\.[cm]?ts$/;
const scopedPackages = /^(?:@radix-ui|@mui|@emotion|@assistant-ui|@motionone|@kokonut(?:ui)?|@next|@streamdown|@shikijs|@ai-sdk)\//;
const packages = /^(?:radix-ui|vaul|sonner|framer-motion(?:-3d)?|motion(?:-dom|-utils|-one)?|assistant-ui(?:-[\w-]+)?|kokonut(?:-?ui)?(?:-[\w-]+)?|next|ai|streamdown|shiki|temml|katex|cmdk)$/i;
const copiedPackage = /(?:^|[\\/])(?:framer-motion(?:-3d)?|motion(?:-dom|-utils|-one)?|assistant-ui(?:-[\w-]+)?|kokonut(?:-?ui)?(?:-[\w-]+)?)(?:[\\/]|\.[cm]?[jt]sx?(?:\.map)?$)/i;
const upstream = /(?:github\.com|raw\.githubusercontent\.com)\/(?:framer\/motion|motiondivision\/motion|assistant-ui\/[^/\s]+|kokonut-labs\/[^/\s]+|kokonutui\/[^/\s]+)|(?:www\.)?kokonutui\.com\/(?:r|registry)\//i;

const cssTrivia = String.raw`(?:\s|\/\*[\s\S]*?\*\/)*`;
const cssString = String.raw`"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'`;
const cssImports = new RegExp(
  String.raw`\/\*[\s\S]*?\*\/|${cssString}|@import\b${cssTrivia}(?:(${cssString})|url\(${cssTrivia}(?:(${cssString})|([^()\s'"]+))${cssTrivia}\))`,
  "gi",
);
const sha256 = /^[a-f0-9]{64}$/;
const aiOnlyForbidden = /^(?:mathlive|temml)$/i;
const npmAlias = /^npm:((?:@[^/]+\/)?[^@]+)(?:@|$)/;
const moduleSuffixes = [".js", ".mjs", ".cjs", ".ts", ".tsx", ".d.ts", ".d.mts", ".d.cts", ".css"];

export function sourceTokenFingerprint(content) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.JSX, content);
  const hash = createHash("sha256");
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    hash.update(scanner.getTokenText()).update("\0");
  }
  return hash.digest("hex");
}

function packageName(specifier) {
  const parts = specifier.split("/");
  return parts.slice(0, specifier.startsWith("@") ? 2 : 1).join("/");
}

function forbiddenPackage(name) {
  return scopedPackages.test(name) || packages.test(name) || name === "@coss/chat";
}

function forbiddenSource(path) {
  const parts = path.replaceAll("\\", "/").split("/");
  const hasForbiddenOwner = parts.some((part, index) =>
    part === "node_modules" && forbiddenPackage(packageName(parts.slice(index + 1).join("/"))));
  return hasForbiddenOwner || copiedPackage.test(path) || upstream.test(path) ||
    /(?:^|\/)@(?:assistant-ui|motionone|kokonut(?:ui)?)\//i.test(path);
}

export function checkUiDependencies(root, { verifyDist = false } = {}) {
  const absolute = (path) => resolve(root, path);
  const readFile = (path) => readFileSync(absolute(path), "utf8");
  const manifest = JSON.parse(readFile(`${uiPath}/package.json`));
  const lockfile = JSON.parse(readFile("package-lock.json"));
  if (lockfile.lockfileVersion !== 3 || !lockfile.packages?.[uiPath]) {
    throw new Error("Expected an npm v3 workspace lockfile containing packages/ui.");
  }

  const lockedPackages = lockfile.packages;
  const issues = new Set();
  const visited = new Set();
  const moduleImports = new Map();
  const provenance = JSON.parse(readFile(`${uiPath}/PACK-E-SOURCES.json`));
  if (provenance.schemaVersion !== 1 || !Array.isArray(provenance.sources)) {
    throw new Error("Expected a Pack E source provenance map.");
  }
  const forbiddenTargets = new Map();
  const forbiddenDigests = new Map();
  const forbiddenTokenDigests = new Map();
  for (const { origin, target, sourceSha256, targetSha256, tokenSha256 } of provenance.sources) {
    if (!origin || !sha256.test(sourceSha256) || (targetSha256 && !sha256.test(targetSha256)) ||
        (tokenSha256 && !sha256.test(tokenSha256))) throw new Error("Invalid Pack E source provenance entry.");
    if (!forbiddenSource(origin)) continue;
    if (target) forbiddenTargets.set(target, origin);
    forbiddenDigests.set(sourceSha256, origin);
    if (targetSha256) forbiddenDigests.set(targetSha256, origin);
    if (tokenSha256) forbiddenTokenDigests.set(tokenSha256, origin);
  }

  function inspectName(name, origin) {
    if (forbiddenPackage(name)) issues.add(`${origin} uses ${name}`);
  }

  function resolveDependency(from, name) {
    let directory = from;
    while (directory !== ".") {
      if (posix.basename(directory) !== "node_modules") {
        const candidate = `${directory}/node_modules/${name}`;
        if (Object.hasOwn(lockedPackages, candidate)) return candidate;
      }
      directory = posix.dirname(directory);
    }
    const hoisted = `node_modules/${name}`;
    return Object.hasOwn(lockedPackages, hoisted) ? hoisted : undefined;
  }

  function inspectDependencies(origin, entry, includeDev = false) {
    const groups = ["dependencies", "optionalDependencies", "peerDependencies"];
    if (includeDev) groups.push("devDependencies");

    for (const group of groups) {
      for (const [name, specifier] of Object.entries(entry[group] ?? {})) {
        inspectName(name, origin);
        const alias = specifier.match(npmAlias)?.[1];
        if (alias) inspectName(alias, origin);
        if (forbiddenSource(specifier)) issues.add(`${origin} resolves ${name} to ${specifier}`);

        const target = resolveDependency(origin, name);
        if (target) {
          inspectPackage(target);
        } else if (
          group !== "optionalDependencies" &&
          !Object.hasOwn(entry.optionalDependencies ?? {}, name) &&
          !entry.peerDependenciesMeta?.[name]?.optional
        ) {
          issues.add(`${origin} cannot resolve ${name} in package-lock.json`);
        }
      }
    }

    const bundled = entry.bundleDependencies ?? entry.bundledDependencies;
    if (Array.isArray(bundled)) {
      for (const name of bundled) inspectName(name, origin);
    }
  }

  function inspectPackage(path) {
    if (visited.has(path)) return;
    visited.add(path);
    const entry = lockedPackages[path];
    if (!entry) {
      issues.add(`Missing package-lock.json entry for ${path}`);
      return;
    }

    const name = path.split("node_modules/").at(-1);
    inspectName(name, path);
    if (entry.name) inspectName(entry.name, path);
    if (entry.resolved && forbiddenSource(entry.resolved)) {
      issues.add(`${path} uses forbidden origin ${entry.resolved}`);
    }
    if (entry.link) inspectPackage(entry.resolved);
    else inspectDependencies(path, entry, !path.includes("node_modules/"));
  }

  function inspectModuleFile(path) {
    if (forbiddenSource(path)) issues.add(`${path} has a forbidden source path`);
    const content = readFile(path);
    const imports = new Set();
    moduleImports.set(path, imports);
    const origin = forbiddenTargets.get(path) ??
      forbiddenDigests.get(createHash("sha256").update(content).digest("hex")) ??
      (forbiddenTokenDigests.size ? forbiddenTokenDigests.get(sourceTokenFingerprint(content)) : undefined);
    if (origin) issues.add(`${path} matches forbidden registered source ${origin}`);

    if (path.endsWith(".map")) {
      const { sourceRoot = "", sources = [] } = JSON.parse(content);
      for (const source of sources) {
        const mappedPath = sourceRoot + "/" + source;
        if (forbiddenSource(mappedPath)) issues.add(`${path} maps to ${source}`);
        if (mappedPath.includes("/node_modules/")) imports.add(mappedPath);
      }
      return;
    }

    const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true);
    const inspectSpecifier = (specifier, position) => {
      imports.add(specifier);
      if (forbiddenPackage(packageName(specifier)) || forbiddenSource(specifier)) {
        const { line } = source.getLineAndCharacterOfPosition(position);
        issues.add(`${path}:${line + 1} uses ${specifier}`);
      }
    };

    // A renamed copy can retain its registry or repository provenance in a comment.
    for (const line of content.split("\n")) {
      if (/^\s*(?:\/\/|\/\*|\*)/.test(line) && upstream.test(line)) {
        issues.add(`${path} attributes code to a forbidden upstream`);
      }
    }

    if (path.endsWith(".css")) {
      for (const match of content.matchAll(cssImports)) {
        const quoted = match[1] ?? match[2];
        const specifier = quoted ? quoted.slice(1, -1) : match[3];
        if (specifier) inspectSpecifier(specifier, match.index);
      }
      return;
    }

    function visit(node) {
      let specifier;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isJSDocImportTag(node)) {
        specifier = node.moduleSpecifier;
      } else if (ts.isExternalModuleReference(node)) {
        specifier = node.expression;
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        specifier = node.argument.literal;
      } else if (ts.isModuleDeclaration(node)) {
        specifier = node.name;
      } else if (ts.isCallExpression(node)) {
        const callee = node.expression;
        if (callee.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(callee) && callee.text === "require") ||
            (ts.isPropertyAccessExpression(callee) && callee.name.text === "resolve" &&
              ((ts.isIdentifier(callee.expression) && callee.expression.text === "require") ||
               (ts.isMetaProperty(callee.expression) && callee.expression.keywordToken === ts.SyntaxKind.ImportKeyword)))) {
          specifier = node.arguments[0];
        }
      }
      if (specifier && ts.isStringLiteralLike(specifier)) {
        inspectSpecifier(specifier.text, specifier.getStart(source));
      }
      node.jsDoc?.forEach(visit);
      ts.forEachChild(node, visit);
    }

    visit(source);
    for (const reference of source.typeReferenceDirectives) inspectSpecifier(reference.fileName, reference.pos);
  }

  function inspectModules(directory, inspect = inspectModuleFile) {
    let count = 0;
    for (const entry of readdirSync(absolute(directory), { withFileTypes: true })) {
      const path = posix.join(directory, entry.name);
      if (entry.isDirectory()) count += inspectModules(path, inspect);
      else if (entry.isFile() && moduleFile.test(entry.name)) {
        inspect(path);
        count++;
      }
    }
    return count;
  }

  function inspectAiClosure() {
    const checkedModules = new Set();
    const checkedPackages = new Set();
    const reportFormula = (name, origin) => {
      if (name && aiOnlyForbidden.test(name)) issues.add(`${origin} exposes ${name} to @ole/ui/ai`);
    };

    function inspectAiPackage(path) {
      if (checkedPackages.has(path)) return;
      checkedPackages.add(path);
      const entry = lockedPackages[path];
      if (!entry) return;
      reportFormula(path.split("node_modules/").at(-1), path);
      reportFormula(entry.name, path);
      if (entry.link) {
        inspectAiPackage(entry.resolved);
        return;
      }
      for (const group of ["dependencies", "optionalDependencies", "peerDependencies"]) {
        for (const [name, request] of Object.entries(entry[group] ?? {})) {
          reportFormula(name, path);
          reportFormula(request.match(npmAlias)?.[1], path);
          const dependency = resolveDependency(path, name);
          if (dependency) inspectAiPackage(dependency);
        }
      }
    }

    function localCandidates(path) {
      const stem = path.replace(/\.(?:[cm]?js|jsx)$/, "");
      return [path, ...moduleSuffixes.map((suffix) => stem + suffix),
        ...moduleSuffixes.map((suffix) => posix.join(path, "index" + suffix))];
    }

    function inspectAiModule(path) {
      if (checkedModules.has(path)) return;
      checkedModules.add(path);
      for (const specifier of moduleImports.get(path) ?? []) {
        if (specifier.startsWith(".") && !specifier.includes("/node_modules/")) {
          const target = posix.normalize(posix.join(posix.dirname(path), specifier));
          for (const candidate of localCandidates(target)) {
            if (moduleImports.has(candidate)) inspectAiModule(candidate);
          }
          continue;
        }

        const name = packageName(specifier.split("/node_modules/").at(-1));
        reportFormula(name, path);
        if (name === "@ole/ui") {
          const subpath = specifier === name ? "." : "." + specifier.slice(name.length);
          const entry = manifest.exports?.[subpath];
          for (const target of typeof entry === "string" ? [entry] : Object.values(entry ?? {})) {
            const absoluteEntry = posix.join(uiPath, target);
            const candidates = localCandidates(absoluteEntry).concat(localCandidates(absoluteEntry.replace("/dist/", "/src/")));
            for (const candidate of candidates) {
              if (moduleImports.has(candidate)) inspectAiModule(candidate);
            }
          }
          continue;
        }
        const dependency = resolveDependency(uiPath, name);
        if (dependency) inspectAiPackage(dependency);
      }
    }

    for (const path of moduleImports.keys()) {
      if (path.startsWith(uiPath + "/src/ai/") || path.startsWith(uiPath + "/dist/ai/")) inspectAiModule(path);
    }
  }

  for (const path of Object.keys(lockedPackages)) inspectPackage(path);
  inspectDependencies(uiPath, manifest, true);
  const sourceFiles = inspectModules(`${uiPath}/src`) + inspectModules(`${uiPath}/styles`) + inspectModules("apps/gallery/src");
  const distDirectory = `${uiPath}/dist`;
  const hasDist = existsSync(absolute(distDirectory));
  let javascriptFiles = 0;
  let declarationFiles = 0;
  const distFiles = hasDist ? inspectModules(distDirectory, (path) => {
    inspectModuleFile(path);
    if (javascriptFile.test(path)) javascriptFiles++;
    if (declarationFile.test(path)) declarationFiles++;
  }) : 0;
  if ((hasDist || verifyDist) && javascriptFiles + declarationFiles === 0) {
    issues.add(`No JavaScript or declaration artifacts found in ${distDirectory}`);
  }
  if (verifyDist && manifest.exports?.["./ai"]) {
    for (const entry of Object.values(manifest.exports["./ai"])) {
      if (!existsSync(absolute(posix.join(uiPath, entry)))) issues.add(`Missing AI export artifact ${entry}`);
    }
  }

  inspectAiClosure();
  return { issues: [...issues].sort(), packages: visited.size, sourceFiles, distFiles, javascriptFiles, declarationFiles };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const report = checkUiDependencies(root, { verifyDist: process.argv.includes("--verify-dist") });
  if (report.issues.length) {
    console.error(`[no-radix] Failed:\n- ${report.issues.join("\n- ")}`);
    process.exitCode = 1;
  } else {
    console.log(`[no-radix] ${report.packages} workspace lockfile entries, ${report.sourceFiles} source files, and ${report.distFiles} build artifacts contain 0 forbidden dependencies.`);
  }
}
