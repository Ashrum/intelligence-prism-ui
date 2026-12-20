import { Button } from "@ole/ui";
import { Questionnaire, type QuestionnaireAnswers, type QuestionnaireItem, type QuestionnaireValue } from "@ole/ui/ai";
import { useRef, useState } from "react";

const questions: QuestionnaireItem[] = [
  { name: "aim", title: "这节课重点讲什么？", description: "选一个方向，或写下自己的想法。", required: true,
    choices: [
      { value: "unit", label: "理解通分", description: "用等长纸带解释为什么要统一分数单位。" },
      { value: "mistake", label: "辨析错例", description: "讨论分子、分母分别相加错在哪里。" },
      { value: "transfer", label: "迁移练习", description: "换一组分数，让学生独立选取公分母。" },
    ], input: { label: "其他方向", placeholder: "输入这节课的重点" } },
  { name: "materials", title: "还需要哪些材料？", multiple: true, description: "可以多选，也可以跳过。",
    choices: [{ value: "paper", label: "纸带示意图" }, { value: "board", label: "板书提纲" }, { value: "homework", label: "课后练习" }] },
  { name: "duration", title: "还有什么要求？", input: { label: "补充说明", placeholder: "例如，讲解控制在十分钟内" } },
];

function initial(state: string): QuestionnaireValue {
  if (state === "text") return { item: "duration", answers: { aim: { choices: ["unit"] }, materials: { skipped: true } } };
  if (state === "multiple") return { item: "materials", answers: { aim: { choices: ["unit"] } } };
  return { item: "aim", answers: {} };
}

function summary(answers: QuestionnaireAnswers) {
  return questions.map(question => {
    const answer = answers[question.name];
    if (!answer || answer.skipped) return "已跳过";
    return [...answer.choices.map(id => question.choices?.find(c => c.value === id)?.label), answer.text].filter(Boolean).join("、");
  });
}

export default function QuestionnaireSpecimen({ state }: { state: string }) {
  const restart = useRef<HTMLButtonElement>(null);
  const single = state === "single";
  const [value, setValue] = useState(() => initial(state));
  const [result, setResult] = useState<string[] | "new">();
  return <section data-stage-specimen="" className="mx-auto grid w-full max-w-md min-w-0 gap-4 px-2 py-6 text-foreground">
    {result ? <>
      <h3 role="status" className="font-medium">{result === "new" ? "已取消" : "已确认讲评要求"}</h3>
      {result !== "new" && <dl className="grid gap-3 text-sm">
        {result.map((answer, index) => <div key={questions[index]!.name}>
          <dt className="text-muted-foreground">{questions[index]!.title}</dt>
          <dd className="wrap-anywhere">{answer}</dd>
        </div>)}
      </dl>}
      <Button ref={restart} type="button" size="sm" variant="outline" className="justify-self-start"
        onClick={() => { setValue(initial(state)); setResult(undefined); }}>重新填写</Button>
    </> : <Questionnaire autoFocus scopeKey={state} restoreFocus={() => restart.current} items={single ? [questions[0]!] : questions} value={value} onChange={setValue}
      onCancel={() => { setValue(initial(state)); setResult("new"); }}
      onConfirm={answers => setResult(summary(answers).slice(0, single ? 1 : questions.length))} />}
  </section>;
}
