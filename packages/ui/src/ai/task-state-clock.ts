const clocks = new WeakMap<Document, ChipClock>();
const slotLength = 1000 / 60;

interface ChipClient {
  canvas: HTMLCanvasElement;
  intersecting: boolean;
  refresh(time: number, invalidate: boolean): void;
  draw(time: number): void;
}

function styleNode(node: Node | null) {
  return (node as Element | null)?.matches?.("style, link");
}

function styleChange(record: MutationRecord) {
  if (styleNode(record.target) || styleNode(record.target.parentNode)) return true;
  return [...record.addedNodes, ...record.removedNodes].some(node =>
    styleNode(node) || (node as Element).querySelector?.("style, link[rel~=stylesheet]"));
}

export class ChipClock {
  static for(canvas: HTMLCanvasElement) {
    const doc = canvas.ownerDocument;
    let clock = clocks.get(doc);
    if (!clock && doc.defaultView) {
      clock = new ChipClock(doc, doc.defaultView);
      clocks.set(doc, clock);
    }
    return clock;
  }

  private mounted = new Map<HTMLCanvasElement, ChipClient>();
  private active = new Set<ChipClient>();
  private dirty = new Set<ChipClient>();
  private frame: number | undefined;
  private lastSlot = -Infinity;
  private flushing = false;
  private readonly origin: number;
  private readonly io?: IntersectionObserver;
  private readonly mutations?: MutationObserver;
  private readonly queries: (MediaQueryList | undefined)[];
  private resolution?: MediaQueryList;
  private readonly frameApi: boolean;

  constructor(readonly doc: Document, readonly win: Window & typeof globalThis) {
    this.origin = this.now();
    this.frameApi = typeof win.requestAnimationFrame === "function" && typeof win.cancelAnimationFrame === "function";
    if (typeof win.IntersectionObserver === "function") this.io = new win.IntersectionObserver((entries) => {
      for (const entry of entries) {
        const client = this.mounted.get(entry.target as HTMLCanvasElement);
        if (!client) continue;
        client.intersecting = entry.isIntersecting && entry.intersectionRatio > 0;
        client.refresh(this.now(), false);
      }
    }, { threshold: [0, 0.000001] });
    if (typeof win.MutationObserver === "function") this.mutations = new win.MutationObserver((records) => {
      const styles = records.some(styleChange);
      for (const client of this.mounted.values()) {
        const { canvas } = client;
        if (styles || records.some(({ target, type, attributeName, addedNodes }) =>
          (type === "attributes" && target.contains(canvas) &&
            !(target === canvas && ["width", "height", "data-canvas-ready"].includes(attributeName!))) ||
          (type === "childList" && [...addedNodes].some(node => node.contains(canvas))))) {
          client.refresh(this.now(), true);
        }
      }
    });
    this.queries = ["(prefers-reduced-motion: reduce)", "(forced-colors: active)", "(prefers-color-scheme: dark)"]
      .map(query => win.matchMedia?.(query));
    for (const query of this.queries) query?.addEventListener?.("change", this.invalidate);
    this.mutations?.observe(doc, { subtree: true, attributes: true, childList: true, characterData: true });
    doc.addEventListener("visibilitychange", this.invalidate);
    doc.addEventListener("load", this.stylesLoaded, true);
    win.addEventListener("resize", this.invalidate);
    if (!this.io) win.addEventListener("scroll", this.invalidate, true);
    this.dprChanged();
  }

  now() {
    return this.win.performance?.now() ?? 0;
  }

  get foreground() {
    return this.doc.visibilityState === "visible";
  }

  get forcedColors() {
    return this.queries[1]?.matches === true;
  }

  get motionAllowed() {
    const [reduced] = this.queries;
    return !!(this.io && this.frameApi && typeof reduced?.addEventListener === "function" &&
      !reduced.matches && typeof this.win.performance?.now === "function");
  }

  get dpr() {
    const value = this.win.devicePixelRatio;
    return Number.isFinite(value) && value > 0 ? Math.max(1, Math.min(3, value)) : 1;
  }

  visible(client: ChipClient) {
    const { canvas } = client;
    if (!this.foreground || !canvas.isConnected) return false;
    if (this.io) return client.intersecting;
    if (!canvas.checkVisibility?.()) return false;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const hit = this.doc.elementFromPoint?.(left + width / 2, top + height / 2);
    return width > 0 && height > 0 && !!hit && !!canvas.parentElement?.contains(hit);
  }

  add(client: ChipClient) {
    this.mounted.set(client.canvas, client);
    this.io?.observe(client.canvas);
  }

  remove(client: ChipClient) {
    this.mounted.delete(client.canvas);
    this.io?.unobserve(client.canvas);
    this.work(client, false, false);
    if (this.mounted.size) return;
    this.io?.disconnect();
    this.mutations?.disconnect();
    this.doc.removeEventListener("visibilitychange", this.invalidate);
    this.doc.removeEventListener("load", this.stylesLoaded, true);
    this.win.removeEventListener("resize", this.invalidate);
    if (!this.io) this.win.removeEventListener("scroll", this.invalidate, true);
    for (const query of this.queries) query?.removeEventListener?.("change", this.invalidate);
    this.resolution?.removeEventListener?.("change", this.dprChanged);
    clocks.delete(this.doc);
  }

  work(client: ChipClient, active: boolean, dirty: boolean) {
    if (active) this.active.add(client);
    else this.active.delete(client);
    if (dirty) this.dirty.add(client);
    else this.dirty.delete(client);
    this.schedule();
  }

  private dprChanged = () => {
    this.resolution?.removeEventListener?.("change", this.dprChanged);
    this.resolution = this.win.matchMedia?.(`(resolution: ${this.win.devicePixelRatio}dppx)`);
    this.resolution?.addEventListener?.("change", this.dprChanged);
    this.invalidate();
  };

  private invalidate = () => {
    const time = this.now();
    for (const client of this.mounted.values()) client.refresh(time, true);
  };

  private stylesLoaded = (event: Event) => {
    if (event.target && styleNode(event.target as Node)) this.invalidate();
  };

  private schedule() {
    if (this.flushing) return;
    if (!this.foreground || (!this.active.size && !this.dirty.size)) {
      if (this.frame !== undefined) this.win.cancelAnimationFrame(this.frame);
      this.frame = undefined;
    } else if (this.frame === undefined) {
      if (this.frameApi) {
        this.frame = this.win.requestAnimationFrame(this.tick);
      } else {
        this.flush(this.now());
      }
    }
  }

  private tick = (time: number) => {
    this.frame = undefined;
    const slot = Math.floor((time - this.origin) / slotLength + 0.25);
    if (this.foreground && slot > this.lastSlot && (this.active.size || this.dirty.size)) {
      this.lastSlot = slot;
      this.flush(time);
    }
    this.schedule();
  };

  private flush(time: number) {
    this.flushing = true;
    const batch = new Set([...this.active, ...this.dirty]);
    this.dirty.clear();
    for (const client of batch) {
      if (this.mounted.get(client.canvas) === client) client.draw(time);
    }
    this.flushing = false;
  }
}
