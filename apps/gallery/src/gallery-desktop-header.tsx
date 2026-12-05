import { Button, Dialog, DialogPopup, DialogTitle, DialogTrigger, Kbd } from "@ole/ui";
import { CircleHelp, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState, type MouseEventHandler, type ReactNode, type Ref } from "react";
import { GalleryCommandButton } from "./gallery-command";
import { gallerySearchChord, hasOpenModal, isEditableShortcutTarget } from "./gallery-keyboard";
import { entryForCanonicalId, type GalleryEntry } from "./gallery-routes";
import type { GalleryTheme } from "./gallery-shell";
import sceneSource from "./layout-fixtures.tsx?scene-source";
import "./gallery-desktop-header.css";

const quickSamples = {
  1: "ai-teaching-input",
  2: "date-picker",
  3: "exam-stepper",
} as const;

export function GalleryDesktopHeader({
  theme, onThemeChange, homeHref, onHomeClick, menuTrigger, searchRef,
  searchFocusReturned, onSearchBlur, onOpenSearch, onQuickSelect,
}: {
  theme: GalleryTheme;
  onThemeChange: (theme: GalleryTheme) => void;
  homeHref: string;
  onHomeClick: MouseEventHandler<HTMLAnchorElement>;
  menuTrigger?: ReactNode;
  searchRef: Ref<HTMLButtonElement>;
  searchFocusReturned: boolean;
  onSearchBlur: () => void;
  onOpenSearch: () => void;
  onQuickSelect: (entry: GalleryEntry) => void;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  const helpTrigger = useRef<HTMLButtonElement>(null);
  const nextTheme = theme === "light" ? "dark" : "light";
  const ThemeIcon = theme === "light" ? Moon : Sun;
  const { uiVersion, revision, baseRevision } = sceneSource;
  const sha = revision ?? baseRevision;

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
          event.altKey || event.ctrlKey || event.metaKey || hasOpenModal() || isEditableShortcutTarget(event)) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (event.key !== "1" && event.key !== "2" && event.key !== "3") return;
      const entry = entryForCanonicalId(quickSamples[event.key]);
      if (!entry) return;
      event.preventDefault();
      onQuickSelect(entry);
    }

    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, [onQuickSelect]);

  return <header className="gallery-desktop-header" data-slot="gallery-topbar" data-visual-scope="chrome">
    <div className="gallery-desktop-header-identity">
      {menuTrigger}
      <a className="gallery-desktop-header-brand" href={homeHref} onClick={onHomeClick} aria-label="OLE UI 组件画廊">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M16.9 6.2A7.5 7.5 0 1 0 19.5 12c0-1.45-.41-2.8-1.12-3.95l-2.18 1.55"
            stroke="currentColor" strokeWidth={2.35} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="gallery-desktop-header-title">OLE UI</span>
        <span className="gallery-desktop-header-divider" aria-hidden="true" />
        <span className="gallery-desktop-header-subtitle">Gallery</span>
      </a>
      <span className="gallery-desktop-header-version" title={`@ole/ui@${uiVersion}${sha ? ` · ${sha}` : ""}`}>
        <span aria-hidden="true" />{uiVersion}
      </span>
    </div>
    <div className="gallery-desktop-header-actions">
      <GalleryCommandButton buttonRef={searchRef} focusReturned={searchFocusReturned} onBlur={onSearchBlur} onClick={onOpenSearch} />
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogTrigger ref={helpTrigger} aria-label="工作台快捷键" aria-keyshortcuts="?" title="工作台快捷键 (?)"
          render={<Button size="icon-sm" variant="ghost" className="gallery-desktop-header-icon" />}>
          <CircleHelp aria-hidden="true" />
        </DialogTrigger>
        <DialogPopup className="gallery-shortcuts-popup" data-visual-scope="chrome" bottomStickOnMobile={false}
          closeProps={{ "aria-label": "关闭快捷键说明" }} finalFocus={helpTrigger}>
          <DialogTitle className="gallery-shortcuts-title">工作台快捷键</DialogTitle>
          <dl className="gallery-shortcuts-list">
            <div><dt>全局搜索</dt><dd><Kbd>{gallerySearchChord}</Kbd> 或 <Kbd>/</Kbd></dd></div>
            {Object.entries(quickSamples).map(([key, id]) => {
              const entry = entryForCanonicalId(id);
              return entry && <div key={key}><dt>{entry.example.label}</dt><dd><Kbd>{key}</Kbd></dd></div>;
            })}
            <div><dt>打开快捷键说明</dt><dd><Kbd>?</Kbd></dd></div>
          </dl>
        </DialogPopup>
      </Dialog>
      <Button size="icon-sm" variant="ghost" className="gallery-desktop-header-icon"
        aria-label={nextTheme === "dark" ? "切换深色主题" : "切换浅色主题"}
        title={nextTheme === "dark" ? "切换深色主题" : "切换浅色主题"}
        onClick={() => onThemeChange(nextTheme)}><ThemeIcon aria-hidden="true" /></Button>
    </div>
  </header>;
}
