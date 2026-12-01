declare module "*?scene-source" {
  const source: {
    revision: string | null;
    baseRevision: string | null;
    unbound: string | null;
    lines: Record<string, number>;
    uiVersion: string;
    paths: Partial<Record<string, string>>;
  };
  export default source;
}
