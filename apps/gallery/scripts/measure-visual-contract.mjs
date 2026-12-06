// This function runs in the sampled document, including contentFrame() documents.
export function measureSurface(root, options) {
  const { action = "surface", ...limits } = options;
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const controlSelector = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], [role="button"], [role="menuitem"], [role="tab"], [role="option"], [role="checkbox"], [role="switch"], [role="radio"], [role="combobox"], [role="slider"]';
  const hitOwnerSelector = controlSelector + ', [tabindex]:not([tabindex="-1"])';
  const styleCache = new WeakMap();
  const visibleCache = new WeakMap();
  const style = (el) => {
    if (!styleCache.has(el)) styleCache.set(el, view.getComputedStyle(el));
    return styleCache.get(el);
  };
  const visible = (el) => {
    if (!visibleCache.has(el)) {
      const box = el.getBoundingClientRect();
      visibleCache.set(el, box.width > 0 && box.height > 0
        && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    }
    return visibleCache.get(el);
  };
  const find = (base, selector) => [ ...(base.matches(selector) ? [base] : []), ...base.querySelectorAll(selector) ].filter(visible);
  const control = (el) => !el.matches(':disabled, [aria-disabled="true"]') && !el.closest('[inert], [aria-hidden="true"]');
  const round = (value) => Number(value.toFixed(2));
  const labelled = (el) => {
    const ids = el.getAttribute("aria-labelledby");
    if (ids) return ids.split(/\s+/).map((id) => doc.getElementById(id)?.textContent.trim() ?? "").join(" ").trim();
    if (el.labels?.length) return [...el.labels].map((node) => node.textContent.trim()).join(" ");
    return el.closest("label")?.textContent.trim();
  };
  const label = (el) => (
    el.getAttribute("aria-label") || labelled(el) || el.getAttribute("title") || el.innerText?.trim().slice(0, 100)
    || el.getAttribute("data-slot") || el.getAttribute("role") || el.tagName
  ).replace(/\s+/g, " ");
  const part = (el) => el.getAttribute("data-slot") || el.getAttribute("data-visual-scope") || el.id
    || el.classList[0] || el.tagName.toLowerCase();
  const size = (el) => {
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
    return { x: round(x), y: round(y), width: round(width), height: round(height), right: round(right), bottom: round(bottom) };
  };
  const canvas = doc.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const colorCache = new Map();
  function color(value) {
    if (!colorCache.has(value)) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "transparent";
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      colorCache.set(value, [r / 255, g / 255, b / 255, a / 255]);
    }
    return colorCache.get(value);
  }
  function composite(above, under) {
    const alpha = above[3] + under[3] * (1 - above[3]);
    return [...above.slice(0, 3).map((ch, i) => (ch * above[3] + under[i] * under[3] * (1 - above[3])) / alpha), alpha];
  }
  function surface(el) {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const layer = color(style(node).backgroundColor);
      if (layer[3] > 0) layers.push(layer);
      if (layer[3] === 1) break;
    }
    return layers.reduceRight((under, above) => composite(above, under), [1, 1, 1, 1]);
  }
  function luminance(rgb) {
    const [r, g, b] = rgb.slice(0, 3).map((n) => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  function contrast(fg, bg) {
    const a = luminance(composite(color(fg), bg));
    const b = luminance(bg);
    return round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
  }
  function shadowLayers(value) {
    return value.split(/,(?![^()]*\))/).map((layer) => {
      const paint = layer.match(/[a-z]+\([^)]*\)/i)?.[0];
      const [x = 0, y = 0, blur = 0, spread = 0] = layer.match(/-?[\d.]+px/g)?.map(parseFloat) ?? [];
      return { layer: layer.trim(), paint, x, y, blur, spread, inset: layer.includes("inset") };
    }).filter(({ paint, x, y, blur, spread }) => paint && color(paint)[3] > 0 && (x || y || blur || spread));
  }
  function owns(el, x, y) {
    const hit = doc.elementFromPoint(x, y);
    if (hit === el) return true;
    if (!hit || !el.contains(hit)) return false;
    // A focusable container owns its text and layout descendants. A nested
    // control or Tab stop owns its own hit without joining the hit-size population.
    const owner = hit.closest(hitOwnerSelector);
    return !owner || owner === el;
  }
  function clippedBounds(el) {
    const r = el.getBoundingClientRect();
    let { left, right, top, bottom } = r;
    for (let parent = el.parentElement; parent && parent !== doc.body && parent !== doc.documentElement; parent = parent.parentElement) {
      const css = style(parent);
      if (css.display === "contents" || css.display === "inline") continue;
      const box = parent.getBoundingClientRect();
      if (/^(clip|hidden|auto|scroll)$/.test(css.overflowX)) {
        left = Math.max(left, box.left + parent.clientLeft);
        right = Math.min(right, box.left + parent.clientLeft + parent.clientWidth);
      }
      if (/^(clip|hidden|auto|scroll)$/.test(css.overflowY)) {
        top = Math.max(top, box.top + parent.clientTop);
        bottom = Math.min(bottom, box.top + parent.clientTop + parent.clientHeight);
      }
    }
    return { left, right, top, bottom };
  }
  function inViewport(x, y) {
    return x >= 0 && y >= 0 && x < doc.documentElement.clientWidth && y < doc.documentElement.clientHeight;
  }
  function focus() {
    const el = root;
    const css = style(el);
    const rect = el.getBoundingClientRect();
    const specific = el.closest('[data-slot="stage"], [data-gallery-embedded], [data-specimen-toolbar], [data-slot="gallery-topbar"], [data-gallery-status], nav, [role="dialog"]');
    const token = css.getPropertyValue("--ole-focus-ring").trim();
    const composerFocusContainer = el.matches('[data-slot="composer-input"]') ? el.closest('[data-slot="composer"]') : null;
    const inputFocusContainer = el.matches('span[data-slot="input-control"] > input[data-slot="input"]') ? el.parentElement : null;
    const indicators = [el, composerFocusContainer, inputFocusContainer].filter(Boolean);
    const candidates = indicators.flatMap((indicator) => {
      const paintStyle = style(indicator);
      const bounds = indicator.getBoundingClientRect();
      const outline = parseFloat(paintStyle.outlineWidth);
      const parentColor = surface(indicator.parentElement);
      const layers = shadowLayers(paintStyle.boxShadow).filter((layer) => !layer.inset && layer.spread >= 1);
      const outside = parseFloat(paintStyle.outlineOffset) + outline;
      if (!["none", "hidden"].includes(paintStyle.outlineStyle) && outline >= 1 && color(paintStyle.outlineColor)[3] > 0) {
        layers.push({ layer: paintStyle.outline, paint: paintStyle.outlineColor, spread: outside, x: 0, y: 0 });
      }
      const clipped = clippedBounds(indicator);
      return layers.map(({ layer, paint, spread, x: shiftX, y: shiftY }) => {
        const distance = Math.max(1, spread - 1);
        const centerX = (bounds.left + bounds.right) / 2 + shiftX;
        const centerY = (bounds.top + bounds.bottom) / 2 + shiftY;
        const probes = [
          [centerX, bounds.top - distance + shiftY, "top", clipped.top > bounds.top],
          [centerX, bounds.bottom + distance + shiftY, "bottom", clipped.bottom < bounds.bottom],
          [bounds.left - distance + shiftX, centerY, "left", clipped.left > bounds.left],
          [bounds.right + distance + shiftX, centerY, "right", clipped.right < bounds.right],
        ];
        const available = probes.filter(([x, y, , isClipped]) => {
          if (!inViewport(x, y) || isClipped) return false;
          const hit = doc.elementFromPoint(x, y);
          return hit === indicator || hit?.contains(indicator) || indicator.contains(hit);
        }).map(([x, y, side]) => ({ x: round(x), y: round(y), side }));
        return {
          indicator: part(indicator), layer, paint, spread, contrastRatio: contrast(paint, parentColor), available,
          matchesPublicToken: token !== "" && color(token).join(",") === color(paint).join(","),
        };
      });
    });
    return {
      label: label(el), target: part(el), region: specific ? part(specific) : "chrome",
      actual: doc.activeElement === el, focusVisible: el.matches(":focus-visible"),
      selected: [el.getAttribute("aria-selected"), el.getAttribute("aria-checked"), el.getAttribute("aria-pressed"), el.getAttribute("data-state")].some((value) => ["true", "checked", "active", "on", "selected"].includes(value)),
      rect: size(el), token, outline: css.outline, boxShadow: css.boxShadow,
      targetHit: inViewport(rect.left + rect.width / 2, rect.top + rect.height / 2)
        && owns(el, rect.left + rect.width / 2, rect.top + rect.height / 2),
      candidates,
    };
  }
  if (action === "focus") return focus();
  if (action === "paint") return surface(root).slice(0, 3).map((channel) => Math.round(channel * 255)).join(",");
  if (action === "text-contrast") {
    const background = surface(root);
    const foreground = style(root).color;
    const a = luminance(composite(color(foreground), background));
    const b = luminance(background);
    return { foreground, background: background.slice(0, 3).map((channel) => Math.round(channel * 255)),
      ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
  }

  const structuralSelector = [
    "section", "article", "header", "footer", "main", "aside", "nav", "iframe", "form", "fieldset",
    '[data-slot="card"]', '[class~="border"]', '[class*="card"]', '[class*="panel"]',
    '[role="toolbar"]', '[role="dialog"]', '[role="menu"]', '[role="listbox"]', '[role="tooltip"]',
    '[data-slot*="layout"]', '[data-slot*="panel"]', '[data-slot*="scroll"]', '[data-slot*="popup"]',
    '[data-slot="stage"]', '[data-visual-scope]', "[data-specimen-toolbar]", "[data-gallery-status]", "[data-gallery-embedded]",
    '[class*="stage"]', '[class*="canvas"]', '[class*="frame"]', '[class*="surface"]', '[class*="shell"]',
  ].join(",");
  const structural = find(root, structuralSelector).filter((el) => !el.matches(controlSelector) && !el.closest("svg"));
  if (!structural.includes(root)) structural.unshift(root);
  const portals = [...doc.querySelectorAll("[data-gallery-stage-portals], [data-gallery-embedded-portals]")].filter((el) =>
    limits.id && (el.getAttribute("data-gallery-stage-portals") === limits.id || el.closest("[data-gallery-embedded]") === root));
  const shadowSurfaces = [...new Set([...structural, ...portals.flatMap((el) => find(el, structuralSelector))])];
  const relative = root.getBoundingClientRect();
  const edgeCache = new Map();
  const edges = [];
  for (const el of structural) {
    if (limits.ownOnly && el !== root) continue;
    const css = style(el);
    const box = el.getBoundingClientRect();
    const named = part(el);
    const lines = [
      ["h", box.top - relative.top, box.left - relative.left, box.right - relative.left, "Top"],
      ["h", box.bottom - relative.top, box.left - relative.left, box.right - relative.left, "Bottom"],
      ["v", box.left - relative.left, box.top - relative.top, box.bottom - relative.top, "Left"],
      ["v", box.right - relative.left, box.top - relative.top, box.bottom - relative.top, "Right"],
    ].flatMap(([axis, position, start, end, side]) => {
      const width = parseFloat(css["border" + side + "Width"]);
      const paint = css["border" + side + "Color"];
      if (!width || color(paint)[3] === 0 || end - start < limits.seam.minSharedRunPx) return [];
      return [{ axis, position: round(position), start: round(start), end: round(end), side, part: named, width, paint }];
    });
    edges.push(...lines);
    edgeCache.set(el, lines);
  }
  const primitive = '[role="toolbar"], [role="dialog"], [role="menu"], [data-specimen-toolbar], [data-slot="composer"], [data-slot="progress"], [data-slot="scroll-area-scrollbar"], [data-slot="input-group"]';
  const closed = new Set([...edgeCache].filter(([el, lines]) =>
    lines.length === 4 && !el.matches(primitive)
    && el.getBoundingClientRect().height >= limits.seam.minSharedRunPx
    && el.getBoundingClientRect().width >= limits.seam.minSharedRunPx).map(([el]) => el));
  const ancestorChain = (el) => {
    const chain = [];
    for (let ancestor = el; ancestor && root.contains(ancestor); ancestor = ancestor.parentElement) {
      if (closed.has(ancestor)) chain.unshift({ target: part(ancestor), bounds: size(ancestor) });
    }
    return chain;
  };
  const frameChains = find(root, "iframe").map((frame) => ({
    id: frame.getAttribute("data-gallery-embedded-stage"), chain: ancestorChain(frame),
  }));
  const chains = [...closed].map(ancestorChain).sort((a, b) => b.length - a.length);
  let maxLayers = edges.length ? 1 : 0;
  const seamExamples = [];
  for (const axis of ["h", "v"]) {
    const candidates = edges.filter((edge) => edge.axis === axis).sort((a, b) => a.position - b.position);
    for (const [index, first] of candidates.entries()) {
      const neighbors = [first];
      for (let offset = index + 1; offset < candidates.length; offset++) {
        const edge = candidates[offset];
        if (edge.position - first.position > limits.seam.maxAdjacentDistancePx) break;
        if (Math.min(first.end, edge.end) - Math.max(first.start, edge.start) >= limits.seam.minSharedRunPx) neighbors.push(edge);
      }
      for (const start of new Set(neighbors.map((line) => line.start))) {
        const overlapping = neighbors.filter((line) => start >= line.start && start + limits.seam.minSharedRunPx <= line.end);
        maxLayers = Math.max(maxLayers, overlapping.length);
        if (overlapping.length > limits.seam.maxLayers && seamExamples.length < 10
          && !seamExamples.some((items) => items.length === overlapping.length && items.every((item, i) => item === overlapping[i]))) seamExamples.push(overlapping);
      }
    }
  }
  const shadows = shadowSurfaces.flatMap((el) => {
    const css = style(el);
    const layers = shadowLayers(css.boxShadow).filter(({ inset }) => !inset);
    const overlay = el.matches('[role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-slot*="popup"]')
      || ["sticky", "fixed"].includes(css.position);
    return layers.length ? [{ target: part(el), overlay, layers: layers.map(({ layer }) => layer) }] : [];
  });

  const chartContent = 'canvas, svg:not([aria-hidden="true"]), img, video, math, mjx-container, math-field, [role="progressbar"], hr';
  function fill(el, type) {
    const rect = el.getBoundingClientRect();
    const css = style(el);
    const top = rect.top + el.clientTop + parseFloat(css.paddingTop);
    const height = el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    if (height < 1) return null;
    const bottom = top + height;
    const ranges = [];
    const walker = doc.createTreeWalker(el, view.NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const p = node.parentElement;
      if (!node.textContent.trim() || !p || p.matches("style, script") || p.closest('[aria-hidden="true"], [hidden], .sr-only') || !visible(p)) continue;
      if (p.closest(controlSelector)) continue;
      const range = doc.createRange();
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) if (box.width && box.height) ranges.push(box);
    }
    for (const item of find(el, controlSelector + "," + chartContent)) {
      if (!item.closest('[aria-hidden="true"]')) ranges.push(item.getBoundingClientRect());
    }
    const intervals = ranges.filter((r) => r.bottom > top && r.top < bottom).map((r) => [Math.max(top, r.top), Math.min(bottom, r.bottom)]).sort((a, b) => a[0] - b[0]);
    let bottomEdge = top;
    let occupied = 0;
    for (const [a, b] of intervals) {
      occupied += Math.max(0, b - Math.max(a, bottomEdge));
      bottomEdge = Math.max(bottomEdge, b);
    }
    return { type, target: part(el), heightPx: round(height), contentFragments: intervals.length, ratioPct: round((bottomEdge - top) / height * 100), occupiedRowsPct: round(occupied / height * 100), bottomGapPx: round(bottom - bottomEdge) };
  }
  const fixedContent = [
    ".agent-scroll-stage", ".agent-input-history", ".agent-paper-stage",
    ".agent-paper-list", '[data-slot="split-review-primary"]', '[data-slot="split-review-secondary"]',
    "[data-m5-fill-region]",
  ].join(",");
  const fillAreas = [fill(root, "root"), ...find(root, fixedContent).filter((el) => el !== root).map((el) => fill(el, "internal"))].filter(Boolean);
  const heading = (el) => ({
    target: part(el), label: label(el), role: el.getAttribute("aria-level") || el.tagName.toLowerCase(),
    fontPx: parseFloat(style(el).fontSize), weight: style(el).fontWeight, contentWidthPx: size(el).width,
  });
  const headings = find(root, 'h1,h2,h3,h4,h5,h6,[role="heading"]').map(heading);
  const metadata = find(root, '[data-typography-role="metadata"], [data-slot="meta"] code, time').map(heading);
  const toolbarRows = find(root, '[data-specimen-toolbar], .b-stage-tools, .showcase-actions, [data-slot="workbench-focus-toolbar"], [data-slot="workbench-list-tools"], [role="toolbar"]').map((el) => {
    const controls = find(el, controlSelector).filter(control);
    const canvasToolbar = el.matches('[data-specimen-toolbar][aria-label="预览画布工具栏"]');
    const verticalBands = [];
    if (canvasToolbar) {
      const boxes = controls.map((node) => node.getBoundingClientRect()).sort((a, b) => a.top - b.top);
      for (const { top, bottom } of boxes) {
        const previous = verticalBands.at(-1);
        if (previous && top < previous.bottom) previous.bottom = Math.max(previous.bottom, bottom);
        else verticalBands.push({ top, bottom });
      }
    }
    return {
      target: part(el), shell: el.matches("[data-specimen-toolbar]"), shellActions: el.matches(".b-stage-tools"),
      auditHeader: el.matches(".showcase-actions"), canvasToolbar, role: el.getAttribute("role"),
      heightPx: size(el).height, controls: controls.length,
      ...canvasToolbar && { controlRows: verticalBands.length },
    };
  });
  const cellPadding = [...new Set(find(root, '[data-slot="workbench-list-body"] tbody td').map((el) => {
    const css = style(el);
    return String(parseFloat(css.paddingTop)) + "/" + String(parseFloat(css.paddingBottom));
  }))];
  const targets = find(root, controlSelector).filter(control);
  const debug = [...new Set([...find(root, controlSelector), ...portals.flatMap((el) => find(el, controlSelector))])].flatMap((el) => {
    if (el.closest("[data-specimen-toolbar]")) return [];
    const name = label(el);
    const marked = el.matches('[data-role="sandbox-control"], [data-debug], [data-demo-control]')
      || el.closest('[data-slot="sandbox-controls"]');
    const inventoried = new Set(limits.debugLabels ?? []).has(name);
    const diagnostic = /^(?:重置演示|重置样例|演示设置|状态探针|布局探针|场景预置|模拟|注入|强制|诊断开关|填充演示|清空样例|生成测试|debug|simulate|reset demo)/i.test(name);
    return marked || diagnostic || inventoried ? [{ label: name, target: part(el), marked: Boolean(marked), inventoried }] : [];
  });

  const hitWarnings = [];
  const measuredHits = [];
  let notInViewport = 0;
  let clippedAway = 0;
  let blocked = 0;
  let overlapPairs = 0;
  let viewportProbed = 0;
  const hitRects = [];
  for (const el of targets) {
    const { left, right, top, bottom } = clippedBounds(el);
    const box = el.getBoundingClientRect();
    if (right <= left || bottom <= top) {
      clippedAway++;
      if (limits.flagViewportClipping && box.right > 0 && box.left < doc.documentElement.clientWidth
        && box.bottom > 0 && box.top < doc.documentElement.clientHeight) {
        hitWarnings.push({ label: label(el), reason: "clipped within viewport", borderBoxPx: [round(box.width), round(box.height)] });
      }
      continue;
    }
    const width = round(right - left);
    const height = round(bottom - top);
    const min = Math.min(width, height);
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const probes = [[cx, cy], [left + 2, cy], [right - 2, cy], [cx, top + 2], [cx, bottom - 2]].filter(([x, y]) => inViewport(x, y));
    const blockedPoints = probes.filter(([x, y]) => !owns(el, x, y)).map(([x, y]) => ({ x: round(x), y: round(y), hit: doc.elementFromPoint(x, y)?.closest(controlSelector)?.getAttribute("aria-label") ?? doc.elementFromPoint(x, y)?.tagName }));
    if (probes.length) viewportProbed++;
    else notInViewport++;
    if (blockedPoints.length) blocked++;
    measuredHits.push({ label: label(el), widthPx: width, heightPx: height, effectiveMinPx: min, pointerProbes: probes.length, blockedPoints });
    if (width < limits.hit.minWidthPx || height < limits.hit.minHeightPx || blockedPoints.length) {
      hitWarnings.push({ label: label(el), widthPx: width, heightPx: height, borderBoxPx: [round(box.width), round(box.height)], blockedPoints });
    }
    if (probes.length) hitRects.push({ el, left, right, top, bottom });
  }
  for (const [index, a] of hitRects.entries()) {
    for (const b of hitRects.slice(index + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) overlapPairs++;
    }
  }
  const hit = {
    candidates: targets.length, measured: measuredHits.length, viewportProbed, notInViewport, clippedAway, blocked, overlapPairs,
    minPx: measuredHits.length ? Math.min(...measuredHits.map((item) => item.effectiveMinPx)) : null,
    smallest: measuredHits.sort((a, b) => a.effectiveMinPx - b.effectiveMinPx).slice(0, 10),
    warningCount: hitWarnings.length,
    warnings: hitWarnings.slice(0, 20),
  };
  const paper = find(root, '[data-ole-context="paperForcedLight"], [data-paper-context="paperForcedLight"]').filter((el) =>
    !el.parentElement?.closest('[data-ole-context="paperForcedLight"], [data-paper-context="paperForcedLight"]'));
  const rulerTracks = find(root, '.prism-paper-top, .prism-paper-left, .prism-ruler-top, .prism-ruler-left, [data-slot="workbench-focus-ruler-top"], [data-slot="workbench-focus-ruler-left"]');
  const rulerSets = new Set(rulerTracks.map((el) => el.closest('.prism-ruler-shell, [data-slot="workbench-focus-frame"]') || el.parentElement));
  const outerPaperTools = find(root, '[data-slot="workbench-focus-toolbar"], .agent-paper-toolbar, .focus-paper-toolbar, [data-paper-toolbar]').filter((el) => !el.closest('[data-ole-context="paperForcedLight"]'));
  const media = find(root, "img, math, mjx-container, math-field").filter((el) => el.closest('[data-ole-context="paperForcedLight"]'))
    .map((el) => ({ target: part(el), luminance: round(luminance(surface(el))) }));
  const titleNodes = find(root, "[data-specimen-title], .specimen-title, .showcase-identity > :is(h2,h3)");
  const mode = root.getAttribute("data-stage-mode") || root.getAttribute("data-specimen-mode")
    || root.closest("[data-stage-mode]")?.getAttribute("data-stage-mode");
  return {
    bounds: size(root), mode, nonempty: root.childElementCount > 0 && relative.height > 0,
    visibleTheme: root.closest("[data-ole-context]")?.getAttribute("data-ole-context") || doc.documentElement.getAttribute("data-ole-context"),
    seam: { maxLayers, maxClosedDepth: chains[0]?.length ?? 0, deepest: chains.slice(0, 5), frameChains, count: edges.length, examples: seamExamples, boundary: edges.filter((edge) =>
      Math.abs(edge.position) <= limits.seam.maxAdjacentDistancePx
      || Math.abs(edge.position - (edge.axis === "h" ? relative.height : relative.width)) <= limits.seam.maxAdjacentDistancePx).slice(0, 40) },
    shadows, fillAreas, headings, metadata, specimenTitles: titleNodes.map(heading),
    typographyTokens: Object.fromEntries(limits.typoTokens.map((token) => [token, parseFloat(style(root).getPropertyValue(token)) || null])) ,
    toolbarRows, cellPadding, debug, hit,
    paper: { surfaces: paper.map((el) => ({ target: part(el), luminance: round(luminance(surface(el))), widthPx: size(el).width })),
      rulerSets: rulerSets.size, rulerTracks: rulerTracks.map((el) => ({ target: part(el), ...size(el) })),
      tools: outerPaperTools.map((el) => ({ target: part(el), luminance: round(luminance(surface(el))) })), media },
    styles: { maxWidth: style(root).maxWidth, width: style(root).width, position: style(root).position },
    scroll: { x: root.scrollWidth - root.clientWidth, y: root.scrollHeight - root.clientHeight },
  };
}

