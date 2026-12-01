import { Button } from "@ole/ui";
import { Link2 } from "lucide-react";
import type { ReactNode } from "react";

export function DemoSection({ id, title, lang = "en", children }: { id: string; title: string; lang?: string; children: ReactNode }) {
  return (
    <section id={id} className="demo-section" aria-labelledby={`${id}-title`} lang={lang} tabIndex={-1}>
      <header className="demo-heading">
        <h2 id={`${id}-title`} className="text-block-title">{title}</h2>
        <Button variant="ghost" size="icon-xs" aria-label={`链接到 ${title}`} title={`链接到 ${title}`}
          render={<a href={`#${id}`} lang="zh" />}><Link2 aria-hidden="true" /></Button>
      </header>
      <div className="demo-canvas">{children}</div>
    </section>
  );
}
