# B3 · 玻璃操作件

@ole/ui 0.17.0 源码合同。React 19，v5.5 J01/J09/J11、V02/V05/V07。发布与宿主锁版独立审批。

## 复用与边界

- 复用 COSS Button（ghost）、PortalScope 和现有图标封装，见 [来源与许可](../packages/ui/SOURCE.md)。无新增依赖。
- `@ole/ui/icons` 新增 Camera、Columns2、Eraser、Highlighter、MousePointer2、PencilRuler、Proportions、Video。
- AI Elements 的命令入口、shadcn Base 的菜单、COSS 的 Progress 均未覆盖按住同指捕获、沿扇面滑选与回心取消。按 B3 自研触点、扇面和五线声波。
- 公开子入口 `@ole/ui/glass`。仅调用方引入 `@ole/ui/styles/tokens.css` 与 `@ole/ui/styles/glass.css`。玻璃增量来自治理仓 `01-foundations/extensions/classroom-glass`，独立验增量和组合摘要，不修改基础令牌与旧签认。
- 宿主根设 `data-glass-canvas`、`data-ole-canvas="morning|ivory|pine|navy"`，同轨圆钮置于 `data-glass-rail`。仅传属性与回调，不直用局部色值。PortalScope 可挂到画布外无变换与裁切的同级容器，扇面随触点带出主题、实色与减弱动效。UI 不持有业务状态、权限、媒体和语音。底行布局与面板开合归宿主。

## 契约

| 组件 | 验收 |
|---|---|
| GlassSurface | 晨白、米白用深岛。松绿、深蓝用同画布的烟熏玻璃，胶囊与动作条同材质。支持实色、减弱动效 |
| HoldAction | 圆形触点在明底浅透，在暗底跟随岛体染色，三色图标与焦点环同步提亮。条形触点嵌入表面。按下即显环或条。350 ms 开扇，中心回显，角度吸附，放手调用 onPick。单项 onHold 支持 340/350/950 ms。阈值前抬起只触发可选 onPress |
| VoiceWave | 仅五线。名称由触点提供 |

- 宿主传 1–6 个唯一 id、图标、label、可选 shortLabel（至多四汉字）和禁用态。手势中顺序冻结，失效项不可执行。方向键开扇移动，Enter 确认，Esc 取消并回焦。单项长按支持 Enter 或空格。
- 扇面与中心优先显示 shortLabel，超出 4em 省略，选项保留完整 label 作为可访问名称。玻璃触点使用单一焦点轮廓，扇面保留材质阴影。宿主将玻璃样式置于层外。圆钮键盘长按期间仅显示进度环，释放恢复焦点环。触点与扇面均放行 Alt、Ctrl、Meta 组合键。
- 工具蓝、资源青绿、互动紫。命中白字与对应底色同帧切换，图标和指向线同色系，缩放独立。扇面打开时同轨其余触点 inert，收起或卸载即恢复。
- 进度与触发共用单调时钟。展开前移动超过 13 px、出屏、回心、丢捕获、失焦、卸载、取消时清理且不补点。减弱动效保留真实计时，交互不依赖动画完成。
- 实色和减弱动效对照由局部祖先设置 data-glass-solid / data-glass-still。自动尊重系统偏好。

## 隔离 Gallery 单件

独立入口 apps/gallery/glass。顶部主题、站位和动效对照。中央纯色反馈区。侧边蓝、青绿、紫三触点为 56 × 50–56 px，底侧 300 × 48 px 玻璃壳展示声波和两个计时阈值。窄屏放不下完整扇面时按紧凑阵列直接命中。工具 6 项、资源 5 项（无近期导入态）、互动 6 项只验证回调，默认 Gallery 路由、导航、样例和样式不变。

从 UI 仓根执行，OUT 为仓外空目录。浏览器用例沿用 Gallery 的 playwright-core 与 Chromium 环境，在工作台主题下验证普通按钮与玻璃触点的焦点、触屏伪元素和文案边界。

```sh
npm run build -w @ole/ui
node scripts/build-glass.mjs --check
node --test scripts/agent-manifest.test.mjs scripts/ole-ui-cli.test.mjs
node_modules/.bin/tsc -p apps/gallery/glass/tsconfig.json
node --experimental-strip-types --test packages/ui/test/glass.test.ts packages/ui/test/icon-boundaries.test.ts
node --test packages/ui/test/glass.browser.mjs
npm run check:color-tokens
npm run check:gallery-public-imports
npm run check:gallery-select
node_modules/.bin/vite build apps/gallery/glass --config apps/gallery/glass/vite.config.ts --outDir "$OUT"
```

**构建边界**　默认 UI build 产出 JS、声明和显式样式。CI 核查玻璃增量与组合摘要。工作台经正式准入后按锁版消费，禁止源码别名与私有路径。
