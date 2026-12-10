import { useLayoutEffect, useRef } from "react";
import { BasketTrigger, Button, DrawerChannelHost, DrawerChannelProvider, useBasketDrawer } from "@ole/ui";
import { bankReadingParts, type BankQuestion } from "./question-bank-examples";
import { bankTextRenderer } from "./question-bank-text";
import { QuestionParts } from "./question-parts";
import { QuestionStructureFigure } from "./question-structure-figure";

type BasketProps = { items: readonly BankQuestion[]; onRemove: (question: BankQuestion) => void };

export function sameQuestionVersion(left: BankQuestion, right: BankQuestion) {
  return left.id === right.id && left.version === right.version;
}

function BasketContents({ items, onRemove }: BasketProps) {
  const drawer = useBasketDrawer({ id: "question-bank-basket", title: "试题篮" });
  const trigger = useRef<HTMLButtonElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const focusAfterRemove = useRef(false);

  useLayoutEffect(() => {
    if (focusAfterRemove.current) {
      focusAfterRemove.current = false;
      summary.current?.focus();
    }
  }, [items]);

  return <>
    <BasketTrigger ref={trigger} data-has-items={items.length > 0 || undefined} count={items.length} label="试题篮" aria-expanded={drawer.open}
      onClick={() => drawer.onOpenChange(true)} />
    <DrawerChannelHost closeLabel="关闭试题篮" returnFocus={() => trigger.current} renderView={() =>
      <div className="grid gap-3 px-4 py-3">
        <p ref={summary} tabIndex={-1} className="text-ui-body text-muted-foreground" role="status">
          {items.length ? `共 ${items.length} 题 · ${items.reduce((total, item) => total + item.points, 0)} 分` : "试题篮为空"}
        </p>
        {items.length > 0 && <ul aria-label="已选试题" className="grid divide-y divide-border">
          {items.map((item) => {
            const { prompt, passage } = bankReadingParts(item);
            const format = bankTextRenderer(item.subject);
            const language = item.subject === "英语" ? "en" : undefined;
            return <li key={`${item.id}@${item.version}`} className="grid min-w-0 gap-1.5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-ui-meta text-muted-foreground">
                <span>{item.subject} · {item.kind} · {item.points} 分</span>
                <Button variant="ghost" size="sm" aria-label={`移出试题篮：${item.title}`} onClick={() => {
                  focusAfterRemove.current = true;
                  onRemove(item);
                }}>移出</Button>
              </div>
              <p className="question-prompt wrap-anywhere" lang={language}>{format(prompt)}</p>
              {passage && <p className="question-reading wrap-anywhere border-s-2 border-border ps-2" lang={language}>{format(passage)}</p>}
              {item.diagram && <QuestionStructureFigure diagram={item.diagram} />}
              {item.parts && <div className="question-body"><QuestionParts parts={item.parts} display="stem" format={format} /></div>}
              <span className="wrap-anywhere font-mono text-ui-meta text-muted-foreground">{item.id} · {item.version}</span>
            </li>;
          })}
        </ul>}
      </div>
    } />
  </>;
}

export function QuestionBankBasket(props: BasketProps) {
  return <DrawerChannelProvider><BasketContents {...props} /></DrawerChannelProvider>;
}
