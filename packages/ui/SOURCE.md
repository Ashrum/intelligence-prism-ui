# Source and attribution

The original 46 modules in `src/coss/` came from the COSS component snapshot in the OLE school workbench's `src/components/coss/` directory. They originate in the COSS UI component registry.

The workbench snapshot fingerprint is `934b7a259cc8d6e1ad2f2c6f9578b640774652b04c4a5416a7807445eb2a34f5`. It hashes the filename, a NUL byte, and the binary SHA-256 digest of each source file in filename order.

- [COSS UI component registry](https://coss.com/ui/docs)
- [COSS registry source and MIT licensing for the UI subtree](https://github.com/cosscom/coss/blob/19620ae8cae81e30775f2cde03829326cb4916b2/LICENSING.md)
- [COSS UI and Origin UI copyright notice](https://github.com/cosscom/ui/blob/main/LICENSE)

The port replaces workbench aliases with local ESM imports and supplies the class merger, sidebar media query, and tabs size classes within the package. Portal wrappers resolve the host through React context while Base UI handles focus and positioning.

Smart Prism uses the workbench's `src/theme/prism.css` and the ruler and portal contracts in `src/components/prism-next/` as its references. The universal theme ships light and dark token sets, the three Prism brand colors, a semantic type scale, and a standalone responsive ruler stylesheet.

Version 0.2.0 adds `accordion.tsx`, `alert-dialog.tsx`, `context-menu.tsx`, and `preview-card.tsx` from the MIT-licensed Base UI registry at `cosscom/ui@11f4620946e5fb0e2c12a815388ccdf5b3120dd0`. The port uses the package class merger, scoped popup portals, and Smart Prism's light-mode background clipping. These four modules require no additional npm dependencies. [Pinned upstream source and license](https://github.com/cosscom/ui/tree/11f4620946e5fb0e2c12a815388ccdf5b3120dd0)

Version 0.2.0 also incorporates the Workbench contracts for Smart Prism font-size merging, segmented-control item sizes and icon layout, named sidebar breakpoints and configurable sidebar persistence, popover collision settings, and the paper theme's light variant.

The package retains the upstream MIT notice in [LICENSE](LICENSE).

`src/coss/checkbox-group.tsx` matches the official [COSS Checkbox Group registry](https://coss.com/ui/r/checkbox-group.json) at [COSS commit `106c20b`](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default/ui/checkbox-group.tsx). The upstream file SHA-256 is `f78494035296e12c0ff602022338bb8f37a46f3a15647b53f0b2e8ac6c97f45e`. The port uses OLE's class merger, adds the `checkbox-group` slot, and uses the package's existing Base UI dependency. The Gallery exam-class specimen adapts the official [basic](https://coss.com/ui/r/p-checkbox-group-1.json), [disabled items](https://coss.com/ui/r/p-checkbox-group-2.json), and [parent checkbox](https://coss.com/ui/r/p-checkbox-group-3.json) particles. [MIT notice](LICENSE)

`src/coss/calendar.tsx` comes from the official [COSS Calendar registry](https://coss.com/ui/r/calendar.json) and matches the Calendar at [COSS commit `8afd777`](https://github.com/cosscom/ui/blob/8afd777daecdf60a3dfc3185dde64a9079cf4a0b/apps/ui/registry/default/ui/calendar.tsx). The upstream file SHA-256 is `0e2ef51503ff071371c12f17fc4e84c3219e38c1214baa1e738275aff19b1468`. The only source changes are imports for OLE's class merger and its existing `react-day-picker@9.8.1`. The revision uses Calendar slots and a month dropdown formatter supported by that pinned driver. [MIT notice](LICENSE)

`src/date-picker.tsx` implements the official [single date and range picker recipes](https://coss.com/ui/docs/components/date-picker) with the registry Calendar and the existing COSS Button and scoped Popover. The wrapper provides Chinese defaults, a Monday start, OLE field validation, date and range constraints, shortcuts, focus return, and the OLE focus-ring and forced-colors styles through Calendar's public `classNames` prop.

`src/resizable-panels.tsx` adapts the optional `withHandle` grip and orientation rule from [shadcn/ui Base Resizable](https://github.com/shadcn-ui/ui/blob/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/apps/v4/registry/bases/base/ui/resizable.tsx). The installed `react-resizable-panels` provides the separator, layout and drag behavior. OLE supplies the visual tokens, wider hit area, keyboard steps, reset and custom child support. The shared [MIT notice](LICENSE) includes [shadcn's copyright](https://github.com/shadcn-ui/ui/blob/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/LICENSE.md).

The 0.6.0 Pack E candidate ports the COSS contenteditable Composer and composes OLE primitives in the `@ole/ui/ai` entry. Message and trace layouts use shadcn Base UI recipes. The message viewport follows the visible-row anchor behavior of the OLE Workbench's TeacherHistoryWindow. [Pack E source, validation and API notes](PACK-E-UI.md) · [Source provenance](PACK-E-SOURCES.json)

The `src/data-table.tsx` candidate builds on OLE's COSS Table renderer, `@tanstack/react-table@8.21.3` and `@tanstack/react-virtual@3.14.14`. ReUI's Base UI Data Grid provided interaction references for windowed rows, pinned columns, sizing and host-owned cell edits. The OLE implementation uses the installed v8 APIs. [ReUI Base UI Data Grid](https://reui.io/docs/components/base/data-grid) · [reviewed Base renderer](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/data-grid/data-grid-table.tsx)

## Agent conversation and composer recipes

The visual and slot adaptations use [shadcn/ui Base at commit `28ec0d7ad085fac9a03605318684cc8faa29917b`](https://github.com/shadcn-ui/ui/tree/28ec0d7ad085fac9a03605318684cc8faa29917b/apps/v4). The package composes its existing COSS and Base UI primitives. OLE owns the native textarea and IME event chain, draft and intent contracts, scroll anchors, approval and receipt handling, and the mapping from host-provided evidence to display slots.

| shadcn/ui path at the pinned revision | Upstream SHA-256 | OLE adaptation under `src/ai/` |
| --- | --- | --- |
| `apps/v4/examples/base/chat-demo.tsx` | `bdc642bbfbd84931cfafad58cb89bdc52da2739fb052e3c7117a8314c6f3c531` | `primitives/agent-message.tsx`, `presentation.tsx` and `agent-actions.tsx` use an unframed answer, a right-aligned muted user bubble, and icon actions that appear on hover or focus. |
| `apps/v4/registry/bases/base/ui/message.tsx` | `b57f3c9921ceb0695cb8164c7be8ce229519f2b485b95923bb980a5e39e11c72` | `presentation.tsx` and `primitives/agent-message.tsx` compose message rows with separate body and action slots. |
| `apps/v4/registry/bases/base/ui/bubble.tsx` | `7b997c07146c49b4d3371272b937bc4f1b9852b3c47150de1537997de0ea85a0` | `presentation.tsx` applies the muted, content-width bubble to the user role. |
| `apps/v4/examples/base/prompt-input-demo.tsx` | `278e0ced381b4241370c14d08ee467c893f64fccfcb82b31f3abe1865519b88e` | `primitives/prompt-composer.tsx` places attachments, text input, and circular send and stop controls inside one form and input group. |
| `apps/v4/registry/bases/base/ui/input-group.tsx` | `b1ed344e05b4161c240fff21b6e224fcc61cbe35d5a3aaa997de02c8fb25e1fe` | `primitives/prompt-composer.tsx` uses the existing COSS input-group add-on slots above and below the native textarea. |
| `apps/v4/registry/bases/base/ui/attachment.tsx` | `8990c8ba1b1737acdbaf847aae6360ae544700beac7f3f53e559a57b04a48bfe` | `attachment.tsx` groups file media, name, and status with the original attachment identity and action. |
| `apps/v4/registry/bases/base/ui/message-scroller.tsx` | `385d9b66036e6fcf4b21997914791121c55749223d4f28f95d72862c4bd724c0` | `message-scroller.tsx` and `primitives/agent-thread.tsx` use a local, thin scrolling viewport with the existing OLE anchor behavior. |
| `apps/v4/registry/bases/base/ui/trace.tsx` | `39aa939c4845029793d98bb9f4d9814686be0198ccee257cc198da276294ca79` | `presentation.tsx` and `primitives/execution-trace.tsx` use a compact, keyboard-operable disclosure row with details under it. |
| `apps/v4/examples/base/tool-demo.tsx` | `1169fff21640353c688915416c8b7a52eddc536a249cf779dd8d896351c3f9bb` | `primitives/tool-call-card.tsx` and `presentation.tsx` compose a quiet tool summary with expandable input, output, or error details. |
| `apps/v4/examples/base/sources-demo.tsx` | `976e1a3e65d32aed23502fbdbb3c103b5e55cd9eb73e91471d859dd9e18d9154` | `primitives/sources-bar.tsx` gives grouped evidence an optional counted disclosure. |
| `apps/v4/examples/base/inline-citation-demo.tsx` | `ea8dffa65e7918b569b588bb970e9f06b3fe935b965cb30270837fc8a39e51b0` | `primitives/evidence-popover.tsx` and `presentation.tsx` use a small citation trigger and the existing scoped COSS Popover for the evidence preview. |
| `apps/v4/registry/bases/base/ui/code-block.tsx` | `66ae50e6a08ca54a0ffd8be7f71cb4f60002a0e0cb592910d85e8e2d839cca0a` | `presentation.tsx` separates the optional title and icon copy action from focusable code and keeps copy permission and feedback with the host. |
| `apps/v4/examples/base/code-block-demo.tsx` | `d9eafd0a6fdfb18064d80873dd7d86b8d2f5ecc6e2fcd276d06d0e886a7bb49e` | The language header uses the example's file icon and right-aligned action. Content can contain host-supplied highlighting. |
| `apps/v4/registry/styles/style-rhea.css` | `8ea535338288bfb023a02ff47bf482bf0e1f18c1cb87ff3c8103073296fa9dfd` | The Code Block uses the muted surface, low-contrast ring, and header spacing with OLE tokens. |

The package supplies the shared `Trace` disclosure and the `ExecutionTrace.Plan` content slot. The upstream [Plan demo](https://github.com/shadcn-ui/ui/blob/28ec0d7ad085fac9a03605318684cc8faa29917b/apps/v4/examples/base/plan-demo.tsx) (`da47a6bd3fc99beedea3c4004c2f157dd74739f779e23c8548b7e336084d20ef`) uses a completion count above status-marked step rows. The upstream [Queue demo](https://github.com/shadcn-ui/ui/blob/28ec0d7ad085fac9a03605318684cc8faa29917b/apps/v4/examples/base/queue-demo.tsx) (`d7f5952577d4e58b4e2f3f457d7cc0460feca80087e997994cdb41a36b1a707e`) uses separate counted sections for open and completed items. Gallery's `apps/gallery/src/agent-plan-demo.tsx` adapts those two recipes through the package's public `Trace` in both the #73 execution-trace specimen and the full-height agent workspace. The plan displays the completed count and three step states. The queue displays independently expandable groups for pending and completed work, each with its own count. Gallery supplies the synthetic steps and derives their status from each scenario.

The package's [LICENSE](LICENSE) retains the shadcn copyright and MIT text from the [pinned upstream license](https://github.com/shadcn-ui/ui/blob/28ec0d7ad085fac9a03605318684cc8faa29917b/LICENSE.md), whose SHA-256 is `1564074e13439397221ffd522e2e504d56561994a23d371aa5e3ad43e4f5423f`. The target digests in [PACK-E-SOURCES.json](PACK-E-SOURCES.json) identify current OLE files, including later adaptations. The source digests identify the corresponding original references.

The chatcn `tool-call`, `message-parts`, `task`, and `diff-viewer` registry entries served solely as behavioral references. The chatcn license restricts redistribution in component libraries. The published package contains OLE implementations assembled from the permitted sources above. [chatcn license](https://chatcn.dev/docs/license)
