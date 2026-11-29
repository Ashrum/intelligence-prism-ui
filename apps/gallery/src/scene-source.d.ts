declare module "*?scene-source" {
  const source: { revision: string | null; unbound: string | null; lines: Record<string, number>; uiVersion: string };
  export default source;
}
