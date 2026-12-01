# 包 E · UI 候选接口与来源

本契约供包 E 的 A2、B-Core 和 C 轨实现使用。组件与包的实际发布须分别取得治理批准和正式消费回执。

## 接口

| 入口 · 符号 | 可调用契约 |
| --- | --- |
| `@ole/ui/ai` · `Composer` | 受控 `draft: ComposerDraft`、`onPartsChange(parts, reason)`、`onSubmit(intent)`。传 `references`、`commands` 提供 @ 和 / 选项，`resolveReference(key)` 按当前权限查只读的固定版投影，`onCommand(command)` 接选择意图，`onAddFiles(files)`、`onRemoveAttachment(id)` 接附件意图。可用 `createSubmissionId(draft)` 绑定宿主的幂等操作。 |
| `@ole/ui/ai` · `clearAcceptedComposerDraft` | 接当前草稿、待处理的原提交身份和成功回执，匹配才返回清空且升修订的草稿。宿主按原地址寻找草稿并管理请求、失败与重试。 |
| `@ole/ui/ai` · `MessageScroller` | 单视口，接 `conversationKey`、稳定 `rows`、`renderRow`、`initialPosition`、`header`、`busy`。`ref` 暴露 `scrollToEnd()`、`scrollToRow(id)`、`getPosition()`。 |
| `@ole/ui/ai` · `Attachment` | 在已发消息内展示指定版本的附件。宿主传入可见文件名、版本及当前状态；可预览时，`onPreview(identity, trigger)` 交付会话、原消息、文件、版本和实际按钮。不可读时仅展示通用占位。 |
| `@ole/ui/ai` · `Message` | 行内容、作者、头像、页脚动作与 start/end 对齐。 |
| `@ole/ui/ai` · `Trace`、`Tool` | 标题、展示状态、图标、操作、折叠内容，可受控展开。 |
| `@ole/ui/ai` · `Confirmation` | 宿主传状态与操作者可见的描述，回调输出 approve 或 deny。审批对象版本、请求键、资格、幂等和未知态恢复由宿主管理。 |
| `@ole/ui/ai` · `InlineCitation` | 显式引用标签与可选预览，`onOpen()` 表达打开意图。引用对象版本、工作面路由及权限由宿主提供。 |
| `@ole/ui/ai` · `AiStateChip` | 显式文案与语义 tone，重用 Badge。 |
| `@ole/ui/ai` · `CodeBlock` | `code` 原文、`language` 标签、可选 `highlighted` 节点和 `onCopy(code)`。高亮、受限文本缓存和复制权限归宿主适配器。 |
| `@ole/ui` · `SplitReviewPane` | 接 `primary`、`secondary`、`mode`、`secondaryPercentage`、`onSecondaryPercentageChange`。尺寸默认 360/480px，右栏默认 560px。宿主管理净宽迟滞、偏好持久化、栈、离开守卫与业务回焦。 |
| `@ole/ui` · `ResizablePanelGroup`、`ResizablePanel`、`ResizableHandle`、`FileUpload`、`Badge` | 沿用当前公开控件。 |

`ComposerDraft` 带 `schemaVersion: 1`、`address`、`revision`、`parts` 与 `attachments`。地址含 `scopeKey`、`sessionId`、`branchId`、`draftId`。提交身份另含 `submissionId`，内容是提交时的快照。宿主每次变更推进修订，重建草稿使用新的实例标识。引用部分携带 `id` 与 `version`，粘贴、撤销和恢复时按宿主提供的当前解析器核对。剪贴板的结构化数据只在宿主允许时带标识，显示标签及业务元数据留在宿主。附件由宿主提供状态。恢复时使用匿名的 `checking` 占位，宿主重新核对成功后转 `ready`；核对中、上传中及失败均阻止发送。模型提问由宿主传 `submitVariant="ai"`，资源登记沿用 `default`。多附件队列在自身范围滚动，键盘移除时焦点移至相邻附件或输入框。可发送纯附件。宿主准备好主题容器后传 `portalReady`，建议菜单接逻辑 PortalScope。

