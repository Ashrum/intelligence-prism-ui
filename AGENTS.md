# ole-ui-system

## 基线与归档

下表为 GitLab `origin/main` 历史快照，治理仓取当次 MR 分支基点。当时组件和工作台均为 `@ole/ui@0.14.0`。

本轮组件源码版本为 `@ole/ui@0.17.0`。开发版本查 [packages/ui/package.json](packages/ui/package.json)，正式发布及工作台精确消费查下方 `currentRelease`。图表使用 `@ole/ui/charts` 公开入口，先核对 Gallery 示例与标注的适用条件。

| 仓库 | 提交 |
| --- | --- |
| ole-ui-system | `a25371b1e6074285cfc1a3007c2b7e71c4bc2633` |
| ole-workbench | `f4983b95bf2c5f478e99805703a39a406b6a1591` |
| open-learning-engine | `df3ee26f1af1f1ba37ab5c51c57d9eddf8110234` |

## 按任务读取

[设计与样板](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/DESIGN.md) · [协同手册 §0](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册.md#0-任务总路由) · [正式坐标与公开入口](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/registry.json)（`currentRelease`）

## 实施约束

- 只向 GitLab `origin` 推获准分支。受限接管只交 `wip/*`。禁止自行合入、发包、切流或触碰活库、凭据与现役服务。
- 日常仅做相关类型检查、受影响构建、定向单测与直观预览。纯文档限静态核对。禁止逐字节比对、全包逐项指纹封存、重复截图矩阵与多轮体积夹具。不得为几百字节重构已签代码。源码提交前按授权用 Antigravity 官方 CLI 独立复审完整增量并留原文，P0/P1 阻断，P2 只记不返工、不追加回归。
- Gallery 一级 81（Agent 14、基础 47、教育 7、分析 13），稳定登记 83。#83 → #49、#85 → #84 保留 nested 路由，#54/#87 归基础。#84 TodoQueue 只读，#80 独占消息排队、Steer、撤回与恢复。
- 先核 AI Elements Base、shadcn Base 和 COSS 适用原件、许可与插槽。21 种模式优先复用 Trace、CodeBlock、Marker、PreviewCard。使用 Base UI 与 Smart Prism，外依和 Token 变更须单批。禁 Radix、vaul、sonner、framer-motion、`@assistant-ui/*`。
- 只用公开出口与 `@ole/ui/icons`，不转售底层依赖或建全图标表。通用交互与同构骨架先入 Gallery，权限、动作和业务页面归宿主。有限选项用公共 Select，例外登记 `scripts/check-gallery-select.mjs`。
- M4 禁硬编码颜色、旧蓝、透明度字面量与未登记断点。PortalScope 跟随主题，浮层避开裁切，亮纸限局部。使用公共状态与 CSS 减弱动效，保留键盘和回焦。分栏用 `ResizableHandle withHandle`，右侧底色紧贴导轨。
- 不恢复 Agent 操作样例及 #9、#22、#56、#57、#62。保留 grading-monitor、SplitReviewPane、SourcesBar 与 Resizable。#1 七预设、路由、`data-stage-state` 与检查器同改，#81 独立。调试开关放独立脚栏，禁止降低断言。
- 按 [README](README.md#workspace) 锁定工具链，产物不入库。保留 SOURCE.md、LICENSE 及 MIT、Apache-2.0 归属。Project 53 候选必须 `--tag candidate`，正式版合入并获权后才更新 latest，经 Group 109 复算整包 SRI。
