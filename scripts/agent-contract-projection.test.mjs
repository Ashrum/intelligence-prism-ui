import assert from "node:assert/strict";
import { test } from "node:test";
import { draftAddress, identify, messageVersion, observationId, projectFixtureRun, scenarioLabels, stopOperation } from "../apps/gallery/src/agent-contract/agent-contract-model.ts";

const { run, attempt, message } = identify("functions-lesson");
const actionState = ({ intent, availability }) => [intent.kind, availability];
const started = (kind) => [kind, "in-progress"];
const available = (...kinds) => kinds.map((kind) => [kind, "enabled"]);

function verify(scenario, { primary = null, labels = [], actions = [] } = {}) {
  const result = projectFixtureRun(attempt, message, scenario, null);
  const { projection } = result;
  assert.ok(scenarioLabels[scenario], scenario);
  assert.equal(projection.primary?.props.state ?? null, primary, scenario);
  if (primary) assert.equal(projection.primary.props.announcement, "off", scenario);
  assert.deepEqual(projection.labels.map(({ text, tone }) => [text, tone]), labels, scenario);
  assert.deepEqual(projection.actions.map(actionState), actions, scenario);
  assert.deepEqual(projection.announcements, [], scenario);
  return result;
}

const partial = ["未完成回复", "neutral"];
const paused = ["本机接收已暂停", "neutral"];
const unknownStop = ["服务端停止结果待核对", "warning"];
const interrupted = ["回复已中断", "warning"];
const rows = [
  ["排队", () => {
    const labels = [["已排队", "neutral"]];
    assert.equal(verify("queued", { labels }).lifecycle.attempt, undefined);
    assert.equal(verify("queuedWithAttempt", { labels, actions: available("stop-generation") }).lifecycle.attempt, attempt);
  }],
  ["思考与未细分阶段", () => {
    verify("thinking", { primary: "thinking", actions: available("stop-generation") });
    verify("processing", { labels: [["处理中", "ai"]] });
  }],
  ["独立检索阶段", () => {
    const fixture = verify("retrieving", { primary: "retrieving", actions: available("stop-generation") });
    assert.equal(fixture.tool.status, "running");
  }],
  ["独立分析阶段", () => verify("analyzing", { primary: "analyzing", actions: available("stop-generation") })],
  ["正在生成，读取与输出都有效", () => {
    const fixture = verify("streaming", { primary: "generating", actions: available("stop-generation", "pause-receiving") });
    assert.equal(fixture.lifecycle.observation.state, "receiving");
    assert.equal(fixture.lifecycle.output.state, "streaming");
    assert.equal(fixture.lifecycle.output.message, message);
  }],
  ["等待获权审批", () => {
    for (const [scenario, approvalState] of [["awaitingApproval", "pending"], ["approvalNotAccepted", "not-accepted"]]) {
      const fixture = verify(scenario, { primary: "awaiting_human" });
      assert.equal(fixture.approval.state, approvalState);
      assert.strictEqual(fixture.lifecycle.phase.confirmation, fixture.approval.identity);
      assert.strictEqual(fixture.approval.identity.run, run);
    }
    assert.equal(verify("approvalUnavailable", { actions: available("check-run-receipt") }).approval, null);
  }],
  ["停止请求中、已发出与已受理", () => {
    const requested = verify("stopRequesting", {
      primary: "generating", labels: [["正在请求停止生成", "info"]], actions: [started("stop-generation")],
    });
    assert.equal(requested.lifecycle.serverStop.state, "requesting");
    assert.equal(verify("stopDispatched", { labels: [["停止请求已发出", "info"]] }).lifecycle.serverStop.state, "dispatched");
    verify("stopAccepted", { labels: [["服务端已受理停止请求", "info"]], actions: available("check-stop-receipt") });
  }],
  ["停止结果未知与核对中", () => {
    verify("stopUncertain", { primary: "generating", labels: [unknownStop], actions: available("check-stop-receipt", "pause-receiving") });
    const checking = verify("stopChecking", { labels: [unknownStop, ["核对原停止请求", "info"]], actions: [started("check-stop-receipt")] });
    assert.equal(checking.lifecycle.serverStop.checking, true);
  }],
  ["确认停机与原尝试已结束", () => {
    const stopped = verify("stopped", { labels: [["生成已停止", "neutral"], partial] });
    const ended = verify("stale", { labels: [["原生成尝试已结束", "neutral"], partial], actions: [["stop-generation", "disabled"], ...available("check-run-receipt")] });
    assert.equal(stopped.lifecycle.serverStop.state, "stopped");
    assert.equal(ended.lifecycle.serverStop, undefined);
    assert.equal(ended.lifecycle.attemptDisposition, "ended");
  }],
  ["取消", () => {
    const fixture = verify("cancelled", { labels: [["本轮已取消", "neutral"], partial] });
    assert.equal(fixture.lifecycle.output.state, "partial");
    assert.equal(fixture.lifecycle.serverStop, undefined);
  }],
  ["仅暂停本机接收", () => {
    const fixture = verify("localPause", { labels: [paused, partial], actions: available("recover-observation") });
    assert.equal(fixture.lifecycle.observation.state, "paused-local");
    assert.equal(fixture.lifecycle.serverStop, undefined);
  }],
  ["断流、更新上限、重新读取", () => {
    verify("disconnected", { labels: [["本机连接断开", "warning"], partial], actions: available("recover-observation") });
    verify("updateLimit", { labels: [["自动更新已暂停", "neutral"], partial], actions: available("recover-observation") });
    const recovering = verify("recovering", { labels: [["正在读取本轮进度", "info"]], actions: [started("recover-observation")] });
    assert.equal(recovering.lifecycle.observation.recovering, true);
  }],
  ["确证正常完成", () => {
    const fixture = verify("completed", { primary: "completed", actions: available("regenerate-message") });
    assert.equal(fixture.lifecycle.output.state, "complete");
    assert.equal(fixture.lifecycle.attemptDisposition, "ended");
    assert.equal(fixture.tool.output.state, "complete");
  }],
  ["回复中断与结果未知", () => {
    verify("interrupted", { labels: [interrupted, partial], actions: available("check-run-receipt") });
    verify("replyUnknown", { labels: [["答复结果待核对", "warning"]], actions: available("check-run-receipt") });
  }],
  ["只确认部分输出", () => assert.equal(verify("partial", { labels: [partial] }).lifecycle.output.state, "partial")],
  ["长度限制独立于读取", () => {
    const fixture = verify("lengthLimited", { labels: [["回复达到长度上限", "warning"], partial], actions: available("regenerate-message") });
    assert.deepEqual(fixture.lifecycle.limits, ["length"]);
  }],
  ["预算限制独立于读取", () => {
    assert.deepEqual(verify("budgetLimited", { labels: [["本轮预算已用尽", "warning"], partial] }).lifecycle.limits, ["budget"]);
  }],
  ["工具状态独立于运行阶段", () => {
    assert.equal(verify("toolRunning").tool.status, "running");
    const input = verify("toolInputStreaming").tool;
    assert.equal(input.input.state, "partial");
    assert.equal(input.output, undefined);
    assert.equal(verify("toolCancelled").tool.status, "cancelled");
    assert.equal(verify("toolUnknown", { actions: available("check-run-receipt") }).tool.status, "unknown");
  }],
  ["本次运行失败，独立重试目标", () => {
    const fixture = verify("retryable", { labels: [["处理失败", "error"], partial], actions: available("retry-attempt", "regenerate-message") });
    assert.strictEqual(fixture.projection.actions[0].intent.attempt, attempt);
  }],
  ["发送、回执未知与未收到，独立于 Run", () => {
    const sending = verify("submitting", { labels: [["正在提交", "info"]] });
    const uncertain = verify("submissionUncertain", { labels: [["原提交结果待核对", "warning"]], actions: available("check-submission-receipt") });
    const unreceived = verify("submissionUnreceived", { labels: [["尚未查到原提交回执", "warning"]], actions: available("check-submission-receipt", "resume-original-submission") });
    for (const fixture of [sending, uncertain, unreceived]) assert.equal(fixture.lifecycle, null);
    const submission = { address: draftAddress, revision: 7, submissionId: "lesson-original-submit" };
    assert.deepEqual(uncertain.projection.actions[0].intent.submission, submission);
    assert.deepEqual(unreceived.projection.actions[1].intent.submission, submission);
  }],
  ["本机暂停、部分回复、停止待核对并列", () => {
    const fixture = verify("paused", { labels: [paused, partial, unknownStop], actions: available("recover-observation", "check-stop-receipt") });
    assert.deepEqual(fixture.projection.actions.map(({ intent }) => intent), [
      { kind: "recover-observation", run, observationId }, { kind: "check-stop-receipt", attempt, operationId: stopOperation },
    ]);
  }],
  ["单工具失败与持续生成并列", () => {
    const fixture = verify("toolFailed", { primary: "generating", labels: [["绘图工具失败", "error"]], actions: available("stop-generation", "pause-receiving") });
    assert.equal(fixture.tool.status, "failed");
    assert.equal(fixture.tool.output.state, "partial");
  }],
  ["历史理解完成与回复中断冲突", () => {
    const fixture = verify("historyConflict", { labels: [interrupted, partial] });
    assert.equal(fixture.placement, "history");
    assert.equal(fixture.lifecycle.phase.state, "completed");
    assert.equal(fixture.lifecycle.output.state, "partial");
    assert.equal(fixture.reasonPhase, "interrupted");
  }],
];

