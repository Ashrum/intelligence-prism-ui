import { Button, Skeleton } from "@ole/ui";
import { useEffect, useState } from "react";
import { GallerySelect } from "./gallery-select";

const outcomes = {
  normal: "正常返回",
  failOnce: "首次失败，重试成功",
  empty: "没有再考记录",
  zero: "两类计数均为零",
};
type Outcome = keyof typeof outcomes;
type Counts = readonly [number, number];
type Snapshot = { counts: Counts | null };
type Request = { outcome: Outcome; retry: boolean };
type LoadState = { request: Request; status: "pending" | "ready" | "error"; snapshot: Snapshot | null };
const categories = ["已补回", "未补回"] as const;
const scaleMax = 30;

function responseFor(outcome: Outcome, previous: Snapshot | null): Snapshot {
  if (outcome === "empty") return { counts: null };
  if (outcome === "zero") return { counts: [0, 0] };
  return { counts: previous?.counts?.[0] === 24 ? [26, 4] : [24, 6] };
}

export function ChartLoadingDemo({ hatched }: { hatched: boolean }) {
  const [outcome, setOutcome] = useState<Outcome>("normal");
  const [load, setLoad] = useState<LoadState>({
    request: { outcome: "normal", retry: false }, status: "pending", snapshot: null,
  });
  const { request, status, snapshot } = load;
  const counts = snapshot?.counts;
  const pending = status === "pending";
  const failed = status === "error";
  const retryAction = failed || (pending && request.retry);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoad((current) => {
        if (current.request !== request) return current;
        if (request.outcome === "failOnce" && !request.retry) return { ...current, status: "error" };
        return { ...current, status: "ready", snapshot: responseFor(request.outcome, current.snapshot) };
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [request]);

  function read(keep: boolean, retry = false) {
    setLoad((current) => ({
      request: { outcome: retry ? current.request.outcome : outcome, retry },
      status: "pending",
      snapshot: keep ? current.snapshot : null,
    }));
  }

  const statusText = pending
    ? snapshot ? "正在刷新再考结果，保留上次读数。" : "正在首次读取再考结果。"
    : failed
      ? snapshot ? "刷新失败，保留上次读数。" : "首次读取失败。"
      : "再考结果已更新。";

  return (
    <div className="grid min-w-0 content-start gap-3">
      <figure aria-label="再考结果" aria-busy={pending} className="grid min-w-0 gap-2">
        <figcaption className="text-ui-action">
          再考结果{counts && ` · ${counts[0] + counts[1]} 项次`}
        </figcaption>
        {counts ? <>
          <ul className="foundation-retest-bars">
            {categories.map((label, index) => {
              const count = counts[index]!;
              const patterned = hatched && index === 1;
              return <li key={label}>
                <div className="foundation-retest-plot" aria-hidden="true">
                  {count > 0 && <span data-series={index + 1} className={patterned ? "prism-data-hatch" : undefined}
                    style={{ height: `${100 * count / scaleMax}%` }}>
                    {patterned && <span className="prism-hatch-ink" />}
                  </span>}
                </div>
                <span className="text-ui-hint">{label} <b className="tabular-nums">{count}</b></span>
              </li>;
            })}
          </ul>
          <details className="text-ui-hint">
            <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring">查看数据</summary>
            <table className="mt-2 w-full text-start tabular-nums">
              <caption className="sr-only">再考结果明细</caption>
              <thead><tr><th scope="col" className="text-start">类别</th><th scope="col" className="text-end">项次</th></tr></thead>
              <tbody>{categories.map((label, i) => <tr key={label}>
                <th scope="row" className="text-start font-normal">{label}</th>
                <td className="text-end">{counts[i]}</td>
              </tr>)}</tbody>
            </table>
          </details>
        </> : snapshot ? <p className="py-4 text-sm text-muted-foreground">本次查询没有再考记录。</p>
          : pending ? <div aria-hidden="true" className="grid min-h-24 content-end gap-2">
            <Skeleton className="h-2 w-2/3" /><Skeleton className="h-2 w-1/3" />
          </div> : null}
      </figure>
      <p role="status" aria-atomic="true" className={status === "ready" ? "sr-only" : "text-ui-hint text-muted-foreground"}>{statusText}</p>
      <div className="flex flex-wrap items-center gap-2">
        <GallerySelect label="下次读取结果" showLabel value={outcome} onValueChange={setOutcome} options={outcomes} />
        <Button size="sm" variant="outline" loading={pending && snapshot !== null} aria-disabled={pending || undefined}
          onClick={() => { if (!pending) read(true, failed); }}>
          {retryAction ? "重试读取" : "刷新结果"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => read(false)}>重新演示首次读取</Button>
      </div>
    </div>
  );
}
