import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL;
assert.ok(base, "Pass an explicit GALLERY_URL for the candidate");
const screens = process.env.SKELETON_SCREEN_DIR;
function readContrast(section) {
  const ctx = document.createElement("canvas").getContext("2d", {willReadFrequently:true});
  function rgba(color) {
    ctx.clearRect(0,0,1,1); ctx.fillStyle=color; ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data].map(n=>n/255);
  }
  const over=(c,b)=>c.slice(0,3).map((n,i)=>n*c[3]+b[i]*(1-c[3]));
  const l=c=>c.map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[0.2126,0.7152,0.0722][i],0);
  const ratios=[];
  for(const el of section.querySelectorAll("*")) {
    if (!el.checkVisibility() || ![...el.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())) continue;
    const layers=[];
    for(let p=el;p;p=p.parentElement) {
      const c=rgba(getComputedStyle(p).backgroundColor); layers.push(c); if(c[3]===1)break;
    }
    const bg=layers.reverse().reduce((b,c)=>over(c,b),[1,1,1]), fg=over(rgba(getComputedStyle(el).color),bg);
    const values=[l(fg),l(bg)].sort((a,b)=>b-a);
    ratios.push([el.textContent.trim(),(values[0]+0.05)/(values[1]+0.05)]);
  }
  return ratios;
}
for(const width of [1440,390]) for(const theme of ["light","dark"]) for(const preset of ["shapes","queue"]) {
  test(`#44 ${preset} / ${width} / ${theme}`,async()=>{
    const browser=await chromium.launch({executablePath:process.env.GALLERY_CHROME_BIN});
    try {
      const page=await browser.newPage({viewport:{width,height:width===390?811:900},colorScheme:theme});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message)); page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
      const url=new URL(base); url.search=new URLSearchParams({view:"specimen",state:preset,"canvas-theme":theme});url.hash="loading-states";
      assert.equal((await page.goto(url.href)).status(),200);
      const scene=page.locator(`[data-skeleton-specimen="${preset}"]`);await scene.waitFor();
      await page.evaluate(()=>document.fonts.ready);
      const presets=page.locator("[data-specimen-toolbar] [data-preset]");
      assert.deepEqual(await presets.allTextContents(),["基础形态与动效","列表占位与切换"]);
      assert.equal(await scene.evaluate(n=>getComputedStyle(n).colorScheme),theme);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      const aa=async()=>{const pairs=await scene.evaluate(readContrast);assert.ok(pairs.length);for(const [name,value] of pairs)assert.ok(value>=4.5,name+": "+value);return Math.min(...pairs.map(p=>p[1]));};
      let minimum=await aa();
      const shot=async (suffix="")=>{if(screens)await page.screenshot({path:join(screens,[preset,width,theme,suffix||"initial"].join("-")+".png")});};
      await shot();
      if(preset==="shapes"){
        const animated=scene.locator('[data-motion="shimmer"]').first(),stat=scene.locator('[data-motion="static"]').first();
        const motion=n=>[getComputedStyle(n).animationName,getComputedStyle(n).backgroundImage];
        const timing=await animated.evaluate(n=>({name:getComputedStyle(n).animationName,count:getComputedStyle(n).animationIterationCount,position:getComputedStyle(n).backgroundPositionX}));
        assert.equal(timing.name,"prism-shimmer");assert.equal(timing.count,"infinite");
        await page.waitForFunction(({n,p})=>getComputedStyle(n).backgroundPositionX!==p,{n:await animated.elementHandle(),p:timing.position});
        assert.deepEqual(await stat.evaluate(motion),["none","none"]);
        await page.emulateMedia({reducedMotion:"reduce"});
        assert.deepEqual(await animated.evaluate(motion),["none","none"]);
      } else {
        const list=scene.getByRole("list",{name:"资料列表"});const footer=scene.getByRole("group",{name:"演示控制",exact:true});
        const ready=footer.getByRole("button",{name:"加载完成",exact:true}),loading=footer.getByRole("button",{name:"加载占位",exact:true});
        assert.ok(await footer.evaluate(n=>!n.closest("[data-list-paper]") && !n.closest("header")));
        const geometry=()=>scene.locator(":scope > header h3,[data-list-paper],li,[data-row-title]").evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.y,r.height];}));
        const before=await geometry();assert.equal(before.length,8);assert.equal(await list.getAttribute("aria-busy"),"true");
        await ready.click(); assert.equal(await list.getAttribute("aria-busy"),"false");assert.equal(await list.locator("li").count(),3);
        assert.equal(await list.locator("[data-slot=skeleton]").count(),0);assert.deepEqual(await geometry(),before);
        minimum=Math.min(minimum,await aa());await shot("ready");
        await loading.press("Enter");assert.equal(await list.getAttribute("aria-busy"),"true");assert.deepEqual(await geometry(),before);
      }
      console.log(JSON.stringify({width,theme,preset,minContrast:+minimum.toFixed(3),overflow:0,...(preset==="queue"?{maxVerticalShift:0}:{reducedMotion:"static"})}));
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  });
}
