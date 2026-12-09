# Gallery 旧壳退役说明

现行组件画廊使用 Library、Overview、Specimen 和 Audit 文档壳。历史 `?view=components` 与 `/components` 进入 Audit；需要的 Agent 操作样例及验收清单由文档壳承载。`/preview/top-bar`、`#teacher-topbar`、`#list` 和 `#grading` 保留；当前 77 个编号标本和对外组件包未因旧壳退役而删除。旧 fixture / component 参数若不再属于现行清单，显示“找不到预览”，不再误落到 Audit。现行样例的相关链接指向可用标本。

`gallery-retirement-browser.mjs` 验证旧入口迁移、Agent／验收、筛选、窄屏、缺失页面以及黄金旧链接。`gallery-index-browser.mjs` 验证当前索引、来源链接及结果搜索；`pack-e-browser.test.mjs` 只验证仍在现役清单的 fixture 和组件。已删除 fixture 的浏览器断言可从退役前组件仓 `dcc35a6a213e2aa738497c073e1f40a366bafaba` 回看，不代表当前入口仍可运行。

`scripts/audit-gallery-harness.mjs`、`docs/gallery-audit-v2.json` 和锁表是原 Phase 0 证据。`harness-filters-browser.mjs`、`harness-migration-browser.mjs` 以及同轮 Phase 1/2 harness 断言旧目录，按历史候选及其环境回放，不作为本候选现行通过断言；其验收边界与 SHA 由 `scripts/check-gallery-harness-scope.mjs` 固定。正式视觉合同入口仍为 `apps/gallery/scripts/check-visual-contract.mjs`，使用现行 Audit 和黄金标本；本次日常开发未运行 77 标本全量审计。
