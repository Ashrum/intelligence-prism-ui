import {
  Button, Card, CardDescription, CardHeader, CardPanel, CardTitle, Dialog, DialogDescription, DialogHeader,
  DialogPanel, DialogPopup, DialogTitle, DialogTrigger, ToggleGroup, ToggleGroupItem,
} from "@ole/ui";
import { ZoomIn } from "lucide-react";
import { useId, useRef, useState } from "react";
import { answerReviewSamples, type AnswerReviewResponse, type AnswerReviewSubject } from "./answer-review-samples";
import { renderChemistryText } from "./question-chemistry-text";
import "./answer-comparison-specimen.css";

type EvidenceSource = "scan" | "text";

const answerLabels = { wrong: "典型错答", full: "满分作答" } as const;

function AnswerCrop({ response, questionNumber, label }: {
  response: AnswerReviewResponse;
  questionNumber: number;
  label: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { x, y, width, height } = response.detail.region;

  return (
    <Dialog>
      <div className="answer-comparison-crop">
        <div className="answer-comparison-paper" data-ole-context="paperForcedLight">
          <img src={response.image} alt={`第 ${questionNumber} 题${label}的手写裁片`} />
        </div>
        <DialogTrigger ref={trigger} render={<Button variant="ghost" size="icon-xs" focusMode="inset" />}
          className="answer-comparison-zoom" aria-label={`放大${label}的局部笔迹`}
          style={{ insetInlineStart: `${x * 100}%`, insetBlockStart: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` }}>
          <span aria-hidden="true" className="answer-comparison-zoom-icon"><ZoomIn /></span>
        </DialogTrigger>
      </div>
      <DialogPopup className="max-w-3xl" data-visual-scope="component" closeProps={{ ref: close, "aria-label": "关闭笔迹放大" }}
        initialFocus={close} finalFocus={trigger}>
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>{label} · 局部笔迹</DialogTitle>
          <DialogDescription>{response.detail.label}</DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="answer-comparison-paper" data-ole-context="paperForcedLight">
            <img src={response.detail.image} alt={`${label}的局部手写笔迹`} />
          </div>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}

export default function AnswerComparisonSpecimen({ state }: { state: string }) {
  const id = useId();
  const [source, setSource] = useState<EvidenceSource>("scan");
  const subject: AnswerReviewSubject = state === "chemistry" ? "chemistry" : "math";
  const sample = answerReviewSamples[subject];
  const formatText = subject === "chemistry" ? renderChemistryText : String;

  return (
    <Card render={<section />} aria-labelledby={`${id}-question`} className="answer-comparison rounded-(--ole-radius-floating) border-border shadow-(--ole-shadow-tooltip)"
      data-stage-specimen="" data-visual-scope="component" data-answer-comparison={subject} data-answer-source={source}>
      <CardHeader className="min-w-0 gap-2 p-(--ole-panel-padding)">
        <CardTitle id={`${id}-question`} render={<h2 />} className="text-ui-title tabular-nums">
          第 {sample.number} 题 · {sample.title}
        </CardTitle>
        <CardDescription className="wrap-anywhere text-read-body text-card-foreground">{formatText(sample.prompt)}</CardDescription>
      </CardHeader>
      <CardPanel className="p-0">
        <div className="answer-comparison-sources">
          <span className="text-ui-meta text-muted-foreground">匿名样例</span>
          <ToggleGroup aria-label="作答来源" size="sm" variant="segmented" value={[source]} multiple={false}
            onValueChange={([next]) => { if (next === "scan" || next === "text") setSource(next); }}>
            <ToggleGroupItem value="scan" aria-controls={`${id}-answers`}>卷面裁片</ToggleGroupItem>
            <ToggleGroupItem value="text" aria-controls={`${id}-answers`}>识别文字</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div id={`${id}-answers`} className="answer-comparison-answers">
          {(["wrong", "full"] as const).map((kind) => {
            const label = answerLabels[kind];
            const response = sample[kind];
            return (
              <article key={`${subject}-${kind}`} aria-labelledby={`${id}-${kind}`} data-answer-kind={kind}>
                <h3 id={`${id}-${kind}`} className="text-ui-body font-semibold">{label}</h3>
                {source === "scan" ? <AnswerCrop response={response} questionNumber={sample.number} label={label} /> : (
                  <div className="answer-comparison-text wrap-anywhere text-read-body">
                    {response.lines.map((line, index) => <p key={index}>{formatText(line)}</p>)}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </CardPanel>
    </Card>
  );
}
