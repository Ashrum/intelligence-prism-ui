# ole-ui-system

- `packages/ui` exports `@ole/ui` for React 19. Check `packages/ui/package.json` for the version and `packages/ui/src/index.ts` for the public entry point. COSS modules in `src/coss/` use Base UI. `apps/gallery` is a static Vite/React/Tailwind CSS v4 gallery consuming public exports.
- Start at [Frontend Handbook §0](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md#0-任务总路由) (`open-learning-engine: docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md#0-任务总路由`). In isolation run `git -C <open-learning-engine> show <已核SHA>:docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md`.
- For a public component gap, check [COSS](https://coss.com/ui/docs), then [shadcn/ui Base UI recipes](https://ui.shadcn.com/docs/components). Use [Geist](https://vercel.com/geist/) as the visual reference and apply its roles in `@ole/ui`. Follow OLE admission rules for shared primitives and third-party dependencies. Keep `SOURCE.md` and `LICENSE` with ports.
- For public component visuals and variants or Gallery visual work, follow the [design task router](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/AGENTS.md) (`open-learning-engine: docs/governance/ole-design-spec/AGENTS.md`, §§4.5–5), then [DESIGN.md](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md) and its GR-01 examples. This route grants no authority to change tokens, release `@ole/ui` or turn the `@ole/gallery` shell into a product workbench.
- Keep `@ole/ui` and its lockfile dependency tree free of `@radix-ui/*`, `radix-ui`, `@mui/*`, `@emotion/*`, `vaul`, and `sonner`. The retired `@assistant-ui/*` family is permanently forbidden in first-party source, direct and transitive dependencies, and build artifacts. Keep ESM exports with TypeScript 5.9-compatible declarations. Keep generated files and package caches out of Git.
- Gallery examples, settings, fixture toolbars and compact layouts use matching public controls and supported slots. Use public `Select` for finite visible choices. Run `npm run check:gallery-select` to catch duplicate controls from direct JSX native selects in `apps/gallery/src`. Review other control choices as rendered.
- Gallery supports statically hidden form bridges. For visible native exceptions, register the file, usage ID (`data-ole-native-select`), technical reason and verification in `scripts/check-gallery-select.mjs`. In the change description record the needed capability, public API gap, affected host and how to exercise it. Verify keyboard, focus, semantics and theme there.
- Use `light` and `dark` from `packages/ui/styles/tokens.css`. Set `data-ole-context` and the logical `PortalScope` to the effective context, with `paperForcedLight` local to authored paper. Keep portal hosts inside the theme boundary and outside clipped or transformed surfaces. Preserve Base UI keyboard behavior, focus return and reduced-motion support.
- At the root, use Node from `.nvmrc` and npm from `package.json` `packageManager`. Install from the lockfile with `npm ci --legacy-peer-deps=false --strict-peer-deps --engine-strict`. Run `npm run check` (dependency/dist guards including `--verify-dist`, type checks and production builds) and `npm test` after building `@ole/ui` (public ESM exports and primitive helpers). Use `npm run dev` or `npm run preview` on strict loopback port 5188.

## 按任务读取

以下规范路径相对于已核定提交的 open-learning-engine。公共组件与 Gallery 的视觉任务走上方设计任务路由。其余任务从本文件进入，再按表读取至多两份文档。

| 任务 | 必读文档（除本文件外） | 门禁 |
| --- | --- | --- |
| 修改现有组件 | 协同手册 §0、对应组件 Spec | `npm run check`，随后 `npm test` |
| 组件选型或新增 | 协同手册 §0、`docs/governance/ole-design-spec/02-components/selection-guide.md` | `npm run check`，随后 `npm test` |
| 修改 Gallery 页面 | 协同手册 §0、`docs/governance/OLE_工作台前端布局契约_v1.0.md` | `npm run check`，随后 `npm test` |
| 修改 Agent 组件 | 协同手册 §0、`docs/agent/OLE_AGENT_FRONTEND_ARCHITECTURE_v1.2.md` | `npm run check`，随后 `npm test` |
| Agent 1B 准入 | 协同手册 §0、`docs/agent/plans/OLE_AGENT_ADMISSION_EVIDENCE.md` | `npm run check`、`npm test` 与专项验收 |
| 跨机接管或验收闭环 | `docs/governance/AGENT_HANDOFF_AND_AUDIT_PROTOCOL_v1.0.md`、对应轨道账本 | 按协议核验检查点与队列 |

禁止顺链级联泛读。除非门禁报错直接指向或本轮任务显式指定，否则不得自动打开必读文档引用的其他规范、ADR 或账本。全局 `rg` 默认排除 `docs/agent-interaction/evidence/` 与 `stages/`。历史档案、规则 JSON、组件 specs 与活跃账本不作默认扫描。组件规格按单组件点读，账本仅在跨机交接或验收闭环时按轨道点读。门禁按自身契约读取机器规则。
