import { Card, CodeId, Field, FieldLabel, Input, NumericText, Switch } from "@ole/ui";
import { createElement, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { FoundationsMath } from "./foundations-math";
import "./typography-specimen.css";

const pairs = [["0O","数字零／字母 O"],["1lI","数字一／小写 l／大写 I"],["2Z","数字二／字母 Z"],["5S","数字五／字母 S"],["8B","数字八／字母 B"]];
const codes = [["准考证号","2026090801O2"],["试卷编号","MAT-08-Q02I"],["班级邀请码","OLE-01lI-8B5S"],["题号定位","T04-02"]];
const scores = [["九（1）班","90.5","88.0","+4.2"],["九（2）班","81.0","70.5","+1.1"],["九（3）班","76.8","66.0","−0.8"],["九（4）班","100.0","94.4","+6.0"]];
// Six published scales, plus two explicitly identified compositions (not invented global tokens).
const roles = [
  ["页面主标题","page-title"],["区块标题","section-title"],["卡片标题","section-title","card"],
  ["阅读正文","reading-body"],["操作文字","ui-control"],["辅助与底栏","metadata","footer"],
  ["元数据与角标","metadata"],["关键指标","kpi-value"],
] as const;
const scaleTokens = {
  "page-title": ["--ole-typography-scale-page-title-font-size", "--ole-typography-scale-page-title-line-height", "--ole-typography-scale-page-title-font-weight"],
  "section-title": ["--ole-typography-scale-section-title-font-size", "--ole-typography-scale-section-title-line-height", "--ole-typography-scale-section-title-font-weight"],
  "reading-body": ["--ole-typography-scale-reading-body-font-size", "--ole-typography-scale-reading-body-line-height", "--ole-typography-scale-reading-body-font-weight"],
  "ui-control": ["--ole-typography-scale-ui-control-font-size", "--ole-typography-scale-ui-control-line-height", "--ole-typography-scale-ui-control-font-weight"],
  "metadata": ["--ole-typography-scale-metadata-font-size", "--ole-typography-scale-metadata-line-height", "--ole-typography-scale-metadata-font-weight"],
  "kpi-value": ["--ole-typography-scale-kpi-value-font-size", "--ole-typography-scale-kpi-value-line-height", "--ole-typography-scale-kpi-value-font-weight"],
} as const;
function ScaleRow({ row, text }: { row: typeof roles[number]; text: string }) {
  const [label, scale, recipe] = row;
  const [size,leading,weight] = scaleTokens[scale];
  const ref = useRef<HTMLParagraphElement>(null);
  const [metrics, setMetrics] = useState("");
  useLayoutEffect(() => {
    const read = () => {
      if (!ref.current) return;
      const style = getComputedStyle(ref.current);
      setMetrics([style.fontSize, style.lineHeight, style.fontWeight].join(" / "));
    };
    read();
    const observer = new ResizeObserver(read);
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const style: CSSProperties = {
    fontSize: recipe === "footer" ? "calc((var(--ole-typography-scale-metadata-font-size) + var(--ole-typography-scale-ui-control-font-size)) / 2)" : "var("+size+")",
    lineHeight: "var("+leading+")",
    fontWeight: recipe === "card" ? "var(--font-weight-medium)" : "var("+weight+")",
  };
  return <div className="fd-scale-row"><dt>{label}</dt><dd><p data-typography-role={scale} ref={ref} style={style}>{text || "　"}</p></dd>
    <dd className="fd-scale-reading"><code title={[size,leading,weight].join(" / ")}>{size}</code>
    <span>{recipe === "card" ? "组合 · Medium · " : recipe === "footer" ? "组合 · 两级字号中值 · " : ""}{metrics}</span></dd></div>;
}
function PaperStripTerm() {
  return createElement("math", { display: "inline", className: "fd-math" },
    createElement("msub", null, createElement("mi", null, "a"), createElement("mi", null, "k")),
    createElement("mo", null, "="),
    createElement("mfrac", null, createElement("mn", null, "1"),
      createElement("msup", null, createElement("mn", null, "2"), createElement("mi", null, "k"))));
}

function MixedReadingSample() {
  return <Card render={<section />} className="fd-card fd-mixed" aria-label="中英数混排与公式/代码隔离">
    <header className="fd-head">
      <h3 className="ole-heading-balance">中英数混排与公式/代码隔离</h3>
      <small>M2 §4.1–4.4</small>
    </header>
    <div className="ole-reading-prose">
      <div className="ole-reading-layout">
        <div className="ole-reading-body">
          <h4>2026年数学周测 · 等比数列</h4>
          <p className="ole-reading-stem">一条纸带长1m，每次剪下剩余长度的一半。第k次剪下的长度为<PaperStripTerm />米。前n次一共剪下多少米？</p>
          <div className="ole-reading-formula"><FoundationsMath name="series" /></div>
        </div>
        <figure className="fd-strip">
          <figcaption>前三次剪下的纸带</figcaption>
          <div aria-hidden="true" className="fd-strip-band">
            <span>①</span><span>②</span><span>③</span><span />
          </div>
          <p>① 1/2 m　② 1/4 m　③ 1/8 m</p>
          <p>灰色为余下的1/8 m</p>
        </figure>
      </div>
      <div className="ole-reading-body">
        <h4>教研评语</h4>
        <p>你用Python算对了前5次的总长。试着把<code>geometric_sum.py</code>中的次数改为20，再用公式解释为什么总长始终小于1m。</p>
        <p className="fd-descenders">对照Geist在16px下的西文降部（g/y/p/q/j）</p>
      </div>
    </div>
    <table className="fd-scores">
      <caption>平均分用等宽数字，试卷编号用斜杠零区分0与O。高密度表格不受正文40ic行宽限制。</caption>
      <thead><tr><th scope="col">班级</th><th scope="col">试卷编号</th><th scope="col">平均分</th></tr></thead>
      <tbody><tr>
        <th scope="row">九（1）班</th>
        <td><CodeId variant="plain">MAT-0O1</CodeId></td>
        <td><NumericText mono={false} slashedZero={false} unit="分">90.5</NumericText></td>
      </tr></tbody>
    </table>
  </Card>;
}

function ScalePreset() {
  const [text, setText] = useState("用 slope 描述第 2 组直线");
  return <>
    <MixedReadingSample />
    <Card render={<section />} className="fd-card" aria-label="语义字阶全览">
      <header><h3>语义字阶全览</h3><p>从同一句讲评读出层级。右栏按当前渲染列出字号、行高和字重。</p></header>
      <Field name="reviewText" className="fd-editor"><FieldLabel>讲评文字</FieldLabel>
        <Input value={text} onValueChange={setText} placeholder="输入中英混排讲评文字" /></Field>
      <dl className="fd-scales">{roles.map(role => <ScaleRow key={role[0]} row={role} text={text} />)}</dl>
    </Card>
    <Card render={<section />} className="fd-card" aria-label="数学公式字体规范">
      <header><h3>数学公式专用字体</h3><p>公式以 Temml 排版，变量斜体与乘号分别呈现。</p></header>
      <div className="fd-formulas fd-tray">
        <figure><figcaption>一元二次方程求根公式</figcaption><FoundationsMath name="roots" /><small>二次项系数非零；根号内为判别式。</small></figure>
        <figure><figcaption>函数单调性与区间表示</figcaption><FoundationsMath name="interval" /><small>函数在所示区间严格递增。斜体为变量，叉形为乘号。</small></figure>
      </div><code className="fd-meta">--ole-typography-font-family-math</code>
    </Card>
  </>;
}
function NumericPreset() {
  const [mono,setMono] = useState(true);
  const [tabular,setTabular] = useState(true);
  const [slash,setSlash] = useState(true);
  const system = mono ? undefined : { fontFamily: "var(--ole-typography-font-family-sans)", fontVariantNumeric: "normal", fontFeatureSettings: "normal" };
  return <>
    <Card render={<section />} className="fd-card" aria-label="防混淆编码与带斜杠零">
      <header className="fd-head"><div><h3>防混淆编码 · CodeId</h3><p>对照考号与题号中的形近字符，避免把字母当作数字。</p></div>
        <label><Switch checked={mono} onCheckedChange={setMono} />斜杠零字形</label></header>
      <div className="fd-tray fd-glyph-tray"><dl className="fd-glyphs">{pairs.map(([glyph,label]) =>
        <div key={glyph}><dt>{label}</dt><dd><CodeId variant="plain" size="lg" style={system}>{glyph}</CodeId></dd></div>)}</dl>
        <dl className="fd-codes">{codes.map(([label,value]) => <div key={label}><dt>{label}</dt>
          <dd><CodeId variant="plain" size="sm" className="fd-copy" copyable copyLabel={"复制"+label} style={system}>{value}</CodeId></dd></div>)}</dl></div>
    </Card>
    <Card render={<section />} className="fd-card" aria-label="等宽表格数字与纵向对齐">
      <header className="fd-head"><div><h3>等宽数字对齐 · NumericText</h3><p>同列保留一位小数，正负号与颜色共同表达变化。</p></div>
        <div className="fd-controls"><label><Switch checked={tabular} onCheckedChange={setTabular} />等宽对齐</label>
          <label><Switch checked={slash} onCheckedChange={setSlash} />斜杠零</label></div></header>
      <table className="fd-scores"><caption className="sr-only">九年级数学周测成绩对照</caption>
        <thead><tr>{["班级","平均分","达标率","较上次"].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{scores.map(([klass,...values])=><tr key={klass}><th scope="row">{klass}</th>{values.map((v,i)=><td key={i} data-delta={i===2?(v.startsWith("+")?"positive":"negative"):undefined}>
          <NumericText mono={slash} slashedZero={slash} tone={i===2?(v.startsWith("+")?"positive":"negative"):"default"} unit={i===1?"%":"分"}
            style={tabular?undefined:{fontFamily:"var(--ole-typography-font-family-sans)",fontVariantNumeric:"proportional-nums",fontFeatureSettings:'"pnum" 1'}}>{v}</NumericText>
        </td>)}</tr>)}</tbody></table>
    </Card>
  </>;
}
export default function TypographySpecimen({state}:{state:string}) {
  return <div className="fd-specimen" lang="zh-CN" data-stage-specimen="" data-visual-scope="component" data-typography-specimen={state}>
    {state==="scale"?<ScalePreset/>:<NumericPreset/>}</div>;
}
