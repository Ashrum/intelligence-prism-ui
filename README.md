# OLE UI System

React 19 component library built with COSS and Base UI. The Gallery is a consumer of the same public package exports as the workbench.

## Workspace

Use [.nvmrc](.nvmrc) for Node and [package.json](package.json) `engines` / `packageManager` for the supported range and pinned npm.

```sh
npm ci --legacy-peer-deps=false --strict-peer-deps --engine-strict
npm run dev
```

Daily: check the affected workspace, tests and specimen. Release or major cross-repository change: `npm run check`, `npm test` and the applicable visual/M4 gates in [AGENTS.md](AGENTS.md). To serve a production Gallery, run `npm run build` then `npm run preview`. Loopback port 5188 is a default, not proof of the served SHA or the loaded package version.

## Gallery routes

| Need | Open this specimen |
| --- | --- |
| Paper and ruler | [#31 · paper preset](http://127.0.0.1:5188/?view=specimen&state=paper#ruler) |
| Grading queue | [#44 · queue preset](http://127.0.0.1:5188/?view=specimen&state=queue#loading-states) |
| Trend or distribution | [#67 · trend](http://127.0.0.1:5188/?view=specimen#chart-trend) or [#68 · distribution](http://127.0.0.1:5188/?view=specimen#chart-distribution), selected by chart type; neither reproduces the retired texture demo. |
| Workbench layouts | [List](http://127.0.0.1:5188/?fixture=list) · [Split review](http://127.0.0.1:5188/?fixture=split) · [Form](http://127.0.0.1:5188/?fixture=form) · [Grading](http://127.0.0.1:5188/?fixture=grading) |

See the [page and component selection guide](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/selection-guide.md) for production hosts, and [Pack E](apps/gallery/PACK-E.md) for current Agent routes and their limits.

## Use the package

Install `@ole/ui` with React/React DOM 19. In the Tailwind CSS v4 entry import `tailwindcss`, `@ole/ui/styles/theme.css` and (for sheet rulers) `@ole/ui/styles/ruler.css`. The theme registers the compiled components for scanning.

```tsx
import { useState } from "react";
import { Button, Dialog, DialogPopup, DialogTitle, DialogTrigger, PortalScope } from "@ole/ui";
export function Workspace() {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return <div data-ole-context="light">
    <PortalScope container={host} oleContext="light">
      <Dialog><DialogTrigger render={<Button />}>Open</DialogTrigger>
        <DialogPopup><DialogTitle>Assignment details</DialogTitle></DialogPopup></Dialog>
    </PortalScope>
    <div ref={setHost} />
  </div>;
}
```

Use the effective light/dark context on both host and `PortalScope`; keep the portal target inside the themed root, outside clipping/transform containers. A null host waits for mount. Reserve `paperForcedLight` for the paper region. Scoped wrappers are also exported from `@ole/ui/scoped-overlays`.

[Component provenance](packages/ui/SOURCE.md) · [MIT license and notices](packages/ui/LICENSE)
