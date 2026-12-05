# ole-ui-system

`packages/ui` 面向 React 19，版本见 `packages/ui/package.json`，公开出口见 `packages/ui/src/index.ts`。`packages/ui/src/coss/` 的 COSS 原语基于 Base UI；`apps/gallery/` 用 Vite、React 与 Tailwind CSS v4 展示公开导出。

视觉外参统一按 [DESIGN.md §1][external] 执行。公共组件源码配方准入按 [M1 来源与分层][m1]和[选型索引][selection]执行，保留移植代码的 `SOURCE.md` 与 `LICENSE`。

## 按任务读取

视觉改动含小修，先读视觉行全项，再补所涉业务条款。其余按行点读，派单指定或门禁报错时扩展。链接为治理主干路径，候选按 `git -C <治理仓> show <核定提交>:<仓内路径>` 读取。

| 任务 | 必读项 | 校验入口 |
| --- | --- | --- |
| Gallery 新增、重构、视觉小修或评审，公共组件外观或变体 | [DESIGN 全文（外参 §1、GAL-01 画廊范例与唯一产品样板 GR-01 §6）][design]、[施工解剖与审计 §4.5][anatomy]、[协同手册 §一（主审核确认开工边界）][dispatch]、[协同手册 §四（Gate A/B、M5）][gates] | 按手册 §四 |
| 修改现有组件 / 选型或新增 | [手册 §0][router]、对应组件 Spec / [选型索引][selection]。涉及可见外观变化时加读首行视觉必读项 | `npm run check`、`npm test`，可见外观变化另验 Gate A/B |
| Gallery 非视觉页面改动 | [手册 §0][router]、`OLE_工作台前端布局契约_v1.0.md` | `npm run check`、`npm test` |
| Agent 组件 / 契约 / RFC / 1B 准入 | [手册 §0][router]、按任务读 `docs/agent/OLE_AGENT_FRONTEND_ARCHITECTURE_v1.2.md`、[契约与封板基线][baseline] 或 `docs/agent/plans/OLE_AGENT_ADMISSION_EVIDENCE.md`。可见外观变化加读首行 | 校验受影响引用与契约。组件实现跑 `npm run check`、`npm test`，可见外观变化另验 Gate A/B，1B 准入加专项验收 |
| 跨机接管或验收闭环 | `AGENT_HANDOFF_AND_AUDIT_PROTOCOL_v1.0.md`、对应轨道账本 | 核验检查点与队列 |

未写 `docs/` 的路径相对治理仓 `docs/governance/`。搜索默认排除 `docs/agent-interaction/evidence/`、`stages/`，Spec 与账本按对象点读。

## 实施约束

- 严禁绕过 `@ole/ui/ai` 公共状态原语自绘或夹带非标加载态，严禁在 `style` prop 中写入行内动画或动态 `animationDelay`；规则与反例见 [DESIGN.md][design]。
- `@ole/ui` 与锁图禁用 `@radix-ui/*`、`radix-ui`、`@mui/*`、`@emotion/*`、`vaul`、`sonner`。`@assistant-ui/*` 永久禁入第一方源码、直接与传递依赖及构建产物。ESM 出口须附 TypeScript 5.9 兼容声明，生成文件与包缓存留在 Git 之外。
- Gallery 示例、设置、测试工具栏及紧凑布局复用公开控件与槽位。可见有限选项用公共 `Select`，执行 `npm run check:gallery-select`。静态隐藏表单桥接允许使用。可见原生例外须在 `scripts/check-gallery-select.mjs` 登记文件、`data-ole-native-select`、技术原因及验证；变更说明写明能力缺口、宿主及复现方式，实测键盘、焦点、语义和主题。
- 明暗主题用 `packages/ui/styles/tokens.css` 的 `light` / `dark`。`data-ole-context` 与 `PortalScope` 跟随实际宿主，`paperForcedLight` 只作用于局部卷面。浮层挂在主题内、裁切及变换容器外，保留 Base UI 键盘、回焦和减弱动效。Token 变更和发包须独立授权，Gallery 限于展示。
- Node 与 npm 分别按 `.nvmrc` 和 `packageManager` 锁定，执行 `npm ci --legacy-peer-deps=false --strict-peer-deps --engine-strict`。`npm run check` 覆盖依赖、产物、类型及生产构建，构建 `@ole/ui` 后运行 `npm test`。常规开发与预览用 `npm run dev` / `npm run preview` 的严格回环端口 5188，专项端口按派单。

[design]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md
[anatomy]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/AGENTS.md#45-视觉施工与取证
[dispatch]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#visual-dispatch
[gates]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#visual-gates
[router]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#0-任务总路由
[baseline]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#step3-baseline
[external]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md#1-入口与裁决
[m1]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/00-architecture/layer-boundaries.md
[selection]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/selection-guide.md
