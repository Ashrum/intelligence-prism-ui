import { lazy, Suspense } from "react";
import { ShowcaseFrame } from "./showcase-frame";
const SkeletonSpecimen = lazy(() => import("./skeleton-specimen"));

/** The legacy standalone frame presents the same primitive list as the current specimen. */
export function LoadingStatesDemo() {
  return <ShowcaseFrame id="loading-states" title="骨架屏" resettable>
    <Suspense fallback={null}><SkeletonSpecimen state="queue" /></Suspense>
  </ShowcaseFrame>;
}
