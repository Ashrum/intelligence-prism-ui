import assert from "node:assert/strict";
import { act, createElement, StrictMode, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

class Events extends EventTarget {
  listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  starts = 0;
  stops = 0;
  override addEventListener(type: string, callback: EventListenerOrEventListenerObject, options?: AddEventListenerOptions | boolean) {
    super.addEventListener(type, callback, typeof options === "boolean" ? { capture: options } : options);
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(callback);
    this.listeners.set(type, listeners);
    this.starts++;
  }
  override removeEventListener(type: string, callback: EventListenerOrEventListenerObject, options?: EventListenerOptions | boolean) {
    super.removeEventListener(type, callback, typeof options === "boolean" ? { capture: options } : options);
    if (this.listeners.get(type)?.delete(callback)) this.stops++;
  }
  get listenerCount() {
    return [...this.listeners.values()].reduce((sum, group) => sum + group.size, 0);
  }
}
export interface Dot { x: number; y: number; radius: number; alpha: number }
class RecordingContext {
  globalAlpha = 1;
  fillStyle = "";
  transforms: number[][] = [];
  points: Dot[] = [];
  draws = 0;
  fail = false;
  lost = false;
  at = -1;
  readonly host: () => Host;
  constructor(host: () => Host) { this.host = host; }
  isContextLost() { return this.lost; }
  clearRect() {
    if (this.fail) throw new Error("Injected Canvas draw failure");
    this.points = [];
    this.draws++;
    this.at = this.host().time;
  }
  setTransform(...args: number[]) { this.transforms.push(args); }
  beginPath() {}
  arc(x: number, y: number, radius: number) {
    this.points.push({ x, y, radius, alpha: this.globalAlpha });
  }
  fill() {}
}
class Element extends Events {
  readonly nodeType = 1;
  readonly namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly attributes = new Map<string, string>();
  readonly childNodes: Element[] = [];
  readonly context = new RecordingContext(() => this.ownerDocument.host);
  readonly bitmapWrites: number[] = [];
  parentNode: Element | null = null;
  private text = "";
  readonly tagName: string;
  readonly nodeName: string;
  readonly style = new Proxy({}, {
    set() { assert.fail("Inline CSS mutation"); },
    get() { return () => assert.fail("Inline CSS mutation"); },
  });
  readonly localName: string;
  readonly ownerDocument: DocumentHost;
  constructor(localName: string, ownerDocument: DocumentHost) {
    super();
    this.localName = localName;
    this.ownerDocument = ownerDocument;
    this.tagName = this.nodeName = localName.toUpperCase();
  }
  get parentElement() { return this.parentNode; }
  get children() { return this.childNodes; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  get isConnected(): boolean { return this === this.ownerDocument.documentElement || !!this.parentNode?.isConnected; }
  get textContent(): string { return this.childNodes.length ? this.childNodes.map(child => child.textContent).join("") : this.text; }
  set textContent(value: string) {
    this.text = value;
    for (const child of this.childNodes) child.parentNode = null;
    this.childNodes.length = 0;
  }
  get width() { return Number(this.getAttribute("width") ?? 300); }
  set width(value: number) { this.bitmapWrites.push(value); this.setAttribute("width", value); }
  get height() { return Number(this.getAttribute("height") ?? 150); }
  set height(value: number) { this.bitmapWrites.push(value); this.setAttribute("height", value); }
  appendChild(child: Element) { return this.insertBefore(child, null); }
  insertBefore(child: Element, sibling: Element | null) {
    child.parentNode?.removeChild(child);
    this.childNodes.splice(sibling ? this.childNodes.indexOf(sibling) : this.childNodes.length, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child: Element) {
    const index = this.childNodes.indexOf(child);
    assert.ok(index >= 0);
    this.childNodes.splice(index, 1);
    child.parentNode = null;
    return child;
  }
  setAttribute(name: string, value: string | number) {
    assert.notEqual(name, "style");
    if (name === "data-canvas-ready") assert.ok(this.context.draws && this.context.points.length, "Draw precedes reveal");
    this.attributes.set(name, String(value));
  }
  removeAttribute(name: string) { this.attributes.delete(name); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  hasAttribute(name: string) { return this.attributes.has(name); }
  matches(selector: string) {
    return selector.split(",").some(part => {
      const condition = part.trim();
      const attribute = /^\[([^=\]]+)(?:="([^"]+)")?\]$/.exec(condition);
      if (!attribute) return condition === this.localName;
      return attribute[2] ? this.getAttribute(attribute[1]) === attribute[2] : this.hasAttribute(attribute[1]);
    });
  }
  closest(selector: string): Element | null {
    return this.matches(selector) ? this : this.parentNode?.closest(selector) ?? null;
  }
  contains(other: Element): boolean { return other === this || this.childNodes.some(child => child.contains(other)); }
  getContext(type: string) {
    assert.equal(type, "2d");
    return this.ownerDocument.host.contextUnavailable ? null : this.context;
  }
  checkVisibility() { return this.isConnected && this.ownerDocument.host.viewportVisible; }
  getBoundingClientRect() {
    const size = this.ownerDocument.host.viewportVisible ? 20 : 0;
    return { x: 0, y: 0, top: 0, left: 0, bottom: size, right: size, width: size, height: size };
  }
}

type IntersectionCallback = (entries: { target: Element; isIntersecting: boolean; intersectionRatio: number }[]) => void;
type MutationCallback = (entries: {
  type: "attributes" | "childList"; target: Element; attributeName?: string; addedNodes: Element[]; removedNodes: Element[];
}[]) => void;
class Observation<T> {
  targets = new Set<Element | DocumentHost>();
  disconnects = 0;
  readonly emit: T;
  constructor(emit: T) { this.emit = emit; }
  observe(target: Element | DocumentHost) { this.targets.add(target); }
  unobserve(target: Element) { this.targets.delete(target); }
  disconnect() { this.targets.clear(); this.disconnects++; }
  takeRecords() { return []; }
}
class Media extends Events {
  matches = false;
  addListener(callback: EventListener) { this.addEventListener("change", callback); }
  removeListener(callback: EventListener) { this.removeEventListener("change", callback); }
}
class DocumentHost extends Events {
  readonly nodeType = 9;
  readonly documentElement = new Element("html", this);
  readonly head = this.documentElement.appendChild(new Element("head", this));
  readonly body = this.documentElement.appendChild(new Element("body", this));
  readonly activeElement = this.body;
  readonly ownerDocument = null;
  get defaultView() { return this.host.view; }
  get visibilityState() { return this.host.foreground ? "visible" : "hidden"; }
  get hidden() { return !this.host.foreground; }
  readonly host: Host;
  constructor(host: Host) { super(); this.host = host; }
  elementFromPoint() { return this.host.viewportVisible ? this.host.canvas : null; }
  createElement(name: string) { return new Element(name, this); }
  createTextNode(value: string) {
    const node = new Element("#text", this);
    Object.defineProperty(node, "nodeType", { value: 3 });
    node.textContent = value;
    return node;
  }
}

// The host's values come from the checked-in production tokens. Expected drawing values live in tests.
const light = { accent: "rgb(20, 132, 220)", success: "rgb(13, 148, 136)", text: "rgb(17, 17, 17)" };
const dark = { accent: "rgb(51, 159, 242)", success: "rgb(45, 212, 191)", text: "rgb(237, 237, 237)" };
const accent = "--ole-accent-blue-ui";
const success = "--ole-feedback-success-ui";
const text = "--ole-text-primary";

export class Host {
  readonly document = new DocumentHost(this);
  readonly mount = this.document.body.appendChild(new Element("div", this.document));
  readonly media = new Map<string, Media>();
  readonly intersections: Observation<IntersectionCallback>[] = [];
  readonly mutations: Observation<MutationCallback>[] = [];
  readonly raf = new Map<number, FrameRequestCallback>();
  readonly overrides = new Map<string, string>();
  readonly noSupport = new Set<string>();
  computedOverride?: string;
  foreground = true;
  viewportVisible = false;
  contextUnavailable = false;
  time = 0;
  nextFrame = 0;
  mediaAdds() { return [...this.media.values()].reduce((sum, item) => sum + item.starts, 0); }
  mediaRemoves() { return [...this.media.values()].reduce((sum, item) => sum + item.stops, 0); }
  reads = 0;
  readonly view;
  readonly root;
  private restore: (() => void)[] = [];
  constructor(withIO = true) {
    const host = this;
    this.view = Object.assign(new Events(), {
      document: this.document,
      performance: { now: () => this.time },
      CSS: { supports: (_name: string, value: string) => !this.noSupport.has(value) },
      HTMLIFrameElement: class {},
      Element,
      HTMLElement: Element,
      HTMLCanvasElement: Element,
      innerWidth: 320,
      innerHeight: 640,
      devicePixelRatio: 1,
      requestAnimationFrame: (cb: FrameRequestCallback) => {
        assert.equal(this.raf.size, 0, "One pending rAF per document");
        this.raf.set(++this.nextFrame, cb);
        return this.nextFrame;
      },
      cancelAnimationFrame: (id: number) => this.raf.delete(id),
      matchMedia: (query: string) => {
        const result = this.media.get(query) ?? new Media();
        this.media.set(query, result);
        return result;
      },
      getComputedStyle: (canvas: Element) => {
        this.reads++;
        const colors = canvas.closest("[data-ole-context]")?.getAttribute("data-ole-context") === "dark" ? dark : light;
        const values = { [accent]: colors.accent, [success]: colors.success, [text]: colors.text };
        const read = (role: string) => this.overrides.get(role) ?? values[role as keyof typeof values] ?? "";
        const state = canvas.parentElement?.getAttribute("data-state");
        const role = state === "completed" ? success : state === "awaiting_human" ? text : accent;
        return { getPropertyValue: read, color: this.computedOverride ?? read(role) };
      },
      IntersectionObserver: withIO ? class extends Observation<IntersectionCallback> {
        constructor(emit: IntersectionCallback) { super(emit); host.intersections.push(this); }
      } : undefined,
      MutationObserver: class extends Observation<MutationCallback> {
        constructor(emit: MutationCallback) { super(emit); host.mutations.push(this); }
      },
    });
    for (const [key, value] of Object.entries({ window: this.view, document: this.document, IS_REACT_ACT_ENVIRONMENT: true, ...{
      IntersectionObserver: this.view.IntersectionObserver, MutationObserver: this.view.MutationObserver,
      getComputedStyle: this.view.getComputedStyle, CSS: this.view.CSS,
    } })) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
      this.restore.push(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : Reflect.deleteProperty(globalThis, key));
    }
    this.root = createRoot(this.mount as unknown as HTMLElement);
  }
  get chips() { return this.mount.children; }
  get chip() { const chip = this.chips[0]; assert.ok(chip); return chip; }
  get canvas() { return this.chip.children[0]; }
  render(nodes: ReactNode, strict = false) {
    act(() => flushSync(() => this.root.render(strict ? createElement(StrictMode, null, nodes) : nodes)));
  }
  visible(value = true, targets = this.chips.map(chip => chip.children[0])) {
    for (const observer of this.intersections) {
      const entries = targets.filter(target => observer.targets.has(target)).map(target => ({
        target, isIntersecting: value, intersectionRatio: Number(value),
      }));
      if (entries.length) observer.emit(entries);
    }
  }
  changeVisibility(value: boolean) {
    this.foreground = value;
    this.document.dispatchEvent(new Event("visibilitychange"));
  }
  mutate(target = this.document.documentElement, attributeName = "data-ole-context") {
    for (const observer of this.mutations) {
      if (observer.targets.size) observer.emit([{ type: "attributes", target, attributeName, addedNodes: [], removedNodes: [] }]);
    }
  }
  toggleMedia(name: string, value: boolean) {
    const queries = [...this.media].filter(([query]) => query.includes(name));
    assert.ok(queries.length, name);
    for (const [, media] of queries) {
      media.matches = value;
      media.dispatchEvent(new Event("change"));
    }
  }
  setDpr(value: number) {
    this.view.devicePixelRatio = value;
    this.toggleMedia("resolution", false);
  }
  frame(time: number) {
    assert.ok(time >= this.time);
    this.time = time;
    const pending = [...this.raf.values()];
    this.raf.clear();
    for (const cb of pending) cb(time);
  }
  baseline() {
    return {
      raf: this.raf.size,
      document: this.document.listenerCount,
      view: this.view.listenerCount,
      media: [...this.media.values()].reduce((sum, item) => sum + item.listenerCount, 0),
      intersections: this.intersections.reduce((sum, observer) => sum + observer.targets.size, 0),
      mutations: this.mutations.reduce((sum, observer) => sum + observer.targets.size, 0),
    };
  }
  close() {
    try { act(() => flushSync(() => this.root.unmount())); }
    finally { for (const restore of this.restore.reverse()) restore(); }
  }
}

export function inHost(fn: (host: Host) => void, withIO = true) {
  const host = new Host(withIO);
  try { fn(host); }
  finally { host.close(); }
}
