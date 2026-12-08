"use client";

import type { ComponentProps, ReactNode, Ref } from "react";
import { cn } from "../cn.js";
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "../coss/accordion.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../coss/collapsible.js";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "../coss/table.js";
import { CodeId, NumericText } from "../typography.js";

type Score = number | string;

export interface RubricScoreSummaryProps {
  title: string;
  headingId?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  suggestedScore?: Score | null;
  totalScore: Score | null;
  maxScore: Score;
  suggestedLabel?: string;
  totalLabel?: string;
  unit?: string;
  suggestionBadge?: { label: string; variant?: BadgeProps["variant"] };
  notice?: ReactNode;
  changesLabel?: string;
  changes?: readonly { id: string; label: string; before: Score; after: Score }[];
  value?: ComponentProps<typeof Accordion>["value"];
  defaultValue?: ComponentProps<typeof Accordion>["defaultValue"];
  onValueChange?: ComponentProps<typeof Accordion>["onValueChange"];
  children: ReactNode;
}

export function RubricScoreSummary({
  title, headingId, headingRef, suggestedScore, totalScore, maxScore,
  suggestedLabel = "建议总分", totalLabel = "总分", unit = "分", suggestionBadge,
  notice, changesLabel = "影响总分的评分点", changes = [], value, defaultValue, onValueChange, children,
}: RubricScoreSummaryProps) {
  return (
    <div data-slot="rubric-score-summary" className="grid min-w-0 gap-3">
      <h2 id={headingId} ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="text-ui-title">{title}</h2>
      <div aria-live="polite" aria-atomic="true"
        className="grid gap-2 rounded-md border border-border bg-(--ole-surface-layer-2) p-3">
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2">
          {suggestedScore != null && <div className="min-w-0">
            <dt className="flex flex-wrap items-center gap-x-1.5 text-ui-meta text-(--ole-text-secondary)">
              {suggestedLabel}
              {suggestionBadge && <Badge size="sm" variant={suggestionBadge.variant}>{suggestionBadge.label}</Badge>}
            </dt>
            <dd className="text-ui-title">
              <NumericText>{suggestedScore}</NumericText>{" "}
              <NumericText tone="muted" className="text-ui-meta font-normal">/ {maxScore} {unit}</NumericText>
            </dd>
          </div>}
          <div className="min-w-0">
            <dt className="text-ui-meta text-(--ole-text-secondary)">{totalLabel}</dt>
            <dd className="text-ui-title">
              <NumericText>{totalScore ?? "—"}</NumericText>{" "}
              <NumericText tone="muted" className="text-ui-meta font-normal">/ {maxScore} {unit}</NumericText>
            </dd>
          </div>
        </dl>
        {notice ?? (changes.length > 0 && <ul aria-label={changesLabel}>
          {changes.map(({ id, label, before, after }) => (
            <li key={id}>{label} <NumericText className="font-semibold">{before} → {after} {unit}</NumericText></li>
          ))}
        </ul>)}
      </div>
      <Accordion value={value} defaultValue={defaultValue} onValueChange={onValueChange}>{children}</Accordion>
    </div>
  );
}

export interface RubricPointItemProps {
  value: string;
  label: string;
  score: Score | null;
  suggestedScore?: Score | null;
  maxScore: Score;
  unit?: string;
  suggestedLabel?: string;
  basisLabel?: string;
  basis: ReactNode;
  scoreEditor?: ReactNode;
}

export function RubricPointItem({
  value, label, score, suggestedScore, maxScore, unit = "分",
  suggestedLabel = "建议分", basisLabel = "评分依据", basis, scoreEditor,
}: RubricPointItemProps) {
  return (
    <AccordionItem value={value} data-rubric-point={value} className="border-border">
      <AccordionTrigger type="button" className="min-w-0 py-2.5">
        <span className="flex min-w-0 flex-auto flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="wrap-anywhere">{label}</span>
          <NumericText>{score ?? "—"} / {maxScore} {unit}</NumericText>
        </span>
      </AccordionTrigger>
      <AccordionPanel className="grid min-w-0 justify-items-start gap-2 wrap-anywhere">
        <div><strong className="text-foreground">{basisLabel}</strong> {basis}</div>
        {suggestedScore != null && (
          <p>{suggestedLabel} <NumericText tone="muted">{suggestedScore} / {maxScore} {unit}</NumericText></p>
        )}
        {scoreEditor}
      </AccordionPanel>
    </AccordionItem>
  );
}

