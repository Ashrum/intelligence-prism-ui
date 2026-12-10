# 教学画廊点阵蒙版

点阵由 Dots Engine 官方示例和官方 Canvas 绘制器生成。画廊使用 PNG 蒙版，颜色由宿主的 OLE 语义色决定。文件只用于扫描、解析、配图生成三处业务反馈。[官方示例](https://dotsengine.dev/examples?kind=loaders) · [官方引擎 registry](https://dotsengine.dev/r/dot-matrix.json)

## 示例与采样

| 画廊用途 | 官方示例 | Pattern／Lattice／Dot | 单帧像素 | 帧数 | 周期 | 整幅像素 |
| --- | --- | --- | --- | ---: | ---: | --- |
| 答卷收卷 | [Scan · bar](https://dotsengine.dev/r/scan-bar.json) | `scan`／`bar`／`plus` | 288 × 96 | 54 | 1800 ms | 15552 × 96 |
| 试卷解析 | [Radar · circle](https://dotsengine.dev/r/radar-circle.json) | `radar`／`circle`／`round` | 96 × 96 | 60 | 2000 ms | 5760 × 96 |
| 课件配图 | [Orbit · circle](https://dotsengine.dev/r/orbit-circle.json) | `orbit`／`circle`／`ring` | 96 × 96 | 42 | 1400 ms | 4032 × 96 |

原始示例的 Pattern、Lattice、Dot、周期和轨迹均保留。采样高度为 48 CSS px，DPR 为 2，官方 `densityFor` 对三者均返回 9。扫描示例为 27 列 × 9 行，另外两项使用 9 × 9 圆形掩模。保留默认速度、光晕、底点和官方 `BAKE_FPS = 30`。使用浅色底点和光晕强度采样，画廊明暗主题均复用同一幅透明度蒙版。

官方示例的 `--chart-5`／`--chart-4` 色值在采样层换成白色。保留官方渲染的 Alpha，非透明像素的 RGB 设为白色。取帧时裁回名义 Lattice 边界，去掉为光晕预留的外侧出血。每个周期按时间顺序从左到右排列，首帧为 0，最后一帧为 `(帧数 - 1) / 帧数`。

## 复现

1. 下载四个 registry JSON，按 `files[].path` 的文件基名写出对应 `files[].content`。三个示例的配置读取自各自的 TSX，渲染模块来自 `dot-matrix.json`。
2. 对官方 `patternOf` 的结果调用 `densityFor(48, pattern.most ?? 9)`，用官方 `latticeFor` 和 `bakeTrack` 生成帧数据。使用白色、`color-scheme: light` 的 Canvas 宿主，沿用 `boxOf`、`pitchOf`、`bleedOf`、`placeOf` 和 `paintOf`，设置 `floor = 1`、`glow = 1`、`input = 0`。
3. 在 Chromium 中使官方 `drawCanvas` 依次绘制 `progress = frame / track.frames`。按出血宽度裁回每帧名义矩形，拼接至单行。保留 Alpha、统一 RGB 后导出 PNG。
4. 用 Pillow 12.3.0 把每像素的 Alpha 原值作为 8 位 PNG 调色板索引。`PLTE` 的 256 个条目全白，`tRNS` 的第 `i` 项为 `i`。压制后解码为 RGBA，逐帧校验所有 Alpha 字节一致。

此次一次性采样脚本在工作区 `work/gal02-batches/teacher-dots-source`，不随仓库分发，干净检出不能直接运行该脚本重采。历史复现是在该目录执行 `node render-sheets.mjs <chromium-headless-shell 可执行文件路径>`，再执行 `python compress-sheets.py`。渲染脚本使用当前画廊已安装的 Rolldown 1.2.1 和本机已有的 Playwright Core 1.61.1，空白页生成三幅图后退出。

## 来源校验

以下是采样时下载的 registry 原始字节的 SHA-256。

| Registry | SHA-256 |
| --- | --- |
| `scan-bar.json` | `7659611d24b9a197d496f6e78663b89f7fe9887ae70f086eeeb094767fb9d584` |
| `radar-circle.json` | `4c9601b8889c51e26c234ac3162060499300880224a7a51e15abeeecd56d8308` |
| `orbit-circle.json` | `ce6dbab9a1ba4253d26f8a1ecbb6c3bac21c938c275ffbcbec9b24475052a535` |
| `dot-matrix.json` | `d25a44febc00decaf339dc7680b03f0a57041a17fb5c4cf944c6aca3cafd9977` |

以下是压制后 PNG 的 SHA-256。

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `scan-bar.png` | 222170 | `aafab65be9c18dc2c325797335105d6a264b935d33ec675df132e13f77f6c467` |
| `radar-circle.png` | 92023 | `761637480f2b1d236a7268c67e404ef39b3d879c52c562ef5e6327fdf43e1c32` |
| `orbit-circle.png` | 77042 | `90ada5158b71bb872866f3f8aca80b5ae54cd1b10ae3ce98259c22446d3279c7` |

校验了 PNG 尺寸、透明像素和各帧 Alpha。扫描和解析分别有 54 和 60 幅不同的蒙版。Orbit 双点相隔半周，42 帧中有 21 幅不同的蒙版。

## 许可

Dots Engine 许可自 2026 年 12 月 1 日生效，由 MIT、Commons Clause 及许可方的额外授权构成，允许在应用中使用及修改官方示例，限制把素材本身作为商品销售。上述图片用于本地 OLE 业务画廊。[官方许可](https://dotsengine.dev/license)
