import { useState } from "react";
import { Button, QueryFilters, type QueryFilterField, type QueryFilterRule, type QueryFiltersValue } from "@ole/ui";

import { BatchAssignmentList } from "./batch-assignment-list";

const fields: readonly QueryFilterField[] = [
  { id: "subject", label: "学科", type: "select", options: [{ value: "math", label: "数学" }, { value: "science", label: "科学" }] },
  { id: "title", label: "作业名称", type: "text" },
  { id: "collected", label: "已交份数", type: "number" },
  { id: "due", label: "截止日期", type: "date" },
];
const assignments = [
  { id: "A01", title: "一次函数图像", subject: "math", collected: 28, due: "2026-12-01" },
  { id: "A02", title: "统计图的选择", subject: "math", collected: 24, due: "2026-12-04" },
  { id: "A03", title: "水的三态观察", subject: "science", collected: 16, due: "2026-12-02" },
  { id: "A04", title: "用图表记录气温", subject: "science", collected: 30, due: "2026-12-04" },
];

function matches(assignment: typeof assignments[number], rule: QueryFilterRule) {
  if (!Object.hasOwn(assignment, rule.field)) return false;
  const actual = assignment[rule.field as keyof typeof assignment];
  const expected = rule.value;
  switch (rule.operator) {
    case "contains": return typeof actual === "string" && typeof expected === "string" && actual.includes(expected);
    case "eq": return actual === expected;
    case "neq": return actual !== expected;
    case "gte": return actual >= expected;
    case "lte": return actual <= expected;
  }
}

export function QueryFiltersDemo() {
  const [query, setQuery] = useState<QueryFiltersValue>({ conjunction: "and", rules: [] });
  const [saved, setSaved] = useState<QueryFiltersValue>();
  const [scope, setScope] = useState(0);
  function changeQuery(next: QueryFiltersValue) {
    setQuery(next);
    setScope((current) => current + 1);
  }
  const filtered = assignments.filter((row) => query.rules.length === 0 || (query.conjunction === "and"
    ? query.rules.every((rule) => matches(row, rule)) : query.rules.some((rule) => matches(row, rule))));
  return <div className="grid min-w-0 gap-3">
    <QueryFilters fields={fields} value={query} onChange={changeQuery} label="作业筛选" />
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => setSaved(query)}>保存当前条件</Button>
      <Button type="button" size="sm" variant="outline" disabled={!saved} onClick={() => { if (saved) changeQuery(saved); }}>恢复已保存条件</Button>
    </div>
    <p role="status" className="text-ui-hint text-muted-foreground">{filtered.length ? `共 ${filtered.length} 项作业` : "没有符合当前条件的作业"}</p>
    <BatchAssignmentList rows={filtered} scope={scope} />
  </div>;
}