const factToneClasses = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  positive: "text-(--ole-feedback-success-text)",
  warning: "text-(--ole-feedback-warning-text)",
  danger: "text-(--ole-feedback-danger-text)",
};

export type GradingProcessFact = { label: string; tone?: keyof typeof factToneClasses } & (
  | { kind?: "text"; value: string }
  | { kind: "code"; value: string }
  | { kind: "number"; value: Score; unit?: string }
);

export interface GradingProcessStep {
  id: string;
  time: { label: string; dateTime?: string };
  stage: string;
  version?: string;
  facts?: readonly GradingProcessFact[];
  supplement?: ReactNode;
  detail?: ReactNode;
  detailLabel?: string;
}

export interface GradingProcessStepsTableProps {
  label: string;
  steps: readonly GradingProcessStep[];
  timeLabel?: string;
  stageLabel?: string;
  factsLabel?: string;
  versionLabel?: string;
  emptyLabel?: string;
  className?: string;
}

function ProcessFactValue({ fact }: { fact: GradingProcessFact }) {
  const className = fact.tone && factToneClasses[fact.tone];
  switch (fact.kind) {
    case "code": return <CodeId variant="plain" size="xs" className={className}>{fact.value}</CodeId>;
    case "number": return <NumericText unit={fact.unit} className={className}>{fact.value}</NumericText>;
    default: return className ? <span className={className}>{fact.value}</span> : fact.value;
  }
}

export function GradingProcessStepsTable({
  label, steps, timeLabel = "时间", stageLabel = "阶段", factsLabel = "记录", versionLabel = "版本",
  emptyLabel = "暂无记录", className,
}: GradingProcessStepsTableProps) {
  const cell = "align-top whitespace-normal wrap-anywhere px-2 py-2 leading-normal";
  return (
    <Table data-slot="grading-process-steps-table" className={cn("text-ui-meta", className)}>
      <TableCaption className="sr-only">{label}</TableCaption>
      <TableHeader className="border-border bg-muted">
        <TableRow className="border-border hover:bg-muted">
          <TableHead scope="col" className="h-8 px-2">{timeLabel}</TableHead>
          <TableHead scope="col" className="h-8 px-2">{stageLabel}</TableHead>
          <TableHead scope="col" className="h-8 px-2">{factsLabel}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {steps.map(({ id, time, stage, version, facts, supplement, detail, detailLabel = "查看详情" }) => (
          <TableRow key={id} data-process-step={id} className="border-border">
            <TableCell className={cell}>
              <time dateTime={time.dateTime}>
                <NumericText tone="muted" className="whitespace-normal">{time.label}</NumericText>
              </time>
            </TableCell>
            <th scope="row" className={cn("text-start font-medium", cell)}>{stage}</th>
            <TableCell className={cell}>
              {(version !== undefined || !!facts?.length) && <dl className="grid min-w-0 gap-1">
                {version !== undefined && <div className="flex flex-wrap items-baseline gap-x-1.5">
                  <dt className="text-muted-foreground">{versionLabel}</dt>
                  <dd><CodeId variant="plain" size="xs">{version}</CodeId></dd>
                </div>}
                {facts?.map((fact) => (
                  <div key={fact.label} className="flex flex-wrap items-baseline gap-x-1.5">
                    <dt className="text-muted-foreground">{fact.label}</dt>
                    <dd className="min-w-0"><ProcessFactValue fact={fact} /></dd>
                  </div>
                ))}
              </dl>}
              {supplement != null && <div data-slot="grading-process-supplement" className="mt-1">{supplement}</div>}
              {detail != null && <Collapsible>
                <CollapsibleTrigger render={<Button type="button" size="sm" variant="link" className="px-0 text-ui-meta" />}>
                  {detailLabel}
                </CollapsibleTrigger>
                <CollapsiblePanel>{detail}</CollapsiblePanel>
              </Collapsible>}
            </TableCell>
          </TableRow>
        ))}
        {!steps.length && <TableRow>
          <TableCell colSpan={3} className="py-3 text-center text-muted-foreground">{emptyLabel}</TableCell>
        </TableRow>}
      </TableBody>
    </Table>
  );
}
