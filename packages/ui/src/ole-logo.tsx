import type { CSSProperties } from "react";
import { brandLogo, monoLogo } from "./ole-logo-assets.js";

export interface OleLogoProps {
  size?: number;
  tone?: "brand" | "mono";
  className?: string;
  "aria-hidden"?: boolean;
  "aria-label"?: string;
}

const monoMask = `url("${monoLogo}") center / contain no-repeat`;
const brandBackground = `url("${brandLogo}") center / contain no-repeat`;

export function OleLogo({
  size,
  tone = "brand",
  className,
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
}: OleLogoProps) {
  const hidden = ariaHidden ?? !ariaLabel;
  const dimension = size ?? "1em";
  const style: CSSProperties = {
    display: "inline-block",
    flexShrink: 0,
    verticalAlign: "middle",
    width: dimension,
    height: dimension,
    ...(tone === "mono"
      ? { backgroundColor: "currentColor", mask: monoMask, WebkitMask: monoMask }
      : { background: brandBackground }),
  };

  return (
    <span
      data-slot="ole-logo"
      data-tone={tone}
      className={className}
      role={hidden ? undefined : "img"}
      aria-hidden={hidden}
      aria-label={hidden ? undefined : ariaLabel || "OLE"}
      style={style}
    />
  );
}