for (const [index, [label, check]] of rows.entries()) test(`Agent 投影真值表第 ${index + 1} 行 ${label}`, check);

test("主标记按会话、分支、运行和尝试键保留实例，动作保留原目标", () => {
  const key = projectFixtureRun(attempt, message, "streaming", null).projection.primary.key;
  const completed = projectFixtureRun(attempt, message, "completed", null).projection;
  assert.equal(completed.primary.key, key);
  assert.deepEqual(JSON.parse(key), [run.conversationId, run.branchId, run.runId, attempt.attemptId]);
  assert.deepEqual(completed.actions[0].intent, { kind: "regenerate-message", source: message, sourceVersion: messageVersion });
  for (const target of [
    { ...attempt, run: { ...run, conversationId: "other-conversation" } },
    { ...attempt, run: { ...run, branchId: "other-branch" } },
    { ...attempt, run: { ...run, runId: "other-run" } },
    { ...attempt, attemptId: "other-attempt" },
  ]) {
    assert.notEqual(projectFixtureRun(target, message, "streaming", null).projection.primary.key, key);
  }
  const { actions } = projectFixtureRun(attempt, message, "streaming", "stop-generation").projection;
  assert.deepEqual(actions.map(actionState), [started("stop-generation"), ...available("pause-receiving")]);
  assert.strictEqual(actions[0].intent.attempt, attempt);
});
