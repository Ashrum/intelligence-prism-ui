import { Button, Skeleton } from "@ole/ui";
import { useEffect, useId, useState, type Ref } from "react";

export const chartOutcomes = {
  normal: "正常返回",
  failOnce: "首次失败，重试成功",
  empty: "没有再考记录",
  zero: "两类计数均为零",
};
type Outcome = keyof typeof chartOutcomes;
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

function initialLoad(): LoadState {
  return { request: { outcome: "normal", retry: false }, status: "pending", snapshot: null };
}

export function useChartLoading(active: boolean) {
  const [load, setLoad] = useState(initialLoad);
  const { request } = load;

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      setLoad((current) => {
        if (current.request !== request) return current;
        if (request.outcome === "failOnce" && !request.retry) return { ...current, status: "error" };
        return { ...current, status: "ready", snapshot: responseFor(request.outcome, current.snapshot) };
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [active, request]);

  function read(outcome: Outcome, keep: boolean, retry = false) {
    setLoad((current) => ({
      request: { outcome: retry ? current.request.outcome : outcome, retry },
      status: "pending",
      snapshot: keep ? current.snapshot : null,
    }));
  }

  return { load, read, reset: () => setLoad(initialLoad()) };
}

export function ChartLoadingDemo({ hatched, load, onRefresh, figureRef }: {
  hatched: boolean;
  load: LoadState;
  onRefresh: () => void;
  figureRef: Ref<HTMLElement>;
}) {
  const { request, status, snapshot } = load;
  const counts = snapshot?.counts;
  const pending = status === "pending";
  const failed = status === "error";
  const retryAction = failed || (pending && request.retry);
  const statusId = useId();
  const statusText = pending
    ? snapshot ? "正在刷新再考结果，保留上次读数。" : "正在首次读取再考结果。"
    : failed
      ? snapshot ? "刷新失败，保留上次读数。" : "首次读取失败。"
      : counts
        ? `再考结果已更新。已补回 ${counts[0]} 项次，未补回 ${counts[1]} 项次。`
        : "读取完成，本次查询没有再考记录。";

  return (
    <div className="grid min-w-0 content-start gap-3">
      <figure ref={figureRef} aria-label="再考结果" aria-describedby={statusId} aria-busy={pending}
        tabIndex={-1} className="grid min-w-0 gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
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
          : pending ? <>
            <ul aria-hidden="true" className="foundation-retest-bars">
              {categories.map((label, index) => <li key={label}>
                <div className="foundation-retest-plot">
                  <Skeleton className={`w-[45%] max-w-12 ${index === 0 ? "h-3/4" : "h-1/3"}`} />
                </div>
                <span className="invisible text-ui-hint">{label} 00</span>
              </li>)}
            </ul>
            <span aria-hidden="true" className="invisible text-ui-hint">查看数据</span>
          </> : null}
      </figure>
      <div className="min-h-lh text-ui-hint text-muted-foreground">
        <p id={statusId} role="status" aria-atomic="true" className={status === "ready" ? "sr-only" : undefined}>{statusText}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" loading={pending && (snapshot !== null || request.retry)}
          aria-disabled={pending || undefined} onClick={onRefresh}>
          {retryAction ? "重试读取" : "重新读取再考结果"}
        </Button>
      </div>
    </div>
  );
}
