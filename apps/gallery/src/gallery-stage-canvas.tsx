import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import type { StageBackground, StageCanvasTheme } from "./b-stage-routes";

const backgrounds = { clean: "纯净", grid: "点阵", ruler: "标尺" } as const;
const themes = { auto: "跟随", light: "浅色", dark: "深色" } as const;

export function StageCanvasControls({ background, onBackgroundChange, theme, onThemeChange }: {
  background: StageBackground;
  onBackgroundChange: (value: StageBackground) => void;
  theme: StageCanvasTheme;
  onThemeChange: (value: StageCanvasTheme) => void;
}) {
  return <>
    <ToggleGroup aria-label="画布背景" size="sm" className="b-stage-segmented" value={[background]}
      onValueChange={([value]) => { if (value) onBackgroundChange(value as StageBackground); }}>
      {Object.entries(backgrounds).map(([value, label]) =>
        <ToggleGroupItem key={value} value={value} data-stage-bg={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
    </ToggleGroup>
    <ToggleGroup aria-label="画布局部主题" size="sm" className="b-stage-segmented" value={[theme]}
      onValueChange={([value]) => { if (value) onThemeChange(value as StageCanvasTheme); }}>
      {Object.entries(themes).map(([value, label]) =>
        <ToggleGroupItem key={value} value={value} data-canvas-theme-btn={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
    </ToggleGroup>
  </>;
}
