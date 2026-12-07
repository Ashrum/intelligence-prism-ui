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

## Agent Composer

The `@ole/ui/ai` Composer adapts the Open Claude UI mention and slash suggestion lists, model selection and effort controls. Its conversation appearance also adapts the attachment-first composer, adaptive editor and three surface states, plus the attachment tile's square measure, type badge, extension-preserving filename and separate remove action. Draft and sent materials share the tile content. OLE supplies the host data, draft and IME handling, accessible primitives, design tokens and cost calculation. The port uses the MIT-licensed React examples at commit `be395eb4b783cad3148fd9a4ef7641a3d198dd52`. The Caho1 copyright and permission notice are included in this package’s LICENSE.

[RichComposerWithMentions.tsx](https://github.com/Caho1/open-claude-ui/blob/be395eb4b783cad3148fd9a4ef7641a3d198dd52/code-examples/RichComposerWithMentions.tsx) · [ModelSwitcherWithTokenGauge.tsx](https://github.com/Caho1/open-claude-ui/blob/be395eb4b783cad3148fd9a4ef7641a3d198dd52/code-examples/ModelSwitcherWithTokenGauge.tsx) · [ModelSelectorEffort.tsx](https://github.com/Caho1/open-claude-ui/blob/be395eb4b783cad3148fd9a4ef7641a3d198dd52/code-examples/ModelSelectorEffort.tsx)

[ChatComposer.tsx](https://github.com/Caho1/open-claude-ui/blob/be395eb4b783cad3148fd9a4ef7641a3d198dd52/code-examples/ChatComposer.tsx#L98-L149) · [AttachmentCard.tsx](https://github.com/Caho1/open-claude-ui/blob/be395eb4b783cad3148fd9a4ef7641a3d198dd52/code-examples/AttachmentCard.tsx#L151-L196) · [ChatMessageBubbles.tsx](https://github.com/Caho1/open-claude-ui/blob/be395eb4b783cad3148fd9a4ef7641a3d198dd52/code-examples/ChatMessageBubbles.tsx#L117-L140) · [Conversation appearance](https://openclaudeui.com/docs/components/conversation#输入框)

## Agent reading stage

The conversation variants and slots adapt the OLE prototype at `d2dcb154c079e8ffabe136fd6aac891679853e0a` under `src/ai/`: `message-scroller.tsx`, `presentation.tsx` (MessageFrame), `agent-actions.tsx`, and `primitives/{agent-thread,agent-message,confidence-badge,prompt-suggestions}.tsx`. They use the shipped COSS primitives and the OLE additions covered by the package [MIT notice](LICENSE).

## Agent execution chain

The execution trace, tool call card, and approval gate use the compound slots and state vocabulary from OLE prototype `d2dcb154c079e8ffabe136fd6aac891679853e0a` under `src/ai/primitives/{execution-trace,tool-call-card,approval-gate}.tsx` and `src/ai/presentation.tsx`. The implementation uses the existing OLE disclosure, underline tabs, and scoped alert dialog with the same [MIT notice](LICENSE). The conversation styling references the [Open Claude UI documentation](https://openclaudeui.com/docs).

## Agent evidence and sources

`src/ai/primitives/sources-bar.tsx` adapts the OLE implementation at `d2dcb154c079e8ffabe136fd6aac891679853e0a`. That prototype drew on the shadcn/ui Base [sources example](https://github.com/shadcn-ui/ui/blob/28ec0d7ad085fac9a03605318684cc8faa29917b/apps/v4/examples/base/sources-demo.tsx). The scoped preview in `src/ai/primitives/evidence-popover.tsx` follows the [inline citation example](https://github.com/shadcn-ui/ui/blob/28ec0d7ad085fac9a03605318684cc8faa29917b/apps/v4/examples/base/inline-citation-demo.tsx) from the same revision. OLE supplies the disclosure, styling, and source identity and focus handling. The package [LICENSE](LICENSE) includes the shadcn MIT notice.
