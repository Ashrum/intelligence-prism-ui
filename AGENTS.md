# ole-ui-system

- **Status**: 组件仓 0.14.0 对齐分支，待 PO 签收

PO 于 2026-12-10 签收的[12 月 10 日冻结版](https://gitlab.wj985.cc/ole/ole-ui-system/-/blob/cb56087d2c17f05bf3e7791be9876ca72436e953/AGENTS.md)及其[指令原件](https://gitlab.wj985.cc/ole/ole-ui-system/-/blob/c72e51a484e79d274554fbda66926458fef143f3/AGENTS.md)保留不变。2026-12-11 的后续修订也已由 PO 签收冻结，见 [G1 前基线](https://gitlab.wj985.cc/ole/ole-ui-system/-/blob/535880b676caee72ce5f5ec214a8156cc0ffa4f0/AGENTS.md)，不代表组件发包、Token 变更或工程准入。

受限接管仅交 GitLab `wip/*`；公共接口、Token 变更与发包依本次授权，不能由文档候选自行放行。

## 按任务读取

- [协同手册 §0](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#0-任务总路由)是任务派单入口（v2.8 已冻结，G1 提交 v2.9 候选）；页面组合以 [DESIGN v1.6 Frozen（含 v1.6.1 已签 GR-02 勘误）](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md) 为准。GR-01 只对适用列表／壳切片，GR-02 用于组件标本；按 `gallery-catalog.ts → gallery-numbering.ts → gallery-routes.ts` 核实目标 SHA、编号、预设和实际服务。历史 [GAL-02.2 签收](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/handoffs/FRONTEND_COMPONENT_SYSTEM_HANDOFF.md#gallery-gal02-golden-20261206)不替代本次证据。

| 验证范围 | 本仓执行 |
| --- | --- |
| 日常定向检查 | 按改动选工作区 `npm run check -w @ole/ui` 或 `npm run check -w @ole/gallery`、对应单测、受影响标本／状态；涉及锁图或边界时加对应静态门禁。 |
| 正式发版或重大跨仓／底层改造收口 | 运行 `npm run check`、`npm test`、适用 M4；Gallery 全量按手册 Gate A 对实际 `GALLERY_URL` 跑 `node apps/gallery/scripts/check-visual-contract.mjs --out-dir <报告目录>`，保留 Audit／黄金标本两份原报告。 |

## 实施约束

- **退役清单**：严禁生成、恢复或引用「Agent 操作样例」（旧 `?view=agent` 仅回落至组件总览）、`navigation #9`、`tag-mentions #22`、`StageArtifactShell #62`、`grading #57`（`RubricScoreSummary`、`RubricPointItem`、`GradingProcessStepsTable`）及 `split #56`（`LayoutSplit`、`LayoutSplitView`）。`grading-monitor`、`SplitReviewPane #54`、`SourcesBar` 与 `Resizable*` 仍在用，不得混淆或删除。
- **分栏**：拖拽只用标准 `ResizableHandle withHandle`，禁止自绘手柄。右侧底色与导轨相距 0px，留白放在面板内。
- **骨架与页面**：扫光由 `@ole/ui` 的 `<Skeleton/>` 提供；几何同构的伴生骨架由对应复杂组件维护；页面排布与加载边界归 `ole-workbench`。完整试卷、批阅页和业务工作台外壳留在工作台，不收入组件库。
- **Gallery 验收**：桌面／窄屏 × 浅色／深色四象限均须通过；Specimen 调试开关置于底部独立的弱化脚栏，不与业务控件混排。
- **M4**：禁止新增透明度字面量（如 `opacity-0`）或未登记的 CSS 断点（含自定义 `@container` 宽度断点）；禁用旧色 `#4EB1D9`。
- **Gate A 排障**：定位器超时或预设数不一致，先核实真实 DOM、可访问名称及预设注册表，与现行路由逐项比对；禁止延长 timeout、放宽或删除断言。
- 配方依 [M1 来源与分层](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/00-architecture/layer-boundaries.md)准入。Agent 优先 [AI Elements Base](https://ui.shadcn.com/docs/ai-elements)，其他示例仅补缺；移植登记上游文件与提交，随包保留 `SOURCE.md`、`LICENSE`，用 OLE 语义 Token 并保持业务权限与回执。
- 正式消费基线为 `@ole/ui@0.13.0`，仓内目标为 [`@ole/ui@0.14.0`](packages/ui/package.json)，0.13.1 并入本次，不独立发布。W3 顺延至 0.15.0；只消费对应制品的公开 `exports`：`@ole/ui` 及 `/ai`、`/charts`、`/icons`、`/scoped-overlays` 和清单所列 CSS（含 `styles/scan-task-deck.css`），学科工具由 `@ole/subject-tools` 导出。ESM 配套 TypeScript 5.9 兼容声明；构建产物与缓存不入 Git。
- 动效用 `@ole/ui/ai` 公共状态原语，禁止业务自绘加载态、内联动画或动态 `animationDelay`。禁依赖按 `scripts/check-no-radix.mjs` 核源码、直接／传递／动态依赖及产物，`@assistant-ui/*` 永久禁入。
- Gallery 复用公开控件与槽位。可见有限选项用公共 `Select`；隐藏表单桥接可用原生，其他原生例外须在 `scripts/check-gallery-select.mjs` 登记缺口、宿主、复现及键盘／回焦／语义／主题实测。
- 明暗按 `packages/ui/styles/tokens.css`；`data-ole-context` 与 `PortalScope` 跟随宿主，`paperForcedLight` 仅局部卷面。浮层在主题内、裁切和变换容器外，保持键盘、回焦和减弱动效；Token 变更与发包另行授权。
- 工具链以 `.nvmrc`、`packageManager` 为准；依 [README](README.md#workspace) 严格安装。开发及预览使用回环地址和严格端口；端口不能证明制品版本。

## 0.14.0 · AI Elements 与目录

- 81 个一级展示项含 14 通用 Agent（输入与配置 4、对话与消息 3、执行与反馈 5、证据与成果 2）、47 基础、7 教育、13 数据分析。83 个稳定登记含 #83 → #49 与 #85 → #84 两个 nested 入口，保留旧路由，#54 和 #87 归基础。
- 以官方 21 种模式为对标，优先复用仓内 Trace、Collapsible、CodeBlock、Marker 与 PreviewCard。同类能力用受控变体和标本预设扩展，保持公开出口兼容。#84 TodoQueue 只展示任务，#80 独占待发消息事务。恢复检查点、工具执行、授权与原件定位由宿主决定。
- 本版零新增外依。新增直接、可选或 peer 依赖均须先列明用途、替代方案、许可与体积影响并获 PO 批准。纯升版快速通道仅适用于源码未变且实包仅版本字段变化的情况。

## G1 · 发版与消费边界

- 组件包内部用 Base UI 与 Lucide 实现公开契约，二者留在内部 dependencies。图标保持独立 ESM 与声明、按需树摇，不建全量运行时映射表，不转售底层原语。业务图标唯一来源是 `@ole/ui/icons`（141 枚及 `IconComponent`、`IconProps`）。可访问名称给外层控件，不给装饰图标重复添加 `aria-hidden`。
- 工作台执行 `node scripts/check-ui-import-boundaries.mjs` 和 `node --test scripts/check-ui-import-boundaries.test.mjs`。UI-01～05 禁直引 Lucide、Base UI、Radix 等外部 UI、非公开深路径及外部或本地 COSS。UI-06/07 专业引擎及 UI-08 本地再导出按 `scripts/baselines/ui-import-hosts.json` 逐宿主与入口只减不增。UI-09 禁直接依赖回流，合法传递依赖保留。UI-10 拒绝静态不可判定的模块目标。
- `ai-teaching-input` 七预设与路由、`data-stage-state`、检查器同一提交更新。明暗两套均验 1440px 单行 7 项、390px 6+1、零裁切、逐项点击。`--legacy-five-presets` 仅回放旧版。`Questionnaire` 另验。
- Project 53 发布候选必须显式 `--tag candidate`，保持 `latest`。正式版仅在主干合入、门禁通过且另获授权后更新 `latest`。从 Group 109 按 npm 解析回下载，与 Project 53 实包逐字节比对。即便元数据仅给 SHA-1，也要从实包计算 SHA-512，逐字符核对发布凭证及工作台锁文件 `integrity`。不一致即停。

## 通用交互组件永久规则

1. **组件归属**。严禁在 `ole-workbench` 手拼通用交互容器或自造横条。组件先进入 `ole-ui-system` 并上架 5188 Gallery，经验收后工作台按锁版从公共入口消费。业务数据、授权和副作用由宿主持有。
2. **源码取证**。新增或重构通用 UI 组件前，必须真实拉取适用的 [shadcn AI Elements Base](https://ui.shadcn.com/docs/ai-elements/base/queue.md)（`ui.shadcn.com/docs/ai-elements/base/*.md`）、[shadcn Base](https://ui.shadcn.com/docs/components/base/questionnaire.md)（`ui.shadcn.com/docs/components/base/*`）与 [COSS UI](https://coss.com/ui) 上游文档或源码。先输出取证表，登记 URL、版本或指纹、结构层级、Props / Slot 及留白比例。缺页须如实登记，补取官方原件与许可后再施工。
3. **合规适配**。保留上游结构与留白比例，视觉与底座适配仅限 ① 使用 `@base-ui/react`，② 使用智能曜彩语义 Token，禁用 `#4EB1D9` 和硬编码色值，③ 仅用 CSS 过渡并尊重减弱动效，零 `framer-motion`。

## Antigravity 限次自动闭环

1. 每次提交前，用 Antigravity 官方 CLI 复审本次拟提交的完整增量，排除并行工作。只提交与放行报告一致且已获授权的内容。
2. 初审发现授权内的 P0、P1 或 P2 时，原地修复，重跑任务指定的门禁与定向测试，再对更新后的完整增量复审。一次修复、验证和复审计一轮，初审不计入，最多自动闭环两轮。
3. 两轮后仍有 P0、P1 或 P2，或修复需要跨仓发包、改锁文件、触碰受保护路径或决定产品与交互取舍，立即停步上报，不越界修复或提交。复审放行且仅余非阻断低危或观察项时，立即停止修改，按授权完成已审提交与回执后停步，不自行追加优化、推送或合入。
4. 初审和每轮复审的原始报告均须完整留档，逐轮原样附在回执中，注明对应的增量与验证结果。未取得有效报告不得视为放行。