`MessageScroller` 的初始位置可为 `start`、`end` 或 `{ rowId, offset }`，首次非空应用。固定行 ID 可在 typing 和正式内容间保留。会话键改变时重建视口状态，恢复点由宿主决定。滚动候选接入需复跑底部 Home/PageUp 加延时增高、同数量 typing 替换、历史前插、会话切换和显式回底。既有裁决登记在 OLE 2026-11 组件准入表第 11 条，候选证据及最终归属由 A2/A3 补充。[既有裁决](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/OLE_FRONTEND_COMPONENT_ADMISSION_REVIEW_2026-11.md#三准入评估)

在 Teacher Agent 长对话中，读者上翻或选中文字后，追加新消息和同一回复增高均保留当前阅读位置。前插历史时保留原消息及其视口偏移。激活「回到最新消息」后，焦点回到消息视口，后续消息继续跟随。

已发消息中的 `Attachment` 使用 OLE 的 COSS Button 与宿主提供的版本化展示数据。宿主负责在读取及回执时核对权限、执行格式预览和导出，并在关闭时恢复焦点。工作台现有查看意图包含文件 ID 与可选版本；接入本候选时，需按原消息登记解析具体版本。[工作台文件查看意图](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/components/prism-next/attachment.tsx#L17)


公开入口按 NodeNext ESM 直出，相对模块路径使用 `.js`。根入口与 AI 入口可直接引共享原语模块。主题入口扫描打包后的 AI 样式类，保留 CSS 副作用。工作台在受控适配模块接 Streamdown、语法高亮、公式和业务查询。

## 上游核对

[来源映射](PACK-E-SOURCES.json) 记录上游来源、候选目标与 SHA-256。G1 同时检查已登记的禁止来源及忽略注释和空白的源码 token 指纹，覆盖只改文件名或移走声明的复制源码。

COSS UI registry 的六份编辑器来源与固定提交原文件逐字节一致，组件包收录的是按 OLE 接口适配的版本。已有 ScrollArea 保留并复用，对照源列在表末尾。编辑器使用 `@base-ui/react@1.8.0`、React 和 React DOM。COSS MIT 版权声明随包附带。`@coss/chat` 递归清单声明了 `motion@14.0.0`，所存清单用于核对归属。 [COSS Composer](https://coss.com/ui/docs/components/composer) · [固定 COSS 源码](https://github.com/cosscom/ui/tree/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default) · [COSS MIT](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/LICENSE)

| COSS 上游文件 | SHA-256 | 迁入目标 |
| --- | --- | --- |
| `ui/composer.tsx` | `9b1aeb1b321a19f80b4adbbd287e83c99e56eb7032363ac29380bca422d190f1` | `src/ai/coss/composer.tsx` |
| `lib/composer-editor.ts` | `d2e2b65cad6530854be0f111475d56cdeb5614fe34bb0120e67fe9997c37f42c` | `src/ai/coss/composer-editor.ts` |
| `hooks/use-composer-editor.ts` | `2e302f8506ad0f6c419dfd3c3cefdf2bb5ee8ec5bcf3c1d968ed18c50ab3160d` | `src/ai/coss/use-composer-editor.ts` |
| `lib/composer-document.ts` | `3a2e2a3fe8137dc2c8bd555eac53aecf62bc268ecebc7f6a5163109f2ce81bc8` | `src/ai/coss/composer-document.ts` |
| `lib/composer-clipboard.ts` | `0c9d85b0a2068ef37d6bb86e55075a3c0bd2f391cc636f68c0f3fd91fdf97667` | `src/ai/coss/composer-clipboard.ts` |
| `lib/composer-query.ts` | `099ebb9cb6b43906f9c17616f8c57e7d946fef6096b0f7d579d12492d3a8eb99` | `src/ai/coss/composer-query.ts` |
| `ui/scroll-area.tsx` | `6274eace4599cba26e731b0f02cd2307d2207947162ccc575e45984e87aa269f` | 复用 `src/coss/scroll-area.tsx` |

shadcn Base 的样式与配方用于消息、折叠过程、工具、审批、引用和代码展示，按已有 COSS 原语复用。MIT 声明在包内 LICENSE。注册表样式层的固定提交为 `0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4`。 [固定 shadcn Base 源码](https://github.com/shadcn-ui/ui/tree/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/apps/v4/registry/bases/base/ui) · [shadcn MIT](https://github.com/shadcn-ui/ui/blob/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/LICENSE.md)

| shadcn Base 来源 | SHA-256 |
| --- | --- |
| `message.tsx` | `b57f3c9921ceb0695cb8164c7be8ce229519f2b485b95923bb980a5e39e11c72` |
| `trace.tsx` | `39aa939c4845029793d98bb9f4d9814686be0198ccee257cc198da276294ca79` |
| `code-block.tsx` | `66ae50e6a08ca54a0ffd8be7f71cb4f60002a0e0cb592910d85e8e2d839cca0a` |
| `message-scroller.tsx` | `385d9b66036e6fcf4b21997914791121c55749223d4f28f95d72862c4bd724c0` |
| [Tool](https://ui.shadcn.com/docs/ai-elements/base/tool.md) 配方原文 | `480b8a44505a7ecd953377628b25e5aea34a3127ef0610d8b5b1a57fdac2696e` |
| [Confirmation](https://ui.shadcn.com/docs/ai-elements/base/confirmation.md) 配方原文 | `2b09743e1fa7e3a4861cf013e5dff68653348a8cce580b3c5e268da344cb6e6d` |
| [Inline Citation](https://ui.shadcn.com/docs/ai-elements/base/inline-citation.md) 配方原文 | `7c251ee6b5b9a8f35dc44f102a43af35f79c6c7171889e1b76211c45206ddcf2` |

滚动评估包 `@shadcn/react@0.3.1`，MIT，子路径 `./message-scroller`，ESM，仅声明 React 与类型的可选 peer，npm 元数据 SRI 与下载内容一致。SRI 为 `sha512-2gOR0HDMtWeRsCZfNDaU0YDFdgH3zsDQ6lz67Fv/y/qjY9y+R8kJqAn6q56phqv7/zHi0wqURjntrNO9zL7vnQ==`。工作台既有 `p1-specialist-bundle-NOTICES.txt` 的 Streamdown、DOMPurify 与相邻专项依赖仍由该宿主管理，UI 包的 COSS 和 shadcn 声明随 UI 发运，宿主新增声明由其依赖候选另行更新。 [npm 固定包](https://registry.npmjs.org/@shadcn/react/-/react-0.3.1.tgz) · [Home/PageUp 问题](https://github.com/shadcn-ui/ui/issues/12021) · [同数量替换问题](https://github.com/shadcn-ui/ui/issues/11128)

## 0.6.0 候选实现

Composer 复用 COSS 选区、IME、键盘导航和撤销逻辑。无标签剪贴板载荷采用 `application/x-ole-composer-v1`，复制按原始 DOM Range 识别 token：整枚选中时仅在导出许可和当前固定版均可解析时携带引用键；部分标签或跨边界选区改写为通用 `[引用]`。文本与自定义 MIME 使用同一授权结果。提交意图发出前重新解析引用；同地址、会话、分支、草稿实例和修订分别显示失败状态，迟到的其他草稿失败不会覆盖当前错误。授权方在输入法合成期间权威清空或设只读时立即恢复受控值并丢弃预编辑输入；普通合成继续提交。文件选择复用 FileUpload，状态使用 Badge。同一修订的提交在回调未结算时合并成一次意图。

滚动原包 0.3.1 在 Chrome 的 Home、PageUp 两条回放均被拉回底部，单独替换 typing 行时从 `seed-148` 跳至 `seed-0`。在 npm 构建来源 `63c1308d112b6b1205d86244a156cca1abef5087` 上应用两份未合并修补后，原两条失败可通过，历史前插后再替换仍将读者带回新插入的首行。候选 `MessageScroller` 采用已在工作台使用的首个可见行 ID＋视口偏移及 resize 后恢复，借用 shadcn Base 的视口／内容／回底装配。实现维持一个滚动控制者，消息仍完整留在 DOM，宿主原虚拟化、流传输以及问答索引由各自后续集成处理。 [滚动键最小补丁](https://github.com/shadcn-ui/ui/pull/12029) · [同数量替换最小补丁](https://github.com/shadcn-ui/ui/pull/11129)

滚动行为对照源为 `ole-workbench@edfc6b66714cb3593fcbe6d0dbde6c286db9abb7:src/features/teacher/agent-workspace-page/TeacherHistoryWindow.tsx`，候选沿用可见行锚定和阅读姿态。候选包对该行为的依赖由 OLE 源码承载。A1 对 shadcn npm 版本的评估取证仍保留。

SplitReviewPane 通过既有 ResizablePanelGroup、ResizablePanel、ResizableHandle 保存布局和键盘语义。分隔线占 1 CSS px，由分栏原语在该线两侧保留 24 px 鼠标和 44 px 触控命中宽度。两块内容在同一组内持续挂载，宿主用 `mode` 选择并排或单面，使用 `secondaryPercentage` 读入偏好并在完成操作时接回比例。
