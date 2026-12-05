type ExamQuestion = { prompt: string; choices?: string[]; workLines?: number };
type ExamPage = { title: string; instructions: string; questions: ExamQuestion[] };

export const examTitle = "九年级数学单元测验";
export const examPaperWidth = 640;
export const examPaperHeight = examPaperWidth * Math.SQRT2;

export const examPages: [ExamPage, ...ExamPage[]] = [
  {
    title: "一、选择题",
    instructions: "本大题共 4 小题，每小题 3 分，共 12 分。每题只有一个正确选项。",
    questions: [
      { prompt: "下列各点中，位于第二象限的是（　　）。", choices: ["A. (2, 3)", "B. (−2, 3)", "C. (−2, −3)", "D. (2, −3)"] },
      { prompt: "一个不透明袋内装有 3 个红球和 2 个白球。随机取出一个球，取到白球的概率为（　　）。", choices: ["A. 1／5", "B. 2／5", "C. 3／5", "D. 1／2"] },
      { prompt: "若一次函数 y = 2x − 3 的自变量从 1 增加到 4，函数值增加（　　）。", choices: ["A. 3", "B. 5", "C. 6", "D. 8"] },
      { prompt: "一个直角三角形的两条直角边长分别为 6 和 8，则斜边长为（　　）。", choices: ["A. 9", "B. 10", "C. 12", "D. 14"] },
    ],
  },
  {
    title: "二、填空题",
    instructions: "本大题共 4 小题，每小题 4 分，共 16 分。把答案写在横线上。",
    questions: [
      { prompt: "若三个连续整数的和为 42，则这三个整数中最小的是 ______。" },
      { prompt: "某等腰三角形的顶角为 40°，则它的一个底角为 ______。" },
      { prompt: "直线 y = −x + 5 与 x 轴的交点坐标为 ______。" },
      { prompt: "一组数据 7、9、11、13、15 的平均数为 ______。" },
    ],
  },
  {
    title: "三、解答题",
    instructions: "本大题共 2 小题，每小题 11 分，共 22 分。请写出必要的计算或推理过程。",
    questions: [
      { prompt: "一间长方形教室的周长为 28 米，长比宽多 2 米。求教室的面积，写出求解过程。", workLines: 4 },
      { prompt: "甲、乙两组各投篮 20 次，分别命中 12 次和 15 次。求两组的命中率，并比较结果。", workLines: 4 },
    ],
  },
];

export function ExamPaper({ page, scale, id, label, mode }: {
  page: number;
  scale: number;
  id?: string;
  label?: string;
  mode?: "manual" | "width" | "page";
}) {
  const { title, instructions, questions } = examPages[page] ?? examPages[0];
  const firstQuestion = 1 + examPages.slice(0, page).reduce((total, previous) => total + previous.questions.length, 0);

  return (
    <article id={id} aria-label={label ?? `第 ${page + 1} 页 · ${title}`} data-ole-context="paperForcedLight"
      data-group-page={page + 1} data-group-zoom={Math.round(scale * 100)}
      data-group-zoom-mode={mode && (mode === "manual" ? "manual" : "fit")} data-preview-fit={mode}
      className="flex shrink-0 flex-col border border-border bg-background px-[2.8em] py-[2em] text-foreground"
      style={{
        width: examPaperWidth * scale,
        minHeight: examPaperHeight * scale,
        fontSize: `calc(var(--ole-typography-scale-reading-body-font-size) * ${scale})`,
      }}>
      <header className="border-b border-border pb-[1em] text-center">
        <h4 className="text-[1.55em] leading-snug font-semibold">{examTitle}</h4>
        {page === 0 && (
          <div className="grid gap-[0.8em] pt-[0.85em] text-[0.875em] text-muted-foreground tabular-nums">
            <p>考试时间 45 分钟　满分 50 分</p>
            <p>姓名 __________　班级 __________</p>
          </div>
        )}
      </header>
      <div className="flex-1 pt-[1.4em]">
        <h5 className="text-[1.18em] leading-snug font-semibold">{title}</h5>
        <p className="mt-[0.65em] text-[0.875em] leading-relaxed text-muted-foreground">{instructions}</p>
        <ol start={firstQuestion} className="ms-[1.45em] list-decimal space-y-[1.45em] pt-[1.3em] leading-relaxed marker:tabular-nums">
          {questions.map(({ prompt, choices, workLines }) => (
            <li key={prompt} className="wrap-anywhere ps-[0.15em]">
              {prompt}
              {choices && (
                <ul className="mt-[0.45em] grid grid-cols-2 gap-x-[0.75em] gap-y-[0.25em] text-[0.925em] tabular-nums">
                  {choices.map((choice) => <li key={choice}>{choice}</li>)}
                </ul>
              )}
              {workLines && (
                <div aria-hidden="true">
                  {Array.from({ length: workLines }, (_, index) => (
                    <div key={index} className="h-[1.7em] border-b border-border" />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>
      <footer className="mt-[2em] border-t border-border pt-[0.65em] text-center text-[0.8em] text-muted-foreground tabular-nums">
        第 {page + 1} 页，共 {examPages.length} 页
      </footer>
    </article>
  );
}
