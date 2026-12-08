# ole-ui-system

- **Status**: Frozen

旧版见[冻结提交][frozen]。规范、制品与工程准入各查签收。[GitLab 主仓][repo]、[拓扑与运维][topology]与[交接与授权][handoff]。GitLab 是唯一研发真源。候选走 GitLab `wip/*`，GitHub 仅接收镜像。受限接管禁止合入或直推 `main`、发包、切换 `5175/5176` 或触碰 ERA／Prism ECS。凭据、活库及历史归档受保护。

接力时先按[冷启动检查][cold-start]完整读取工作区 `HANDOVER.md`，核对工作树与端口。核准前不改代码。现场与台账明显冲突或无获准下一步时停手。

## 按任务读取

- 涉及可见 UI，按[手册 §一][dispatch]先查 `apps/gallery/src/gallery-catalog.ts`，绑定已签样板、视图状态、公开导出与宿主。小修可复用有效选型行，按影响点读 [DESIGN][design] 和[施工 §4.5][anatomy]。新增、重构或视觉评审读 DESIGN 全文及手册 §一／[§四][gates]。外参与 GR-01／GR-02 的适用范围见 DESIGN §1／§6。线上 Gallery 对照见 [Prism](https://prism.wj985.cc/)。
- 组件修改、选型与新增查[选型索引][selection]及对应 Spec，[M1][m1]裁定来源与分层，移植保留 `SOURCE.md` 与 `LICENSE`。公共组合件拥有呈现契约，宿主提供数据与动作。Gallery 与消费仓共享公共出口。组件与学科工具分别查目标锁版 `@ole/ui`、`@ole/subject-tools` 的公开导出。Gallery 非视觉页面改动按治理仓 `docs/governance/OLE_工作台前端布局契约_v1.0.md`。
- Agent 改动按手册 §0 查治理仓 `docs/agent/OLE_AGENT_FRONTEND_ARCHITECTURE_v1.2.md` 与[契约基线][baseline]。1B 准入加 `docs/agent/plans/OLE_AGENT_ADMISSION_EVIDENCE.md` 专项验收。默认从 [Open Claude UI](https://openclaudeui.com/docs) 的 MIT React 示例选取 Agent 配方。移植文件与上游提交写入 `SOURCE.md`。沿用 OLE 权限、草稿与服务契约。
- 日常开发、修复、复审仅跑命中的检查，如 `npm run check -w @ole/ui` 或 `npm run check -w @ole/gallery`、相关单测和受影响标本实屏。全量 `npm run check`、`npm test` 与 Gallery M5 仅用于 ECS 正式发布前，或跨仓／底层架构重大改造收口前。可见改动按[双门验收][gates]交付适用证据。
- Gallery 开发用 `npm run dev`，预览用 `npm run build` 后接 `npm run preview`（严格回环 `5188`），专项端口按派单。完整 M5 用 `GALLERY_URL` 绑定实际验收实例，运行 `node apps/gallery/scripts/check-visual-contract.mjs --out-dir <报告目录>`，附候选 SHA、实服构建、Audit 与黄金标本原报告。涉及编号或退役路由定向运行 `node --test scripts/gallery-visual-inventory.test.mjs`。

治理候选用 `git -C <治理仓> show <核定提交>:<仓内路径>` 读取。全局搜索排除治理仓 `docs/agent-interaction/evidence/` 与 `stages/`，轨道账本及 Spec 按对象点读。

## 实施约束

- 加载态复用 `@ole/ui/ai`，禁自绘非标加载、`style` prop 行内动画与动态 `animationDelay`。
- 禁包由 `scripts/check-no-radix.mjs` 和 MR CI 检查源码、锁图与产物，动态引入同样受限。`@assistant-ui/*` 永久禁入第一方源码、直接及传递依赖、构建产物。ESM 附 TypeScript 5.9 兼容声明，生成文件及包缓存留在 Git 之外。
- Gallery 示例、设置和测试工具栏用公开控件及槽位。有限选项用公共 `Select`，允许隐藏表单桥接。可见原生例外经 `scripts/check-gallery-select.mjs` 登记，说明宿主与缺口，并复测键盘、焦点、语义和主题。
- 明暗主题用 `packages/ui/styles/tokens.css`。`data-ole-context` 与 `PortalScope` 跟随宿主，`paperForcedLight` 仅用于局部卷面。浮层放在主题内、裁切及变换层外，保留键盘、回焦与减弱动效。Token 变更与发包需独立授权。Node/npm 及安装参数查 `.nvmrc`、`packageManager` 和 MR CI。

[frozen]: https://gitlab.wj985.cc/ole/ole-ui-system/-/blob/9abd70460f150a4cc7b2dcb6405826139863c2e4/AGENTS.md
[repo]: https://gitlab.wj985.cc/ole/ole-ui-system
[topology]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/OLE_WORKSPACE_AND_REPO_TOPOLOGY_v1.0.md
[handoff]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/AGENT_HANDOFF_AND_AUDIT_PROTOCOL_v1.0.md
[cold-start]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/AGENT_HANDOFF_AND_AUDIT_PROTOCOL_v1.0.md#cold-start-check
[design]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/ole-design-spec/DESIGN.md
[anatomy]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/ole-design-spec/AGENTS.md#45-视觉施工与取证
[dispatch]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#visual-dispatch
[gates]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#visual-gates
[baseline]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/ab4d433d259e103aa62e9e799955e46049cb2c15/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#step3-baseline
[m1]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/00-architecture/layer-boundaries.md
[selection]: https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/selection-guide.md
