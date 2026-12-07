# ole-ui-system

- **Status**: Frozen

本状态适用于本指令文件。组件包、规范及生产准入以各自版本与回执为准。

视觉外参统一按 [DESIGN.md §1][external] 执行。公共组件源码配方准入按 [M1 来源与分层][m1]和[选型索引][selection]执行，保留移植代码的 `SOURCE.md` 与 `LICENSE`。

黄金样本按用途引用：GR-01 智能批阅列表页（`/teacher/grading`）用于产品列表页；GR-02 Gallery（`apps/gallery`，现行 77 样例在线对照 [prism.wj985.cc](https://prism.wj985.cc/)）用于组件展示、文档与标本验收，其他黄金样本暂不编号。Gallery 历史签收名为 [GAL-02.2][gallery-golden]。公共组件（含 `@ole/ui`、`@ole/ui/ai`、`@ole/ui/charts`、`@ole/ui/icons`、`CodeId`/`NumericText` 及 `@ole/ui/styles/fonts.css` Geist 字库）与学科工具的接口分别查 `@ole/ui`、`@ole/subject-tools` 对应版本的公开导出。

Agent 前端组件默认从 [Open Claude UI 文档](https://openclaudeui.com/docs)及对应的 MIT React 示例选取可复用实现。用 OLE 公共组件和语义 Token 承载教学、教研与教育治理数据，沿用当前权限、草稿和服务契约。直接移植时在组件包 SOURCE.md 记录上游文件与提交，并随包保留 LICENSE 通知。

## 按任务读取

视觉小修按影响读取 [DESIGN][design] 和[施工解剖 §4.5][anatomy]相关章节；其他视觉任务读首行。可见外观变化验 [Gate A/B][gates] 及适用的 M5。按行点读，派单或门禁报错时扩展；治理候选按 `git -C <治理仓> show <核定提交>:<仓内路径>` 读取。

组件修改、选型、新增、Agent 组件实现及 Gallery 页面改动执行 `npm run check`；构建 `@ole/ui` 后（含前述检查）运行 `npm test`。`scripts/gallery-visual-inventory.test.mjs` 随单测校验标本编号与旧入口。

Gallery 开发用 `npm run dev`；预览当前构建用 `npm run build` 后接 `npm run preview`（默认 `127.0.0.1:5188`，严格端口）。Gate A 按[手册 §四][gates]全量运行 `node apps/gallery/scripts/check-visual-contract.mjs --out-dir <报告目录>`，将 `GALLERY_URL` 指向实际验收的实例，记录候选提交与实服构建，提交 Audit 与黄金标本两份原报告。

| 任务 | 必读项 | 校验入口 |
| --- | --- | --- |
| Gallery 新增、重构或视觉评审，公共组件外观或变体（视觉小修除外） | [DESIGN 全文][design]（§1 外参、§6 GR-01 与 GR-02 的适用部位）、[施工解剖 §4.5][anatomy]、[手册 §一（主审核确认开工边界）][dispatch]、[手册 §四][gates] | 按手册 §四 |
| 修改现有组件 / 选型或新增 | [手册 §0][router]、对应组件 Spec / [选型索引][selection] | 见通用检查 |
| Gallery 非视觉页面改动 | [手册 §0][router]、`OLE_工作台前端布局契约_v1.0.md` | 见通用检查 |
| Agent 组件 / 契约 / RFC / 1B 准入 | [手册 §0][router]、按任务读 `docs/agent/OLE_AGENT_FRONTEND_ARCHITECTURE_v1.2.md`、[契约与封板基线][baseline] 或 `docs/agent/plans/OLE_AGENT_ADMISSION_EVIDENCE.md` | 校验受影响引用与契约，1B 准入加专项验收 |
| 跨机接管或验收闭环 | `AGENT_HANDOFF_AND_AUDIT_PROTOCOL_v1.0.md`、对应轨道账本 | 核验检查点与队列 |

未写 `docs/` 的路径相对治理仓 `docs/governance/`。搜索默认排除 `docs/agent-interaction/evidence/`、`stages/`，Spec 与账本按对象点读。

## 实施约束

- 严禁绕过 `@ole/ui/ai` 公共状态原语自绘或夹带非标加载态，严禁在 `style` prop 中写入行内动画或动态 `animationDelay`；规则与反例见 [DESIGN.md][design]。
- 依赖禁用清单与源码、锁图及产物检查见 `scripts/check-no-radix.mjs` 和 MR CI；动态引入不得绕过。`@assistant-ui/*` 永久禁入第一方源码、直接与传递依赖及构建产物。ESM 出口须附 TypeScript 5.9 兼容声明，生成文件与包缓存留在 Git 之外。
- Gallery 示例、设置、测试工具栏及紧凑布局复用公开控件与槽位。可见有限选项用公共 `Select`，静态隐藏表单桥接允许使用。可见原生例外依 `scripts/check-gallery-select.mjs` 登记；变更说明写明能力缺口、宿主及复现方式，实测键盘、焦点、语义和主题。
- 明暗主题用 `packages/ui/styles/tokens.css` 的 `light` / `dark`。`data-ole-context` 与 `PortalScope` 跟随实际宿主，`paperForcedLight` 只作用于局部卷面。浮层挂在主题内、裁切及变换容器外，保留 Base UI 键盘、回焦和减弱动效。Token 变更和发包须独立授权。
- Node/npm 使用 `.nvmrc` 与 `packageManager` 指定版本，安装参数依 MR CI。开发与预览使用脚本的回环地址和严格端口，专项端口按派单。

[gallery-golden]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/handoffs/FRONTEND_COMPONENT_SYSTEM_HANDOFF.md#gallery-gal02-golden-20261206
[design]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md
[anatomy]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/AGENTS.md#45-视觉施工与取证
[dispatch]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#visual-dispatch
[gates]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#visual-gates
[router]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#0-任务总路由
[baseline]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#step3-baseline
[external]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md#1-入口与裁决
[m1]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/00-architecture/layer-boundaries.md
[selection]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/selection-guide.md
