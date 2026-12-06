import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { catalogSourcePaths } from "./src/gallery-catalog.ts";
import { resolveGalleryPackages, verifyGalleryArtifacts } from "./artifact-source.mjs";

/** @returns {import("vite").Plugin} */
export function gallerySceneSource() {
  let development = false;
  let base = "/";
  return {
    name: "ole-gallery-scene-source",
    enforce: "pre",
    configResolved(config) {
      development = config.command === "serve";
      base = config.base;
    },
    load(id) {
      const suffix = "?scene-source";
      if (!id.endsWith(`/layout-fixtures.tsx${suffix}`)) return;
      const file = id.slice(0, -suffix.length);
      const root = resolve(dirname(file), "../../..");
      const packages = resolveGalleryPackages(root, file);
      this.addWatchFile(file);
      for (const entry of packages) this.addWatchFile(entry.manifestPath);

      const source = readFileSync(file, "utf8");
      const lines = {};
      for (const [index, line] of source.split(/\r?\n/).entries()) {
        const name = /^function (\w+)Fixture\(/.exec(line)?.[1];
        if (name) lines[name.toLowerCase()] = index + 1;
      }
      const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true });
      const status = git("status", "--porcelain");
      const head = git("rev-parse", "HEAD").stdout?.trim();
      const baseRevision = /^[a-f0-9]{40}$/.test(head ?? "") ? head : null;
      let unbound = null;
      if (development) unbound = "开发模式使用实时工作树，提交以本机 Git 为准";
      else if (status.status !== 0 || !baseRevision) unbound = "无法读取此组件仓的 Git 提交";
      else if (status.stdout.trim()) unbound = "Gallery 或组件源码含未提交修改";
      else if (packages.some(({ provenance }) => provenance.mode === "artifact")) unbound = verifyGalleryArtifacts(packages);
      // Recheck the checkout after compilation so a concurrent edit cannot certify a mixed build.
      if (!unbound) {
        const checkedStatus = git("status", "--porcelain");
        if (checkedStatus.status !== 0 || checkedStatus.stdout.trim() || git("rev-parse", "HEAD").stdout?.trim() !== baseRevision) {
          unbound = "Gallery 或组件源码在校验期间变化";
        }
      }
      const packageProvenance = packages.map(({ provenance }) => provenance);
      const uiVersion = packageProvenance.find(({ name }) => name === "@ole/ui")?.version;
      const revision = unbound ? null : baseRevision;
      const paths = {};
      if (!development) {
        for (const path of catalogSourcePaths) {
          const fileName = `sources/${revision ?? "working-tree"}/${path}.txt`;
          let bytes = readFileSync(resolve(root, path));
          if (revision) {
            const blob = spawnSync("git", ["show", `${revision}:${path}`], { cwd: root, windowsHide: true });
            if (blob.status !== 0) this.error(`Cannot read Gallery source ${path} at ${revision}`);
            bytes = blob.stdout;
          }
          this.emitFile({ type: "asset", fileName, source: bytes });
          paths[path] = `${base}${fileName}`;
        }
      }
      return `export default ${JSON.stringify({ revision, baseRevision, unbound, lines, uiVersion, paths, packageProvenance })};`;
    },
  };
}
