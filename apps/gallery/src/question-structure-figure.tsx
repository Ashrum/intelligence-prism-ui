import "./question-structure-figure.css";

export type QuestionStructureDiagram = "organic-pair" | "ethene";

type AtomLabel = {
  x: number;
  y: number;
  symbol: string;
  subscript?: number;
};

type StructureDrawing = {
  caption?: string;
  description: string;
  bonds: string;
  atoms: readonly AtomLabel[];
};

const organicPair: readonly StructureDrawing[] = [
  {
    caption: "甲",
    description: "二维结构简式。左侧和上方各有一个 C H 下标 3，各与中间的 C H 以单键相连。中间的 C H 以单键连到右侧的 C，该 C 以双键连到上方的 O，以单键连到右侧的 O H。",
    bonds: "M52 76H76 M109 76H139 M161 76H187 M94 41V64 M147 40V64 M155 40V64",
    atoms: [
      { x: 30, y: 82, symbol: "CH", subscript: 3 },
      { x: 94, y: 82, symbol: "CH" },
      { x: 94, y: 33, symbol: "CH", subscript: 3 },
      { x: 151, y: 82, symbol: "C" },
      { x: 151, y: 33, symbol: "O" },
      { x: 204, y: 82, symbol: "OH" },
    ],
  },
  {
    caption: "乙",
    description: "二维结构简式。从左向右依次为 C H 下标 3、C、O、C H 下标 2、C H 下标 3，相邻基团以单键相连。第二个位置上的 C 与上方的 O 以双键相连。",
    bonds: "M45 76H61 M82 76H99 M120 76H138 M179 76H196 M68 40V64 M76 40V64",
    atoms: [
      { x: 25, y: 82, symbol: "CH", subscript: 3 },
      { x: 72, y: 82, symbol: "C" },
      { x: 72, y: 33, symbol: "O" },
      { x: 109, y: 82, symbol: "O" },
      { x: 158, y: 82, symbol: "CH", subscript: 2 },
      { x: 218, y: 82, symbol: "CH", subscript: 3 },
    ],
  },
];

const ethene: StructureDrawing = {
  description: "二维展开结构式。中间两个 C 以双键相连。每个 C 分别以单键连到同侧上方和下方各一个 H。",
  bonds: "M97 54H147 M97 62H147 M52 31L77 50 M52 86L77 67 M192 31L167 50 M192 86L167 67",
  atoms: [
    { x: 87, y: 64, symbol: "C" },
    { x: 157, y: 64, symbol: "C" },
    { x: 43, y: 29, symbol: "H" },
    { x: 43, y: 100, symbol: "H" },
    { x: 201, y: 29, symbol: "H" },
    { x: 201, y: 100, symbol: "H" },
  ],
};

function StructureFigure({ drawing }: { drawing: StructureDrawing }) {
  return (
    <figure className="question-structure-figure">
      <svg viewBox="0 0 244 112" width="244" height="112" role="img" aria-label={drawing.description}>
        <path d={drawing.bonds} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        <g fill="currentColor" textAnchor="middle" aria-hidden="true">
          {drawing.atoms.map(({ x, y, symbol, subscript }) => (
            <text key={`${x},${y}`} x={x} y={y}>
              {symbol}
              {subscript !== undefined && <tspan baselineShift="sub" fontSize="0.72em">{subscript}</tspan>}
            </text>
          ))}
        </g>
      </svg>
      {drawing.caption && <figcaption>{drawing.caption}</figcaption>}
    </figure>
  );
}

export function QuestionStructureFigure({ diagram }: { diagram: QuestionStructureDiagram }) {
  if (diagram === "ethene") return <StructureFigure drawing={ethene} />;
  return (
    <div className="question-structure-pair">
      {organicPair.map(drawing => <StructureFigure key={drawing.caption} drawing={drawing} />)}
    </div>
  );
}
