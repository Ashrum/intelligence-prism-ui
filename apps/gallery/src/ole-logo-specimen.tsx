import { Button, Field, FieldLabel, OleLogo, Slider, SliderValue, Switch } from "@ole/ui";
import { useId, useState } from "react";
import "./ole-logo-specimen.css";

const base = import.meta.env.BASE_URL;
const url = (name: string) => `${base}${name}`;
const resources = [
  ["横版 · 浅色", "ole-lockup-light.svg"], ["横版 · 深色", "ole-lockup-dark.svg"],
  ["竖版 · 浅色", "ole-lockup-vertical-light.svg"], ["竖版 · 深色", "ole-lockup-vertical-dark.svg"],
  ["独立彩色标", "ole-mark.svg"], ["单色标", "ole-mark-mono.svg"], ["图标 / Favicon", "ole-favicon.svg"],
] as const;
const colors = [
  ["主蓝", "339FF2"], ["曜紫红", "E0438F"], ["青柠绿", "C2F25B"],
  ["曜石蓝黑", "0F172A"], ["中文副标", "475569"], ["英文副标", "64748B"],
] as const;

export default function OleLogoSpecimen() {
  const [size, setSize] = useState(40);
  const [grid, setGrid] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const gridId = useId();
  async function copySvg(label: string, name: string) {
    try {
      const response = await fetch(url(name));
      if (!response.ok) throw new Error("SVG 不可用");
      await navigator.clipboard.writeText(await response.text());
      setCopyStatus(`${label} SVG 已复制`);
    } catch {
      setCopyStatus(`无法复制${label} SVG，请使用查看 SVG 或下载`);
    }
  }
  return <article className="ole-logo-specimen" data-stage-specimen="" aria-label="OLE 品牌标识使用指南">
    <header className="ole-logo-intro"><p className="ole-logo-eyebrow">品牌标识 · SVG 资源</p>
      <h2>OLE 品牌标识</h2><p>开放学习引擎的图形标、字标与图标。以下矢量沿用 OLE 品牌标识画板，可按场景选择版本。</p></header>
    <section className="ole-logo-section"><h3>横版与竖版</h3><p>横版适合导航栏和页面标题；竖版适合封面与展示空间。选择与背景对应的浅色或深色版本。</p>
      <div className="ole-logo-pair">{(["light", "dark"] as const).map((theme) => <figure key={theme} className="ole-logo-surface" data-ole-context={theme}>
        <figcaption>{theme === "light" ? "浅色背景" : "深色背景"}</figcaption>
        <img className="ole-logo-horizontal" src={url(`ole-lockup-${theme}.svg`)} alt={`OLE 横版标识，${theme === "light" ? "浅色" : "深色"}背景`} />
        <img className="ole-logo-vertical" src={url(`ole-lockup-vertical-${theme}.svg`)} alt={`OLE 开放学习引擎竖版标识，${theme === "light" ? "浅色" : "深色"}背景`} />
      </figure>)}</div>
      <p className="ole-logo-note">竖版中英文副标题为 SVG 文本，使用设备字体及回退字体；用于印刷或跨平台交付前请检查字体或转换为轮廓。</p>
    </section>
    <section className="ole-logo-section"><h3>网格与安全净空</h3>
      <p>叠加画板中的网格、中心线与净空参考线，检查图形位置与留白。</p>
      <Field className="ole-logo-grid-toggle"><Switch id={gridId} checked={grid} onCheckedChange={setGrid} />
        <FieldLabel htmlFor={gridId}>显示网格与安全净空线</FieldLabel></Field>
      <figure className="ole-logo-surface" data-ole-context="light"><figcaption>独立标 · 128 × 128</figcaption>
        <div className="ole-logo-grid-example"><OleLogo size={144} aria-label="OLE 独立图形标" />
          {grid && <img className="ole-logo-grid-overlay" src={url("ole-mark-grid.svg")} alt="" aria-hidden="true" />}</div>
      </figure>
    </section>
    <section className="ole-logo-section"><h3>独立标与单色标</h3><p>独立标用于已有品牌名称的场景。单色标适用于公文、水印和单色输出，可随文字颜色使用。</p>
      <div className="ole-logo-pair">{(["light", "dark"] as const).map((theme) => <figure key={theme} className="ole-logo-surface" data-ole-context={theme}>
        <figcaption>{theme === "light" ? "浅色背景" : "深色背景"}</figcaption>
        <div className="ole-logo-marks"><div><OleLogo size={96} aria-hidden /><span>彩色独立标</span></div>
          <div><OleLogo size={96} tone="mono" aria-hidden /><span>单色标</span></div></div>
      </figure>)}</div>
    </section>
    <section className="ole-logo-section"><h3>尺寸与图标</h3><p>从 16 px 到 128 px 比较图形细节；小尺寸请在目标设备上检查。带底座图标适合浏览器标签页与应用入口。</p>
      {([
        ["浅色背景 · 独立标", "light", "logo"],
        ["深色背景 · 独立标", "dark", "logo"],
        ["浅色背景 · Favicon", "light", "favicon"],
        ["深色背景 · Favicon", "dark", "favicon"],
      ] as const).map(([label, theme, mark]) => <figure key={label} className="ole-logo-ladder" data-ole-context={theme}>
        <figcaption>{label}</figcaption><div className="ole-logo-sizes">{[16, 20, 24, 32, 48, 64, 96, 128].map((px) => <figure key={px}>
          {mark === "logo" ? <OleLogo size={px} aria-hidden /> : <img src={url("ole-favicon.svg")} alt="" width={px} height={px} />}
          <figcaption>{px} px</figcaption></figure>)}</div></figure>)}
      <Field className="ole-logo-scrubber"><Slider min={12} max={192} step={1} value={size}
        getAriaValueText={(formatted) => `${formatted} 像素`}
        onValueChange={(value) => { if (typeof value === "number") setSize(value); }}>
        <div className="ole-logo-slider-label"><FieldLabel>自由缩放测试</FieldLabel><SliderValue>{(formatted) => `${formatted[0]} px`}</SliderValue></div>
      </Slider></Field>
      <div className="ole-logo-scrub-previews">{([
        ["浅色独立标", "light", "logo"], ["深色独立标", "dark", "logo"], ["Favicon", "light", "favicon"],
      ] as const).map(([label, theme, mark]) => <figure key={label} className="ole-logo-surface" data-ole-context={theme}>
        <figcaption>{label}</figcaption>
        {mark === "logo"
          ? <OleLogo className="ole-logo-scrub-image" size={size} aria-hidden />
          : <img className="ole-logo-scrub-image" src={url("ole-favicon.svg")} alt="" width={size} height={size} />}
      </figure>)}</div>
    </section>
    <section className="ole-logo-section"><h3>产品场景示意</h3><p>在浏览器标签、工作台导航和应用入口中查看标识比例。</p>
      <div className="ole-logo-pair">{(["light", "dark"] as const).map((theme) => <figure className="ole-logo-product" data-ole-context={theme} key={theme}>
        <figcaption>{theme === "light" ? "浅色" : "深色"} · 浏览器与工作台</figcaption>
        <div className="ole-logo-product-tab"><img src={url("ole-favicon.svg")} alt="" width="16" height="16" /><span>OLE 工作台</span></div>
        <div className="ole-logo-product-nav"><img src={url(`ole-lockup-${theme}.svg`)} alt="OLE" /><span>教学工作台</span></div>
      </figure>)}</div>
      <div className="ole-logo-app-example"><img src={url("ole-favicon.svg")} alt="OLE 应用图标" width="48" height="48" /><span>应用入口 · 48 px</span></div>
    </section>
    <section className="ole-logo-section"><h3>品牌色</h3><p>以下为标识画板中的原始色值，文字与背景请根据具体场景检查可读性。</p>
      <div className="ole-logo-colors">{colors.map(([label, value]) => <div className="ole-logo-color" key={value}>
        <img src={url(`ole-color-${value.toLowerCase()}.svg`)} alt="" /><span>{label}<code>#{value}</code></span></div>)}</div>
    </section>
    <section className="ole-logo-section"><h3>矢量资源</h3><p>资源来自 OLE 品牌标识画板。单色 SVG 使用 currentColor，嵌入文档时可继承文字颜色。</p>
      <ul className="ole-logo-resources">{resources.map(([label, name]) => <li key={name}>
        <strong>{label}</strong><Button variant="outline" size="sm" onClick={() => void copySvg(label, name)}>复制 SVG</Button>
        <a href={url(name)} target="_blank" rel="noreferrer">查看 SVG</a><a href={url(name)} download={name}>下载 SVG</a>
      </li>)}</ul><p role="status" aria-live="polite">{copyStatus}</p>
    </section>
  </article>;
}
