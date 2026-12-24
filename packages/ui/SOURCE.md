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

`src/coss/otp-field.tsx` implements the [COSS OTP Field recipe](https://coss.com/ui/docs/components/otp-field) using [Base UI OTP Field](https://base-ui.com/react/components/otp-field) from the pinned `@base-ui/react` package. Base UI owns input normalization, focus, paste and completion. OLE adds flexible groups, semantic colors, error propagation and the `onComplete` shorthand for `onValueComplete`.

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

## 上游源码取证表

2026-12-19 · 阶段一 · `@ole/ui/ai` · React 19 · `@base-ui/react@1.8.0`。基线 `022a312b2fa8f13efe9904f1a1842f986ae8f691`。先核对文档与固定提交源码，再改 TSX。所有动作由宿主赋权，标本仅用合成数据。

| 标本与上游文档 | 结构层级与实际 Props / Slot | 版式依据与本轮契约 |
| --- | --- | --- |
| #80 [Queue](https://ui.shadcn.com/docs/ai-elements/base/queue.md) · [示例][queue] | Trace → 每区 TraceCollapsible(defaultOpen) → Trigger / Line(Icon, Title, 数量) + Content → Trace → Line(status, content) | 两区均可独立折叠。上游按待办与完成分区。这里根据待发送、发送中、已暂停、已锁定与范围不可用分组，沿用 Composer 项级 onSteer / onResume / onEdit / onWithdraw。沿用上游单行图标结构。状态与动作通过 [Base Tooltip](https://ui.shadcn.com/docs/components/base/tooltip.md) 和 [COSS Tooltip](https://coss.com/ui/r/tooltip.json) 的 Trigger(render) 与 Popup 说明，发送中复用包内 [Spinner](https://coss.com/ui/r/spinner.json)。范围不可用时屏蔽正文、范围、原因和读操作。 |
| #1 [Prompt Input](https://ui.shadcn.com/docs/ai-elements/base/prompt-input.md) · [COSS Composer](https://coss.com/ui/r/composer.json) · [示例][prompt] | InputGroup → 编辑区 + 下方工具栏与提交键。COSS Composer → Input / Actions / Submit，onSubmit 统一提交 | 基线已有停止和直发。保留紧凑托盘，复用 Queue 行和权限判定。queueAsSend 下仅有效纯文本显示 ↑，与 Enter 共用校验，■ 单独停止。 |
| #81 [Questionnaire](https://ui.shadcn.com/docs/components/base/questionnaire.md) · [源码][question] | Root(items, item, onItemChange, onSubmit) → Progress / Item(name, required) → Title / Description / Choices(multiple) → Choice(value) / Input / Error → Actions(Previous, Skip, Next, Submit) | 原例 max-w-md，根与题内间距 4、选项间距 2、最小高 11、内边距 3 × 2.5。以现有 RadioGroup、Checkbox、Input、Button 组合。受控题号和草稿，另起话题独立回调，显式确认才交答案。 |
| #82 [Artifact 原件][artifact] · [Base Sheet](https://ui.shadcn.com/docs/components/base/sheet.md) | Artifact → Header → Title / Description + Actions → Action(icon, label, tooltip) / Close → Content(children) | 指定 [base/artifact.md](https://ui.shadcn.com/docs/ai-elements/base/artifact.md) 实取 HTTP 404。沿用原件头部 px-4 py-3、操作 gap-1 / size-8、正文 p-4 独立滚动。右侧独立文档含版本、状态、保存、导出、复制、关闭。分栏归宿主，未恢复旧业务外壳。 |
| #83 [MessageBranch 原件][branch] · [Message 迁移说明](https://ui.shadcn.com/docs/ai-elements/base/message.md) · [Base Button Group](https://ui.shadcn.com/docs/components/base/button-group.md) | MessageBranch(defaultBranch, onBranchChange) → Content + Selector → Previous / Page / Next | 指定 [base/branch.md](https://ui.shadcn.com/docs/ai-elements/base/branch.md) 实取 HTTP 404。沿用 gap-2、ghost 图标键、循环切换、单版隐藏选择器。受控版本 ID 绑定正文与元信息，只挂载当前内容。 |
| #84 [Plan](https://ui.shadcn.com/docs/ai-elements/base/plan.md) · [示例][plan] | Trace → Collapsible(defaultOpen) → Line(Icon, Title, Description) + Content → Trace → steps(title, status) | 标题右侧已完成数 / 总数，done、running、pending。仅展示。 |
| #85 [Task](https://ui.shadcn.com/docs/ai-elements/base/task.md) · [示例][task] | Trace → Collapsible(open, onOpenChange) → Line(status, Title) + Content(keepMounted) → Trace → steps | 分步回显 done、running、error，支持失败与折叠。与 Plan 共用 Trace 比例，无后端编排。 |
| #86 [Model Selector](https://ui.shadcn.com/docs/ai-elements/base/model-selector.md) · [示例][model] · [Base Dropdown Menu](https://ui.shadcn.com/docs/components/base/dropdown-menu.md) | 并列 Menu → Trigger + Content → RadioGroup(value, onValueChange) → Group / Label / RadioItem。模型按提供方分组 | 原例模型 w-48、档位 w-36，思考与规则使用同型菜单。受控选择，仅接收授权清单，不读取模型配置。 |

[shadcn/ui 固定提交](https://github.com/shadcn-ui/ui/tree/b19754fa65a9b47d361d1c4c3d4167505fdaf41c) 按 MIT 许可。[Trace][trace] 和 [Nova 样式][nova] 对照了间距，Trace 组与行 gap-2、图标 size-4、触发器 gap-1、内容 mt-2 mb-1 与左边线、pl-4。保留结构、留白比例，视觉适配仅限 Base UI、智能曜彩语义 Token、纯 CSS 过渡与减弱动效。COSS 对照 [Collapsible](https://coss.com/ui/r/collapsible.json)、[Menu](https://coss.com/ui/r/menu.json)、[RadioGroup](https://coss.com/ui/r/radio-group.json)、[Checkbox](https://coss.com/ui/r/checkbox.json)、[Button](https://coss.com/ui/r/button.json)。依赖沿用当前包。未引入上游示例的 AI SDK、@shadcn/react、sonner 或动效库。

[vercel/ai-elements 固定提交](https://github.com/vercel/ai-elements/tree/3f8282d135ca36a51120a3400c9ff5e12bc1dc51) 的 [Apache-2.0 声明](https://github.com/vercel/ai-elements/blob/3f8282d135ca36a51120a3400c9ff5e12bc1dc51/LICENSE) 适用于两份补证来源。保留声明与许可全文。两条缺页不计为 shadcn 同名原件。

[queue]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/examples/base/queue-demo.tsx
[prompt]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/examples/base/prompt-input-demo.tsx
[question]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/bases/base/ui/questionnaire.tsx
[artifact]: https://github.com/vercel/ai-elements/blob/3f8282d135ca36a51120a3400c9ff5e12bc1dc51/packages/elements/src/artifact.tsx
[branch]: https://github.com/vercel/ai-elements/blob/3f8282d135ca36a51120a3400c9ff5e12bc1dc51/packages/elements/src/message.tsx#L116-L318
[plan]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/examples/base/plan-demo.tsx
[task]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/examples/base/task-demo.tsx
[model]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/examples/base/model-selector-demo.tsx
[trace]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/bases/base/ui/trace.tsx
[nova]: https://github.com/shadcn-ui/ui/blob/b19754fa65a9b47d361d1c4c3d4167505fdaf41c/apps/v4/registry/styles/style-nova.css#L1614-L1705

### ModelSelector 双形态 · 2026-12-19

[Base 示例][model] 的模型分组、单选值与留白用于 inline。新增 compact 形态由独立组件和 AgentComposer 共同使用。依据 [Base Popover](https://ui.shadcn.com/docs/components/base/popover.md)、[COSS Popover](https://coss.com/ui/r/popover.json) 与 [RadioGroup](https://coss.com/ui/r/radio-group.json)，采用单 Trigger、Portal / Positioner / Popup、Title 和受控 RadioGroup。保持原输入区 w-80 浮层、分区间距 8px 和选项 px-2.5 py-2，锚点避开输入区。模型、思考、规则由宿主按需传入。保留首版分组、档位与规则参数兼容映射。

### 0.11.0-candidate.3

| 入口 | 上游原件，2026-12-19 实取 | 结构与适配 |
| --- | --- | --- |
| #87 ImagePreview | [Base Dialog](https://ui.shadcn.com/docs/components/base/dialog.md) · [COSS Dialog](https://coss.com/ui/r/dialog.json) | Root(open, onOpenChange) → Trigger(render) → Portal / Backdrop / Viewport / Popup(initialFocus, finalFocus) → Title / Close。沿用视口 16px 安全边距与工具组 8px 留白。按 teaching-image、preview-zoom 的视口比例适配，无批阅坐标或划框。宿主持有授权。 |
| #49 Message | [Base Message](https://ui.shadcn.com/docs/ai-elements/base/message.md) · [源码][branch] · [COSS Menu](https://coss.com/ui/r/menu.json) | Content → Actions → Action(tooltip, label)，消息间距 2、动作间距 1。metadata 与 messageActions 同行，工具与元信息可独立授权。 |
| #81 / #80 / #86 | [Questionnaire][question] · [Queue][queue] · [COSS Spinner](https://coss.com/ui/r/spinner.json) · [Tooltip](https://coss.com/ui/r/tooltip.json) | 保持题内间距 4 和动作间距 2，取消与跳过独立。状态图标音读去重，禁用档位有焦点说明。 |

### ThreadOutline 与消息底栏

[Conversation](https://github.com/vercel/ai-elements/blob/3f8282d135ca36a51120a3400c9ff5e12bc1dc51/packages/elements/src/conversation.tsx) 与 [Message](https://github.com/vercel/ai-elements/blob/3f8282d135ca36a51120a3400c9ff5e12bc1dc51/packages/elements/src/message.tsx)（Apache-2.0）供核对对话容器、操作区与按钮层次，结合 [shadcn Base Message](https://ui.shadcn.com/docs/ai-elements/base/message.md)、[COSS Tooltip](https://coss.com/ui/r/tooltip.json) 和 [Base Dialog](https://ui.shadcn.com/docs/components/base/dialog.md)。刻度定位为 OLE 组合，使用 MessageScroller 的行标识和滚动所有权、Base UI 按钮与 Tooltip。宿主投影可读摘要，受限行和尾槽在组件内再次隔离。
