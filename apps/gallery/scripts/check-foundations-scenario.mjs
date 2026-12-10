// GALLERY_URL points at the actual candidate. Optional FOUNDATIONS_SCREENS and FOUNDATIONS_REPORT are local output paths.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
const {chromium}=createRequire(import.meta.url)("playwright-core");
assert(process.env.GALLERY_URL);
const screens=process.env.FOUNDATIONS_SCREENS, report=[];
if(screens) mkdirSync(screens,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.GALLERY_CHROME_BIN});
function visibleTextAudit(stage) {
  const ctx=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
  function pixel(layers) {
    ctx.clearRect(0,0,1,1);
    for(const fill of layers) {ctx.fillStyle=fill;ctx.fillRect(0,0,1,1);}
    return Array.from(ctx.getImageData(0,0,1,1).data);
  }
  function lum(bytes) {const d=bytes.slice(0,3).map(b=>b/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4);return d[0]*0.2126+d[1]*0.7152+d[2]*0.0722;}
  const reads=[], walk=document.createTreeWalker(stage,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode()){
    const label=n.textContent.trim(), el=n.parentElement;
    if(!label||!el||el.closest('script,style,.sr-only,[hidden],annotation,.prism-ruler-accessible-reading')) continue;
    if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
    const range=document.createRange();range.selectNodeContents(n);
    if(!range.getBoundingClientRect().width) continue;
    const css=getComputedStyle(el), layers=[];
    for(let p=el;p;p=p.parentElement) layers.unshift(getComputedStyle(p).backgroundColor);
    const bg=pixel(layers),fg=pixel([...layers,css.color]);
    if(bg[3]!==255) throw Error("Unresolved background: "+label);
    const a=lum(fg),b=lum(bg);
    reads.push({label, ratio:+((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toFixed(4),role:el.closest("[data-accent]")?.dataset.accent,token:el.closest("[data-ink-sample]")?.dataset.inkSample,delta:el.closest("[data-delta]")?.dataset.delta});
  }
  const limeMark=stage.querySelector('[data-accent="lime"] .foundation-accent-ui');
  if(limeMark){
    const css=getComputedStyle(limeMark);
    {
      if(!parseFloat(css.borderTopWidth)) throw Error("Missing lime registration keyline");
      const a=lum(pixel([css.backgroundColor])),b=lum(pixel([css.borderTopColor]));
      reads.push({label:"界面标记／实际相邻描边",role:"lime",ratio:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)});
    }
  }
  return reads;
}
try {
 for(const width of [1440,390]) for(const theme of ["light","dark"]) for(const preset of ["typography","scale","examples"]){
  const url=new URL(process.env.GALLERY_URL);url.search=new URLSearchParams({view:"specimen",state:preset,"canvas-theme":theme});url.hash="foundations";
  const page=await browser.newPage({viewport:{width,height:width===390?811:900},colorScheme:theme,reducedMotion:"reduce"});
  const errors=[];page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url.href);const stage=page.locator('[data-typography-specimen="'+preset+'"]');
  await stage.waitFor();await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const sample={width,theme,preset};
  if(preset==="typography"){
    assert.equal(await stage.locator(".fd-glyphs dd").count(),5);assert.equal(await stage.locator(".fd-codes [data-slot=code-id-group]").count(),4);
    const maxDecimalDrift=await stage.locator(".fd-scores").evaluate(t=>{
      const cols=[1,2,3].map(i=>Array.from(t.tBodies[0].rows,row=>{
        const n=row.cells[i].querySelector('[data-slot="numeric-text"]>span').firstChild,r=document.createRange();
        const idx=n.textContent.indexOf(".");r.setStart(n,idx);r.setEnd(n,idx+1);return r.getBoundingClientRect().left;
      }));return Math.max(...cols.map(c=>Math.max(...c)-Math.min(...c)));
    });sample.decimalDriftPx=maxDecimalDrift;assert(maxDecimalDrift<=0.1);
    const toggle=stage.getByRole("switch",{name:"斜杠零字形"});await toggle.click();assert.equal(await toggle.getAttribute("aria-checked"),"false");await toggle.click();
  }
  if(preset==="scale"){
    const input=stage.getByRole("textbox",{name:"讲评文字"}),rows=stage.locator(".fd-scale-row p"),orig=await input.inputValue();
    assert.equal(await rows.count(),8);await input.fill("斜率 slope：齐读 02");assert((await rows.allTextContents()).every(t=>t==="斜率 slope：齐读 02"));await input.fill(orig);
    assert.equal(await stage.locator('[data-temml="roots"] math mfrac').count(),1);
    assert.equal(await stage.locator('[data-temml="roots"] math msqrt').count(),1);
    assert(await stage.locator('[data-temml="interval"] math mi').allTextContents().then(ts=>ts.includes("x")));
    assert(await stage.locator('[data-temml="interval"] math mo').allTextContents().then(ts=>ts.includes("×")));
    assert.equal(await stage.locator('math annotation[encoding="application/x-tex"]').count(),2);
    sample.metrics=await stage.locator(".fd-scale-reading span").allTextContents();
  }
  if(preset==="examples"){
    const heading=stage.getByRole("heading",{name:"结构标尺 · RulerSheet"}),tabs=stage.getByRole("tablist",{name:"纸面讲评内容"});
    const before=await heading.boundingBox();await tabs.getByRole("tab",{name:"评分标准"}).click();
    // Use page-independent layout coordinates; an automatic scroll to the clicked tab is not a layout shift.
    const relativeY=()=>heading.evaluate(el=>el.getBoundingClientRect().top-el.closest(".fd-paper").getBoundingClientRect().top);
    const y=await relativeY();await tabs.getByRole("tab",{name:"例题讲评"}).click();sample.tabLayoutDriftPx=Math.abs(y-await relativeY());assert(before&&sample.tabLayoutDriftPx===0);
    assert.equal(await stage.locator('[data-temml="half"] math mfrac').count(),2);assert.equal(await stage.locator('[data-temml="series"] math munderover').count(),1);
    assert.equal(await stage.locator(".fd-inks > div").count(),7);assert((await stage.locator(".fd-contrast").allTextContents()).every(t=>t.startsWith("AA ")));
    assert.deepEqual(await stage.locator('.fd-palette h4 code').allTextContents(),["#339FF2","#E0438F","#C2F25B"]);
    const clear=await stage.locator(".prism-paper-top").evaluate(rail=>{
      if(getComputedStyle(rail).display==="none")return null;
      const tickTop=rail.getBoundingClientRect().bottom-parseFloat(getComputedStyle(rail).getPropertyValue("--prism-ruler-major-length").trim()||"0");
      return Math.min(...Array.from(rail.children,el=>{const r=document.createRange();r.selectNodeContents(el);return tickTop-r.getBoundingClientRect().bottom;}));
    });sample.rulerLabelClearancePx=clear;
    if(width===1440) assert(clear!==null,"Desktop ruler axis was hidden");
    if(clear!==null)assert(clear>0);
    const cell=await stage.locator(".foundation-ruler-cell").first().boundingBox();assert(cell && cell.width>72);
  }
  const dimensions=await stage.evaluate(el=>({doc:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    content:el.scrollWidth-el.clientWidth,wide:[...el.querySelectorAll("*")].filter(n=>n instanceof HTMLElement && n.clientWidth>0 && getComputedStyle(n).overflowX==="visible" && n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth]).slice(0,12)}));
  assert.equal(dimensions.doc,0);assert.equal(dimensions.content,0);sample.overflow=dimensions;
  await stage.getByRole("heading").first().click();
  const reads=await stage.evaluate(visibleTextAudit);const bad=reads.filter(r=>r.ratio<4.5);
  assert.equal(bad.length,0,JSON.stringify({width,theme,preset,bad}));
  sample.textNodes=reads.length;sample.minimumContrast=Math.min(...reads.map(r=>r.ratio));
  sample.lime=reads.filter(r=>r.role==="lime");sample.delta=reads.filter(r=>r.delta&&!["分","%"].includes(r.label));sample.ink=reads.filter(r=>r.token);
  if(screens){
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    await page.mouse.move(0,0);
    const box=await stage.boundingBox();
    assert(box,"Missing specimen");
    sample.screenshotBounds=box;
    await page.screenshot({fullPage:true,path:join(screens,[width,theme,preset,"page"].join("-")+".png")});
  }
  assert.deepEqual(errors,[]);sample.errors=0;report.push(sample);
  console.log(width,theme,preset,"PASS",JSON.stringify({min:sample.minimumContrast,text:reads.length,layout:dimensions,clear:sample.rulerLabelClearancePx}));
  await page.close();
 }
} finally {await browser.close();if(process.env.FOUNDATIONS_REPORT)writeFileSync(process.env.FOUNDATIONS_REPORT,JSON.stringify(report,null,2)+"\n");}
assert.equal(report.length,12);
