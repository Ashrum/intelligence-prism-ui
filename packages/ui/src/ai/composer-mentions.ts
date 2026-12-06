import { useEffect, useState } from "react";
import type { ComposerQuery } from "./coss/composer.js";
import type { ComposerReference } from "./draft.js";

export type ComposerMentionSources = (
  query: string,
  options: { signal: AbortSignal },
) => readonly ComposerReference[] | Promise<readonly ComposerReference[]>;

interface MentionResult {
  address: string;
  key: string;
  attempt: number;
  source: ComposerMentionSources;
  status: "ready" | "error";
  references: readonly ComposerReference[];
}

export function useComposerMentions(address: string, source: ComposerMentionSources | undefined) {
  const [selection, setSelection] = useState<{ address: string; query: ComposerQuery } | null>(null);
  const [result, setResult] = useState<MentionResult>();
  const [attempt, setAttempt] = useState(0);
  const query = selection?.address === address ? selection.query : undefined;
  const key = query?.key;
  const text = query?.text;

  useEffect(() => {
    if (!source || key === undefined || text === undefined) return;
    const controller = new AbortController();
    function finish(status: MentionResult["status"], references: readonly ComposerReference[] = []) {
      if (!controller.signal.aborted && source) {
        setResult({ address, key: key!, attempt, source, status, references });
      }
    }
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return source(text, { signal: controller.signal });
    }).then(
      (references) => finish("ready", references),
      () => finish("error"),
    );
    return () => controller.abort();
  }, [address, attempt, key, source, text]);

  const matching = result?.key === key && result?.address === address &&
    result?.attempt === attempt && result.source === source ? result : undefined;
  return {
    query,
    result: matching,
    setQuery: (next: ComposerQuery | null) => setSelection(next?.character === "@" ? { address, query: next } : null),
    retry: () => setAttempt((previous) => previous + 1),
  };
}
