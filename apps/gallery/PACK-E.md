# 教师 Agent Gallery 样例

从 Gallery 顶部进入「Agent 操作样例」，按会话与输入、消息与审批、题目与工作面浏览九组样例，也可搜索「只选一题」或「查询原回执」。验收清单和直达页内的「公开 API、来源与相关样例」列出制品、配方、宿主驱动、绑定提交及相关示范。

Gallery 使用构建时解析的组件工作树、合成数据和合成端口。GitLab 已发布 `@ole/ui@0.6.0`，工作台在 2026-12-01 主干快照 `4faca9f3` 锁定该制品。[组件发布记录](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/7597be8ba1a5efc3d2c87ca565278a7b370f608a/docs/governance/handoffs/FRONTEND_COMPONENT_SYSTEM_HANDOFF.md#L104) · [工作台锁文件快照](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/4faca9f3a5096fea5a357c6607514ca008693ba8/package-lock.json#L2148)

候选接线引用取自工作台提交 `0a2335ad`，用于对照适配方式。教师业务准入以目标宿主验收和标杆签收为准。[包 E 候选工作台快照](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/0a2335add97a38883596ec85a4327e0332347328/src/features/teacher/agent-workspace-candidate/AgentWorkspaceCandidateEntry.tsx) · [业务准入与标杆规则](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/7597be8ba1a5efc3d2c87ca565278a7b370f608a/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md#L142)

主操作在样例画布内，来源与相关链接折叠在画布之后。外层、工作区和浮层使用 OLE 语义表面，AI 操作只在模型请求里使用。窄屏目录使用共享抽屉，工作面切换为一页。长正文、附件队列和代码各自在需要的区域内滚动，页面主操作仍可访问。

| 教师动作 | 直达 | 公开组件与可观察结果 |
| --- | --- | --- |
| 新建、切换、读取归档和重试 | [会话目录](http://127.0.0.1:5188/?fixture=ai-conversation-directory) | DrawerChannel 与 PageStatePanel 管理窄屏关闭及加载、空、失败和无权。选中归档会话后显示只读状态。 |
| 发送、澄清、恢复附件和原稿 | [教学输入](http://127.0.0.1:5188/?fixture=ai-teaching-input) | COSS 来源的公开 Composer 复用 FileUpload。纯文字走 AI 动作，含附件或固定版引用走普通登记。澄清按会话、工作版本和问题修订定位，继续原问题与另起话题分别保留草稿。刷新恢复标签页内的合成草稿引用，重新核对后提交。IME 与剪贴板诊断见「输入与恢复」。 |
| 读流式正文、代码和导出状态 | [长回答](http://127.0.0.1:5188/?fixture=ai-streamed-answer) | Message、MessageScroller、CodeBlock 消费合成段落、围栏和高亮节点，展示只读、获准导出与撤销读取。工作台候选快照提供 Markdown、高亮和导出接线的源码对照。 |
| 确认站外跳转或取消 | [站外链接](http://127.0.0.1:5188/?fixture=ai-external-link) | Button link/xs、Dialog、PortalScope 和 LeaveGuard 管理焦点、草稿和旧意图。端口记录传入的规范地址和打开次数。 |
| 停收、停生成、查进度和审批 | [生成与审批](http://127.0.0.1:5188/?fixture=ai-generation-approval) | Trace、Tool 和 Confirmation 同读一个审批状态。传输失败可重试，已提交但缺回执时只查原决定。 |
| 从原消息查看附件 | [附件预览](http://127.0.0.1:5188/?fixture=ai-original-attachment) | Attachment 对应发送消息、文件与版本。可对照两条原消息中的同名文件、逐项撤权并返回原按钮。PageStatePanel 区分目录失败、空及无权。SplitReviewPane 管理面板切换。合成 PDF 与 DOCX 页投影展示导航、缩放和浅色纸面，原生图片及视频使用本地素材。实际文件解码和导出权限由宿主提供。 |
| 读选项、入篮、勾选和交接 | [题目与题篮](http://127.0.0.1:5188/?fixture=ai-question-basket) | InlineCitation、Checkbox、BasketTrigger 和单一 DrawerChannel 共享合成题篮状态。逐题勾选控制概览、分类读数、底栏和编排入口。真实全局题篮由工作台宿主持有。 |
| 调序、保存固定版和打开相邻题 | [编排与固定版](http://127.0.0.1:5188/?fixture=ai-paper-versions) | 公共 Button 与 Confirmation 对接合成版本端口。试卷保存和关联原消息分别出回执，只重试关联。固定版原题顺序及相邻题层级可以回查。 |
| 打开、调宽、返回和回焦 | [工作面](http://127.0.0.1:5188/?fixture=ai-work-surface) | SplitReviewPane、单选 ToggleGroup、LeaveConfirmDialog 和 InlineCitation 展示主区独占、布局迟滞、三层返回及备注保护。 |

在[长对话阅读](http://127.0.0.1:5188/?component=ai-message-scroller)中，上翻到较早的师生讨论，载入历史、接收一条新回复或增长末行，再通过键盘回到最新消息并继续跟随。

原有三个直达入口 `ai-input-recovery`、`ai-tool-approval` 和 `ai-document-basket` 继续可用。单件对照从 `?view=review&query=Agent+组件` 进入。

附件样例的 `coordinate-example.png` 由本次施工用 Pillow 按坐标绘制。`coordinate-example.webm` 是本次施工用 Canvas 绘制、由 Chrome MediaRecorder 编码的无声动画。两件素材均为本仓 Gallery 的原创合成示例，随 Gallery 源码交付，无第三方图像、音视频、字体复制或外部素材许可条件。题目、讲义投影和文本均为合成教例。

## 本地回归

仓库的 `npm run check` 检查类型、公开包边界和 Gallery 生产构建。`npm test` 核对动作检索、单件和场景直达地址、公开导出及来源登记。浏览器回放使用既有 `playwright-core` 与 Chrome。外部测试工具目录可以通过 Node 的 `NODE_PATH` 提供。

```sh
npm run check
npm test
NODE_PATH=/absolute/path/to/existing/node_modules \
GALLERY_CHROME_BIN=/absolute/path/to/chromium \
node --test apps/gallery/test/pack-e-browser.test.mjs
```

浏览器回放默认从临时回环端口提供 `apps/gallery/dist`，也可传 `GALLERY_URL` 验证已启动的本机候选预览。断言覆盖桌面和 320／390 px 窄屏、深色外壳的浅色纸面、授权态及回焦。媒体引擎、模型服务、跨租户权限和真实学校设备由工作台验证。
