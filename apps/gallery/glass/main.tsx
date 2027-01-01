import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@ole/ui";
import { GlassSurface, HoldAction, VoiceWave } from "@ole/ui/glass";
import { PortalScope } from "@ole/ui/scoped-overlays";
import {
  ArrowLeftRight, Bell, ChartNoAxesCombined, Circle, Clock3, Copy, Diamond, Eraser, Eye,
  FolderOpen, Highlighter, History, ImagePlus, Layers, Lock, MessageCircle,
  PenLine, ScanLine, Sparkles, Star, TextCursorInput, Square, UserRound, UsersRound, Video, ZoomIn,
} from "@ole/ui/icons";
import "@ole/ui/styles/tokens.css";
import "@ole/ui/styles/glass.css";
import "./scene.css";

const themes = { morning: "晨白", ivory: "米白", pine: "松绿", navy: "深蓝" } as const;
const actions = [
  { tone: "tool", label: "工具", icon: PenLine, items: [
    [PenLine, "画笔"], [Highlighter, "荧光笔"], [Eraser, "橡皮"], [TextCursorInput, "文字板贴"], [ScanLine, "整板截图"], [Video, "录制"],
  ] },
  { tone: "resource", label: "资源", icon: FolderOpen, items: [
    [Layers, "配方拼图"], [Diamond, "七巧板"], [Circle, "分数圆盘"], [Square, "面积拼图"], [ImagePlus, "导入媒体"],
  ] },
  { tone: "interaction", label: "互动", icon: UsersRound, items: [
    [UserRound, "随机点名"], [Clock3, "3 分钟计时", "3 分钟"], [MessageCircle, "小组讨论"], [ChartNoAxesCombined, "随堂表决"], [Bell, "抢答"], [Star, "理解反馈"],
  ] },
] as const;
type Sample = readonly [typeof PenLine, string, string?];
const phrases: readonly Sample[] = [
  [Clock3, "三分计时"], [Copy, "复制"], [Eye, "显示"], [ZoomIn, "放大它"], [History, "恢复"],
];
function choices(items: readonly Sample[]) {
  return items.map(([Glyph, label, shortLabel]) => ({ id: label, label, shortLabel, icon: <Glyph /> }));
}

function GlassSample() {
  const layer = document.getElementById("glass-overlays")!;
  const [theme, setTheme] = useState<keyof typeof themes>("morning");
  const [right, setRight] = useState(false);
  const [still, setStill] = useState(false);
  const [solid, setSolid] = useState(false);
  const [selected, setSelected] = useState("");
  const [feedback, setFeedback] = useState({ count: 0, message: "按住侧边圆钮，滑向选项后松手" });
  const report = (message: string, tone = "") => {
    setSelected(tone);
    setFeedback(previous => ({ count: previous.count + 1, message }));
  };
  return (
    <main id="glass-controls" data-glass-canvas="" data-ole-canvas={theme} data-side={right ? "right" : "left"}
      data-glass-still={still || undefined} data-glass-solid={solid || undefined}>
      <header>
        <div role="group" aria-label="画布">
          {(Object.keys(themes) as Array<keyof typeof themes>).map(value => (
            <Button key={value} variant="ghost" data-theme-id={value} aria-pressed={value === theme}
              onClick={() => setTheme(value)}>{themes[value]}</Button>
          ))}
        </div>
        <div role="group" aria-label="对照设置">
          <Button variant="ghost" aria-pressed={solid} onClick={() => setSolid(!solid)}>实色</Button>
          <Button variant="ghost" aria-pressed={still} onClick={() => setStill(!still)}>减弱动效</Button>
          <Button variant="ghost" onClick={() => setRight(!right)}><ArrowLeftRight size={18} />换边</Button>
        </div>
      </header>
      <section>
        <small>SMART PRISM　/　组件试验</small>
        <h1>玻璃操作件</h1>
        <output data-count={feedback.count}>{feedback.message}</output>
        <p>轻点或长按 · 回到中心取消 · 方向键滑选</p>
      </section>
      <PortalScope container={layer}>
        <aside data-glass-rail="" aria-label="圆形触点">
          {actions.map(({ tone, icon: Glyph, label, items }) => (
            <HoldAction key={tone} data-action={tone} edge={right ? "right" : "left"} tone={tone}
              label={label} selected={selected === tone} choices={choices(items)}
              onPress={() => report("轻点 · " + label, selected === tone ? "" : tone)}
              onPick={choice => report(label + " · " + choice, tone)}><Glyph /></HoldAction>
          ))}
        </aside>
        <GlassSurface aria-label="条形触点" role="group">
          <HoldAction edge="bottom" shape="bar" data-action="wave" label="声波" choices={choices(phrases)}
            onPress={() => report("轻点 · 声波")} onPick={choice => report("声波 · " + choice)}>
            <VoiceWave />
          </HoldAction>
          <HoldAction edge="bottom" shape="bar" data-action="short" label="精读" delayMs={340}
            onPress={() => report("轻点 · 精读")} onHold={() => report("长按 · 340 ms")}>
            <Sparkles />340 ms
          </HoldAction>
          <HoldAction edge="bottom" shape="bar" data-action="long" label="长按确认" delayMs={950}
            onHold={() => report("长按 · 950 ms")}><Lock />950 ms</HoldAction>
        </GlassSurface>
      </PortalScope>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><GlassSample /></StrictMode>);
