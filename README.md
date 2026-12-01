# OLE UI System

`@ole/ui` is a React 19 component library built with COSS and Base UI. Smart Prism (一色一尺) provides the light and dark themes, semantic type, and optional sheet rulers. The gallery uses the same package exports as a consumer.

## Workspace

Use the Node version in `.nvmrc` and the npm version in the root manifest's `packageManager`.

```sh
npm ci
npm run check
npm run dev
```

The development gallery runs at http://127.0.0.1:5188. Run `npm run build` to emit the UI ESM and declarations into `packages/ui/dist` and the static site into `apps/gallery/dist`. Run `npm run preview` to serve the production gallery locally on port 5188.

## 工作台场景

从 Gallery 主页的「工作台场景」打开[清单](http://127.0.0.1:5188/?fixture=list)、[分屏审阅](http://127.0.0.1:5188/?fixture=split)、[表单](http://127.0.0.1:5188/?fixture=form)、[纸面标尺](http://127.0.0.1:5188/?fixture=focus)或 [AI 批阅](http://127.0.0.1:5188/?fixture=grading)。AI 批阅样板使用演示答案，可查看接管、保存失败保留草稿和核验回执。工作台的实际页面入口见[页面复用索引](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/selection-guide.md)。 教师 Agent 的动作检索、单件变体和浏览器回放见[包 E Gallery 样例](apps/gallery/PACK-E.md)。

`npm run check` checks the UI package's dependencies and reachable npm lockfile entries, runs `tsc --noEmit` for both workspaces, and builds both packages. The UI dependency guard covers direct and transitive dependencies, peers, optional dependencies, and npm aliases.

## Use the package

Install `@ole/ui` with React 19 and React DOM 19 in your application. Add these imports to the stylesheet compiled by Tailwind CSS v4.

```css
@import "tailwindcss";
@import "@ole/ui/styles/theme.css";
@import "@ole/ui/styles/ruler.css";
```

The theme registers the package's compiled components for Tailwind class scanning.

### Smart Prism in the Gallery

- The [paper ruler fixture](http://127.0.0.1:5188/?fixture=focus) uses `PrismRulerShell appearance="paper"`. The plain paper has a 1px square edge. Minor ticks repeat every 16 CSS px and major ticks every 64px, with lengths of 3px and 6px. Both axes use the same 160px label interval. The top rail prints 00 through 07 and the left rail prints A through Z. Each rail prints the labels that fit its actual size and continues the graduations past the last label. When a host supplies structural labels, narrow layouts show the active question and section in the readout.
- The [grading queue](http://127.0.0.1:5188/#loading-states) combines the existing busy Button, Skeleton and Progress. Start the sample to read the queue, pause to inspect a state, and retry the failed answer after the initial pass.
- The [Smart Prism swatches](http://127.0.0.1:5188/#prism-colors) show the original blue (#339FF2), magenta (#E0438F) and lime (#C2F25B) alongside their theme-specific text, subtle and solid roles. The Gallery wordmark uses the original three-bar signature.
- The [progress and chart samples](http://127.0.0.1:5188/#data-textures) let you load and refresh retest counts, retry a read and compare missing results with a count of zero. They use hatching as a secondary cue. It appears on a grading remainder when the remaining percentage of the track is at least 24 CSS px wide and the track is at least 8 CSS px high. Chart segments need a drawable short side of at least 8 CSS px and a long side of at least 28 CSS px. Smaller areas use solid fills. Choose the regular, nearly complete, thin-track or compact example to compare these conditions. The full Gallery candidate specification is `open-learning-engine/docs/governance/ole-design-spec/01-foundations/data-hatching.md`.

```tsx
import { useState } from "react";
import {
  Button, Dialog, DialogPopup, DialogTitle, DialogTrigger,
  PortalScope,
} from "@ole/ui";

export function Workspace() {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);

  return (
    <div data-ole-context="light">
      <PortalScope container={portalHost} oleContext="light">
        <Dialog>
          <DialogTrigger render={<Button />}>Open</DialogTrigger>
          <DialogPopup>
            <DialogTitle>Assignment details</DialogTitle>
          </DialogPopup>
        </Dialog>
      </PortalScope>
      <div ref={setPortalHost} />
    </div>
  );
}
```

Set `data-ole-context` to `light` or `dark` for the default OLE palettes. The Gallery theme selector on the home page and in the paper fixture toolbar saves the same preference. Use `paperForcedLight` on a paper region to retain its white surface in either theme. Pass the effective context to `PortalScope`. Use `text-ui-*` for interface copy, `text-read-*` for longer text, and `text-block-title` for section titles.

COSS popup wrappers and toast providers use the nearest `PortalScope` by default. An overlay can override that host with `portalProps.container`. Pass `null` to wait for a host to mount. Without a scope, Base UI picks the parent portal or the document body as appropriate. The same scoped wrappers are available from `@ole/ui/scoped-overlays`.

The type scale and component utilities target Tailwind CSS v4. Both theme entries use the effective OLE context to resolve design tokens.

## Sources

See [component provenance](packages/ui/SOURCE.md) and the [MIT license and notices](packages/ui/LICENSE).
