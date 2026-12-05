import { Tree, type TreeNode } from "@ole/ui";
import { useId, useState } from "react";
import { ChapterTreeStage } from "./chapter-tree-demo";
import "./course-tree-specimen.css";

type CourseTreeNode = Omit<TreeNode, "children"> & {
  kind: "课程" | "章节" | "知识点";
  summary: string;
  children?: readonly CourseTreeNode[];
};

const course = {
  id: "math-8",
  label: "八年级数学",
  kind: "课程",
  summary: "从一次函数入手，用图像描述数量关系，再用三角形的性质学习几何推理。",
  children: [
    {
      id: "linear-functions",
      label: "一次函数",
      kind: "章节",
      summary: "从列表、图像和解析式三个角度认识一次函数，比较它们各自能呈现的信息。",
      children: [
        {
          id: "linear-definition",
          label: "认识一次函数",
          kind: "知识点",
          summary: "从起步价和每千米收费写出车费公式，找出随路程变化的部分与固定费用。",
        },
        {
          id: "linear-graph",
          label: "一次函数的图像",
          kind: "知识点",
          summary: "选取两个自变量的值，计算对应坐标并画出直线，观察斜率如何影响图像的升降。",
        },
      ],
    },
    {
      id: "triangles",
      label: "三角形",
      kind: "章节",
      summary: "用平行线解释三角形的内角和，再根据边与角的条件判断两个三角形是否全等。",
      children: [
        {
          id: "triangle-angle-sum",
          label: "三角形的内角和",
          kind: "知识点",
          summary: "过一个顶点作对边的平行线，利用内错角把三个内角拼成一个平角。",
        },
        {
          id: "triangle-congruence",
          label: "三角形全等的判定",
          kind: "知识点",
          summary: "比较两边及其夹角，判断两个三角形是否全等，并说清对应的边和角。",
        },
      ],
    },
  ],
} as const satisfies CourseTreeNode;

const courseNodes: readonly TreeNode[] = [course];
const branches = [course.id, ...course.children.map(({ id }) => id)];
const directoryEntries = [course, ...course.children.flatMap<CourseTreeNode>((chapter) => [chapter, ...chapter.children])];

export default function CourseTreeSpecimen({ state }: { state: string }) {
  if (state === "textbook") {
    return (
      <section aria-label="章节树导航" data-stage-specimen="" data-course-tree-specimen="textbook"
        className="mx-auto grid w-full min-w-0 max-w-md gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground">
        <ChapterTreeStage />
      </section>
    );
  }

  return <CourseDirectory />;
}

function CourseDirectory() {
  const headingId = useId();
  const [selectedId, setSelectedId] = useState<string>("linear-graph");
  const [expandedIds, setExpandedIds] = useState<string[]>(branches);
  const selected = directoryEntries.find(({ id }) => id === selectedId) ?? course;

  return (
    <section aria-label="课程知识点目录" data-stage-specimen="" data-course-tree-specimen="course"
      className="course-tree-specimen mx-auto w-full min-w-0 max-w-2xl rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
      <div className="course-tree-layout">
        <div className="course-tree-directory min-w-0 p-4">
          <Tree label="课程与知识点" dataKey={course.id} nodes={courseNodes}
            value={selectedId} onValueChange={setSelectedId} expandedIds={expandedIds} onExpandedChange={setExpandedIds} />
        </div>
        <section aria-labelledby={headingId} aria-live="polite" aria-atomic="true" data-course-tree-details=""
          className="course-tree-details grid min-w-0 content-start gap-2 p-4">
          <p className="text-ui-meta text-muted-foreground">{selected.kind}</p>
          <h3 id={headingId} className="min-w-0 wrap-anywhere text-ui-title font-semibold">{selected.label}</h3>
          <p className="min-w-0 wrap-anywhere text-ui-body text-muted-foreground">{selected.summary}</p>
        </section>
      </div>
    </section>
  );
}
