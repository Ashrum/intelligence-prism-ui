"use client";

import { useLayoutEffect, useRef } from "react";
import { Button } from "../../coss/button.js";

/** Controlled edit draft. Cancelling never overwrites the sent message. */
export function MessageEditor({ value, onChange, onCancel, onResend, label = "原消息" }: {
  value: string; onChange: (value: string) => void; onCancel: () => void; onResend: (value: string) => void; label?: string;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => {
    const node = input.current;
    if (!node || CSS.supports("field-sizing", "content")) return;
    const resize = () => { node.style.height = "auto"; node.style.height = node.scrollHeight + "px"; };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [value]);
  return <form data-slot="ai-message-editor"
    className="grid w-full min-w-0 max-w-lg gap-2 rounded-xl border border-border bg-card p-3 text-card-foreground has-[textarea:focus]:border-ring"
    onSubmit={event => { event.preventDefault(); if (value.trim()) onResend(value.trim()); }}>
    <textarea ref={input} aria-label={label} value={value} rows={2}
      className="field-sizing-content min-h-12 w-full resize-none bg-transparent text-sm leading-relaxed text-foreground outline-none"
      onChange={event => onChange(event.target.value)} />
    <div className="flex flex-wrap justify-end gap-2">
      <Button size="sm" variant="outline" onClick={onCancel}>取消</Button>
      <Button size="sm" type="submit" disabled={!value.trim()}>保存并重发</Button>
    </div>
  </form>;
}
