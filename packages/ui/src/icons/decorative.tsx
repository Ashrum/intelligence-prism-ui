import type * as React from "react";
import type { LucideIcon, LucideProps } from "lucide-react";

/** Decorative icons. Name their meaning on the surrounding control or text. */
export type IconProps = Omit<LucideProps, "absoluteStrokeWidth" | "color" | "stroke" | "strokeWidth" | "aria-hidden" | "role">;

export type IconComponent = (props: IconProps) => React.JSX.Element;

export function decorative(Icon: LucideIcon): IconComponent {
  return function DecorativeIcon(props: IconProps) {
    return <Icon {...props} color="currentColor" stroke="currentColor" strokeWidth={1.75} absoluteStrokeWidth={false} aria-hidden="true" focusable="false" />;
  };
}
