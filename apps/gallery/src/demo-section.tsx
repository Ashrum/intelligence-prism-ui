import type { ReactNode } from "react";

export function DemoSection({ id, title, lang, children }: { id: string; title: string; lang?: string; children: ReactNode }) {
  return (
    <section id={id} className="demo-section" aria-labelledby={`${id}-title`} lang={lang}>
      <h2 id={`${id}-title`} className="text-block-title">{title}</h2>
      {children}
    </section>
  );
}