export function measureLayoutBalance(main, { railSelector, primarySelector, contentSelector }) {
  const document = main.ownerDocument;
  const rail = document.querySelector(railSelector);
  const primary = main.querySelector(primarySelector);
  const content = primary?.querySelector(contentSelector);
  const bounds = (element) => {
    if (!element?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
    const { left, right, width, height } = element.getBoundingClientRect();
    return { left, right, width, height };
  };
  const outer = bounds(main);
  const left = outer.left + main.clientLeft;
  const right = left + main.clientWidth;
  const root = document.documentElement;
  return {
    main: { left, right, width: main.clientWidth },
    canvasGutterPx: parseFloat(getComputedStyle(main.querySelector(".gallery-canvas")).paddingInlineStart),
    rail: bounds(rail),
    primary: bounds(primary),
    content: bounds(content),
    viewport: { width: root.clientWidth, overflow: root.scrollWidth - root.clientWidth },
  };
}

export function measureSpecimenSandwich(group) {
  const sheet = group.querySelector('[data-slot="ruler-sheet"]');
  const toolbar = group.querySelector(sheet ? ".b-stage-tools" : "[data-specimen-toolbar]");
  const body = group.querySelector(sheet ? "[data-stage-id]" : "[data-specimen-body]");
  const presets = group.querySelector(sheet ? '[aria-label="场景预设"]' : "[data-specimen-presets]");
  const content = body?.querySelector(sheet ? "[data-stage-state]" : "iframe[data-gallery-embedded-stage]");
  if (!toolbar || !body || !content || !presets) throw new Error("Missing stage tools, component card, rendered component or presets");
  const document = group.ownerDocument;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const border = (element) => {
    const css = document.defaultView.getComputedStyle(element);
    return Object.fromEntries(["Top", "Right", "Bottom", "Left"].map((edge) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = css["border" + edge + "Color"];
      context.fillRect(0, 0, 1, 1);
      const visible = context.getImageData(0, 0, 1, 1).data[3] > 0;
      return [edge.toLowerCase(), visible ? parseFloat(css["border" + edge + "Width"]) : 0];
    }));
  };
  const bounds = (element) => {
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    return { left, right, top, bottom, width, height };
  };
  const background = (element) => {
    const layers = [];
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
      layers.push(getComputedStyle(ancestor).backgroundColor);
    }
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "white";
    context.fillRect(0, 0, 1, 1);
    for (const paint of layers.reverse()) {
      context.fillStyle = paint;
      context.fillRect(0, 0, 1, 1);
    }
    return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3).join(",");
  };
  const tools = [...toolbar.querySelectorAll('button, a[href], [role="combobox"]')]
    .filter((node) => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
    .map(bounds).filter(({ width, height }) => width > 0 && height > 0);
  if (!tools.length) throw new Error("Missing visible stage controls");
  const toolUnion = {
    left: Math.min(...tools.map(({ left }) => left)), right: Math.max(...tools.map(({ right }) => right)),
    top: Math.min(...tools.map(({ top }) => top)), bottom: Math.max(...tools.map(({ bottom }) => bottom)),
  };
  if (sheet) {
    const controlRow = group.querySelector(".b-stage-control-row");
    const canvas = sheet.querySelector('[data-slot="ruler-sheet-canvas"]');
    const top = sheet.querySelector('[data-slot="ruler-sheet-top"]');
    const left = sheet.querySelector('[data-slot="ruler-sheet-left"]');
    const projection = '[data-slot="ruler-sheet-projection"]';
    const topProjection = top?.querySelector(projection);
    const leftProjection = left?.querySelector(projection);
    if (!controlRow || !canvas || !top || !left || !topProjection || !leftProjection) {
      throw new Error("Missing engineering controls, ruler or specimen projection");
    }
    return {
      type: "inline-ruler",
      borders: { stage: border(sheet), body: border(body), content: border(content) },
      backgrounds: { page: background(group.parentElement), stage: background(sheet), body: background(body),
        component: background(content), presets: background(presets) },
      bounds: { group: bounds(group), stage: bounds(sheet), body: bounds(body), content: bounds(content),
        canvas: bounds(canvas), controlRow: bounds(controlRow), tools: toolUnion, presets: bounds(presets),
        top: bounds(top), left: bounds(left),
        topProjection: bounds(topProjection), leftProjection: bounds(leftProjection) },
    };
  }
  return {
    borders: { stage: border(group), body: border(body), iframe: border(content) },
    backgrounds: { page: background(group.parentElement), stage: background(group), body: background(body), presets: background(presets) },
    bounds: { stage: bounds(group), body: bounds(body), iframe: bounds(content), tools: toolUnion, presets: bounds(presets) },
  };
}
