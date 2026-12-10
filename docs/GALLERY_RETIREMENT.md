# Gallery 旧壳退役说明

现行组件画廊使用 Library、Overview、Specimen 和 Audit 文档壳。历史 `?view=components` 与 `/components` 进入 Audit；需要的 Agent 操作样例及验收清单由文档壳承载。`/preview/top-bar`、`#teacher-topbar`、`#list` 和 `#grading` 保留；退役时登记的 77 项标本及当时的对外组件包未因旧壳退役而删除；现役编号查[当前登记表](../apps/gallery/src/gallery-numbering.ts)。旧 `?fixture=states` 映射到现行六态页面；其他未保留映射的旧 fixture / component 参数显示“找不到预览”，不再误落到 Audit。现行样例的相关链接指向可用标本。

`gallery-retirement-browser.mjs` 验证旧入口迁移、Agent／验收、筛选、窄屏、缺失页面以及黄金旧链接。`gallery-index-browser.mjs` 验证当前索引、来源链接及结果搜索；`pack-e-browser.test.mjs` 只验证仍在现役清单的 fixture 和组件。已删除 fixture 的浏览器断言可从退役前组件仓 `dcc35a6a213e2aa738497c073e1f40a366bafaba` 回看，不代表当前入口仍可运行。

`scripts/audit-gallery-harness.mjs`、`docs/gallery-audit-v2.json` 和锁表是原 Phase 0 证据。`harness-filters-browser.mjs`、`harness-migration-browser.mjs` 以及同轮 Phase 1/2 harness 断言旧目录，按历史候选及其环境回放，不作为本候选现行通过断言；其验收边界与 SHA 由 `scripts/check-gallery-harness-scope.mjs` 固定。正式视觉合同入口仍为 `apps/gallery/scripts/check-visual-contract.mjs`，使用现行 Audit 和黄金标本；本次日常开发未运行 77 标本全量审计。

## 19 条未编号记录的逐项回执

初始清单针对本轨 `22b7def`，当时路由与登记结果仅为本机历史证据，保存在 `outputs/20261209-gallery-retirement/residual-inventory.json`。有共同 ID 的两条 overlays 分别为组件与布局夹具。下表的“待核”表示尚未证明可删除，不能据此批删共享源码。

| 分类／ID | 核验结果与本次处理 |
| --- | --- |
| 导航／teacher-topbar | 旧锚点实际解析到现行 `top-bar` 预览；按 DESIGN 兼容合同保留。 |
| 导航／navigation-buttons | 未登记、旧详情不可达；移除专属旧样例和目录，Audit 面包屑转向现行 `navigation` 标本。 |
| 导航／editable | 未登记、旧详情不可达；仅被旧 app 映射调用的演示和目录已移除，公共 Editable 保留。 |
| 导航／file-upload | 未登记、旧详情不可达；移除仅被旧 app 映射调用的演示及旧测试，清理现役样例失效链接；公共文件上传能力保留。 |
| 浮层／overlays | 未登记，旧组件 hash 回落 Audit；与布局夹具同名，待分别核查引用。 |
| 浮层／inline-submission | 旧展示和现行 button/draft 共用同一草稿实现；旧链接映射至该预设，删除旧包装和目录，保留共享草稿实现及历史记录。 |
| 数据／data-textures | 用户明确授权清除旧演示及专属源码、测试并保留历史回放；旧目录、渲染映射、源码及专属测试已移除，普通及隐藏入口均显示缺失。共享图表加载机制保留。 |
| 数据／indicators | 用户明确授权退役旧演示及入口并保留历史回放；已删除旧计数／仪表演示和登记，旧入口明确显示缺失。公共 Badge、Progress、Meter 与同文件现役页面状态及浮层保留。 |
| 数据／data | 现役浮层预览已转到现行表格并经实测；旧 DataDisplay 内部实现、合成数据和目录已移除，旧链接显示缺失；公共表格与筛选组件保留。 |
| 数据／reui-data-table | 用户明确授权后已移除旧 app 映射、目录及专属源码和旧测试；旧链接显示缺失，历史回放固定原提交，未声称现役标本功能等价。 |
| 数据／filter-list-bulk | 用户明确授权后已移除旧 app 映射、目录及专属源码和旧测试；旧链接显示缺失，历史回放固定原提交，未声称现役标本功能等价。 |
| 数据／paper-sortable | 用户已明确授权退役并保留历史回放；旧源码、目录和专属测试已移除，旧链接显示缺失。 |
| 数据／grading-timeline | 用户已明确授权退役并保留历史回放；旧源码、目录和专属测试已移除，旧链接显示缺失。 |
| 数据／virtual-list | 用户明确授权退役旧演示及入口并保留历史回放；已移除仅属于该演示的代码与登记，旧入口明确显示缺失。公共 VirtualList 与同文件现役示例保留。 |
| Agent／ai-composer | 旧 component 参数显示缺失；旧 browse 与 specimen 别名改指同一个现行 `ai-teaching-input` 舞台。原 b-stage 别名和旧元数据已移除；旧独立 component 夹具与该舞台并非完全等价。 |
| 布局／form | 现役控件样例仍链接评分规则表单；已恢复 `?fixture=form` 和夹具切换选项，保留表单校验、回执及离开保护，待能力迁移后再考虑退役。 |
| 布局／focus | 旧隐藏浏览入口迁入现役 ruler 的原卷纸面预设，保留评分检查器、Agent 草稿和嵌套预览；旧全屏夹具分支与旧登记移除，原卷公共场景保留。旧 `?fixture=focus` 仍明确显示缺失。 |
| 布局／overlays | 旧夹具无现役路由、编号或调用，已删除专属实现与目录登记；历史入口明确显示缺失。现役 home-overlays / scoped-overlays 及公共浮层能力保留，历史测试与证据仅按固定提交回放。 |
| 布局／states | 旧 fixture 参数已映射到现役 page-states；六态与三个恢复动作均由现行舞台承载，旧布局实现与元数据已移除。 |

`apps/gallery/test/file-upload-browser.mjs` 专测已退役的旧 `#file-upload` 画廊示例。已核验 Phase 2 独立复验候选 `4e2516aa964a6da545d0f0a7f727aaa980959c7c` 的 Git 对象内仍有该源码、测试、历史 harness 和锁表；历史回放须使用该提交及对应构建环境，不能用当前候选。此次未实跑历史全量回放。公共包的 FileUpload 组件不受影响。

历史 Phase 2 回放提交：`4e2516aa964a6da545d0f0a7f727aaa980959c7c`；原源码、测试、harness 和锁表均保留在 Git。本轮未实跑历史回放。


### 评分规则表单的保留例外

现役控件示例仍通过「评分规则表单」访问 `?fixture=form`。该工作流包含评分参数、必填校验、保存/提交回执及离开保护；目前未发现行为等价的现役替代，故该地址和 FormFixture 暂时保留并恢复可达，夹具选择器也提供表单。未来退役前须先迁移实际能力并验证链接，不能将其映射到一般草稿示例。
