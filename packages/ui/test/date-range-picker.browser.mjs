// Run after building @ole/ui, with the same Playwright/Chrome tooling as Gallery.
// npm pack into a disposable consumer: no Gallery stylesheet, live server or registry.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import tailwind from "@tailwindcss/vite";
import { build } from "vite";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const { chromium } = createRequire(import.meta.url)("playwright-core");
const entry = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DatePicker, DateRangePicker } from '@ole/ui';
import { enUS } from 'react-day-picker/locale';
import './style.css';
const query=new URLSearchParams(location.search), day=n=>new Date(2026,10,n);
const A={from:day(3),to:day(9)}, B={from:day(12),to:day(19)};
function Consumer(){
 const [value,set]=useState(A);
 const cfg={defaultMonth:day(1), disabled:day(20), ...(query.has('en')&&{locale:enUS}),
   ...(query.has('custom')&&{formatters:{formatCaption:()=> '自定义月份'},labels:{labelGrid:()=> '自定义月历'}}),
   ...(query.has('two')&&{numberOfMonths:2})};
 return query.has('single') ? <DatePicker label="单日" defaultValue={day(3)} calendarProps={cfg}/>
   : <DateRangePicker label="日期范围" value={value} onValueChange={set} clearable
     calendarProps={cfg} portalProps={query.has('scoped')?{container:document.querySelector('main')}:undefined} presets={query.has('plain')?undefined:[
       {id:'one',label:'近 30 天',value:B},{id:'two',label:'本学期',value:A},
       {id:'blocked',label:'含停用日',value:{from:day(18),to:day(21)}}]}/>;
}
if(query.has('scoped')) Object.assign(document.querySelector('main').style,{position:'relative',overflow:'hidden',width:'280px',height:'680px'});
createRoot(document.querySelector('main')).render(<Consumer/>);
`;

test("packed DateRangePicker · real DOM, independent consumer with no Gallery CSS", async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),"ole-date-range-consumer-")); t.after(()=>rm(dir,{recursive:true,force:true}));
  const modules=path.join(dir,"node_modules"), pkg=path.join(modules,"@ole/ui");
  await mkdir(pkg,{recursive:true});
  const [meta]=JSON.parse(execFileSync("npm",["pack","-w","@ole/ui","--ignore-scripts","--json","--pack-destination",dir],{cwd:repo,encoding:"utf8"}));
  execFileSync("tar",["-xzf",path.join(dir,meta.filename),"-C",pkg,"--strip-components=1"]);
  for (const id of await readdir(path.join(repo,"node_modules"))) if(id!=="@ole") await symlink(path.join(repo,"node_modules",id),path.join(modules,id));
  await writeFile(path.join(dir,"package.json"),'{"private":true,"type":"module"}');
  await writeFile(path.join(dir,"index.html"),'<!doctype html><html><script>const q=new URLSearchParams(location.search);document.documentElement.dataset.oleContext=q.get("theme")||"light";document.documentElement.dataset.oleDensity=q.has("compact")?"compact":"default";</script><meta name="viewport" content="width=device-width"><main></main><script type="module" src="/consumer.jsx"></script>');
  await writeFile(path.join(dir,"consumer.jsx"),entry);
  await writeFile(path.join(dir,"style.css"),'@import "tailwindcss";\n@import "@ole/ui/styles/theme.css";\n');
  await build({root:dir,configFile:false,plugins:[tailwind()],logLevel:"error"});
  const browser=await chromium.launch({channel:"chrome",executablePath:process.env.GALLERY_CHROME_BIN});
  t.after(()=>browser.close());
  for (const width of [1280,390,320]) for(const theme of ["light","dark"]) await t.test(width+" "+theme,async()=>{
    const ctx=await browser.newContext({viewport:{width,height:800},colorScheme:theme});
    try {
      const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(5000);
      page.on("pageerror",err=>errors.push(err.message));
      page.on("console",msg=>{if(["error","warning"].includes(msg.type())) errors.push(msg.text());});
      await page.route("**/*",async route=>{
        const u=new URL(route.request().url());
        if(u.hostname!=="consumer.test")return route.abort();
        await route.fulfill({path:path.join(dir,"dist",u.pathname==="/"?"index.html":decodeURIComponent(u.pathname))});
      });
      const visit=async(q="")=>{await page.goto("http://consumer.test/"+q+(q?"&":"?")+"theme="+theme); await page.locator('[data-date-picker-trigger]').waitFor();};
      await visit();
      const trigger=page.locator('[data-date-picker-trigger]'),popup=page.getByRole("dialog"),calendar=popup.locator('[data-slot=calendar]'), rail=popup.locator('[data-slot=date-range-presets]');
      await page.mouse.move(width-2,798);
      const resting=await trigger.evaluate(b=>{
        const ink=x=>{const c=document.createElement("canvas").getContext("2d");c.fillStyle=x;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data];};
        const s=getComputedStyle(b);return [ink(s.backgroundColor),ink(s.getPropertyValue("--ole-surface-layer-1")),s.borderTopWidth];
      });
      assert.deepEqual(resting[0],resting[1]);assert.equal(resting[2],"1px");
      await trigger.press("ArrowDown");
      await calendar.getByRole("grid",{name:"2026 年 11 月",exact:true}).waitFor();
      assert.equal(await calendar.getByText("2026 年 11 月",{exact:true}).count(),1);
      await calendar.locator('[data-day] button:focus').waitFor();
      assert.equal(await rail.getByRole("button",{name:"含停用日"}).isDisabled(),true);
      await page.waitForFunction(()=>{const p=document.querySelector('[data-slot=popover-popup]');return !!p&&!p.hasAttribute('data-starting-style')&&!p.getAnimations().some(a=>a.playState==='running')});
      const bounds=await popup.evaluate(p=>{
        const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
        const rail=p.querySelector('[data-slot=date-range-presets]'), cal=p.querySelector('[data-slot=calendar]');
        const button=d=>cal.querySelector('[data-day="2026-11-'+d+'"] button');
        const paint=(el,token)=>{const s=getComputedStyle(el),c=document.createElement("canvas").getContext("2d");c.fillStyle=token?s.getPropertyValue(token):s.backgroundColor;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data];};
        return {p:rect(p),positioner:rect(p.closest('[data-slot=popover-positioner]')),pstyles:[p.closest('[data-slot=popover-positioner]').getAttribute("style"),p.getAttribute('style'),getComputedStyle(p).width], trigger:rect(document.querySelector('[data-date-picker-trigger]')),cal:rect(cal),rail:rect(rail),last:rect(rail.lastElementChild),divider:getComputedStyle(rail).borderInlineEndWidth,
          end:paint(button('03')),end2:paint(button('09')),expectedEnd:paint(button('03'),'--ole-action-primary-bg'),
          middle:paint(button('05')),expectedMiddle:paint(button('05'),'--ole-accent-blue-subtle-bg'),
          overflow:document.documentElement.scrollWidth-innerWidth};
      });
      assert.ok(bounds.p.x>=-1 && bounds.p.right<=width+1 && bounds.overflow===0,JSON.stringify(bounds));
      if(width>=640) {
        assert.ok(bounds.rail.right<=bounds.cal.x+1 && Math.abs(bounds.rail.y-bounds.cal.y)<=1);
        assert.equal(bounds.divider,"1px");assert.ok(bounds.rail.width<bounds.cal.width);
        assert.ok(bounds.rail.bottom-bounds.last.bottom<=6,"clear at bottom of rail");
      } else assert.ok(bounds.rail.y>=bounds.cal.bottom-1,"narrow: actions follow calendar");
      assert.deepEqual(bounds.end,bounds.expectedEnd);assert.deepEqual(bounds.end2,bounds.expectedEnd);
      assert.deepEqual(bounds.middle,bounds.expectedMiddle);assert.notDeepEqual(bounds.middle,bounds.end);
      await rail.getByRole("button",{name:"近 30 天"}).click();await popup.waitFor({state:"hidden"});assert.match(await trigger.innerText(),/11月12日.*11月19日/);
      await trigger.press("Enter"); await rail.getByRole("button",{name:"清除"}).click();await popup.waitFor({state:"hidden"});
      assert.match(await trigger.innerText(),/选择日期范围/); await trigger.press("Enter");assert.equal(await rail.getByRole("button",{name:"清除"}).isDisabled(),true);
      await calendar.locator('[data-day="2026-11-05"] button').click();await popup.waitFor();
      await calendar.locator('[data-day="2026-11-08"] button').click();await popup.waitFor({state:"hidden"});assert.match(await trigger.innerText(),/11月5日.*11月8日/);
      await trigger.press("ArrowDown");await calendar.getByRole("button",{name:"下个月"}).click();await calendar.getByRole("grid",{name:"2026 年 12 月"}).waitFor();
      await page.keyboard.press("Escape");await trigger.and(page.locator(':focus')).waitFor();
      for(const [q,label] of [["?en","November 2026"],["?custom","自定义月历"],["?plain","2026 年 11 月"]]) {
        await visit(q);await trigger.click();await calendar.getByRole("grid",{name:label}).waitFor();
        if(q==="?custom") await calendar.getByText("自定义月份",{exact:true}).waitFor();
        if(q==="?plain") assert.equal(await rail.count(),0);
      }
      if(width===1280) {
        assert.equal(await trigger.evaluate(el=>el.getBoundingClientRect().height),38);
        await visit("?compact");assert.equal(await trigger.evaluate(el=>el.getBoundingClientRect().height),28);
        await visit("?two");await trigger.click();assert.equal(await calendar.getByRole("grid").count(),2);
        const geom=await calendar.evaluate(c=>({width:c.clientWidth, scroll:c.scrollWidth, months:[...c.querySelectorAll('[role=grid]')].map(x=>[x.clientWidth,x.parentElement.clientWidth,x.getBoundingClientRect().x]),nav:c.querySelector('nav')?.clientWidth,button:c.querySelector('nav button')?.clientWidth}));
        assert.ok(geom.scroll<=geom.width+1, "two months fit: "+JSON.stringify(geom));
        await visit("?scoped&two");await trigger.press("ArrowDown");await calendar.getByRole("grid").first().waitFor();
        await page.waitForFunction(()=>{const p=document.querySelector('[data-slot=popover-popup]');return !!p&&!p.hasAttribute('data-starting-style')&&!p.getAnimations().some(a=>a.playState==='running')});
        const constrained=await calendar.evaluate(c=>{
          const b=e=>e.getBoundingClientRect(), p=b(c.closest('[data-slot=popover-popup]')), host=b(document.querySelector('main')),r=b(c.nextElementSibling);
          return {pRight:p.right,hostRight:host.right,calEnd:b(c).bottom,railTop:r.top,contentWidth:c.scrollWidth,visibleWidth:c.clientWidth,
            cellWidth:b(c.querySelector('[data-day] button')).width};
        });
        assert.ok(constrained.pRight<=constrained.hostRight+1 && constrained.railTop>=constrained.calEnd-1 && constrained.contentWidth<=constrained.visibleWidth+1 && constrained.cellWidth>=24, JSON.stringify(constrained));
      }
      await visit("?single");await trigger.click();assert.equal(await rail.count(),0);
      assert.deepEqual(errors,[]);
    } finally {await ctx.close();}
  });
});

// The real specimen reserves space using ResizeObserver. A closing popup must not
// keep changing height and flipping sides in response to its host shrinking.
test("Gallery #2 · actual constrained portal unmounts after preset and clear", async t=>{
  const browser=await chromium.launch({channel:"chrome",executablePath:process.env.GALLERY_CHROME_BIN});
  t.after(()=>browser.close());
  for(const width of [1440,390,320]) for(const theme of ["light","dark"]) await t.test(width+" "+theme,async()=>{
    const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:theme});
    try{
      const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(4000);
      await page.addInitScript(theme=>localStorage.setItem("ole-gallery-theme",theme),theme);
      page.on("pageerror",err=>errors.push(err.message));
      page.on("console",msg=>{if(["error","warning"].includes(msg.type())) errors.push(msg.text());});
      await page.route("**/*",async route=>{
        const u=new URL(route.request().url());
        if(u.hostname!=="gallery.test")return route.abort();
        await route.fulfill({path:path.join(repo,"apps/gallery/dist",u.pathname==="/"?"index.html":decodeURIComponent(u.pathname))});
      });
      for(const state of ["range","ready","related"]){
        await page.goto("http://gallery.test/?view=specimen&state="+state+"#date-picker");
        const trigger=page.locator('[data-stage-specimen] [data-date-picker-trigger]');
        const popup=page.locator('[data-date-stage-portal] [data-slot=popover-popup]').filter({has:page.locator('[data-slot=calendar]')});
        await trigger.waitFor();if(state!=="range")await trigger.press("ArrowDown");
        await popup.waitFor();await page.evaluate(()=>document.fonts.ready);
        assert.equal(await trigger.evaluate(b=>b.getBoundingClientRect().height),width===1440?38:32);
        await popup.getByRole("button",{name:state==="ready"?"今天":"未来一周",exact:true}).click();
        await popup.waitFor({state:"detached"});await trigger.press("Enter");await popup.waitFor();
        if(state==="related")assert.ok(await popup.evaluate(x=>!!x.closest('[data-ole-context=paperForcedLight]')));
        await popup.getByRole("button",{name:"清除",exact:true}).click();
        await popup.waitFor({state:"detached"});await trigger.and(page.locator(":focus")).waitFor();
      }
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });
});
