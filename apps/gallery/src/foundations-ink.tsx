import { useLayoutEffect, useRef, useState } from "react";

const ink = [
  ["主墨色", "--ole-text-primary", "请解释斜率的变化。"],
  ["次级说明", "--ole-text-secondary", "评分依据见本题第二步。"],
  ["弱化／占位", "--ole-text-muted", "输入教师批注…"],
  ["链接／激活", "--ole-accent-blue-text", "查看这一步的解法"],
  ["正向反馈", "--ole-feedback-success-text", "已核对全部评分点。"],
  ["负向反馈", "--ole-feedback-danger-text", "本题得分低于上次。"],
  ["警示说明", "--ole-feedback-warning-text", "第 2 步尚待复核。"],
] as const;

// The opaque tray and specimen text are resolved in their real, possibly nested theme.
// Let the browser convert its CSS color space to sRGB; never infer ratios from the theme name.
function pixel(context: CanvasRenderingContext2D, css: string) {
  context.clearRect(0,0,1,1);
  context.fillStyle = css;
  context.fillRect(0,0,1,1);
  return Array.from(context.getImageData(0,0,1,1).data);
}
function luminance(rgb: number[]) {
  const linear = rgb.slice(0,3).map(byte => {
    const n = byte/255;
    return n <= 0.04045 ? n/12.92 : ((n+0.055)/1.055)**2.4;
  });
  return linear[0]!*0.2126 + linear[1]!*0.7152 + linear[2]!*0.0722;
}
export function BrandValue() {
  const ref = useRef<HTMLElement>(null);
  const [code,setCode] = useState("");
  useLayoutEffect(()=>{
    const swatch=ref.current?.closest("li")?.querySelector("i");
    const ctx=document.createElement("canvas").getContext("2d");
    if (swatch && ctx) setCode("#"+pixel(ctx,getComputedStyle(swatch).backgroundColor).slice(0,3).map(v=>v.toString(16).padStart(2,"0")).join("").toUpperCase());
  },[]);
  return <code ref={ref}>{code}</code>;
}
export function InkScale() {
  const tray = useRef<HTMLDListElement>(null);
  const [ratios,setRatios] = useState<number[]>([]);
  useLayoutEffect(()=>{
    if (!tray.current) return;
    const list=tray.current, ctx=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
    if (!ctx) return;
    const measure = () => {
      const bg=pixel(ctx,getComputedStyle(list).backgroundColor);
      const y=luminance(bg);
      setRatios(Array.from(list.querySelectorAll<HTMLElement>("[data-ink-sample]"), el=>{
        const fg=pixel(ctx,getComputedStyle(el).color);
        const x=luminance(fg);
        return fg[3]!==255 || bg[3]!==255 ? NaN : (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
      }));
    };
    measure();
    const changes=new MutationObserver(measure);
    for (let node: HTMLElement|null=list; node; node=node.parentElement)
      changes.observe(node,{attributes:true,attributeFilter:["data-ole-context","class","data-prism-theme","style"]});
    const scheme=matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change",measure);
    return ()=>{changes.disconnect();scheme.removeEventListener("change",measure);};
  },[]);
  return <section className="fd-section"><header><h3>文字语义色阶 · Ink</h3><p>按用途选墨色。弱化文字仅用于占位与禁用，不用于正文。</p></header>
    <dl ref={tray} className="fd-inks fd-tray">{ink.map(([name,token,example],i)=><div key={token}>
      <dt>{name}</dt><dd data-ink-sample={token} style={{color:"var("+token+")"}}>{example}</dd>
      <dd className="fd-token"><code>{token}</code></dd>
      <dd className="fd-contrast">{Number.isFinite(ratios[i])?(ratios[i]!>=4.5?"AA ":"未达 AA ")+ratios[i]!.toFixed(2)+":1":"待测"}</dd>
    </div>)}</dl></section>;
}
