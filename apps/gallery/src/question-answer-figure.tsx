import { Button, Dialog, DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle, DialogTrigger } from "@ole/ui";
import { ZoomIn } from "lucide-react";
import { useRef } from "react";
import horizontalForces from "./fixtures/question-answer-horizontal-forces.png";
import quadraticCoefficient from "./fixtures/question-answer-quadratic-coefficient.png";
import "./question-answer-figure.css";

export type QuestionAnswerFigureAsset = {
  src: string;
  title: string;
  alt: string;
  width: number;
  height: number;
};

// Drawn for the Gallery from the corresponding Workbench question and answer text.
export const quadraticCoefficientAnswerFigure: QuestionAnswerFigureAsset = {
  src: quadraticCoefficient,
  title: "方程系数标注",
  alt: "在方程 3x²−5x+2=0 中，3x² 对应二次项系数 a=3，−5x 对应一次项系数 b=−5，+2 对应常数项 c=2。",
  width: 1080,
  height: 432,
};

export const horizontalForcesAnswerFigure: QuestionAnswerFigureAsset = {
  src: horizontalForces,
  title: "水平受力示意图",
  alt: "只画出 2 kg 物体的水平受力：8 N 拉力向右，2 N 摩擦力向左。右箭头长度为左箭头的四倍，水平合力 6 N 向右。",
  width: 1080,
  height: 456,
};

export function QuestionAnswerFigure({ figure }: { figure: QuestionAnswerFigureAsset }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const image = { src: figure.src, alt: figure.alt, width: figure.width, height: figure.height };

  return (
    <figure className="min-w-0">
      <Dialog>
        <DialogTrigger
          ref={trigger}
          render={<Button size="sm" variant="outline" className="question-answer-figure__preview inline-grid justify-items-stretch gap-0 overflow-hidden p-0 text-start" />}
          aria-label={`放大${figure.title}`}
          aria-description={figure.alt}
        >
          <span className="grid min-w-0 place-items-center bg-card" data-ole-context="paperForcedLight">
            <img {...image} className="question-answer-figure__thumbnail" />
          </span>
          <span className="flex min-w-0 items-center justify-between gap-2 border-t border-border px-2.5 py-1.5">
            <span className="min-w-0 whitespace-normal">教学配图 · {figure.title}</span>
            <ZoomIn className="size-4" aria-hidden="true" />
          </span>
        </DialogTrigger>
        <DialogPopup
          className="max-w-3xl"
          bottomStickOnMobile={false}
          closeProps={{ ref: close, "aria-label": "关闭答案图" }}
          initialFocus={close}
          finalFocus={trigger}
        >
          <DialogHeader className="shrink-0 pe-14">
            <DialogTitle>{figure.title}</DialogTitle>
            <DialogDescription>题目来自工作台题库，配图由画廊依据原题与参考答案绘制。</DialogDescription>
          </DialogHeader>
          <DialogPanel scrollFade={false}>
            <div className="grid min-w-0 place-items-center rounded-lg border border-border bg-muted p-2 sm:p-3">
              <span className="max-w-full bg-card" data-ole-context="paperForcedLight">
                <img {...image} className="question-answer-figure__full-image" />
              </span>
            </div>
          </DialogPanel>
        </DialogPopup>
      </Dialog>
    </figure>
  );
}
