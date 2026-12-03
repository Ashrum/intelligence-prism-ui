import type { ReactNode } from "react";
import { ShowcaseFrame } from "./showcase-frame";

export function DemoSection({ id, title, lang = "en", children }: { id: string; title: string; lang?: string; children: ReactNode }) {
  return <ShowcaseFrame id={id} title={title} lang={lang} resettable>{children}</ShowcaseFrame>;
}
