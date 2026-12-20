/** The host resolves permissions before projecting content. Only explicitly public details may survive folding. */
export interface ProjectionAccess {
  access?: "public" | "sensitive" | "unverified" | "revoked" | "unavailable";
  /** Opaque identity of the thread, branch, turn, version and permission epoch. */
  scopeKey?: string;
  /** Permission epoch captured by the producer. Ignore stale results even if still marked public. */
  projectionKey?: string;
}

export function readable({ access, scopeKey, projectionKey }: ProjectionAccess) {
  return (projectionKey === undefined || projectionKey === scopeKey) &&
    (access === undefined || access === "public" || access === "sensitive");
}
