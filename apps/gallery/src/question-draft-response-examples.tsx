export const draftResponseKinds = {
  matching: "连线题",
  drawing: "作图题",
  writing: "写作题",
} as const;

// The Workbench author workspace supports these response nodes through its structure editor.
// The prompts and marking examples are original Gallery drafts for that preview flow.
const source = "画廊原创演示草稿";

export const draftResponseQuestions = {
  matching: {
    kind: "matching",
    subject: "地理",
    points: 6,
    source,
    stem: "为每项地图阅读任务选择最合适的一张地图，每项只连一条线。",
    tasks: [
      { id: "1", text: "判断家乡不同地区的海拔高低。", mapId: "B" },
      { id: "2", text: "规划从火车站去博物馆的公交路线。", mapId: "C" },
      { id: "3", text: "找出与本省相邻的省级行政区。", mapId: "A" },
    ],
    maps: [
      { id: "A", text: "中国行政区划图" },
      { id: "B", text: "家乡等高线地形图" },
      { id: "C", text: "城市公交线路图" },
    ],
    pairPoints: 2,
  },
  drawing: {
    kind: "drawing",
    subject: "数学",
    points: 6,
    source,
    stem: "在数轴上标出 A（−3）和 B（1），再标出线段 AB 的中点 M。",
    marks: [
      { id: "A", position: -3, points: 2 },
      { id: "B", position: 1, points: 2 },
      { id: "M", position: -1, points: 2 },
    ],
    explanation: "A 到 B 相距 4 个单位，M 在 A 右侧 2 个单位处，所以 M 对应 −1。",
  },
  writing: {
    kind: "writing",
    subject: "语文",
    points: 12,
    source,
    stem: "以《课间的十分钟》为题，选取校园里一个你观察到的场景写一篇短文。写出至少两处具体细节，并说明它们让你注意到了什么。",
    minWords: 200,
    maxWords: 300,
    rubric: [
      { label: "充分", range: "10–12", description: "聚焦一个课间场景，两处以上细节具体，观察所得与细节呼应，叙述清楚。" },
      { label: "基本达成", range: "7–9", description: "场景明确，有可辨认的细节和观察所得，但部分细节笼统或与结尾联系较弱。" },
      { label: "部分达成", range: "4–6", description: "能交代课间场景，但主要罗列事件，缺少能支撑观察所得的具体细节。" },
      { label: "起步", range: "0–3", description: "偏离题意、内容不足以辨认观察场景，或未作答。" },
    ],
  },
} as const;

export type DraftResponseQuestion = (typeof draftResponseQuestions)[keyof typeof draftResponseQuestions];

function numberLabel(value: number) {
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

function NumberLine({ marks = [] }: { marks?: readonly { id: string; position: number }[] }) {
  const ticks = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const x = (value: number) => 180 + value * 36;

  return (
    <svg role="img" aria-label={marks.length
      ? `参考数轴图，${marks.map(({ id, position }) => `${id} 在 ${numberLabel(position)}`).join("，")}`
      : "答题数轴，标出 −4 至 4 的整数刻度"}
      viewBox="0 0 360 86" className="w-full max-w-md rounded-md border border-border bg-card text-foreground">
      <path d="M14 49H344l-7-4m7 4-7 4" fill="none" stroke="currentColor" />
      {ticks.map((value) => (
        <g key={value}>
          <path d={`M${x(value)} 44v10`} stroke="currentColor" />
          <text x={x(value)} y="72" textAnchor="middle" className="fill-current font-mono text-[11px]">{numberLabel(value)}</text>
        </g>
      ))}
      <g className="fill-current text-[color:var(--ole-accent-blue-subtle-fg)]">
        {marks.map(({ id, position }) => (
          <g key={id}>
            <circle cx={x(position)} cy="49" r="4" />
            <text x={x(position)} y="34" textAnchor="middle" className="font-mono text-[12px] font-semibold">{id}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

function WritingGrid() {
  const cells = Array.from({ length: 9 }, (_, index) => index + 1);

  return (
    <svg role="img" aria-label="作文格（答题区节选）" viewBox="0 0 320 128"
      className="w-full max-w-md rounded-md border border-border bg-card text-border">
      <g stroke="currentColor">
        {cells.map((index) => <line key={index} x1={index * 32} x2={index * 32} y1="0" y2="128" />)}
        {[32, 64, 96].map((row) => <line key={row} x1="0" x2="320" y1={row} y2={row} />)}
      </g>
    </svg>
  );
}

function MatchingLists({ question }: { question: (typeof draftResponseQuestions)["matching"] }) {
  return (
    <div role="group" aria-label="连线题两栏" className="grid min-w-0 grid-cols-2 gap-3 rounded-lg bg-muted p-3 sm:gap-6 sm:p-4">
      {[
        { label: "阅读任务", items: question.tasks },
        { label: "地图", items: question.maps },
      ].map(({ label, items }) => (
        <section key={label} className="min-w-0 space-y-2">
          <h4 className="text-ui-action font-semibold">{label}</h4>
          <ol role="list" aria-label={label} className="grid gap-2 text-read-body">
            {items.map(({ id, text }) => (
              <li key={id} className="flex min-w-0 gap-1.5 sm:gap-2">
                <span className="shrink-0 font-mono text-muted-foreground">{id}.</span>
                <span className="min-w-0 wrap-anywhere">{text}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export function DraftResponsePreview({ question, showSolution }: { question: DraftResponseQuestion; showSolution: boolean }) {
  return (
    <div className="grid min-w-0 gap-4">
      <p className="question-prompt wrap-anywhere">{question.stem}</p>
      {question.kind === "matching" && <MatchingLists question={question} />}
      {question.kind === "drawing" && <NumberLine />}
      {question.kind === "writing" && (
        <div className="space-y-2">
          <p className="text-ui-meta text-muted-foreground tabular-nums">字数 {question.minWords}–{question.maxWords} 字</p>
          <WritingGrid />
        </div>
      )}
      {showSolution && (
        <section data-question-create-answer="" className="grid min-w-0 gap-3 rounded-lg bg-success px-4 py-3 text-success-foreground">
          <h4 className="text-ui-action font-semibold">
            {question.kind === "writing" ? "评分量规" : "参考答案"}
          </h4>
          {question.kind === "matching" && (
            <p className="question-answer-value tabular-nums">
              {question.tasks.map(({ id, mapId }) => `${id}—${mapId}`).join("、")}（每组 {question.pairPoints} 分）
            </p>
          )}
          {question.kind === "drawing" && (
            <>
              <NumberLine marks={question.marks} />
              <p className="question-explanation">{question.explanation}</p>
              <p className="text-ui-meta tabular-nums">
                {question.marks.map(({ id, points }) => `${id} 点 ${points} 分`).join("，")}。
              </p>
            </>
          )}
          {question.kind === "writing" && (
            <dl className="grid min-w-0 gap-2.5">
              {question.rubric.map(({ label, range, description }) => (
                <div key={label} className="grid gap-0.5">
                  <dt className="text-ui-meta font-semibold tabular-nums">{label} · {range} 分</dt>
                  <dd className="text-read-body wrap-anywhere">{description}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      )}
    </div>
  );
}
