# OLE UI System

React 19 component library built with COSS and Base UI. The Gallery is a consumer of the same public package exports as the workbench.

## Workspace

Use [.nvmrc](.nvmrc) for Node and [package.json](package.json) `engines` / `packageManager` for the supported range and pinned npm.

```sh
npm ci --legacy-peer-deps=false --strict-peer-deps --engine-strict
npm run dev
```

Daily: check the affected workspace, tests and specimen. Release or major cross-repository change: `npm run check`, `npm test` and the applicable visual/M4 gates in [AGENTS.md](AGENTS.md). To serve a production Gallery, run `npm run build` then `npm run preview`. Loopback port 5188 is a default, not proof of the served SHA or the loaded package version.

## Agent CLI

Run `npm run build -w @ole/ui` from this repository. After TypeScript and the logo assets, the build indexes the six public declaration graphs, Gallery examples, usage hints and scoped theme tokens in `packages/ui/dist/agent-manifest.json`. The CLI reads that packaged file with Node alone. Browser entries do not import it.

Use `node packages/ui/bin/ole-ui.mjs` in this checkout or the installed `ole-ui` binary in a consumer.

```sh
ole-ui component --list --json
ole-ui component --list --group icons --json
ole-ui component Button Sheet '@ole/ui/icons#Menu' --json
ole-ui component Menu --from @ole/ui --json
ole-ui tokens --role core --json
ole-ui template --list --templates ./workbench-templates.json --json
ole-ui template example --json
ole-ui brief --template none --components Button,Select,Sheet --json
```

Groups are `layout`, `coss`, `data`, `charts`, `ai` and `icons`. Use `entry#Name` for ambiguous exports, including in a brief. Props are concise summaries. Consult the public declarations for complete generic and native types. Token roles are `core` (default), `surface`, `action`, `accent`, `border`, `chart` and `all`. Host conventions are labeled separately from extracted values.

Templates are optional host data. An explicit path takes precedence. Otherwise discovery stops at the first package or Git root above the working directory and reads only an `ole-workbench` package's adjacent `workbench-templates.json`. Example host file

```json
{"schemaVersion":"1.0.0","templates":[{"id":"example","status":"candidate","invariants":[],"creativeSlots":[],"sourceFiles":[]}]}
```

Omit `--template` or use the reserved ID `none` to skip discovery in a brief. Add `--tokens <role>` for values. The receipt identifies the package version and manifest digest, template ID and requested exports. Duplicate exports appear once in request order. Errors return one JSON object with `error.code` on stdout and a nonzero exit status. Briefs over 3,584 UTF-8 bytes fail with `BRIEF_BUDGET_EXCEEDED`. Query fewer exports or request tokens separately.

After building, run `node --test scripts/agent-manifest.test.mjs scripts/ole-ui-cli.test.mjs` for extraction, browser isolation, output budgets and offline pack checks.

## Gallery routes

| Need | Open this specimen |
| --- | --- |
| Paper and ruler | [#31 · paper preset](http://127.0.0.1:5188/?view=specimen&state=paper#ruler) |
| Grading queue | [#44 · queue preset](http://127.0.0.1:5188/?view=specimen&state=queue#loading-states) |
| Trend or distribution | [#67 · trend](http://127.0.0.1:5188/?view=specimen#chart-trend) or [#68 · distribution](http://127.0.0.1:5188/?view=specimen#chart-distribution), selected by chart type; neither reproduces the retired texture demo. |
| Workbench layouts | [List](http://127.0.0.1:5188/?fixture=list) · [Form](http://127.0.0.1:5188/?fixture=form) |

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

## Classroom controls

Import `GlassSurface`, `HoldAction` and `VoiceWave` from `@ole/ui/glass`. Load `@ole/ui/styles/glass.css` outside cascade layers after `@ole/ui/styles/tokens.css` in the classroom entry only. See the [scoped contract](docs/GlassControls-RFC.md).
