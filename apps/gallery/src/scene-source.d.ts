declare module "*?scene-source" {
  const source: {
    revision: string | null;
    baseRevision: string | null;
    unbound: string | null;
    lines: Record<string, number>;
    uiVersion: string;
    packageProvenance: readonly {
      name: string;
      version: string;
      mode: "workspace" | "artifact";
      manifestSha256: string;
      fileCount: number | null;
      filesSha256: string | null;
      verified: boolean | null;
    }[];
    paths: Partial<Record<string, string>>;
  };
  export default source;
}
declare module "virtual:question-practice-previews" {
  const urls: Record<string, string>;
  export default urls;
}
