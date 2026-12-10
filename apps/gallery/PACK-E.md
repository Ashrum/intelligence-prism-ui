# 教师 Agent Gallery 样例

以下入口可在目标提交的 Gallery 上复现；5188 仅是本机默认端口。先核对实服 SHA、编号与锁版。画廊使用合成数据，不证明工作台接线或业务准入。兼容直达验证演示动作；做视觉对标须在编号标本中另核定同型变体和状态，不把功能夹具当视觉母版。

| 用途 | 现役入口 | 观察范围 |
| --- | --- | --- |
| 教学输入 | [#1 · 教学输入](http://127.0.0.1:5188/?fixture=ai-teaching-input) | 对指定输入变体核实公开组件、草稿与提交状态。 |
| 逐题选择、入篮 | [#33 · 题目与题篮](http://127.0.0.1:5188/?fixture=ai-question-basket) | 观察教学样例的逐题勾选与题篮；工作台持有真实全局题篮。 |
| 阅读长对话 | [#48 · 长对话阅读](http://127.0.0.1:5188/?component=ai-message-scroller) | 加载历史、接新消息、回到最新消息；不是旧长回答业务流程的验收。 |
| 查找其他单件 | [Agent 组件检索](http://127.0.0.1:5188/?view=review&query=Agent+组件) | 只采信当前登记的组件、状态和预设，不把检索页当视觉母版。 |

**缺口**：旧会话目录、长回答导出、站外确认、生成审批、原附件预览、编排固定版、工作面七项动作没有原直达页。输入恢复、工具审批、文档篮三个旧兼容入口亦已退役。若业务验收需要同型标本，登记缺口交主审核，不用相似件代签。

## 历史回放

2026-12-01 工作台快照锁定的 `@ole/ui@0.6.1` 与手册 v2.2 只供历史对照，不是现役制品／规范：

- [组件版本清单](https://gitlab.wj985.cc/ole/ole-ui-system/-/blob/71718c2f164953b4fde8e8b4a3f495cf5d28bf7d/packages/ui/package.json#L3) · [工作台锁文件快照](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/941471eab7a5319656c653f553bfdceee4a33397/package-lock.json#L2148)
- [包 E 候选工作台快照](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/0a2335add97a38883596ec85a4327e0332347328/src/features/teacher/agent-workspace-candidate/AgentWorkspaceCandidateEntry.tsx) · [业务准入与标杆规则](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/7597be8ba1a5efc3d2c87ca565278a7b370f608a/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md#L142)

## 定向复验

按[现役编号](src/gallery-numbering.ts)复核 #1、#33、#48。构建后开启具备前端路由回退的候选预览，指定其根地址：`GALLERY_URL=<候选预览URL> node --test apps/gallery/test/pack-e-browser.test.mjs`（既有 `playwright-core` 与 Chrome；可设 `NODE_PATH`、`GALLERY_CHROME_BIN`）。不要省略 `GALLERY_URL`：脚本内置静态服务不回退 `/components` 或 `/preview/*`。结果不认证退役动作；全量触发条件见[根指令](../../AGENTS.md)。

题干、讲义与原附件样例均为合成教例；原示例 PNG 与无声 WebM 为本仓原创，不含外部素材许可。真实媒体解码、授权与学校设备由工作台验证。
