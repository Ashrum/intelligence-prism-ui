import { scanSpecimenHistoryKey, stageOptions, stageOptionsUrl, withoutScanSpecimenHistory } from "./b-stage-routes";
import { galleryLocationChange, previewHref, readGalleryRoute, specimenHref } from "./gallery-routes";
import type { GalleryScanBatchSnapshot, ScanBatchPreset as ScanPreset } from "./scan-batch-monitor-model";

type ScanView = "cards" | "monitor";
type ReviewIssue = "missing-back" | "parse-issue";
type ScanSnapshot = {
  batch: GalleryScanBatchSnapshot;
  remainingMs: number | undefined;
  student: number | undefined;
};
type ScanHistoryEntry = {
  session: string;
  href: string;
  preset: ScanPreset;
  view: ScanView;
  issue?: ReviewIssue;
};
type ScanHandoff = ScanSnapshot & { session: string; issue: ReviewIssue | undefined };

// Both entries refer to the latest task in this tab. A reload starts a fresh specimen.
const snapshots = new Map<string, ScanSnapshot>();

function entryFor(url: URL) {
  const entry = (history.state as { [scanSpecimenHistoryKey]?: ScanHistoryEntry } | null)?.[scanSpecimenHistoryKey];
  if (entry?.href === url.href && snapshots.has(entry.session)) return entry;
}

export function readScanSpecimenHandoff(preset: ScanPreset, view: ScanView): ScanHandoff | undefined {
  const entry = entryFor(new URL(location.href));
  if (!entry || entry.preset !== preset || entry.view !== view) return;
  const snapshot = snapshots.get(entry.session);
  if (snapshot) return { ...snapshot, session: entry.session, issue: entry.issue };
}

export function readBatchMonitorHandoff(preset: ScanPreset): GalleryScanBatchSnapshot | undefined {
  return readScanSpecimenHandoff(preset, "monitor")?.batch;
}

export function saveBatchMonitorHandoff(preset: ScanPreset, batch: GalleryScanBatchSnapshot): void {
  const prior = readScanSpecimenHandoff(preset, "monitor");
  if (!prior) return;
  const sameRound = prior.batch.round === batch.round;
  snapshots.set(prior.session, {
    batch, remainingMs: sameRound && prior.batch.pages === batch.pages ? prior.remainingMs : undefined,
    student: sameRound ? prior.student : undefined,
  });
}

export function saveScanSpecimenHandoff(
  session: string | undefined, batch: GalleryScanBatchSnapshot, remainingMs: number | undefined, student: number | undefined,
): void {
  if (session && snapshots.has(session)) snapshots.set(session, { batch, remainingMs, student });
}

export function consumeScanSpecimenIssue(session: string | undefined): void {
  if (!session) return;
  const entry = entryFor(new URL(location.href));
  if (entry?.session === session && entry.issue) {
    history.replaceState({ ...history.state, [scanSpecimenHistoryKey]: { ...entry, issue: undefined } }, "");
  }
}

export function clearScanSpecimenHandoff(): void {
  const current = history.state;
  const next = withoutScanSpecimenHistory(current);
  if (next !== current) history.replaceState(next, "");
}

export function scanSpecimenHistoryForOptions(current: URL, next: URL, keepTask: boolean): unknown {
  const entry = keepTask ? entryFor(current) : undefined;
  return entry
    ? { ...history.state, [scanSpecimenHistoryKey]: { ...entry, href: next.href } }
    : withoutScanSpecimenHistory(history.state);
}

export function openBatchReceipts(
  preset: ScanPreset, batch: GalleryScanBatchSnapshot, issue?: ReviewIssue,
): void {
  const current = new URL(location.href);
  const route = readGalleryRoute(current);
  const previous = entryFor(current);
  const session = previous?.view === "monitor" && previous.preset === preset
    ? previous.session
    : globalThis.crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

  const options = { ...stageOptions("grading-monitor", current), state: preset };
  let target: URL;
  if (route.kind === "stage" && route.embedded) {
    target = new URL(current);
    target.pathname = target.pathname.replace(/\/grading-monitor\/?$/, "/student-scan");
  } else {
    target = new URL(route.kind === "stage" ? previewHref("student-scan") : specimenHref("student-scan"), current);
  }
  target = stageOptionsUrl(target, "student-scan", options);

  const prior = snapshots.get(session);
  const sameReceipt = prior?.batch.round === batch.round && prior.batch.pages === batch.pages;
  snapshots.set(session, {
    batch, remainingMs: sameReceipt ? prior?.remainingMs : undefined,
    student: sameReceipt ? prior?.student : undefined,
  });
  const monitorEntry: ScanHistoryEntry = { session, href: current.href, preset, view: "monitor" };
  const cardsEntry: ScanHistoryEntry = { session, href: target.href, preset, view: "cards", issue };
  history.replaceState({ ...history.state, [scanSpecimenHistoryKey]: monitorEntry }, "");
  history.pushState({ ...history.state, [scanSpecimenHistoryKey]: cardsEntry }, "", target);
  const event = issue ? new CustomEvent(galleryLocationChange, { detail: { focusOwner: "stage" } })
    : new Event(galleryLocationChange);
  window.dispatchEvent(event);
}
