const galleryAuditCatalog = 'apps/gallery/src/gallery-catalog.ts';
const galleryAuditPackCatalog = 'apps/gallery/src/gallery-pack-e-catalog.ts';
const galleryAuditSelection = 'docs/governance/ole-design-spec/02-components/selection-guide.md';
const galleryAuditOrigin = 'http://127.0.0.1:5188/';
const galleryAuditGroups = new Map([
  ['会话与输入', 'conversation-and-input'], ['消息与审批', 'messages-and-approval'],
  ['题目与工作面', 'questions-and-work-surface'], ['视觉基础', 'foundations'],
  ['导航与选择', 'navigation-and-selection'], ['提示与浮层', 'feedback-and-overlays'],
  ['数据与布局', 'data-and-layout'], ['Agent 组件', 'agent-components'], ['工作台场景', 'workbench-fixtures'],
]);

function galleryAuditSourceRef(repo, revision, path, line, blobId) {
  return { repo, revision, path, ...(line && { line }), ...(blobId && { blobId }) };
}

const galleryAuditViewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];

function galleryAuditActive(page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    return { id: active?.id || null, label: active?.getAttribute('aria-label'), role: active?.getAttribute('role'),
      text: active?.tagName === 'BODY' ? null : active?.textContent?.trim().slice(0, 150), tag: active?.tagName };
  });
}

function galleryAuditGeometry(page) {
  return page.evaluate(() => {
    function rect(element) {
      if (!element) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const netWidth = element.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
      return { x, y, width, height, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth,
        netWidth, visible: element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
        overflowX: style.overflowX, fontSize: style.fontSize, fontWeight: style.fontWeight };
    }
    const top = document.querySelector('header:has(.gallery-view-navigation)');
    const rail = document.querySelector('nav[aria-label="组件目录"]');
    const drawer = document.querySelector('[role="dialog"]:has(#component-directory-search)');
    const main = document.querySelector('main:has(#gallery-main)') ?? document.querySelector('main');
    return { root: rect(document.documentElement), innerWidth, innerHeight, zoom: devicePixelRatio,
      topBar: rect(top), rail: rect(rail), drawer: rect(drawer), main: rect(main), canvas: rect(document.querySelector('#gallery-main')),
      title: rect(document.querySelector('main h1, #gallery-main h1')), stage: {
        teacherTopBarNetWidth: rect(document.querySelector('#teacher-topbar .demo-canvas'))?.netWidth ?? null,
        shellMainNetWidth: rect(main)?.netWidth ?? null,
      } };
  });
}

function galleryAuditDirectoryRows(page) {
  return page.evaluate(() => {
    const shown = (element) => element?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const directory = [...document.querySelectorAll('.component-directory')].find(shown);
    if (!directory) return null;
    const count = directory.querySelector('.directory-count')?.textContent.trim();
    const links = (element) => [...element.querySelectorAll('li > a')].filter(shown).map((link) => {
      const range = document.createRange();
      range.selectNodeContents(link);
      const lines = new Set([...range.getClientRects()].filter((line) => line.width > 0).map(({ top }) => Math.round(top))).size;
      return { legacyUrl: link.getAttribute('href'), resolvedUrl: link.href, label: link.textContent.trim(), lines,
        current: link.getAttribute('aria-current'), className: link.className };
    });
    const groups = [...directory.querySelectorAll('.directory-group')].filter(shown).map((group) => {
      const heading = group.querySelector('h2');
      const style = getComputedStyle(heading);
      return { label: [...heading.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent.trim()).join(' '),
        caption: heading.textContent.trim(), count: Number(heading.querySelector('span')?.textContent), links: links(group),
        foreground: style.color, opacity: style.opacity, ariaDisabled: group.getAttribute('aria-disabled') };
    });
    return { count, groups, links: links(directory) };
  });
}

function galleryAuditRegistration(page, assets) {
  return page.evaluate((assets) => {
    const selectors = {
      directory: '.component-directory', desktopRail: 'nav[aria-label="组件目录"]',
      mobileDrawer: '[role="dialog"]:has(#component-directory-search)',
      workbenchQuickEntries: '.gallery-quick-entries nav[aria-label="工作台场景"]',
      agentQuickEntries: '.gallery-quick-entries nav[aria-label="Agent 场景"]',
    };
    const visible = (element) => element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
      !element.closest('[hidden],[aria-hidden="true"],[inert]');
    const routeKey = (href) => { const url = new URL(href, location.href); return `${url.search}${url.hash}`; };
    const registrations = (links) => {
      const counts = new Map();
      for (const link of links) counts.set(routeKey(link.href), (counts.get(routeKey(link.href)) ?? 0) + 1);
      return [...counts].map(([legacyUrl, count]) => ({ legacyUrl, count }));
    };
    const linksByHost = Object.fromEntries(Object.entries(selectors).map(([host, selector]) => {
      const elements = [...document.querySelectorAll(selector)];
      const active = elements.filter(visible);
      return [host, { count: elements.length, visibleCount: active.length,
        routes: registrations(elements.flatMap((element) => [...element.querySelectorAll('a[href]')])) }];
    }));
    const byBareId = new Map();
    for (const asset of assets) byBareId.set(asset.bareId, [...(byBareId.get(asset.bareId) ?? []), asset]);
    const sharedBareIds = [...byBareId].filter(([, records]) => records.length > 1).map(([bareId, routes]) => ({
      bareId, routes: routes.map(({ canonicalId, legacyUrl, kind }) => ({ canonicalId, legacyUrl, kind, directoryOccurrences:
        linksByHost.directory.routes.find((record) => record.legacyUrl === routeKey(legacyUrl))?.count ?? 0 })),
      resolution: 'distinct-routes-and-target-hosts',
    }));
    const expected = new Set(assets.map(({ legacyUrl }) => routeKey(legacyUrl)));
    const duplicateRoutes = linksByHost.directory.routes.filter(({ legacyUrl, count }) => count > 1 && expected.has(legacyUrl));
    const missingRoutes = [...expected].filter((legacyUrl) => !linksByHost.directory.routes.some((route) => route.legacyUrl === legacyUrl));
    const duplicateHomeTargets = assets.filter(({ kind }) => kind === 'home').map(({ bareId, canonicalId }) => ({
      bareId, canonicalId, count: document.querySelectorAll(`[id="${bareId}"]`).length,
    })).filter(({ count }) => count > 1);
    const crossHostReferences = linksByHost.directory.routes.flatMap(({ legacyUrl }) => {
      const hosts = ['workbenchQuickEntries', 'agentQuickEntries'].filter((host) =>
        linksByHost[host].routes.some((entry) => entry.legacyUrl === legacyUrl));
      return hosts.length ? [{ legacyUrl, hosts: ['directory', ...hosts] }] : [];
    });
    const duplicateDirectoryHosts = linksByHost.directory.visibleCount > 1 || linksByHost.directory.count > 1;
    return { status: duplicateRoutes.length || duplicateHomeTargets.length || duplicateDirectoryHosts ? 'duplicate-confirmed' :
      missingRoutes.length || linksByHost.directory.visibleCount !== 1 ? 'incomplete' : 'no-live-duplicate',
      expectedUrlCount: expected.size, observedDirectoryUrlCount: linksByHost.directory.routes.length, distinctBareIds: byBareId.size,
      sharedBareIds, linksByHost, duplicateRoutes, duplicateHomeTargets, duplicateDirectoryHosts, missingRoutes, crossHostReferences,
      historicalScreenshotOrigin: 'not-verifiable-no-original-capture',
    };
  }, assets.map(({ bareId, canonicalId, legacyUrl, kind }) => ({ bareId, canonicalId, legacyUrl, kind })));
}

function galleryAuditReviewRows(page) {
  return page.evaluate(() => {
    const index = document.querySelector('.review-index');
    if (!index) return null;
    const links = (element) => [...element.querySelectorAll('a.review-example')].filter((link) =>
      link.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })).map((link) => ({
      legacyUrl: link.getAttribute('href'), resolvedUrl: link.href, label: link.textContent.trim(),
      action: link.parentElement.querySelector('p')?.textContent.trim(),
    }));
    return { title: document.querySelector('#gallery-main h1')?.textContent.trim(),
      selectedView: document.querySelector('.gallery-view-navigation a[aria-current="page"]')?.getAttribute('href'),
      count: index.querySelector('.directory-count')?.textContent.trim(), links: links(index),
      groups: [...index.querySelectorAll(':scope > section[aria-labelledby]')].map((element) => {
        const anchor = element.getAttribute('aria-labelledby');
        return { anchor, label: document.getElementById(anchor)?.textContent.trim(), count: links(element).length,
          sourceDisclosureCount: element.querySelectorAll('.guide-sources > summary').length };
      }) };
  });
}

async function galleryAuditVisit(page, directUrl, entry) {
  const evidence = { canonicalId: entry.canonicalId, legacyUrl: entry.legacyUrl, url: directUrl, renderer: entry.renderer,
    expected: entry.expected, action: entry.action };
  let actual;
  const finish = (status, defect = null, disposition = null) => ({ ...evidence, actual: actual ?? null, status, defect, disposition });
  try {
    const response = await page.goto(directUrl, { waitUntil: 'domcontentloaded', timeout: 6500 });
    evidence.http = response ? { status: response.status(), mime: response.headers()['content-type'] ?? null } : null;
    evidence.finalUrl = page.url();
    if (response && (!response.ok() || !/^(?:application\/xhtml\+xml|text\/html)\b/i.test(evidence.http.mime ?? ''))) {
      return finish('access-failed', 'document response is not a successful HTML response', 'Phase 1 G1 production routing');
    }
    try { await page.locator(entry.expected.selector).first().waitFor({ state: 'visible', timeout: 2500 }); } catch {}
    actual = await page.evaluate(({ selector, headingSelector, targetMarker, actionSelector, kind }) => {
      const visible = (element) => element?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      const matches = [...document.querySelectorAll(selector)];
      const target = matches.find(visible);
      const gallery = document.querySelector('#gallery-main, .layout-fixture');
      const heading = headingSelector ? target?.querySelector(headingSelector) : target?.querySelector('h1');
      const bar = document.querySelector('header:has(.gallery-view-navigation)');
      const box = (heading ?? target)?.getBoundingClientRect();
      const actions = target ? [...target.querySelectorAll(actionSelector)].filter((node) =>
        visible(node) && !node.closest('details:not([open]),[inert],[aria-hidden="true"]') && !node.matches('[disabled],[aria-disabled="true"]')) : [];
      const label = (node) => String(node.getAttribute('aria-label') || node.getAttribute('title') || node.getAttribute('placeholder') || node.textContent || '').trim().slice(0, 120);
      const refs = target ? [...target.querySelectorAll('a[href*="sources/"]')].map((node) => ({ href: node.href, label: label(node) })) : [];
      const marker = targetMarker ? [...(target?.querySelectorAll(targetMarker) ?? [])].filter(visible) : [];
      return { appMounted: Boolean(gallery && visible(gallery)), count: matches.length, visible: Boolean(target), targetId: target?.id || null,
        selectedFixture: target?.getAttribute('data-fixture') ?? null, selectedExample: target?.getAttribute('data-gallery-example') ?? null,
        heading: heading?.textContent.trim() ?? null, headingVisible: Boolean(visible(heading)), markerCount: marker.length,
        actionCount: actions.length, actionSamples: actions.slice(0, 12).map((node) => ({ label: label(node), tag: node.tagName,
          role: node.getAttribute('role'), slot: node.getAttribute('data-slot'), href: node.getAttribute('href') })),
        targetTop: kind === 'home' ? box?.top ?? null : null, topBarBottom: bar?.getBoundingClientRect().bottom ?? null,
        viewportHeight: innerHeight, sourceLinks: refs };
    }, { ...entry.expected, kind: entry.kind });
  } catch (error) {
    return finish('access-failed', error.message, 'Phase 1 G1 production routing');
  }
  const requested = new URL(directUrl);
  const final = new URL(evidence.finalUrl);
  if (!actual.appMounted) return finish('access-failed', 'document did not mount a visible Gallery host', 'Phase 1 G1 production routing');
  if (requested.pathname !== final.pathname || requested.search !== final.search || requested.hash !== final.hash || actual.count !== 1 ||
    !actual.visible || (entry.expected.heading && (!actual.headingVisible || actual.heading !== entry.expected.heading)) ||
    (entry.expected.targetMarker && !actual.markerCount) || (entry.kind === 'home' &&
      (actual.targetTop < actual.topBarBottom - 1 || actual.targetTop >= actual.viewportHeight))) {
    return finish('wrong-target', 'route, rendered heading, distinct target, or sample marker differs from the frozen mapping', 'Phase 2 navigation and sample registration');
  }
  if (!actual.actionCount) return finish('missing-action', 'no enabled visible action or required readable state inside the sample', 'Phase 1 pilot or Phase 2 renderer migration');
  return finish('passed');
}

async function galleryAuditScreenshot(page, evidenceDir, filename) {
  if (!evidenceDir) return null;
  const [{ mkdir }, { resolve }, { createHash }] = await Promise.all([import('node:fs/promises'), import('node:path'), import('node:crypto')]);
  await mkdir(evidenceDir, { recursive: true });
  const png = await page.screenshot({ path: resolve(evidenceDir, filename), animations: 'disabled', caret: 'hide', timeout: 6000 });
  return { filename, sha256: createHash('sha256').update(png).digest('hex') };
}

async function galleryAuditSampleAction(page, open, id) {
  const result = { id };
  try {
    await open(`./#${id}`);
    const sample = page.locator(`#${id}`);
    const heading = sample.getByRole('heading').first();
    await heading.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // The shell follows a cold hash one animation frame after fonts settle.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    result.geometry = await heading.evaluate((element) => ({ top: element.getBoundingClientRect().top,
      topBarBottom: document.querySelector('header:has(.gallery-view-navigation)')?.getBoundingClientRect().bottom, viewportHeight: innerHeight }));
    if (id === 'chapter-tree') {
      await sample.getByRole('combobox', { name: '章节读取' }).focus();
      await page.keyboard.press('Tab');
      await sample.getByRole('treeitem', { name: '单元导读', exact: true }).and(page.locator(':focus')).waitFor();
      await page.keyboard.press('ArrowDown');
      const item = sample.getByRole('treeitem', { name: '一次函数', exact: true });
      await item.and(page.locator(':focus')).waitFor();
      await page.keyboard.press('ArrowRight');
      const child = sample.getByRole('treeitem', { name: '认识函数图像', exact: true });
      await child.waitFor();
      result.expanded = await item.getAttribute('aria-expanded');
      await page.keyboard.press('ArrowRight');
      await child.and(page.locator(':focus')).waitFor();
      await page.keyboard.press('Enter');
      await sample.getByText('当前章节：认识函数图像', { exact: true }).waitFor();
      result.focus = await galleryAuditActive(page);
      result.result = '方向键展开一次函数，选中认识函数图像';
    } else {
      const picker = sample.getByRole('button', { name: '选择文件', exact: true });
      const chooserEvent = page.waitForEvent('filechooser');
      await picker.press('Enter');
      const chooser = await chooserEvent;
      await chooser.setFiles({ name: '审计样例.txt', mimeType: 'text/plain', buffer: Buffer.from('合成审计文本') });
      const preview = sample.getByRole('button', { name: '预览 审计样例.txt', exact: true });
      await preview.press('Enter');
      const dialog = page.getByRole('dialog');
      await dialog.getByText('合成审计文本', { exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await preview.and(page.locator(':focus')).waitFor();
      result.focus = await galleryAuditActive(page);
      result.result = '选文件、预览、Esc 关闭并回焦';
    }
    result.status = 'passed';
  } catch (error) {
    result.status = 'failed';
    result.defect = error.message;
    result.disposition = 'Phase 2 sample renderer and interaction migration';
  }
  return result;
}

async function galleryAuditOverflow(page, proposals) {
  return page.evaluate((proposals) => proposals.map((proposal) => {
    const nodes = [...document.querySelectorAll(proposal.selector)];
    const element = nodes[0];
    if (!element) return { ...proposal, count: 0 };
    const { overflowX } = getComputedStyle(element);
    const { scrollWidth, clientWidth, scrollLeft: initial } = element;
    element.scrollLeft = scrollWidth;
    const actual = element.scrollLeft;
    element.scrollLeft = initial;
    return { ...proposal, count: nodes.length, overflowX, scrollWidth, clientWidth, scrolled: actual - initial,
      visible: element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
      rootClientWidth: document.documentElement.clientWidth, rootScrollWidth: document.documentElement.scrollWidth,
      requiresHorizontalScroll: nodes.length === 1 && scrollWidth > clientWidth + 1 && actual > initial && ['auto', 'scroll'].includes(overflowX) };
  }), proposals);
}

async function inspectDirectory({ browser, url, revision, lock, evidenceDir }) {
  const A1 = { viewports: [], findings: [] };
  const A2 = { entries: [], compatibility: [], findings: [] };
  const A5 = { groups: lock.groups, scenarios: lock.scenario, viewports: [], findings: [] };
  const defects = new Set();
  const key = (href) => { const parsed = new URL(href, url); return `${parsed.search}${parsed.hash}`; };
  const canonicalOf = new Map(lock.assets.map((entry) => [key(entry.legacyUrl), entry.canonicalId]));
  canonicalOf.set('?controls=buttons#controls', 'controls');
  const ids = (rows) => rows?.links.map((link) => canonicalOf.get(key(link.resolvedUrl)) ?? null) ?? [];

  for (const viewport of galleryAuditViewports) {
    const { width, height } = viewport;
    const mobile = width < 1280;
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce', colorScheme: 'light' });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(3200);
      const opened = [];
      page.on('pageerror', (error) => opened.push({ url: page.url(), error: error.message }));
      const open = async (href) => {
        const response = await page.goto(new URL(href, url).href, { waitUntil: 'domcontentloaded', timeout: 6500 });
        await page.locator('#gallery-main, .layout-fixture').first().waitFor();
        return response;
      };
      const view = { width, height, screenshots: [], searches: [], measurements: {}, actions: [], overflowProposals: [], pageErrors: opened };
      const classification = { width, height, views: [], searches: [], scenarios: [] };
      A1.viewports.push(view);
      A5.viewports.push(classification);
      try {
        await open('./');
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        view.measurements.closed = await galleryAuditGeometry(page);
        view.overflowProposals = await galleryAuditOverflow(page, lock.assets.filter(({ kind }) => kind === 'home').flatMap(({ overflow }) => overflow || []));
        view.homeQuickEntries = await page.locator('.gallery-quick-entries nav a').evaluateAll((links) => links.map((link) =>
          ({ legacyUrl: link.getAttribute('href'), resolvedUrl: link.href, label: link.textContent.trim() })));
        view.homeShell = await page.locator('.gallery-view-navigation a[aria-current="page"]').getAttribute('href');
        view.home = await galleryAuditScreenshot(page, evidenceDir, `directory-${width}-home.png`);
        view.screenshots.push(view.home);
        const trigger = page.getByRole('button', { name: '组件目录', exact: true });
        const search = page.getByRole('searchbox', { name: '查找组件、动作或场景' });
        if (mobile) await trigger.press('Enter');
        await search.waitFor();
        view.measurements.open = await galleryAuditGeometry(page);
        view.directory = await galleryAuditDirectoryRows(page);
        view.directory.canonicalIds = ids(view.directory);
        view.directory.expectedCanonicalIds = lock.assets.map(({ canonicalId }) => canonicalId);
        view.directory.orderMatches = JSON.stringify(view.directory.canonicalIds) === JSON.stringify(view.directory.expectedCanonicalIds);
        view.directory.wrapped = view.directory.links.filter(({ lines }) => lines > 1).map(({ legacyUrl, label, lines }) => ({ legacyUrl, label, lines }));
        view.duplicateRegistration = await galleryAuditRegistration(page, lock.assets);
        if (view.duplicateRegistration.status === 'duplicate-confirmed') defects.add('duplicate-registration');
        if (!view.directory.orderMatches) defects.add('directory-entry-order-or-set');
        if (!mobile && view.directory.wrapped.length) defects.add('desktop-directory-wrap');
        if (mobile) {
          await page.keyboard.press('Escape');
          await page.getByRole('dialog', { name: '组件目录' }).waitFor({ state: 'hidden' });
          view.escapeFocus = await galleryAuditActive(page);
          await trigger.press('Enter');
          await search.waitFor();
          view.screenshots.push(await galleryAuditScreenshot(page, evidenceDir, `directory-${width}-drawer.png`));
        }
        for (const probe of lock.searches) {
          await search.fill(probe.query);
          const rows = await galleryAuditDirectoryRows(page);
          const actual = ids(rows);
          view.searches.push({ query: probe.query, expected: probe.hits, actual, links: rows?.links, groups: rows?.groups.map(({ label, count }) => ({ label, count })),
            matches: JSON.stringify(actual) === JSON.stringify(probe.hits) });
        }
        await search.fill('审计无结果abcdef012345');
        view.zeroGroups = await galleryAuditDirectoryRows(page);
        if ((view.zeroGroups?.groups.length ?? 0) !== lock.groups.length) defects.add('zero-result-groups-removed');
        await search.fill('章节树');
        await page.locator('.component-directory a[href="./#chapter-tree"]').press('Enter');
        await page.waitForURL(new URL('./#chapter-tree', url).href);
        if (mobile) {
          await page.getByRole('dialog', { name: '组件目录' }).waitFor({ state: 'hidden' });
          await page.waitForFunction(() => document.activeElement?.id === 'chapter-tree').catch(() => undefined);
        }
        view.selected = { hash: new URL(page.url()).hash, focus: await galleryAuditActive(page), directory: await galleryAuditDirectoryRows(page) };
        if (!mobile && !view.selected.directory?.links.some(({ current }) => current)) defects.add('directory-current-target-unmarked');
        await open('./#navigation-buttons');
        await page.getByRole('link', { name: '返回组件目录' }).press('Enter');
        await search.waitFor();
        await page.waitForFunction(() => document.activeElement?.id === 'component-directory-search').catch(() => undefined);
        view.returnFocus = await galleryAuditActive(page);
        if (mobile) {
          await page.keyboard.press('Escape');
          await page.getByRole('dialog', { name: '组件目录' }).waitFor({ state: 'hidden' });
          view.returnEscapeFocus = await galleryAuditActive(page);
        }
      } catch (error) { view.error = error.message; }

      view.actions.push(await galleryAuditSampleAction(page, open, mobile ? 'file-upload' : 'chapter-tree'));
      view.screenshots.push(await galleryAuditScreenshot(page, evidenceDir, `directory-${width}-${view.actions[0].id}.png`).catch(() => null));

      for (const asset of lock.assets.filter(({ kind, overflow }) => kind !== 'home' && overflow)) {
        try {
          await open(asset.legacyUrl);
          for (const control of asset.overflow[0].setup ?? []) {
            await page.getByRole('button', { name: control, exact: true }).click();
          }
          await page.locator(asset.overflow[0].selector).waitFor();
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          view.overflowProposals.push(...await galleryAuditOverflow(page, asset.overflow));
        } catch (error) {
          view.overflowProposals.push(...asset.overflow.map((proposal) => ({ ...proposal, count: 0, defect: error.message,
            disposition: 'Phase 2 sample renderer and local reflow migration' })));
        }
      }
      view.overflowProposals?.sort((left, right) => lock.assets.findIndex(({ canonicalId }) => canonicalId === left.canonicalId) -
        lock.assets.findIndex(({ canonicalId }) => canonicalId === right.canonicalId));

      try {
        for (const href of ['?view=agent', '?view=review']) {
          await open(href);
          const rows = await galleryAuditReviewRows(page);
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          const expectedGroups = href === '?view=agent' ? lock.groups.filter(({ collection }) => collection === '教师动作') : lock.groups;
          classification.views.push({ href, ...rows, hrefIds: ids(rows), expectedGroups: expectedGroups.map(({ id }) => id),
            groupsMatch: JSON.stringify(rows?.groups.map(({ anchor, label, count }) => ({ anchor, label, count }))) ===
              JSON.stringify(expectedGroups.map(({ anchor, label, count }) => ({ anchor, label, count }))),
            screenshot: await galleryAuditScreenshot(page, evidenceDir, `classification-${width}-${href.slice(6)}.png`) });
          const sourceDisclosure = page.locator('.guide-sources > summary').first();
          if (href === '?view=agent' && await sourceDisclosure.count()) {
            await sourceDisclosure.press('Enter');
            classification.views.at(-1).sourceDisclosure = await page.locator('.guide-sources[open] .review-details dt').allTextContents();
          }
        }
        for (const probe of lock.searches) {
          await page.getByRole('searchbox').fill(probe.query);
          const rows = await galleryAuditReviewRows(page);
          const actual = ids(rows);
          classification.searches.push({ query: probe.query, actual, expected: probe.hits, links: rows?.links,
            matches: JSON.stringify(actual) === JSON.stringify(probe.hits) });
        }
        classification.scenarios = view.homeQuickEntries ?? [];
        await open('./#foundations');
        classification.foundationCrossReferences = [];
        for (const ref of lock.crossReferences.filter(({ selector }) => selector)) {
          const found = page.locator(ref.selector);
          classification.foundationCrossReferences.push({ ...ref, count: await found.count(), visible: await found.first().isVisible() });
        }
      } catch (error) { classification.error = error.message; }

      if (!mobile) {
        const linkRows = [...(view.directory?.links ?? []), ...(classification.views.find(({ href }) => href === '?view=review')?.links ?? [])];
        const runtimeLinks = new Map(linkRows.map((link) => [key(link.resolvedUrl), link]));
        const ordered = [...lock.assets].sort((left, right) => (left.kind === 'home' ? 0 : 1) - (right.kind === 'home' ? 0 : 1));
        for (const entry of ordered) {
          const fromDom = runtimeLinks.get(key(entry.legacyUrl));
          const result = await galleryAuditVisit(page, fromDom?.resolvedUrl ?? new URL(entry.legacyUrl, url).href, entry);
          result.sourceLink = fromDom ?? null;
          if (result.status === 'passed' && !fromDom) {
            result.status = 'wrong-target';
            result.defect = 'frozen route opens directly but no current directory or review link resolves to it';
            result.disposition = 'Phase 2 directory and route registration';
          }
          A2.entries.push(result);
        }
        for (const compatibility of lock.compatibility) {
          const evidence = { legacyUrl: compatibility.legacyUrl, target: compatibility.target, expected: compatibility.expected };
          try {
            const response = await open(compatibility.legacyUrl);
            evidence.http = response?.status() ?? null;
            if (compatibility.selector) {
              const target = page.locator(compatibility.selector).first();
              evidence.visible = await target.isVisible();
              evidence.renderedText = evidence.visible ? (await target.innerText()).trim().slice(0, 160) : null;
              if (evidence.visible && /#review-category-\d+$/u.test(compatibility.legacyUrl)) evidence.heading = await target.evaluate((element) => ({
                id: element.id, top: element.getBoundingClientRect().top, viewportHeight: innerHeight,
                topBarBottom: document.querySelector('header:has(.gallery-view-navigation)')?.getBoundingClientRect().bottom,
              }));
            }
            evidence.focus = await galleryAuditActive(page);
            if (compatibility.legacyUrl === '?controls=buttons#controls') evidence.buttons = {
              selected: await page.getByRole('tab', { name: 'Buttons', selected: true }).isVisible(),
              iconXs: await page.getByRole('button', { name: 'Add · icon-xs' }).isVisible(),
            };
            const parameters = new URL(compatibility.legacyUrl, url).searchParams;
            const query = parameters.get('query');
            if (query !== null) {
              const rows = await galleryAuditReviewRows(page);
              evidence.matches = rows?.links ?? [];
              evidence.actualCanonicalIds = ids(rows);
              evidence.expectedCanonicalIds = lock.searches.find((search) => search.query === query)?.hits ?? null;
            }
            const reviewWidth = parameters.get('reviewWidth');
            if (reviewWidth !== null) {
              const preset = page.getByRole('button', { name: `${reviewWidth} px`, exact: true });
              evidence.reviewWidth = { value: reviewWidth, visible: await preset.isVisible(), pressed: await preset.getAttribute('aria-pressed') };
            }
            const incorrect = evidence.visible === false || (evidence.buttons && (!evidence.buttons.selected || !evidence.buttons.iconXs)) ||
              (evidence.expectedCanonicalIds && JSON.stringify(evidence.expectedCanonicalIds) !== JSON.stringify(evidence.actualCanonicalIds)) ||
              (evidence.reviewWidth && (!evidence.reviewWidth.visible || evidence.reviewWidth.pressed !== 'true'));
            evidence.status = incorrect ? 'wrong-target' : compatibility.selector || evidence.matches ? 'passed' : 'observed';
          } catch (error) { evidence.status = 'access-failed'; evidence.defect = error.message; }
          A2.compatibility.push(evidence);
        }
        try {
          const failedResources = [];
          const collect = (response) => {
            if (['script', 'stylesheet'].includes(response.request().resourceType())) {
              failedResources.push({ url: response.url(), status: response.status(), mime: response.headers()['content-type'] ?? null });
            }
          };
          page.on('response', collect);
          const deep = await page.goto(new URL('/preview/top-bar', url).href, { waitUntil: 'domcontentloaded', timeout: 6500 });
          page.off('response', collect);
          const mounted = await page.locator('#teacher-topbar').isVisible();
          A2.deepRoute = { url: page.url(), documentStatus: deep?.status() ?? null, mounted, resources: failedResources,
            disposition: 'Phase 1 G1 production routing and base path' };
        } catch (error) { A2.deepRoute = { url: new URL('/preview/top-bar', url).href, defect: error.message,
          disposition: 'Phase 1 G1 production routing and base path' }; }
      }
    } finally {
      await context.close();
    }
  }
  A1.findings = [...defects].map((id) => ({ id, disposition: 'Phase 2 directory navigation and filter states' }));
  A2.findings = A2.entries.filter(({ status }) => status !== 'passed').map(({ canonicalId, status, defect, disposition }) =>
    ({ canonicalId, status, defect, disposition }));
  A5.findings = A5.viewports.flatMap(({ width, views, searches, error }) => [
    ...views.filter(({ groupsMatch }) => !groupsMatch).map(({ href }) => ({ width, href, defect: 'group list or counts differ from frozen catalog' })),
    ...searches.filter(({ matches }) => !matches).map(({ query }) => ({ width, query, defect: 'search results differ from frozen index' })),
    ...(error ? [{ width, defect: error }] : []),
  ]);
  return { revision, A1, A2, A5 };
}

function galleryAuditRoutes(source, matches) {
  const refs = [];
  for (const [i, line] of source.split(/\r?\n/u).entries()) {
    const literalLinks = line.matchAll(/(?:https?:\/\/(?:127\.0\.0\.1|localhost):\d+\/|(?<=["'`(]))((?:\.\/)?#[-a-z0-9]+|\?(?:fixture|component|view|query|controls|teacher-area|navigation)=[^\s"'`)<>{}]+)(?=[\s"'`)<>{}]|$)/giu);
    for (const literal of literalLinks) {
      const actual = literal[0].startsWith('http') ? literal[0] : literal[1];
      const href = new URL(actual, galleryAuditOrigin);
      if ([...href.searchParams].length || href.hash) refs.push({ actual, href: `${href.search}${href.hash}`, line: i + 1 });
    }
    for (const match of line.matchAll(/Gallery\s+`([-a-z0-9]+)`/gu)) {
      const candidates = matches.filter((entry) => entry.id === match[1]);
      const entry = candidates.find(({ kind }) => kind === 'fixture') ?? candidates[0];
      if (entry) refs.push({ actual: match[0], href: entry.key, line: i + 1, kind: 'named-scenario' });
    }
  }
  return refs;
}

function galleryAuditHomeTarget(sources, id) {
  const results = [];
  for (const [path, text] of sources) {
    const anchor = new RegExp(`<(?<tag>DemoSection|section) id="${id}"(?=[\\s>])[^>]*>`, 'gu');
    const declarations = [...text.matchAll(/^(?:export )?function (\w+)\(/gmu)];
    for (const match of text.matchAll(anchor)) {
      const renderer = declarations.filter(({ index }) => index < match.index).at(-1)?.[1];
      const child = text.slice(match.index + match[0].length).match(/^<([A-Z]\w+) \/>/u)?.[1];
      const titleId = match[0].match(/aria-labelledby="([^"]+)"/u)?.[1];
      const heading = match[0].match(/title="([^"]+)"/u)?.[1] ??
        (titleId && text.match(new RegExp(`id="${titleId}"[^>]*>([^<]+)<`, 'u'))?.[1]);
      results.push({ path, renderer: child ?? renderer, heading, headingSelector: titleId ? `#${titleId}` : `#${id}-title`,
        line: text.slice(0, match.index).split('\n').length });
    }
  }
  if (results.length !== 1 || !results[0].renderer || !results[0].heading) {
    throw new Error(`Expected one bound home renderer and title for #${id}; found ${JSON.stringify(results)}`);
  }
  return results[0];
}

const galleryAuditHorizontal = {
  'ai-streamed-answer': [{ selector: 'main[data-gallery-example="ai-streamed-answer"] [data-slot="ai-code-block"] > pre',
    necessity: '同一行按示例代码保留坐标数组，避免自动折行改变老师对收到的代码行及高亮节点的识别。',
    action: '打开全长代码后横移读取坐标数组尾部', setup: ['开始流式回答', '接收代码围栏', '接收完成'] }],
  foundations: [{ selector: '#foundations .foundation-math-block[aria-label="Series formula"]',
    necessity: '保留分式及数学排版，长级数按原数学表达连续呈现。', action: '横移阅读公式余项' }],
  data: [{ selector: '#data [data-slot="table-container"][aria-label="Example assignment statuses scroll area"]',
    necessity: '84rem 宽的作业状态表需要维持列标题与行对齐。', action: '横移读取右侧状态列' }],
  'reui-data-table': [{ selector: '#reui-data-table [data-slot="table-container"][aria-label="教学记录 scroll area"]',
    necessity: '固定列、宽度调节与虚拟行共同依赖同一二维容器。', action: '横移到右侧后核对固定列及编辑备注' }],
  'filter-list-bulk': [{ selector: '#filter-list-bulk [data-slot="table-container"][aria-label="筛选后的作业 scroll area"]',
    necessity: '固定列宽保留批量复核的列对齐及可访问表结构。', action: '横移读取筛选结果的各列并核对逐项回执' }],
  'ai-code-block': [{ selector: 'main[data-gallery-example="ai-code-block"] [data-slot="ai-code-block"] > pre',
    necessity: '保留长字符串字面量的源码行和高亮，不把视觉换行误作 JavaScript 行分隔。',
    action: '横移查看长字符串与靠右的闭合引号' }],
};

function galleryAuditCompatibility(source, read, groups) {
  const item = (legacyUrl, target, parameter, expected, focus, path, selector) => ({
    legacyUrl, target, parameter, expected, focus, selector, source: source(path),
  });
  const shell = 'apps/gallery/src/gallery-shell.tsx';
  const index = 'apps/gallery/src/gallery-index.tsx';
  const teacher = 'apps/gallery/src/teacher-topbar-demo.tsx';
  const navigation = 'apps/gallery/src/navigation-demos.tsx';
  const workSurface = 'apps/gallery/src/pack-e-work-surface.tsx';
  const teacherAreas = [...read(teacher).match(/const areas = \[([\s\S]+?)\] as const/u)[1].matchAll(/id: "([^"]+)"/gu)].map(([, area]) => area);
  const destinations = [...new Set([...read(navigation).matchAll(/navigationHref\("([^"]+)"\)/gu)].map(([, destination]) => destination))];
  const reviewWidths = JSON.parse(read(workSurface).match(/const widths = (\[[^\]]+\])/u)[1]);
  return [
    item('?controls=buttons#controls', 'controls', 'controls', 'Buttons 专视图及 Add · icon-xs 按钮', '当前按钮或哈希目标', 'apps/gallery/src/app.tsx', '#controls'),
    item('#prism-colors', 'foundations', null, 'Smart Prism accents 与四个可见样例角色', '颜色标题', 'apps/gallery/src/pack-a-demos.tsx', '#prism-colors'),
    item('#component-directory-search', 'directory', null, '桌面搜索及移动抽屉搜索', '搜索字段，Esc 回组件目录触发器', shell, '#component-directory-search'),
    item('#gallery-main', 'main', null, '跳转至 Gallery 内容', '主内容容器', shell, '#gallery-main'),
    item('?view=agent', 'agent', 'view', '教师动作列表及来源', '当前 Agent 导航入口', shell, '.review-index'),
    item('?view=review', 'review', 'view', '验收清单及来源', '当前验收导航入口', shell, '.review-index'),
    ...groups.map(({ id, anchor }) => item(`?view=review#${anchor}`, id, null, '验收分组标题', '对应分类标题', index, `#${anchor}`)),
    ...groups.filter(({ collection }) => collection === '教师动作').map(({ id, anchor }) =>
      item(`?view=agent#${anchor}`, id, null, 'Agent 分组标题', '对应分类标题', index, `#${anchor}`)),
    ...teacherAreas.map((area) => item(`?teacher-area=${area}#teacher-topbar`, 'top-bar', 'teacher-area',
      `教师导航的 ${area} 入口为当前项`, '教师顶栏', teacher, `#teacher-topbar [aria-current="page"]:has([data-teacher-area-icon="${area}"])`)),
    ...destinations.map((destination) => item(`?navigation=${destination}#navigation-buttons`, 'navigation-buttons', 'navigation',
      `导航按钮中的 ${destination} 入口为当前项`, '对应二级导航按钮', navigation,
      `#navigation-buttons [aria-current="page"][href="?navigation=${destination}#navigation-buttons"]`)),
    ...['ai-document-basket', 'ai-work-surface'].flatMap((id) => reviewWidths.map((width) => item(`?fixture=${id}&reviewWidth=${width}`, id, 'reviewWidth',
      `选中 ${width} px 的分栏预设`, '预设切换入口', workSurface, `main[data-gallery-example="${id}"] [data-review-width]`))),
    item('?view=review&query=Button+icon-xs', 'review', 'query', '一个结果，链接为 ?controls=buttons#controls', '筛选字段或结果', index, '.review-example'),
  ];
}

const galleryAuditTargetMarkers = {
  foundations: '.foundation-paper article, #foundation-ruler-title',
  'chapter-tree': '[role="tree"][aria-label="教材章节"] [role="treeitem"][tabindex="0"]',
  'file-upload': '[role="group"][aria-label="将文件拖到这里"]',
  'status-labels': '[data-slot="badge"]',
  'top-bar': '[data-teacher-area-icon]',
  'data-textures': '#texture-title ~ div [role="combobox"], .foundation-data-examples [role="progressbar"]',
  data: '[data-slot="table"][aria-label="Example assignment statuses"]',
  'reui-data-table': '[data-slot="table"][aria-label="教学记录"]',
  'filter-list-bulk': '[data-slot="table"][aria-label="筛选后的作业"]',
  list: '[aria-label="试卷结果"]', split: '[aria-label="正文宽度预设"]', focus: '.fixture-focus-sheet article',
  grading: '[aria-label="批阅依据"]', form: '[data-form-name]',
};

async function buildGalleryLock({ repo, revision, governanceRepo, governanceRevision }) {
  const [{ execFileSync }, { pathToFileURL }, path] = await Promise.all([
    import('node:child_process'), import('node:url'), import('node:path'),
  ]);
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.quotePath=false', '-C', cwd, ...args], {
    encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  const tree = new Map(git(repo, 'ls-tree', '-r', '-z', revision).split('\0').filter(Boolean).map((line) => {
    const [, blobId, name] = line.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/u) ?? [];
    return [name, blobId];
  }));
  const bind = (file, line) => {
    const blobId = tree.get(file);
    if (!blobId) throw new Error(`Missing frozen source ${file} at ${revision}`);
    return galleryAuditSourceRef('ole-ui-system', revision, file, line, blobId);
  };
  const dependencyPaths = [galleryAuditCatalog, galleryAuditPackCatalog,
    'apps/gallery/src/gallery-control-options.ts', 'apps/gallery/src/gallery-directory-labels.ts'];
  const changed = git(repo, 'diff', '--name-only', revision, '--', ...dependencyPaths);
  if (changed) throw new Error(`Gallery catalog import differs from frozen revision: ${changed.trim()}`);
  const loaded = await Promise.all(dependencyPaths.map((name) => import(pathToFileURL(path.resolve(repo, name)).href)));
  const [{ galleryGroups, exampleHref, findGalleryExamples }, , , { directoryShortLabels }] = loaded;
  const files = [...tree.keys()].filter((name) => name?.startsWith('apps/gallery/src/') && /\.tsx?$/u.test(name));
  const cache = new Map();
  function read(name) {
    if (!cache.has(name)) cache.set(name, git(repo, 'show', `${revision}:${name}`));
    return cache.get(name);
  }
  const homeSources = new Map(files.filter((file) => /(?:app|demo|demos)\.tsx$/u.test(file)).map((file) => [file, read(file)]));
  const routeLayouts = read('apps/gallery/src/layout-fixtures.tsx');
  const routePack = read('apps/gallery/src/pack-e-fixtures.tsx');
  const layoutMap = routeLayouts.match(/const components = \{([\s\S]+?)\};/u)?.[1];
  const layoutDispatch = Object.fromEntries([...layoutMap.matchAll(/(\w+): (\w+Fixture)\b/gu)].map(([, id, renderer]) => [id, renderer]));
  for (const [, id, renderer] of routeLayouts.matchAll(/fixture === "(\w+)" \? <(\w+Fixture)\b/gu)) layoutDispatch[id] = renderer;
  const layoutFallback = routeLayouts.match(/: <(\w+Fixture) onFixtureChange=\{changeFixture\} \/>\}/u)?.[1];
  if (routeLayouts.includes('fixture === "form" || fixture === "grading"')) layoutDispatch.form = layoutFallback;
  const packDispatch = Object.fromEntries([...routePack.matchAll(/^  "([-\w]+)": \([^)]*\) => <(\w+)([^>]*?)\/>/gmu)]
    .map(([, id, renderer, props]) => [id, { renderer, renderMode: props.match(/\b(generation|standalone|showcase)\b/u)?.[1] ?? null }]));
  const layoutLabels = Object.fromEntries([...routeLayouts.match(/const fixtures = \{([\s\S]+?)\} as const/u)[1].matchAll(/(\w+): "([^"]+)"/gu)]
    .map(([, id, label]) => [id, label]));
  const matched = galleryGroups.flatMap((group) => group.examples.map((example) => {
    const legacyUrl = exampleHref(example, group.fixture);
    const url = new URL(legacyUrl, galleryAuditOrigin);
    return { group, example, id: example.id, legacyUrl, key: `${url.search}${url.hash}`,
      kind: url.searchParams.has('fixture') ? 'fixture' : url.searchParams.has('component') ? 'component' : 'home' };
  }));
  const groupSources = (label) => bind(galleryAuditGroups.get(label) && galleryGroups.find((group) => group.label === label)?.collection ? galleryAuditPackCatalog : galleryAuditCatalog);
  const groups = galleryGroups.map((group, index) => {
    const id = galleryAuditGroups.get(group.label);
    if (!id) throw new Error(`Missing stable group ID for ${group.label}`);
    const exampleNames = [...new Set(group.examples.flatMap(({ exports, aiExports = [] }) => [...exports, ...aiExports]))].sort();
    const english = group.label === 'Agent 组件' ? 'Agent' : null;
    return { id, order: index, label: group.label, originalEnglishLabel: english, apiNames: exampleNames,
      aliases: [...new Set([group.label, group.collection, english].filter(Boolean))], collection: group.collection ?? null,
      anchor: `review-category-${index}`, count: group.examples.length, source: groupSources(group.label) };
  });
  const gov = git(governanceRepo, 'show', `${governanceRevision}:${galleryAuditSelection}`);
  const govSource = galleryAuditSourceRef('open-learning-engine', governanceRevision, galleryAuditSelection, null,
    git(governanceRepo, 'rev-parse', `${governanceRevision}:${galleryAuditSelection}`).trim());
  const references = new Map();
  function collect(text, source) {
    for (const { href, line, ...route } of galleryAuditRoutes(text, matched)) {
      if (!references.has(href)) references.set(href, []);
      references.get(href).push({ ...source, ...route, line });
    }
  }
  for (const name of [...tree.keys()].filter((name) => name && (name === 'README.md' ||
    /^(?:docs\/.*\.md|apps\/gallery\/.*\.md|apps\/gallery\/test\/[^/]+\.mjs|apps\/gallery\/src\/[^/]+\.tsx?)$/u.test(name)))) {
    collect(read(name), bind(name));
  }
  collect(gov, govSource);
  const entryKey = new Set(matched.map(({ key }) => key));
  const compatibility = galleryAuditCompatibility(bind, read, groups);
  // Preserve the full origin-relative form, including combined query and hash parameters.
  for (const [href, citations] of references) {
    if (entryKey.has(href)) continue;
    const url = new URL(href, galleryAuditOrigin);
    const target = matched.find((entry) => entry.key === url.hash ||
      entry.key === `?fixture=${url.searchParams.get('fixture')}` || entry.key === `?component=${url.searchParams.get('component')}`);
    const existing = compatibility.find(({ legacyUrl }) => legacyUrl === href);
    if (existing) existing.references = citations;
    else if (target || url.searchParams.has('view') || url.searchParams.has('teacher-area')) compatibility.push({
      legacyUrl: href, target: target?.id === 'teacher-topbar' ? 'top-bar' : target?.id ?? url.searchParams.get('view') ?? 'top-bar', parameter: [...url.searchParams.keys()].join(',') || null,
      expected: target?.example.label ?? '显示对应视图和筛选状态', focus: '沿用入口及宿主的焦点行为', source: citations[0], references: citations,
    });
  }
  const portPackage = JSON.parse(read('packages/ui/package.json'));
  const exportCache = new Map();
  function exportedNames(name) {
    if (exportCache.has(name)) return exportCache.get(name);
    const text = read(name);
    const names = new Map();
    exportCache.set(name, names);
    for (const [, symbol] of text.matchAll(/^export (?:declare |async )?(?:function|const|class|let) (\w+)/gmu)) names.set(symbol, name);
    for (const [, list] of text.matchAll(/^export\s*\{([^}]+)\}/gmu)) {
      for (const listed of list.split(',').map((entry) => entry.trim()).filter((entry) => /^\w/u.test(entry) && !entry.startsWith('type '))) {
        names.set(listed.split(/\s+as\s+/u).at(-1), name);
      }
    }
    for (const [, relative] of text.matchAll(/^export \* from "(\.\/.+?)\.js";/gmu)) {
      const base = path.posix.join(path.posix.dirname(name), relative);
      const next = [`${base}.ts`, `${base}.tsx`].find((candidate) => tree.has(candidate));
      if (!next) throw new Error(`Cannot resolve frozen public export file ${base}`);
      for (const [symbol, origin] of exportedNames(next)) if (!names.has(symbol)) names.set(symbol, origin);
    }
    return names;
  }
  const publicRoots = { '@ole/ui': 'packages/ui/src/index.ts', '@ole/ui/ai': 'packages/ui/src/ai/index.ts' };
  function publicSources(names, subpath) {
    const name = publicRoots[subpath];
    return names.map((symbol) => {
      const origin = exportedNames(name).get(symbol);
      if (!origin) throw new Error(`Catalog cites unknown public export ${subpath}:${symbol} at ${revision}`);
      return { symbol, subpath, source: bind(origin), entry: bind(name) };
    });
  }
  const countId = (id) => matched.filter((entry) => entry.id === id).length;
  const conflicts = [];
  const assets = matched.map(({ group, id, kind, legacyUrl, key, example }) => {
    const canonicalId = id === 'teacher-topbar' ? 'top-bar' : countId(id) === 1 ? id : `${kind}-${id}`;
    if (countId(id) > 1) conflicts.push({ id, canonicalId, legacyUrl, resolution: 'same-bare-id-distinct-route-and-renderer' });
    const home = kind === 'home';
    const layout = kind === 'fixture' && Boolean(layoutDispatch[id]);
    const entry = home ? galleryAuditHomeTarget(homeSources, id) : layout
      ? { path: 'apps/gallery/src/layout-fixtures.tsx', renderer: layoutDispatch[id] }
      : { path: 'apps/gallery/src/pack-e-fixtures.tsx', ...packDispatch[id] };
    if (!entry.renderer || !example.action || !example.states || !example.sample) throw new Error(`Incomplete Gallery route mapping for ${legacyUrl}`);
    const sample = bind(example.sample);
    const implementation = (example.implementation ?? []).map((file) => bind(file));
    const entrySource = bind(entry.path, entry.line);
    const sourceFiles = [sample, ...implementation, entrySource];
    const cited = references.get(key) ?? [];
    const groupId = galleryAuditGroups.get(group.label);
    const expected = {
      selector: home ? `#${id}` : layout ? `.layout-fixture[data-fixture="${id}"]` : `main[data-gallery-example="${id}"]`,
      heading: home ? entry.heading : layout ? null : example.label,
      headingSelector: home ? entry.headingSelector : layout ? null : 'h1', states: example.states,
      targetMarker: galleryAuditTargetMarkers[canonicalId] ?? null,
      actionSelector: layout ? 'main button, main input, main textarea, main a[href], main [tabindex="0"]' : home && id !== 'data-textures'
        ? ':scope > .demo-canvas :is(button,input,textarea,select,a[href],[role="tab"],[tabindex="0"],[data-slot="badge"])'
        : ':scope :is(button,input,textarea,select,a[href],[contenteditable="true"],[tabindex="0"],[data-slot="badge"])',
    };
    return { canonicalId, id, bareId: id, kind, legacyUrl, renderer: entry.renderer, renderMode: entry.renderMode ?? null,
      host: home ? 'GalleryShell' : layout ? 'LayoutFixtures' : 'PackEFixtures', group: groupId,
      class: layout ? 'layout-fixture' : home ? 'home-sample' : kind === 'fixture' ? 'agent-fixture' : 'standalone-component',
      directory: { label: example.label, shortLabel: directoryShortLabels[id] ?? example.label, groupLabel: group.label },
      action: example.action, expected, exports: example.exports, aiExports: example.aiExports ?? [],
      aliases: [...new Set([id, example.label, directoryShortLabels[id], entry.heading ?? layoutLabels[id], example.practice?.label,
        ...example.exports, ...(example.aiExports ?? [])].filter(Boolean))],
      scenario: [...new Set([...(kind === 'fixture' ? [id] : []), group.collection, example.practice?.label].filter(Boolean))],
      source: { sample, entry: entrySource, implementation, catalog: groupSources(group.label),
        blobIds: Object.fromEntries(sourceFiles.map(({ path: file, blobId }) => [file, blobId])), references: cited,
        publicExports: [...publicSources(example.exports, '@ole/ui'), ...publicSources(example.aiExports ?? [], '@ole/ui/ai')],
        related: [...(example.related ?? []), ...(example.hosts ?? []), ...(example.recipes ?? []), ...(example.drivers ?? []), ...(example.history ?? [])] },
      overflow: galleryAuditHorizontal[canonicalId]?.map((item) => ({ canonicalId, ...item, approval: 'pending-manual-release' })) ?? false,
    };
  });
  const governanceCases = gov.split(/\r?\n/u).flatMap((line, index) => {
    if (!line.startsWith('|') || !line.includes('Gallery `')) return [];
    const match = line.match(/Gallery `([-a-z0-9]+)`/u);
    const label = line.split('|')[1]?.trim();
    const entry = assets.find(({ id, kind }) => id === match?.[1] && kind === 'fixture');
    return match && label && entry ? [{ value: match[1], label, hits: [entry.canonicalId], source: { ...govSource, line: index + 1 } }] : [];
  });
  const scenario = [
    ...assets.filter(({ kind }) => kind === 'fixture').map(({ id, canonicalId, directory, source }) => ({
      value: id, label: directory.label, hits: [canonicalId], source: source.catalog,
    })), ...governanceCases,
  ];
  const textureSource = 'apps/gallery/src/pack-a-demos.tsx';
  const textureOptions = read(textureSource).match(/const textureScenarios = \{([^}]+)\}/u)[1];
  const sampleControlScenarios = [...textureOptions.matchAll(/(\w+): "([^"]+)"/gu)].map(([, value, label]) => ({
    value, label, hits: ['data-textures'], source: bind(textureSource), scope: 'sample-control',
  }));
  const searchQueries = ['教师动作', '只选一题', '查询原回执', '生成进度与审批', '生成进度、停止与审批结果', 'Chapter',
    'Tree', '章节树', 'FileUpload', '文件选择', 'Button ghost', 'Button icon-xs', 'Badge ai-suggested', 'Button ai-suggested', 'Agent 组件'];
  const searches = searchQueries.map((query) => ({ query, hits: findGalleryExamples(query).flatMap((group) => group.examples.map((example) =>
    assets.find((entry) => entry.group === galleryAuditGroups.get(group.label) && entry.id === example.id).canonicalId)), source: bind(galleryAuditCatalog) }));
  return { schemaVersion: 1, baselineRevision: revision, version: portPackage.version, governanceRevision, groups, assets,
    compatibility: compatibility.sort((left, right) => left.legacyUrl.localeCompare(right.legacyUrl, 'en')),
    conflicts, scenario, sampleControlScenarios, searches, crossReferences: [
      { from: 'foundations', to: 'focus', selector: '#foundations .foundation-paper', label: 'PaperStage · Forced-light paper', reference: 'authoritative-paper-fixture', source: bind(textureSource) },
      { from: 'foundations', to: 'focus', selector: '#foundation-ruler-title', label: 'Structural ruler', reference: 'authoritative-paper-fixture', source: bind(textureSource) },
      { from: 'foundations', to: 'data-textures', selector: '#data-textures', label: '进度与柱状图', reference: 'nested-chart-renderer', source: bind(textureSource) },
    ] };
}

const galleryVisualViewport = { width: 1440, height: 900 };
const galleryVisualNA = (reason) => ({ status: "N/A", reason });

// Serialized into the page so the readings come from the served styles and renderer.
function galleryReadPaint(element, { mode, tokens = [], shellSlot = null, disabled = false, focusOrigin = null }) {
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext("2d", { colorSpace: "srgb", colorType: "float16", willReadFrequently: true });
  const precision = context?.getContextAttributes().colorType;
  function normalize(raw) {
    if (!raw || !CSS.supports("color", raw) || precision !== "float16") return null;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = raw;
    context.fillRect(0, 0, 1, 1);
    const rgba = Array.from(context.getImageData(0, 0, 1, 1, { colorSpace: "srgb", pixelFormat: "rgba-float16" }).data);
    // CSSOM has already resolved these colors into sRGB. Retain the serialized
    // precision for them while using the canvas conversion for other color spaces.
    const srgb = raw.match(/^color\(srgb ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+)(?: \/ ([\d.e+-]+))?\)$/i);
    const rgb = raw.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
    if (srgb) return [Number(srgb[1]), Number(srgb[2]), Number(srgb[3]), Number(srgb[4] ?? 1)];
    if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255, Number(rgb[4] ?? 1)];
    return rgba.map((value) => Math.max(0, Math.min(1, value)));
  }
  function over(foreground, background) {
    if (!foreground || !background) return null;
    const alpha = foreground[3] + (1 - foreground[3]) * background[3];
    if (alpha === 0) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => (foreground[i] * foreground[3] + background[i] * background[3] * (1 - foreground[3])) / alpha).concat(alpha);
  }
  const label = (node) => node ? `${node.localName}${node.id ? `#${node.id}` : ""}${node.dataset.slot ? `[data-slot=${node.dataset.slot}]` : ""}` : null;
  function behind(start) {
    const layers = [];
    let reason = null;
    for (let node = start; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const raw = style.backgroundColor;
      const rgba = normalize(raw);
      layers.push({ element: label(node), raw, rgba, image: style.backgroundImage, opacity: Number(style.opacity), blend: style.mixBlendMode });
      if (!rgba || style.backgroundImage !== "none" || style.mixBlendMode !== "normal" || style.backdropFilter !== "none" || style.filter !== "none") {
        reason = "层包含无法按纯色计算的绘制效果";
        break;
      }
      if (rgba[3] === 1) break;
    }
    const groups = [];
    for (let node = start; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.opacity !== "1" || style.mixBlendMode !== "normal" || style.filter !== "none") {
        groups.push({ element: label(node), opacity: Number(style.opacity), blend: style.mixBlendMode, filter: style.filter });
      }
    }
    let effective = null;
    if (!reason && !groups.length && layers.at(-1)?.rgba?.[3] === 1) {
      effective = layers.toReversed().reduce((bottom, layer) => over(layer.rgba, bottom), [0, 0, 0, 0]);
    }
    return { layers, groups, effective, reason: effective ? null : reason ?? (groups.length ? "祖先整体透明度或滤镜需要图层采样" : "未找到确定的不透明祖先") };
  }
  function luminance(rgba) {
    const linear = rgba.slice(0, 3).map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  }
  function pair(use, raw, foreground, background, threshold, exception = null) {
    const ratio = foreground && background ? (Math.max(luminance(foreground), luminance(background)) + 0.05) /
      (Math.min(luminance(foreground), luminance(background)) + 0.05) : null;
    return { use, raw, foreground, background, ratio, threshold, status: exception ? "N/A" : ratio === null ? "UNVERIFIED" : ratio >= threshold ? "PASS" : "FAIL", reason: exception };
  }

  const shell = shellSlot ? element.closest(`[data-slot="${shellSlot}"]`) : element;
  if (!shell) return { status: "UNVERIFIED", reason: `找不到负责绘制的 ${shellSlot}`, pairs: [] };
  const css = getComputedStyle(element);
  const chrome = getComputedStyle(shell);
  const parent = behind(shell.parentElement);
  const inside = behind(element);
  const foregroundStyle = mode === "placeholder" ? getComputedStyle(element, "::placeholder") : css;
  const foregroundCSS = foregroundStyle.color;
  const fontSize = parseFloat(foregroundStyle.fontSize);
  const fontWeight = Number(foregroundStyle.fontWeight);
  const textThreshold = fontSize >= 24 || (fontSize >= 14 * 4 / 3 && fontWeight >= 700) ? 3 : 4.5;
  const disabledException = disabled ? "停用控件对比豁免，保留原始读数" : null;
  const borderCSS = chrome.borderTopColor;
  const border = normalize(borderCSS);
  const outer = parent.effective;
  const surface = inside.effective;
  const pairs = [];
  const channels = normalize(foregroundCSS);
  if (channels) channels[3] *= Number(foregroundStyle.opacity);
  if (mode === "swatch") {
    pairs.push(pair("必要非文本图形/边框色样", chrome.backgroundColor, surface, outer, 3));
  } else {
    pairs.push(pair(mode === "placeholder" ? "占位提示文字" : "可见文字", foregroundCSS, over(channels, surface), surface, textThreshold, disabledException));
  }
  const borderDrawn = px(chrome.borderTopWidth) > 0 && !["none", "hidden"].includes(chrome.borderTopStyle);
  let boundary = null;
  if (["badge", "input", "placeholder", "selected"].includes(mode)) {
    const shellFill = shell === element ? inside : behind(shell);
    const borderBack = chrome.backgroundClip === "border-box" ? shellFill.effective : outer;
    const borderEffective = borderDrawn ? over(border, borderBack) : outer;
    const isInput = mode === "input" || mode === "placeholder";
    const edge = pair(mode === "badge" ? "青柠徽章外侧边界" : mode === "selected" ? "选中轮廓" : "输入控件边界", borderCSS, borderEffective, outer, 3, disabledException);
    if (isInput) {
      const fill = pair("输入填充对控件外侧表面", chrome.backgroundColor, shellFill.effective, outer, 3);
      const interior = pair("输入边框对控件内侧填充", borderCSS, borderEffective, shellFill.effective, 3);
      const invalid = element.getAttribute("aria-invalid") === "true";
      boundary = { role: invalid ? "无效字段边界" : "可编辑区域的外缘", edge: "上边框及其两侧", borderDrawn,
        source: label(shell), outerLayers: parent.layers, innerLayers: shellFill.layers, strokeToOutside: edge.ratio,
        strokeToInside: interior.ratio, fillToOutside: fill.ratio,
        criterion: invalid ? "无效字段描边须与控件外侧相邻表面形成 3:1" : "描边或填充须在控件外缘与相邻表面形成 3:1" };
      if (!disabledException && !invalid && edge.status !== "PASS") {
        if (fill.status === "PASS") {
          Object.assign(edge, fill, { use: "输入控件边界", reason: "控件填充在外缘提供可辨认边界" });
        } else if (fill.status === "UNVERIFIED" || edge.status === "UNVERIFIED") {
          edge.status = "UNVERIFIED";
        } else {
          edge.reason = "当前输入填充与外侧的对比也低于 3:1";
        }
      }
    }
    pairs.push(edge);
    if (mode === "badge") {
      const innerBorder = pair("青柠徽章边界内侧对照", borderCSS, borderEffective, surface, 3, "M2 浅色要求徽章边界可从所在中性表面辨识，深色可由填充辨识");
      pairs.push(innerBorder);
      pairs.push(pair("青柠徽章填充对所在表面", chrome.backgroundColor, surface, outer, 3, "仅作读数，外部边界按外侧配对判断"));
    }
  }
  if (mode === "button") {
    pairs.push(pair("实心操作填充对所在表面", chrome.backgroundColor, surface, outer, 3, disabledException));
  }

  function px(value) { return parseFloat(value) || 0; }
  function rectData(rect) { return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }; }
  function focusGeometry(outset) {
    const rect = shell.getBoundingClientRect();
    const perimeter = { left: rect.left - outset, right: rect.right + outset, top: rect.top - outset, bottom: rect.bottom + outset };
    const clippedBy = [];
    if (perimeter.top < 0 || perimeter.left < 0 || perimeter.right > innerWidth || perimeter.bottom > innerHeight) clippedBy.push("viewport");
    for (let node = shell.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      const left = box.x + node.clientLeft;
      const top = box.y + node.clientTop;
      const xClipped = style.overflowX !== "visible" && (perimeter.left < left - 0.5 || perimeter.right > left + node.clientWidth + 0.5);
      const yClipped = style.overflowY !== "visible" && (perimeter.top < top - 0.5 || perimeter.bottom > top + node.clientHeight + 0.5);
      if (xClipped || yClipped) clippedBy.push(label(node));
    }
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const points = [[x, y], [x, perimeter.top + 0.5], [x, perimeter.bottom - 0.5], [perimeter.left + 0.5, y], [perimeter.right - 0.5, y]];
    const covers = [];
    for (const [index, [sampleX, sampleY]] of points.entries()) {
      const hit = document.elementFromPoint(sampleX, sampleY);
      if (hit && (shell.contains(hit) || (index > 0 && hit.contains(shell)))) continue;
      covers.push({ x: sampleX, y: sampleY, element: label(hit) });
    }
    return { bounds: rectData(rect), perimeter, clippedBy, covers, unoccluded: !clippedBy.length && !covers.length };
  }
  const active = element === document.activeElement;
  const focusVisible = element.matches(":focus-visible");
  let focus = active ? { active, focusVisible, origin: focusOrigin ?? "incidental", status: "N/A", reason: "本读数不执行键盘焦点验收" } : null;
  if (focusOrigin === "pointer-return") {
    const geometry = focusGeometry(0);
    focus = { origin: focusOrigin, active, focusVisible, ...geometry, status: active && geometry.unoccluded ? "PASS" : "FAIL" };
  }
  if (focusOrigin === "keyboard") {
    const ringColor = chrome.getPropertyValue("--tw-ring-color").trim() || chrome.getPropertyValue("--ole-focus-ring").trim();
    const ringRGBA = normalize(ringColor);
    const shadowLayers = chrome.boxShadow.split(/,(?![^()]*\))/).map((layer) => layer.trim());
    const ringLayer = shadowLayers.find((layer) => {
      const color = layer.match(/(?:\w+\([^)]*\)|#[\da-f]+|transparent)/i)?.[0];
      const rgba = normalize(color);
      const dimensions = layer.match(/-?[\d.]+px/g)?.map(px) ?? [];
      return rgba && ringRGBA && rgba.every((value, i) => Math.abs(value - ringRGBA[i]) < 0.003) && (dimensions[3] ?? 0) > 0;
    });
    const visibleOutline = !["none", "hidden"].includes(chrome.outlineStyle) && px(chrome.outlineWidth) > 0 && normalize(chrome.outlineColor)?.[3] > 0;
    const outset = visibleOutline ? Math.max(0, px(chrome.outlineWidth) + px(chrome.outlineOffset)) : ringLayer && !ringLayer.includes("inset") ? px(ringLayer.match(/-?[\d.]+px/g)?.[3]) : 0;
    const focusCSS = visibleOutline ? chrome.outlineColor : ringLayer ? ringColor : null;
    const focusGround = ringLayer?.includes("inset") && !visibleOutline ? surface : outer;
    const geometry = focusGeometry(outset);
    const focusPair = pair("键盘焦点指示器对相邻表面", focusCSS, over(normalize(focusCSS), focusGround), focusGround, 3);
    if (focusCSS) pairs.push(focusPair);
    focus = { origin: focusOrigin, active, focusVisible, indicatorPainted: Boolean(focusCSS), ringLayer: ringLayer ?? null, outset, ...geometry };
    focus.status = !active || !focusVisible || !focus.indicatorPainted || !geometry.unoccluded ? "FAIL" : focusPair.status;
  }

  const pseudo = getComputedStyle(shell, "::before");
  const pseudoRgba = normalize(pseudo.backgroundColor);
  const unmodelledOverlay = pseudo.content !== "none" && (pseudo.backgroundImage !== "none" || (pseudoRgba?.[3] ?? 0) > 0);
  if (unmodelledOverlay) {
    for (const comparison of pairs) {
      if (comparison.status === "N/A") continue;
      comparison.status = "UNVERIFIED";
      comparison.reason = "活动伪元素绘制背景，需像素取样确认覆盖范围";
    }
  }
  const readings = { renderer: "CSSOM / sRGB Canvas float16", canvasColorType: precision ?? null,
    element: label(element), text: element instanceof HTMLInputElement ? (mode === "placeholder" ? element.placeholder : element.value) : element.textContent.trim(),
    sourceElement: label(shell), cssClass: shell.className, tokens: Object.fromEntries(tokens.map((name) => [name, chrome.getPropertyValue(name).trim()])),
    theme: element.closest("[data-ole-context]")?.getAttribute("data-ole-context") ?? null,
    font: { size: fontSize, weight: fontWeight }, raw: { color: foregroundCSS, background: chrome.backgroundColor, border: borderCSS,
      borderWidth: chrome.borderTopWidth, borderStyle: chrome.borderTopStyle, backgroundClip: chrome.backgroundClip, shadow: chrome.boxShadow,
      outline: chrome.outline, opacity: Number(css.opacity), pseudoBackground: pseudo.backgroundColor, pseudoImage: pseudo.backgroundImage },
    inside, outside: parent, pairs, boundary, focus,
    states: { hovered: element.matches(":hover"), active: element.matches(":active"), pressed: element.getAttribute("aria-pressed"), invalid: element.getAttribute("aria-invalid"), disabled: element.matches(":disabled") || element.getAttribute("aria-disabled") === "true" } };
  readings.status = [...pairs, focus].some((value) => value?.status === "FAIL") ? "FAIL" : [...pairs, focus].some((value) => value?.status === "UNVERIFIED") ? "UNVERIFIED" : "PASS";
  return readings;
}

function galleryReadField(element) {
  const field = element.closest('[data-slot="field"]');
  const resolve = (value) => (value?.trim().split(/\s+/).filter(Boolean) ?? []).map((id) => {
    const node = document.getElementById(id);
    return { id, present: Boolean(node), slot: node?.dataset.slot ?? null, text: node?.innerText?.trim() ?? null,
      visible: Boolean(node?.getClientRects().length) };
  });
  const errors = Array.from(field?.querySelectorAll('[data-slot="field-error"]') ?? [], (node) => ({ id: node.id, text: node.innerText.trim(), visible: Boolean(node.getClientRects().length) }));
  const describedBy = resolve(element.getAttribute("aria-describedby"));
  const errorMessage = resolve(element.getAttribute("aria-errormessage"));
  const labelledBy = resolve(element.getAttribute("aria-labelledby"));
  const labels = Array.from(element.labels ?? [], (label) => label.innerText.trim());
  const errorLinked = errors.length > 0 && errors.every((error) => error.visible && [...describedBy, ...errorMessage].some((reference) => reference.id === error.id && reference.visible));
  return { slot: element.dataset.slot, id: element.id, role: element.getAttribute("role"), active: element === document.activeElement,
    focusVisible: element.matches(":focus-visible"), fieldInvalid: field?.hasAttribute("data-invalid") ?? false,
    ariaInvalid: element.getAttribute("aria-invalid"), disabledNative: element.matches(":disabled"), disabledAria: element.getAttribute("aria-disabled"),
    disabledData: element.hasAttribute("data-disabled"), readOnly: element.readOnly ?? false, tabIndex: element.tabIndex,
    labels, labelledBy, describedBy, errorMessage, errors, errorLinked };
}

async function inspectVisualControls({ browser, url, revision, evidenceDir }) {
  const viewport = galleryVisualViewport;
  const A3 = { viewport, revision, themes: {}, findings: [], issueDrafts: [] };
  const A4 = { viewport, revision, themes: {}, findings: [], coverage: {
    "#controls": { kind: "static-state-matrix", scope: "按列检查公开控件的状态、错误关联、禁用、可激活性、焦点和只读行为" },
    "?controls=buttons#controls": { kind: "interactive-button-demo", scope: "验证按钮专视图的实际动作与演示回执" },
    "?fixture=form": { kind: "interactive-form-fixture", scope: "点击和键盘空提交、首错回焦、修正及提交回执" },
    "#inline-submission": { kind: "interactive-submission-demo", scope: "实测忙碌期间防重复提交、保存回执及焦点" },
  } };
  const inputBoundaryFailures = [];
  function finding(destination, theme, route, check, status, attribution, detail, evidence = null) {
    const record = { theme, route, check, status, attribution, detail, ...(evidence ? { evidence } : {}) };
    destination.findings.push(record);
    return record;
  }
  async function scenario(section, theme, route, key, run) {
    const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: "reduce" });
    const destination = section.themes[theme];
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(3000);
      const address = new URL(route, url).href;
      const response = await page.goto(address, { waitUntil: "domcontentloaded" });
      if (!response?.ok()) throw new Error(`页面 HTTP ${response?.status() ?? "无响应"} ${address}`);
      await page.locator(`[data-prism-theme="${theme}"][data-ole-context="${theme}"]`).first().waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => true));
      destination[key] = await run(page);
    } catch (error) {
      destination[key] = finding(destination, theme, route, key, "UNVERIFIED", "需要复核探针与实际宿主", String(error.message).slice(0, 900));
    } finally {
      await context.close();
    }
  }
  async function screenshot(page, theme, id, element = null) {
    if (!evidenceDir) return null;
    const [{ join }, { mkdir }, { createHash }] = await Promise.all([import("node:path"), import("node:fs/promises"), import("node:crypto")]);
    await mkdir(evidenceDir, { recursive: true });
    const file = `gallery-visual-${new URL(url).port || "default"}-${theme}-${id}.png`;
    const bytes = await (element ?? page).screenshot({ path: join(evidenceDir, file), timeout: 3500 });
    return { file, sha256: createHash("sha256").update(bytes).digest("hex") };
  }
  function pass(condition, evidence) { return { status: condition ? "PASS" : "FAIL", ...evidence }; }
  async function settle(page) {
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 180)));
  }
  async function keyboardFocus(page, probe) {
    await probe.scrollIntoViewIfNeeded();
    await probe.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await settle(page);
    return probe.evaluate((element) => element === document.activeElement && element.matches(":focus-visible"));
  }
  function auditPaint(destination, theme, route, name, paint, attribution, evidence) {
    for (const pair of paint.pairs ?? []) {
      if (pair.status === "FAIL" || pair.status === "UNVERIFIED") {
        finding(destination, theme, route, `${name} · ${pair.use}`, pair.status, attribution,
          { raw: pair.raw, foreground: pair.foreground, background: pair.background, ratio: pair.ratio, threshold: pair.threshold, reason: pair.reason, font: paint.font,
            ...(pair.use === "输入控件边界" ? { boundary: paint.boundary } : {}) }, evidence);
      }
    }
    if (paint.focus?.status === "FAIL") finding(destination, theme, route, `${name} · 焦点显现与遮挡`, "FAIL", attribution, paint.focus, evidence);
    if (!(paint.pairs ?? []).length) finding(destination, theme, route, name, "UNVERIFIED", attribution, paint.reason, evidence);
  }

  for (const theme of ["light", "dark"]) {
    const contrast = A3.themes[theme] = { findings: [] };
    const behavior = A4.themes[theme] = { findings: [] };
    await scenario(A3, theme, "#prism-colors", "swatches", async (page) => {
      const grid = page.locator('[aria-labelledby="prism-colors"]');
      const evidence = await screenshot(page, theme, "prism-colors", grid);
      const rows = [];
      for (const color of ["blue", "magenta", "lime"]) {
        const accent = `--ole-accent-${color}`;
        const solid = color === "blue" ? "--ole-action-ai" : `${accent}-${color === "lime" ? "badge" : "solid"}`;
        const entries = [
          ["Text", ".foundation-accent-text", "text", [`${accent}-text`]],
          ["UI", ".foundation-accent-ui", "swatch", [`${accent}-ui`]],
          ["Subtle", ".foundation-accent-subtle", "text", [`${accent}-subtle-fg`, `${accent}-subtle-bg`]],
          ["Badge", ".foundation-accent-solid", color === "lime" ? "badge" : "text", [`${solid}-fg`, `${solid}-bg`, ...(color === "lime" ? [`${accent}-ui`] : [])]],
        ];
        for (const [use, selector, mode, tokens] of entries) {
          const reading = await grid.locator(`[data-accent="${color}"] ${selector}`).evaluate(galleryReadPaint, { mode, tokens: [...tokens, "--ole-surface-layer-1"] });
          auditPaint(contrast, theme, "#prism-colors", `${color} ${use}`, reading, "静态 Gallery 用例，先核对实际绑定与 M2 色对", evidence);
          rows.push({ color, use, variantLabel: use === "Badge" && color !== "lime" ? "Solid" : use, reading, evidence,
            interaction: galleryVisualNA("静态色样，无 hover、键盘焦点、选中、按压、invalid 状态") });
        }
      }
      return rows;
    });

    await scenario(A3, theme, "?controls=buttons#controls", "controls", async (page) => {
      const controls = page.locator("#controls");
      const rows = [];
      const buttons = [
        ["Save draft", "--ole-action-primary", "--ole-action-primary-bg-pressed"],
        ["Run AI", "--ole-action-ai", "--ole-action-ai-bg-pressed"],
        ["Take over review", "--ole-accent-magenta-solid", "--ole-accent-magenta-solid-bg-hover"],
      ];
      for (const [name, token, pressedToken] of buttons) {
        const probe = controls.getByRole("button", { name, exact: true });
        const options = { mode: "button", tokens: [`${token}-fg`, `${token}-bg`, `${token}-bg-hover`, pressedToken, "--ole-focus-ring"] };
        await page.mouse.move(5, 5);
        await settle(page);
        const idle = await probe.evaluate(galleryReadPaint, options);
        const nameForFile = name.toLowerCase().replaceAll(" ", "-");
        const idleEvidence = idle.status === "PASS" ? null : await screenshot(page, theme, `button-${nameForFile}-idle`);
        await probe.hover();
        await settle(page);
        const hovered = await probe.evaluate(galleryReadPaint, options);
        const hoverEvidence = hovered.status === "PASS" ? null : await screenshot(page, theme, `button-${nameForFile}-hover`);
        let pressed;
        let pressedEvidence;
        await page.mouse.down();
        try {
          await settle(page);
          pressed = await probe.evaluate(galleryReadPaint, { ...options, focusOrigin: "pointer" });
          pressedEvidence = pressed.status === "PASS" ? null : await screenshot(page, theme, `button-${nameForFile}-pressed`);
        } finally {
          await page.mouse.move(5, 5);
          await page.mouse.up();
        }
        const arrived = await keyboardFocus(page, probe);
        const focused = await probe.evaluate(galleryReadPaint, { ...options, focusOrigin: "keyboard" });
        const evidence = focused.status !== "PASS" || focused.focus?.status !== "PASS" ? await screenshot(page, theme, `button-${nameForFile}-focus`) : null;
        const actual = { idle: { status: idle.status, reading: idle, evidence: idleEvidence },
          hover: { status: hovered.states.hovered ? hovered.status : "FAIL", reading: hovered, evidence: hoverEvidence },
          active: { status: pressed.states.active ? pressed.status : "FAIL", reading: pressed, evidence: pressedEvidence },
          keyboardFocus: { status: arrived ? focused.status : "FAIL", reading: focused, evidence },
          selected: galleryVisualNA("瞬时命令按钮不保留选中状态"), invalid: galleryVisualNA("命令按钮不承担字段校验") };
        for (const [state, entry] of Object.entries(actual)) {
          if (!entry.reading) continue;
          auditPaint(contrast, theme, "?controls=buttons#controls", `${name} · ${state}`, entry.reading, "@ole/ui 公共 Button 变体，交组件与 M2 Token 复核", entry.evidence);
          if (entry.status === "FAIL" && entry.reading.status === "PASS") finding(contrast, theme, "?controls=buttons#controls", `${name} · ${state}`, "FAIL", "Gallery / 公共控件，需定位", entry.reading.states, entry.evidence);
        }
        rows.push({ name, ...actual, evidence });
      }
      return rows;
    });

    await scenario(A4, theme, "#controls", "columns", async (page) => {
      const controls = page.locator("#controls");
      const evidence = await screenshot(page, theme, "control-columns", controls.locator(".control-states"));
      const columns = [];
      for (const name of ["Default", "Disabled", "Invalid"]) {
        const region = controls.getByRole("region", { name, exact: true });
        const button = region.getByRole("button", { name: "Save assignment", exact: true });
        await button.evaluate((element) => {
          element.addEventListener("click", () => { element.dataset.galleryAuditClicks = String(Number(element.dataset.galleryAuditClicks ?? "0") + 1); });
        });
        const disabled = name === "Disabled";
        const buttonData = await button.evaluate(galleryReadField);
        await button.scrollIntoViewIfNeeded();
        const bounds = await button.boundingBox();
        if (!bounds) throw new Error(`${name} Save assignment 没有可点坐标`);
        await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        const pointerClicks = Number(await button.getAttribute("data-gallery-audit-clicks") ?? "0");
        const focused = disabled ? await button.evaluate((element) => { element.focus(); return element === document.activeElement; }) : await keyboardFocus(page, button);
        if (!disabled && focused) await page.keyboard.press("Enter");
        const totalClicks = Number(await button.getAttribute("data-gallery-audit-clicks") ?? "0");
        const buttonResult = pass(disabled ? buttonData.disabledNative && !focused && pointerClicks === 0 : !buttonData.disabledNative && focused && pointerClicks === 1 && totalClicks === 2,
          { actionScope: "static-state-activation", nativeDisabled: buttonData.disabledNative, ariaDisabled: buttonData.disabledAria, pointerClicks, keyboardReachable: focused, totalClicks,
            completion: galleryVisualNA("三列按钮用于静态状态演示，源码没有业务提交器；实际提交和回执由独立样例验证") });
        if (buttonResult.status === "FAIL") finding(behavior, theme, "#controls", `${name} Save assignment`, "FAIL", "Gallery 矩阵接线", buttonResult, evidence);

        const fields = [];
        for (const slot of ["input", "select-trigger", "combobox-input", "textarea", "checkbox", "radio-group", "switch"]) {
          const field = region.locator(`[data-slot="${slot}"]`);
          const data = await field.evaluate(galleryReadField);
          const labelPresent = data.labels.some(Boolean) || data.labelledBy.some((item) => item.text);
          const disablesControl = data.disabledNative || data.disabledAria === "true" || data.disabledData;
          const effectiveInvalid = data.ariaInvalid === "true" && data.errorLinked;
          const result = pass(labelPresent && (disabled ? disablesControl : !disablesControl) && (name === "Invalid" ? effectiveInvalid : !data.errors.length && data.ariaInvalid !== "true"),
            { ...data, labelPresent, disablesControl, effectiveInvalid });
          if (result.status === "FAIL") finding(behavior, theme, "#controls", `${name} ${slot} · 标签、禁用、错误关联`, "FAIL", "Gallery Field 与控件接线，按实际 IDREF 复核", result, evidence);
          fields.push(result);
        }
        if (disabled) {
          const reading = await button.evaluate(galleryReadPaint, { mode: "button", disabled: true, tokens: ["--ole-text-disabled"] });
          contrast.controls?.push({ name: "Disabled Save assignment", reading, interaction: galleryVisualNA("原生停用且实测不可点击或获焦") });
        } else {
          const input = region.locator('[data-slot="input"]');
          const mode = name === "Invalid" ? "placeholder" : "input";
          const options = { mode, shellSlot: "input-control", tokens: ["--ole-text-primary", "--ole-text-placeholder", "--ole-border-subtle", "--ole-border-control", "--ole-border-invalid", "--ole-focus-ring"] };
          await page.mouse.move(5, 5);
          await settle(page);
          const unfocused = await input.evaluate(galleryReadPaint, options);
          let inputEvidence = evidence;
          const edge = unfocused.pairs.find((pair) => pair.use === "输入控件边界");
          const boundary = unfocused.boundary;
          if (name === "Default" && edge?.status === "FAIL" && Number.isFinite(edge.ratio) && Number.isFinite(boundary?.fillToOutside) && boundary.fillToOutside < edge.threshold) {
            const field = input.locator('xpath=ancestor::*[@data-slot="field"][1]');
            inputEvidence = await screenshot(page, theme, "input-default-edge", field);
            inputBoundaryFailures.push({ theme, state: "unfocused-default", route: "#controls", revision,
              selector: "#controls-default-title-input", paintedElement: unfocused.sourceElement,
              className: unfocused.cssClass, color: { border: unfocused.raw.border, fill: unfocused.raw.background,
                outside: unfocused.outside.layers.at(-1)?.raw, composedBorder: edge.foreground, composedOutside: edge.background },
              paint: { renderer: unfocused.renderer, edge: boundary.edge, strokeToOutside: boundary.strokeToOutside,
                strokeToInside: boundary.strokeToInside, fillToOutside: boundary.fillToOutside, threshold: edge.threshold },
              screenshot: inputEvidence ? { ...inputEvidence, crop: "Default 列的 Assignment title 字段、输入外缘和邻接底色" } : null });
          }
          const keyboardReachable = await keyboardFocus(page, input);
          const focused = await input.evaluate(galleryReadPaint, { ...options, focusOrigin: "keyboard" });
          const focusedEvidence = focused.status === "PASS" && keyboardReachable ? evidence : await screenshot(page, theme, `control-${name.toLowerCase()}-input-focus`);
          auditPaint(contrast, theme, "#controls", `${name} Input`, unfocused, name === "Default" ? "@ole/ui 公共 Input 默认边框使用 border-border（--ole-border-subtle），复核组件外缘与 M2 用途" : "@ole/ui Input 公共样式，错误属性由 Gallery Field 提供", inputEvidence);
          auditPaint(contrast, theme, "#controls", `${name} Input · 键盘焦点`, focused, "@ole/ui Input 公共样式，错误属性由 Gallery Field 提供", focusedEvidence);
          if (!keyboardReachable || focused.focus?.status === "FAIL") finding(behavior, theme, "#controls", `${name} Input 焦点`, "FAIL", "Gallery 矩阵接线与公共 Input", { keyboardReachable, focus: focused.focus }, focusedEvidence);
          contrast.controls?.push({ name: `${name} Input`, idle: unfocused, keyboardFocus: focused, keyboardReachable, invalid: name === "Invalid" ? focused.states.invalid : galleryVisualNA("该 DOM 实例自身未设为无效"), evidence: focusedEvidence });
        }
        columns.push({ name, kind: "static-state-sample", button: buttonResult, fields, evidence });
      }

      const toggle = controls.getByRole("region", { name: "Default", exact: true }).getByRole("button", { name: "Show hints", exact: true });
      await keyboardFocus(page, toggle);
      const selectedBefore = await toggle.getAttribute("aria-pressed");
      await page.keyboard.press("Space");
      const cleared = await toggle.getAttribute("aria-pressed");
      await page.keyboard.press("Space");
      await page.keyboard.press("Tab");
      await page.mouse.move(5, 5);
      await settle(page);
      const selected = await toggle.evaluate(galleryReadPaint, { mode: "selected", tokens: ["--ole-accent-blue-subtle-fg", "--ole-accent-blue-subtle-bg", "--ole-accent-blue-ui"] });
      auditPaint(contrast, theme, "#controls", "Show hints · 再选中并移走焦点", selected, "@ole/ui Toggle 公共选中态", evidence);
      const selectedResult = pass(selectedBefore === "true" && cleared === "false" && selected.states.pressed === "true",
        { selectedBefore, cleared, reading: selected, evidence });
      if (selectedResult.status === "FAIL") finding(contrast, theme, "#controls", "Show hints 键盘切换选中", "FAIL", "Gallery Toggle 公共交互", selectedResult, evidence);
      contrast.controls?.push({ name: "Show hints", selected: selectedResult });

      const readonly = [];
      for (const slot of ["input", "textarea"]) {
        const probe = controls.getByRole("region", { name: "只读", exact: true }).locator(`[data-slot="${slot}"]`);
        const valueBefore = await probe.inputValue();
        const keyboardReachable = await keyboardFocus(page, probe);
        await page.keyboard.press("X");
        await page.keyboard.press("ControlOrMeta+a");
        const result = await probe.evaluate((element) => ({ readOnly: element.readOnly, disabled: element.matches(":disabled"),
          selection: [element.selectionStart, element.selectionEnd], valueAfter: element.value }));
        readonly.push(pass(result.readOnly && !result.disabled && keyboardReachable && result.valueAfter === valueBefore && result.selection[0] === 0 && result.selection[1] === valueBefore.length,
          { slot, keyboardReachable, valueBefore, ...result }));
      }
      behavior.readonly = readonly;
      for (const item of readonly.filter((row) => row.status === "FAIL")) finding(behavior, theme, "#controls", `只读 ${item.slot}`, "FAIL", "Gallery / 公共组件只读接线", item, evidence);
      return columns;
    });

    await scenario(A4, theme, "?controls=buttons#controls", "buttonView", async (page) => {
      const controls = page.locator("#controls");
      const tab = controls.getByRole("tab", { name: "Buttons", exact: true });
      const selected = await tab.getAttribute("aria-selected");
      const statesVisible = await controls.locator(".control-states").isVisible();
      const save = controls.getByRole("button", { name: "Save draft", exact: true });
      await save.click();
      const receipt = page.getByText("Draft saved", { exact: true });
      await receipt.first().waitFor();
      const done = pass(selected === "true" && !statesVisible && new URL(page.url()).hash === "#controls", {
        kind: "interactive-button-demo", selected, statesVisible, route: page.url(), receipt: await receipt.first().innerText(), evidence: await screenshot(page, theme, "buttons-view") });
      if (done.status === "FAIL") finding(behavior, theme, "?controls=buttons#controls", "专用按钮视图与回执", "FAIL", "Gallery 参数与面板接线", done);
      return done;
    });

    await scenario(A4, theme, "?fixture=form", "form", async (page) => {
      const title = page.getByRole("textbox", { name: "规则名称" });
      const submit = page.getByRole("button", { name: "校验并提交", exact: true });
      const alert = page.getByText("请输入规则名称。", { exact: true });
      const before = await title.inputValue();
      await submit.click();
      await alert.waitFor();
      const pointerInvalid = await title.evaluate(galleryReadField);
      const paintOptions = { mode: "input", shellSlot: "input-control", tokens: ["--ole-focus-ring", "--ole-border-invalid"] };
      const pointerPaint = await title.evaluate(galleryReadPaint, { ...paintOptions, focusOrigin: "pointer-return" });
      const pointerEvidence = await screenshot(page, theme, "fixture-form-pointer-invalid");
      const pointerResult = pass(pointerInvalid.active && pointerInvalid.ariaInvalid === "true" && pointerInvalid.errorLinked && pointerPaint.focus?.status === "PASS",
        { activation: "click", invalid: pointerInvalid, focus: pointerPaint.focus, evidence: pointerEvidence });
      if (pointerResult.status === "FAIL") finding(behavior, theme, "?fixture=form", "点击空提交后首错关联、焦点及遮挡", "FAIL", "Gallery 表单宿主错误回焦与滚动", pointerResult, pointerEvidence);
      await submit.press("Enter");
      await settle(page);
      const invalid = await title.evaluate(galleryReadField);
      const paint = await title.evaluate(galleryReadPaint, { ...paintOptions, focusOrigin: "keyboard" });
      const evidence = await screenshot(page, theme, "fixture-form-invalid");
      const errorText = await alert.innerText();
      const correction = "Phase 0 合成评分规则";
      await title.fill(correction);
      const correctedData = await title.evaluate(galleryReadField);
      const errorCleared = !await alert.isVisible() && correctedData.ariaInvalid !== "true";
      await submit.click();
      const result = page.locator('output[aria-live="polite"]').filter({ hasText: "已提交" });
      await result.waitFor();
      const done = pass(before === "" && pointerResult.status === "PASS" && invalid.active && invalid.ariaInvalid === "true" && invalid.errorLinked && paint.focus?.status === "PASS" && errorCleared && await title.inputValue() === correction,
        { kind: "interactive-form-fixture", before, pointer: pointerResult, keyboard: { activation: "Enter", invalid, focus: paint.focus }, invalid, errorText, focus: paint.focus, errorCleared, correction, receipt: await result.innerText(), evidence });
      if (done.status === "FAIL") finding(behavior, theme, "?fixture=form", "空提交流程、首错焦点、修正和回执", "FAIL", "Gallery 表单 fixture 接线", done, evidence);
      if (paint.focus?.status === "FAIL") finding(behavior, theme, "?fixture=form", "首错焦点显示与遮挡", "FAIL", "Gallery 表单宿主滚动与 Input 焦点", paint.focus, evidence);
      return done;
    });

    await scenario(A4, theme, "#inline-submission", "inlineSubmission", async (page) => {
      const demo = page.locator("#inline-submission");
      const title = demo.getByRole("textbox", { name: "作业标题" });
      const save = demo.getByRole("button", { name: "保存草稿", exact: true });
      const busy = demo.getByRole("button", { name: "正在保存", exact: true });
      const status = demo.getByRole("status");
      // Freeze virtual time after hydration to make the double activation repeatable.
      await demo.waitFor();
      const start = new Date("2030-01-01T00:00:00Z");
      await page.clock.install({ time: start });
      await page.clock.pauseAt(new Date(start.getTime() + 60_000));
      const before = await status.innerText();
      await title.fill("Phase 0 第一版合成作业标题");
      const idleBounds = await save.boundingBox();
      await save.press("Enter");
      const busyEvidence = await busy.evaluate((element) => ({ busy: element.getAttribute("aria-busy"), disabled: element.getAttribute("aria-disabled"),
        focused: element === document.activeElement, width: element.getBoundingClientRect().width, indicator: Boolean(element.querySelector('[data-slot="button-loading-indicator"]')) }));
      const busyStatus = await status.innerText();
      await page.clock.runFor(500);
      const changedTitle = "Phase 0 第二版合成作业标题";
      await title.fill(changedTitle);
      await page.keyboard.press("Enter");
      await busy.press("Enter");
      await page.clock.runFor(500);
      const firstReceipt = await status.innerText();
      const firstTitle = await title.inputValue();
      await page.clock.runFor(1000);
      const afterOriginalDeadline = await status.innerText();
      await save.press("Enter");
      await page.clock.runFor(1000);
      const finalReceipt = await status.innerText();
      const focusReturned = await save.evaluate((element) => element === document.activeElement);
      const done = pass(before === "草稿待保存。" && busyEvidence.busy === "true" && busyEvidence.disabled === "true" && busyEvidence.focused && busyEvidence.indicator &&
        Math.abs(busyEvidence.width - (idleBounds?.width ?? 0)) < 0.5 && busyStatus === "正在保存草稿。" && firstReceipt === "标题已修改，等待保存。" &&
        firstTitle === changedTitle && afterOriginalDeadline === firstReceipt && finalReceipt === "草稿已保存。" && focusReturned,
        { kind: "interactive-submission-demo", before, busyStatus, busyEvidence, idleWidth: idleBounds?.width, firstReceipt, firstTitle, afterOriginalDeadline, finalReceipt, focusReturned });
      if (done.status === "FAIL") finding(behavior, theme, "#inline-submission", "忙碌、重复激活抑制、回执与焦点", "FAIL", "Gallery 保存演示与公共 Button", done);
      return done;
    });
    A3.findings.push(...contrast.findings);
    A4.findings.push(...behavior.findings);
  }
  if (inputBoundaryFailures.length) {
    A3.issueDrafts.push({ id: "input-default-boundary-contrast", status: "draft", revision,
      title: "默认 Input 在 Gallery 同色表面缺少可辨认的编辑边界",
      entry: new URL("#controls", url).href,
      reproduction: ["以浅色或深色主题打开 #controls 并选 Control states", "定位 Default 列的 Assignment title，移开鼠标和键盘焦点",
        "检查输入上缘，比较实际边框与两侧相邻表面，并比较控件填充与外侧表面"],
      paths: { component: "packages/ui/src/coss/input.tsx", gallery: "apps/gallery/src/pack-a-demos.tsx", themeMapping: "packages/ui/styles/theme-workbench.css" },
      observed: "在所测的默认公开 Input 与 Gallery Layer1 组合中，边框及填充均未给编辑区域提供达标的外缘。",
      investigation: "公开 Input 的基线样式选用了 border-border。复核这个边框绑定及默认输入在其他真实宿主的相邻表面。由组件维护方确定默认变体的修正及 M2 是否需要变更。",
      measurements: inputBoundaryFailures,
      handoff: { phase: "Phase 3", owner: "ole-ui-system Input 维护方", action: "核对 Issue 草稿、局部取证和公共组件归因，跟踪上游修复及浅深实屏复验。" } });
  }
  return { A3, A4 };
}

import { strict as phase0Assert } from "node:assert";
import { spawnSync as phase0Spawn } from "node:child_process";
import { createHash as phase0Hash } from "node:crypto";
import * as phase0Fs from "node:fs";
import { createRequire as phase0Require } from "node:module";
import { tmpdir as phase0Temp } from "node:os";
import * as phase0Path from "node:path";
import { fileURLToPath as phase0FilePath } from "node:url";

const phase0Repo = phase0Path.resolve(phase0Path.dirname(phase0FilePath(import.meta.url)), "..");
const phase0Revisions = {
  baseline: "9c17734542ce05311f113da748b68551fe76a8e8",
  candidate: "4a040886c5e43c3812552b0f8d4aa1f577352d0e",
  governance: "dd9fb462cdb1eadf7aa4c6f57f37fc7bb2704edd",
};
const phase0PackageVersions = { baseline: "0.6.2", candidate: "0.6.3" };
const phase0Files = { audit: "docs/gallery-audit-v2.json", lock: "docs/legacy-anchors.lock.json" };
const phase0BlobCache = new Map();
const phase0GovernancePaths = {
  handbook: "docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md",
  handoff: "docs/governance/handoffs/FRONTEND_COMPONENT_SYSTEM_HANDOFF.md",
  selection: "docs/governance/ole-design-spec/02-components/selection-guide.md",
  sourceWhitelist: "docs/governance/ole-design-spec/00-architecture/source-whitelist.json",
  foundations: "docs/governance/ole-design-spec/01-foundations/README.md",
  ruler: "docs/governance/ole-design-spec/01-foundations/ruler-and-borders.md",
  colors: "docs/governance/ole-design-spec/01-foundations/color-roles.md",
  componentRegistry: "docs/governance/ole-design-spec/02-components/registry.json",
};

function phase0Check(condition, message) {
  if (!condition) throw new Error(message);
}

function phase0Git(repo, ...args) {
  const result = phase0Spawn("git", args, {
    cwd: repo, windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
  });
  phase0Check(result.status === 0, `git ${args.join(" ")} (exit ${result.status}): ${result.stderr?.toString().trim() || result.error?.message || "unknown error"}`);
  return result.stdout;
}

function phase0Sha(bytes) {
  return phase0Hash("sha256").update(bytes).digest("hex");
}

function phase0Blob(repo, revision, path) {
  const key = `${repo}\0${revision}\0${path}`;
  const cached = phase0BlobCache.get(key);
  if (cached) return cached;
  const bytes = phase0Git(repo, "cat-file", "blob", `${revision}:${path}`);
  const gitBlob = phase0Hash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  const blob = { bytes, gitBlob, sha256: phase0Sha(bytes), size: bytes.length };
  phase0BlobCache.set(key, blob);
  return blob;
}

function phase0Json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function phase0Snapshot(repo) {
  const revision = phase0Git(repo, "rev-parse", "HEAD").toString().trim();
  const status = phase0Git(repo, "status", "--porcelain=v1", "-z", "--untracked-files=all");
  const head = phase0Git(repo, "rev-parse", "--abbrev-ref", "HEAD").toString().trim();
  return { revision, clean: status.length === 0, statusBytes: status.length, detached: head === "HEAD" };
}

function phase0Candidate(revision, before, after, artifactRevision, buildRecord) {
  const blockers = [];
  for (const [when, snapshot] of [["before", before], ["after", after]]) {
    if (!snapshot.clean || snapshot.statusBytes !== 0) blockers.push(`Candidate worktree is dirty ${when} capture`);
    if (snapshot.revision !== revision || !snapshot.detached) blockers.push(`Candidate worktree has the wrong HEAD ${when} capture`);
  }
  if (artifactRevision !== revision) blockers.push("Candidate preview bytes do not bind to the frozen revision");
  if (buildRecord && (!buildRecord.cleanBefore || !buildRecord.cleanAfter)) blockers.push("Candidate build record reports a dirty worktree");
  return { revision: blockers.length ? null : revision, blockers };
}

function phase0Worktrees(repo, revision) {
  return phase0Git(repo, "worktree", "list", "--porcelain", "-z").toString("utf8")
    .split("\0\0").map((record) => record.split("\0"))
    .filter((fields) => fields.includes(`HEAD ${revision}`))
    .map((fields) => fields.find((field) => field.startsWith("worktree "))?.slice(9)).filter(Boolean);
}

function phase0ListFiles(dir, prefix = "") {
  return phase0Fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return phase0ListFiles(phase0Path.join(dir, entry.name), `${name}/`);
    return entry.isFile() ? [name] : [];
  }).sort();
}

function phase0Loopback(value) {
  const url = new URL(value);
  phase0Check(["http:", "https:"].includes(url.protocol) && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash, `Expected an HTTP(S) loopback Gallery root: ${url.origin}`);
  return url.href;
}

async function phase0Http(url, mime) {
  const transient = new Set(["ECONNREFUSED", "ECONNRESET", "EPIPE", "ETIMEDOUT", "EAI_AGAIN", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT",
    "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT", "TimeoutError"]);
  for (const attempt of [1, 2, 3]) {
    try {
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
      const contentType = response.headers.get("content-type")?.split(";")[0];
      phase0Check(response.status === 200 && contentType && mime.test(contentType),
        `HTTP ${response.status} ${contentType ?? "without a content type"}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      return { status: response.status, contentType, sha256: phase0Sha(bytes), size: bytes.length, bytes };
    } catch (error) {
      const code = error.cause?.code ?? error.cause?.name ?? error.name;
      const causeCodes = error.cause?.errors?.map((cause) => cause.code) ?? [code];
      const canRetry = attempt < 3 && causeCodes.length > 0 && causeCodes.every((cause) => transient.has(cause));
      if (!canRetry) throw new Error(`GET ${url} failed after ${attempt} attempt(s) [${causeCodes.join(", ")}]: ${error.cause?.message ?? error.message}`, { cause: error });
      await new Promise((resolve) => setTimeout(resolve, attempt * 250));
    }
  }
}

function phase0ArtifactRecord(response, path) {
  return { path, status: response.status, contentType: response.contentType, sha256: response.sha256, size: response.size };
}

async function phase0InspectBuild({ repo, revision, url, worktree, browser }) {
  const index = await phase0Http(url, /^text\/html$/);
  const possibleWorktrees = worktree ? [phase0Path.resolve(worktree)] : phase0Worktrees(repo, revision);
  const actualWorktree = possibleWorktrees.find((path) => {
    const file = phase0Path.join(path, "apps/gallery/dist/index.html");
    return phase0Fs.existsSync(file) && phase0Fs.readFileSync(file).equals(index.bytes);
  });
  phase0Check(actualWorktree, `No build index for ${revision} matches the bytes served at ${url}`);
  phase0Check(phase0Snapshot(actualWorktree).revision === revision, `Build worktree HEAD does not match ${revision}`);
  const dist = phase0Path.join(actualWorktree, "apps/gallery/dist");
  const files = phase0ListFiles(dist);
  const htmlRefs = [...index.bytes.toString().matchAll(/\b(?:src|href)="(?:\.\/|\/)(assets\/[^"?#]+)"/g)].map((match) => match[1]);
  phase0Check(htmlRefs.some((path) => path.endsWith(".js")) && htmlRefs.some((path) => path.endsWith(".css")), `Gallery index does not reference JS and CSS at ${url}`);
  const assets = [];
  const sourceRefs = new Set();
  for (const path of files.filter((name) => /^assets\/.*\.(?:css|js)$/.test(name))) {
    const mime = path.endsWith(".css") ? /^text\/css$/ : /^(?:text|application)\/(?:x-)?javascript$/;
    const resource = await phase0Http(new URL(path, url), mime);
    phase0Check(resource.bytes.equals(phase0Fs.readFileSync(phase0Path.join(dist, path))), `Served ${path} differs from the checked build`);
    if (path.endsWith(".js")) {
      for (const match of resource.bytes.toString().matchAll(/(?:\.\/|\/)sources\/((?:[a-f0-9]{40}|working-tree)\/[^"'`\s]+?\.txt)/g)) sourceRefs.add(`sources/${match[1]}`);
    }
    assets.push({ ...phase0ArtifactRecord(resource, path), indexReference: htmlRefs.includes(path) });
  }
  phase0Check(htmlRefs.every((path) => assets.some((entry) => entry.path === path)), "An index asset is absent from the build manifest");
  const sourceFiles = files.filter((name) => name.startsWith("sources/"));
  const prefix = `sources/${revision}/`;
  phase0Check(sourceFiles.length && sourceFiles.length === sourceRefs.size
    && sourceFiles.every((path) => path.startsWith(prefix) && path.endsWith(".txt") && sourceRefs.has(path)), `Incomplete, unbound or stale source URLs in ${url}`);
  const sources = [];
  for (const path of sourceFiles) {
    const sourcePath = path.slice(prefix.length, -4);
    const blob = phase0Blob(repo, revision, sourcePath);
    const resource = await phase0Http(new URL(path, url), /^text\/plain$/);
    phase0Check(resource.bytes.equals(blob.bytes) && resource.bytes.equals(phase0Fs.readFileSync(phase0Path.join(dist, path))), `Source bytes do not match Git blob ${revision}:${sourcePath}`);
    sources.push({ ...phase0ArtifactRecord(resource, path), sourcePath, gitBlob: blob.gitBlob });
  }
  const uiManifest = phase0Blob(repo, revision, "packages/ui/package.json");
  const uiVersion = JSON.parse(uiManifest.bytes.toString("utf8")).version;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let reported;
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const marker = page.locator(".gallery-short-revision");
    await marker.waitFor({ timeout: 10_000 });
    reported = {
      revision: await marker.getAttribute("data-gallery-revision"),
      baseRevision: await marker.getAttribute("data-gallery-base-revision"),
      versionText: (await page.locator(".gallery-version").innerText()).trim(),
    };
  } finally {
    await context.close();
  }
  phase0Check(reported.revision === revision && reported.versionText.includes(`${uiVersion} · ${revision.slice(0, 8)}`), `Browser provenance differs from Git manifest at ${url}`);
  return {
    revision, url, worktreeName: phase0Path.basename(actualWorktree), uiVersion,
    uiManifest: { path: "packages/ui/package.json", gitBlob: uiManifest.gitBlob, sha256: uiManifest.sha256, size: uiManifest.size },
    reported, index: phase0ArtifactRecord(index, "index.html"), assets, sources,
  };
}

function phase0SourceEvidence(repo, revision, paths) {
  return Object.fromEntries(Object.entries(paths).map(([label, path]) => {
    const { gitBlob, sha256, size } = phase0Blob(repo, revision, path);
    return [label, { path, gitBlob, sha256, size }];
  }));
}

function phase0IsText(value) { return typeof value === "string" && value.trim().length > 0; }
function phase0IsSha(value) { return typeof value === "string" && /^[a-f0-9]{64}$/.test(value); }
function phase0Nonempty(value) { return value && typeof value === "object" && Object.keys(value).length > 0; }
function phase0Kind(url) {
  if (/^\.\/#[a-z0-9-]+$/.test(url)) return "home";
  if (/^\?fixture=[a-z0-9-]+$/.test(url)) return "fixture";
  if (/^\?component=[a-z0-9-]+$/.test(url)) return "component";
  return null;
}

function phase0CheckLock(lock, expectedAssets, { fixture = false } = {}) {
  phase0Check(lock.schemaVersion === 1 && Array.isArray(lock.assets) && Array.isArray(lock.groups), "Invalid lock schema");
  const ids = new Set();
  const urls = new Set();
  const bareIds = new Set();
  const groups = new Set(lock.groups.map((group) => group.id));
  const counts = { home: 0, fixture: 0, component: 0 };
  const mapping = new Map(expectedAssets.map((entry) => [entry.canonicalId, entry]));
  for (const entry of lock.assets) {
    const { canonicalId, legacyUrl, bareId, renderer, host, action, source, expected, group } = entry;
    phase0Check(phase0IsText(canonicalId) && !ids.has(canonicalId), `Duplicate or missing canonical ID: ${canonicalId}`);
    phase0Check(phase0IsText(legacyUrl) && !urls.has(legacyUrl), `Duplicate or missing legacy URL: ${legacyUrl}`);
    ids.add(canonicalId);
    urls.add(legacyUrl);
    const kind = phase0Kind(legacyUrl);
    phase0Check(kind && phase0IsText(bareId) && legacyUrl.endsWith(kind === "home" ? `#${bareId}` : `=${bareId}`), `Invalid legacy entry: ${legacyUrl}`);
    counts[kind] += 1;
    bareIds.add(bareId);
    phase0Check(groups.has(group), `Unknown group: ${group} at ${legacyUrl}`);
    phase0Check(phase0IsText(action) && phase0Nonempty(expected), `Missing action or expected result: ${legacyUrl}`);
    phase0Check(phase0IsText(source?.sample?.path) && /^[a-f0-9]{40}$/.test(source.sample.blobId)
      && source.blobIds?.[source.sample.path] === source.sample.blobId, `Missing source evidence: ${legacyUrl}`);
    phase0Check(phase0IsText(renderer) && phase0IsText(host) && mapping.get(canonicalId)?.renderer === renderer
      && mapping.get(canonicalId)?.host === host, `Unknown renderer/host mapping: ${legacyUrl}`);
    phase0Check(mapping.get(canonicalId).legacyUrl === legacyUrl, `Unregistered canonical ID and URL conflict: ${legacyUrl}`);
    if (entry.overflow !== false) {
      phase0Check(Array.isArray(entry.overflow) && entry.overflow.length > 0 && entry.overflow.every((exception) =>
        phase0IsText(exception.selector) && phase0IsText(exception.necessity) && phase0IsText(exception.action)), `Invalid horizontal scroll exception: ${legacyUrl}`);
    }
  }
  if (fixture) return;
  phase0Assert.deepEqual(counts, { home: 35, fixture: 19, component: 11 }, "Unexpected legacy URL counts");
  phase0Check(lock.assets.length === 65 && bareIds.size === 64 && groups.size === 9 && lock.groups.length === 9, "Incorrect frozen asset, bare ID or group count");
  const overlayEntries = lock.assets.filter((entry) => entry.bareId === "overlays");
  phase0Assert.deepEqual(overlayEntries.map((entry) => entry.legacyUrl).sort(), ["./#overlays", "?fixture=overlays"]);
  const topBar = lock.assets.find((entry) => entry.legacyUrl === "./#teacher-topbar");
  phase0Check(topBar?.canonicalId === "top-bar" && topBar.bareId === "teacher-topbar", "Missing G0 teacher-topbar legacy-to-canonical mapping");
  phase0Check(Array.isArray(lock.compatibility) && lock.compatibility.length >= 9, "Missing compatibility entries");
  const compatibility = JSON.stringify(lock.compatibility);
  for (const value of ["?controls=buttons#controls", "#prism-colors", "#component-directory-search", "#gallery-main",
    "#review-category-", "?view=agent", "?view=review", "teacher-area", "query"]) {
    phase0Check(compatibility.includes(value), `Missing compatibility entry ${value}`);
  }
  return { ...counts, groups: groups.size, urls: urls.size, bareIds: bareIds.size };
}

function phase0SelfTest() {
  const makeAsset = (canonicalId, legacyUrl, renderer) => ({
    canonicalId, legacyUrl, bareId: "overlays", group: "test", renderer, host: "TestHost", action: "Open and return",
    expected: { selector: "[data-test]" }, source: { sample: { path: "example.tsx", blobId: "a".repeat(40) },
      blobIds: { "example.tsx": "a".repeat(40) } }, overflow: false,
  });
  const original = { schemaVersion: 1, groups: [{ id: "test" }], assets: [
    makeAsset("overlay-components", "./#overlays", "HomeOverlays"), makeAsset("overlay-fixture", "?fixture=overlays", "OverlayFixture"),
  ] };
  const check = (lock) => phase0CheckLock(lock, original.assets, { fixture: true });
  phase0Assert.doesNotThrow(() => check(original));
  const change = (edit) => {
    const input = structuredClone(original);
    edit(input.assets);
    return () => check(input);
  };
  phase0Assert.throws(change((assets) => { assets[1].legacyUrl = assets[0].legacyUrl; }), /Duplicate.*URL/);
  phase0Assert.throws(change((assets) => { assets[1].canonicalId = assets[0].canonicalId; }), /Duplicate.*ID/);
  phase0Assert.throws(change((assets) => { delete assets[1].action; }), /Missing action/);
  phase0Assert.throws(change((assets) => { delete assets[1].source; }), /Missing source/);
  phase0Assert.throws(change((assets) => { assets[1].renderer = "Missing"; }), /Unknown renderer/);
  phase0Assert.throws(change((assets) => { assets[1].legacyUrl = "?component=overlays"; }), /Unregistered.*conflict/);
  const revision = phase0Revisions.candidate;
  const clean = { clean: true, statusBytes: 0, revision, detached: true };
  const dirty = { ...clean, clean: false, statusBytes: 19 };
  phase0Assert.deepEqual(phase0Candidate(revision, clean, clean, revision), { revision, blockers: [] });
  for (const [before, after, preview, build] of [[dirty, clean, revision], [clean, dirty, revision],
    [clean, clean, null], [clean, clean, revision, { cleanBefore: false, cleanAfter: true }]]) {
    const evidence = phase0Candidate(revision, before, after, preview, build);
    phase0Assert.equal(evidence.revision, null);
    phase0Assert.ok(evidence.blockers.length > 0);
  }
  phase0Assert.throws(() => phase0AssertViewport({ width: 390, height: 900, error: "timeout" }, "A1"), /capture failed/);
  phase0Assert.throws(() => phase0AssertVisualTree({ status: "UNVERIFIED", reason: "navigation failed" }, "probe"), /unverified/);
  phase0Assert.throws(() => phase0AssertVisualTree({ status: "N/A", reason: "navigation failed" }, "probe"), /unregistered/);
  phase0Assert.throws(() => phase0AssertProbe({}, "A4 form", ["receipt"]), /Missing observed probe data/);
  phase0Assert.doesNotThrow(() => phase0AssertVisualTree({ status: "N/A", reason: "命令按钮不承担字段校验" }, "A3.command.invalid"));
  console.log("Phase 0 self-test passed: duplicate URL and canonical ID, missing action and source, unknown renderer and conflict, legitimate overlays, dirty/unbound candidate, capture errors and visual exceptions");
}

function phase0AssertResource(entry, type) {
  phase0Check(entry?.status === 200 && type.test(entry.contentType) && phase0IsSha(entry.sha256)
    && Number.isSafeInteger(entry.size) && entry.size > 0, `Missing resource measurement: ${entry?.path}`);
}

function phase0AssertBlob(record, repo, revision, path) {
  const { sha256, gitBlob, size } = phase0Blob(repo, revision, path);
  phase0Check(record?.sha256 === sha256 && record.gitBlob === gitBlob && record.size === size, `Git blob verification failed: ${revision}:${path}`);
}

function phase0AssertViewport(viewport, section) {
  phase0Check(!Object.hasOwn(viewport, "error"), `${section} ${viewport.width}px capture failed: ${viewport.error}`);
  phase0Check(Number.isSafeInteger(viewport.height) && viewport.height > 0, `Missing ${section} viewport dimensions`);
}

function phase0AssertSearch(rows, lock, location) {
  phase0Assert.deepEqual(rows?.map(({ query }) => query), lock.searches.map(({ query }) => query), `Missing search observations in ${location}`);
  for (const [index, row] of rows.entries()) {
    phase0Assert.deepEqual(row.expected, lock.searches[index].hits, `Search expectations differ from the lock in ${location}`);
    phase0Check(Array.isArray(row.actual) && Array.isArray(row.links) && row.actual.length === row.links.length
      && row.matches === (JSON.stringify(row.actual) === JSON.stringify(row.expected)), `Missing or inconsistent search readings in ${location}: ${row.query}`);
  }
}

function phase0AssertDirectory(viewport, lock) {
  const location = `A1 ${viewport.width}px`;
  phase0AssertViewport(viewport, "A1");
  phase0Check(viewport.measurements?.closed?.innerWidth === viewport.width && viewport.measurements?.open?.innerWidth === viewport.width
    && phase0Nonempty(viewport.selected?.focus) && phase0Nonempty(viewport.returnFocus), `Missing geometry, landing or return-focus evidence in ${location}`);
  const expectedIds = lock.assets.map(({ canonicalId }) => canonicalId);
  const directory = viewport.directory;
  phase0Assert.deepEqual(directory?.expectedCanonicalIds, expectedIds, `Directory expectations differ from the lock in ${location}`);
  phase0Assert.deepEqual(directory?.canonicalIds?.toSorted(), expectedIds.toSorted(), `Directory does not cover all 65 canonical entries in ${location}`);
  phase0Assert.deepEqual(directory?.groups?.map(({ label }) => label).sort(), lock.groups.map(({ label }) => label).sort(), `Directory does not cover all nine groups in ${location}`);
  phase0Check(directory.links?.length === expectedIds.length && directory.groups.every(({ links, count, label }) =>
    links?.length === lock.groups.find((group) => group.label === label).count && count === links.length)
    && directory.orderMatches === (JSON.stringify(directory.canonicalIds) === JSON.stringify(expectedIds)), `Missing directory rows, counts or order evidence in ${location}`);
  phase0AssertSearch(viewport.searches, lock, location);
  phase0Check(Array.isArray(viewport.zeroGroups?.groups) && Array.isArray(viewport.zeroGroups?.links), `Missing empty-search evidence in ${location}`);
  const proposals = lock.assets.flatMap(({ overflow }) => overflow || []);
  phase0Assert.deepEqual(viewport.overflowProposals?.map(({ canonicalId, selector }) => [canonicalId, selector]),
    proposals.map(({ canonicalId, selector }) => [canonicalId, selector]), `Missing G2 overflow observations in ${location}`);
  for (const observation of viewport.overflowProposals) {
    const { count, visible, scrollWidth, clientWidth, scrolled, overflowX, requiresHorizontalScroll, selector } = observation;
    const measuredOverflow = count === 1 && scrollWidth > clientWidth + 1 && scrolled > 0 && ["auto", "scroll"].includes(overflowX);
    const measuredContainer = typeof visible === "boolean" && [scrollWidth, clientWidth, scrolled].every(Number.isFinite)
      && phase0IsText(overflowX) && requiresHorizontalScroll === measuredOverflow;
    phase0Check(Number.isSafeInteger(count) && count >= 0 && (count === 0 || measuredContainer), `Missing or inconsistent G2 readings in ${location}: ${selector}`);
  }
  const sample = viewport.width === 390 ? "file-upload" : "chapter-tree";
  const [action] = viewport.actions ?? [];
  phase0Check(viewport.actions?.length === 1 && action.id === sample && phase0Nonempty(action.geometry)
    && ((action.status === "passed" && phase0IsText(action.result)) || (action.status === "failed"
      && phase0IsText(action.defect) && phase0IsText(action.disposition))), `Action ${sample} has no reproducible observation in ${location}`);
}

function phase0AssertClassification(viewport, lock, findings) {
  const location = `A5 ${viewport.width}px`;
  phase0AssertViewport(viewport, "A5");
  phase0Assert.deepEqual(viewport.views?.map(({ href }) => href), ["?view=agent", "?view=review"], `Missing Agent or review view in ${location}`);
  for (const view of viewport.views) {
    phase0Check(phase0IsText(view.title) && phase0IsText(view.selectedView) && view.groups?.length > 0
      && view.links?.length > 0 && view.hrefIds?.length === view.links.length, `Missing classification measurements in ${location} ${view.href}`);
    if (!view.groupsMatch) phase0Check(findings.some((finding) => finding.width === viewport.width && finding.href === view.href
      && phase0IsText(finding.defect)), `Unrecorded classification defect in ${location} ${view.href}`);
  }
  phase0AssertSearch(viewport.searches, lock, location);
  phase0Check(Array.isArray(viewport.scenarios) && viewport.scenarios.length > 0
    && viewport.foundationCrossReferences?.length === lock.crossReferences.filter(({ selector }) => selector).length,
    `Missing scenario or Foundations reference measurements in ${location}`);
}

function phase0AssertVisualTree(value, path) {
  if (!phase0Nonempty(value)) return;
  phase0Check(value.status !== "UNVERIFIED", `${path} is unverified: ${JSON.stringify(value.reason ?? value.detail ?? "no measurement")}`);
  if (value.status === "N/A") {
    const field = path.split(".").at(-1);
    const permitted = [
      ["interaction", "静态色样，无 hover、键盘焦点、选中、按压、invalid 状态"],
      ["selected", "瞬时命令按钮不保留选中状态"],
      ["invalid", "命令按钮不承担字段校验"],
      ["invalid", "该 DOM 实例自身未设为无效"],
      ["interaction", "原生停用且实测不可点击或获焦"],
      ["completion", "三列按钮用于静态状态演示，源码没有业务提交器；实际提交和回执由独立样例验证"],
    ].some(([key, reason]) => key === field && reason === value.reason);
    const pair = path.includes(".pairs.") && (
      (["可见文字", "实心操作填充对所在表面"].includes(value.use) && value.reason === "停用控件对比豁免，保留原始读数") ||
      (value.use === "青柠徽章边界内侧对照" && value.reason === "M2 浅色要求徽章边界可从所在中性表面辨识，深色可由填充辨识") ||
      (value.use === "青柠徽章填充对所在表面" && value.reason === "仅作读数，外部边界按外侧配对判断")
    );
    const pointerFocus = field === "focus" && !path.includes(".keyboardFocus.") && !path.includes(".keyboard.")
      && ["pointer", "incidental"].includes(value.origin) && value.active === true && typeof value.focusVisible === "boolean"
      && value.reason === "本读数不执行键盘焦点验收";
    phase0Check(permitted || pair || pointerFocus, `${path} claims an unregistered visual exception`);
  }
  for (const [key, child] of Object.entries(value)) phase0AssertVisualTree(child, `${path}.${key}`);
}

function phase0AssertProbe(value, label, fields = []) {
  phase0Check(["PASS", "FAIL"].includes(value?.status) && fields.every((field) => Object.hasOwn(value, field)), `Missing observed probe data for ${label}`);
}

function phase0AssertPaint(reading, label) {
  phase0AssertProbe(reading, label, ["font", "tokens", "raw", "inside", "outside", "states"]);
  phase0Check(reading.canvasColorType === "float16" && reading.pairs?.length > 0 && phase0Nonempty(reading.raw)
    && Number.isFinite(reading.font.size) && Number.isFinite(reading.font.weight), `Missing paint measurements for ${label}`);
  for (const pair of reading.pairs) {
    if (pair.status === "N/A") continue;
    const rgba = (channels) => channels?.length === 4 && channels.every(Number.isFinite);
    const luminance = ([red, green, blue]) => {
      const linear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
    };
    const threshold = ["可见文字", "占位提示文字"].includes(pair.use)
      && !(reading.font.size >= 24 || (reading.font.size >= 14 * 4 / 3 && reading.font.weight >= 700)) ? 4.5 : 3;
    phase0Check(rgba(pair.foreground) && rgba(pair.background) && pair.threshold === threshold && Number.isFinite(pair.ratio), `Missing sRGB operands or threshold for ${label}`);
    const sorted = [luminance(pair.foreground), luminance(pair.background)].sort((a, b) => a - b);
    const ratio = (sorted[1] + 0.05) / (sorted[0] + 0.05);
    phase0Check(Math.abs(ratio - pair.ratio) < 1e-12 && pair.status === (pair.ratio >= threshold ? "PASS" : "FAIL"), `Incorrect unrounded sRGB contrast for ${label}`);
  }
}

function phase0AssertVisual(A3, A4) {
  for (const [section, name] of [[A3, "A3"], [A4, "A4"]]) {
    phase0Check(section?.viewport?.width === 1440 && section.viewport.height > 0 && Array.isArray(section.findings), `Missing ${name} viewport or findings`);
    phase0AssertVisualTree(section, name);
    phase0Assert.deepEqual(section.findings, ["light", "dark"].flatMap((theme) => section.themes?.[theme]?.findings ?? []), `Incorrect ${name} findings summary`);
    for (const finding of section.findings) {
      phase0Check(finding.status === "FAIL" && phase0IsText(finding.route) && phase0IsText(finding.check) && phase0IsText(finding.attribution)
        && finding.detail != null, `Missing replay or disposition for ${name} finding`);
    }
  }
  const commands = ["Save draft", "Run AI", "Take over review"];
  const sampleControls = ["Default Input", "Disabled Save assignment", "Invalid Input", "Show hints"];
  for (const theme of ["light", "dark"]) {
    const colors = A3.themes?.[theme];
    const controls = A4.themes?.[theme];
    const swatches = ["blue", "magenta", "lime"].flatMap((color) => ["Text", "UI", "Subtle", "Badge"].map((name) => `${color} ${name}`));
    phase0Assert.deepEqual(colors?.swatches?.map(({ color, use }) => `${color} ${use}`), swatches, `Missing A3 ${theme} swatches`);
    for (const { color, use, reading } of colors.swatches) phase0AssertPaint(reading, `${theme} ${color} ${use}`);
    phase0Assert.deepEqual(colors?.controls?.map(({ name }) => name), [...commands, ...sampleControls], `Missing A3 ${theme} control states`);
    for (const row of colors.controls.slice(0, commands.length)) {
      for (const state of ["idle", "hover", "active", "keyboardFocus"]) {
        phase0AssertProbe(row[state], `${theme} ${row.name} ${state}`, ["reading"]);
        phase0AssertPaint(row[state].reading, `${theme} ${row.name} ${state}`);
      }
    }
    const [normal, disabled, invalid, toggle] = colors.controls.slice(commands.length);
    for (const row of [normal, invalid]) {
      phase0AssertPaint(row.idle, `${theme} ${row.name} idle`);
      phase0AssertPaint(row.keyboardFocus, `${theme} ${row.name} keyboard focus`);
    }
    phase0AssertPaint(disabled.reading, `${theme} ${disabled.name}`);
    phase0AssertProbe(toggle.selected, `${theme} Show hints`, ["selectedBefore", "cleared", "reading"]);
    phase0AssertPaint(toggle.selected.reading, `${theme} Show hints selected`);
    phase0Assert.deepEqual(controls?.columns?.map(({ name }) => name), ["Default", "Disabled", "Invalid"], `Missing A4 ${theme} Field columns`);
    for (const { name, button, fields } of controls.columns) {
      phase0AssertProbe(button, `${theme} ${name} button`, ["nativeDisabled", "pointerClicks", "keyboardReachable", "totalClicks"]);
      phase0Assert.deepEqual(fields?.map(({ slot }) => slot), ["input", "select-trigger", "combobox-input", "textarea", "checkbox", "radio-group", "switch"], `Missing A4 ${theme} ${name} fields`);
      for (const field of fields) phase0AssertProbe(field, `${theme} ${name} ${field.slot}`, ["labels", "labelledBy", "describedBy", "errors", "errorLinked", "disablesControl", "effectiveInvalid"]);
    }
    phase0Assert.deepEqual(controls.readonly?.map(({ slot }) => slot), ["input", "textarea"], `Missing A4 ${theme} read-only fields`);
    for (const field of controls.readonly) phase0AssertProbe(field, `${theme} readonly ${field.slot}`, ["readOnly", "disabled", "selection", "valueBefore", "valueAfter", "keyboardReachable"]);
    phase0AssertProbe(controls.buttonView, `${theme} button view`, ["selected", "statesVisible", "route", "receipt"]);
    phase0AssertProbe(controls.form, `${theme} form`, ["before", "invalid", "errorText", "focus", "errorCleared", "correction", "receipt"]);
    phase0AssertProbe(controls.inlineSubmission, `${theme} inline submission`, ["before", "busyStatus", "busyEvidence", "idleWidth", "firstReceipt", "firstTitle", "afterOriginalDeadline", "finalReceipt", "focusReturned"]);
    phase0Check(phase0Nonempty(controls.form.invalid) && phase0Nonempty(controls.inlineSubmission.busyEvidence)
      && [controls.buttonView.receipt, controls.form.receipt, controls.inlineSubmission.finalReceipt].every(phase0IsText), `Missing A4 ${theme} raw field or receipt evidence`);
  }
}

function phase0AssertCoverage(side, lock) {
  const { A1, A2, A3, A4, A5 } = side;
  for (const section of [A1, A5]) {
    phase0Assert.deepEqual(section?.viewports?.map((viewport) => viewport.width).sort((a, b) => a - b), [390, 1440], "Missing 1440px or 390px evidence");
    phase0Check(section.viewports.every((viewport) => Object.keys(viewport).length > 2), "Missing viewport readings");
  }
  phase0Assert.deepEqual(A5?.groups, lock.groups, "Incorrect A5 group evidence");
  phase0Assert.deepEqual(A5?.scenarios, lock.scenario, "Incorrect A5 scenario evidence");
  for (const viewport of A1.viewports) phase0AssertDirectory(viewport, lock);
  for (const viewport of A5.viewports) phase0AssertClassification(viewport, lock, A5.findings);
  phase0Check(A2?.entries?.length === lock.assets.length, "Incomplete A2 entry evidence");
  phase0Assert.deepEqual(A2?.compatibility?.map(({ legacyUrl }) => legacyUrl), lock.compatibility.map(({ legacyUrl }) => legacyUrl), "Incomplete A2 compatibility measurements");
  const entries = new Map(A2.entries.map((entry) => [entry.canonicalId, entry]));
  phase0Check(entries.size === lock.assets.length, "Duplicate A2 entries");
  for (const route of A2.compatibility) {
    phase0Check((route.http === null || Number.isInteger(route.http)) && phase0Nonempty(route.focus)
      && ["passed", "observed", "wrong-target"].includes(route.status), `A2 compatibility capture failed before recording a result: ${route.legacyUrl}`);
  }
  const statuses = { passed: 0, "access-failed": 0, "wrong-target": 0, "missing-action": 0 };
  for (const { canonicalId, legacyUrl, renderer, expected, action } of lock.assets) {
    const entry = entries.get(canonicalId);
    phase0Check(entry?.legacyUrl === legacyUrl && ["passed", "access-failed", "wrong-target", "missing-action"].includes(entry.status), `Missing A2 finding: ${legacyUrl}`);
    phase0Check(entry.renderer === renderer && entry.action === action && new URL(entry.url).href === new URL(legacyUrl, side.url).href,
      `A2 finding disagrees with its lock entry: ${legacyUrl}`);
    phase0Assert.deepEqual(entry.expected, expected, `Incorrect A2 expectation: ${legacyUrl}`);
    phase0Check(entry.status !== "passed" || (entry.actual?.appMounted && entry.actual.visible === true && entry.actual.count === 1
      && entry.actual.actionCount > 0 && entry.sourceLink), `Missing passing browser evidence: ${legacyUrl}`);
    phase0Check(entry.status === "passed" || (entry.defect && entry.disposition), `A2 failure requires a finding and disposition: ${legacyUrl}`);
    const documentRejected = Number.isInteger(entry.http?.status) && (entry.http.status < 200 || entry.http.status >= 300
      || !/^(?:application\/xhtml\+xml|text\/html)\b/i.test(entry.http.mime));
    phase0Check(entry.status !== "access-failed" || documentRejected || entry.actual?.appMounted === false,
      `A2 capture failed before obtaining a document response or DOM observation: ${legacyUrl}`);
    statuses[entry.status] += 1;
  }
  phase0Assert.deepEqual(side.endpointCounts, statuses, "Stored endpoint counts differ from entry observations");
  phase0AssertVisual(A3, A4);
}

function phase0SourceSet(lock) {
  return new Set(lock.assets.flatMap(({ source }) => [source.sample, ...source.implementation].map(({ path }) => path)));
}

function phase0AssertSide(side, role, lock) {
  const revision = phase0Revisions[role];
  const packageVersion = phase0PackageVersions[role];
  phase0Check(side?.revision === revision && side.uiVersion === packageVersion && side.reported?.revision === revision
    && side.reported.baseRevision === null && side.reported.versionText === `${packageVersion} · ${revision.slice(0, 8)}`, `Invalid ${role} provenance`);
  phase0Check(phase0Loopback(side.url) === side.url && phase0IsText(side.worktreeName), `Invalid ${role} service/worktree`);
  phase0AssertBlob(side.uiManifest, phase0Repo, revision, "packages/ui/package.json");
  phase0AssertResource(side.index, /^text\/html$/);
  phase0Check(side.index.path === "index.html", `Invalid ${role} index path`);
  phase0Check(Array.isArray(side.assets) && new Set(side.assets.map((entry) => entry.path)).size === side.assets.length
    && side.assets.some((entry) => entry.indexReference === true && entry.path.endsWith(".js"))
    && side.assets.some((entry) => entry.indexReference === true && entry.path.endsWith(".css")), `Missing ${role} JS and CSS entry-point evidence`);
  for (const entry of side.assets) {
    phase0Check(/^assets\/[a-zA-Z0-9_./-]+\.(css|js)$/.test(entry.path) && !entry.path.includes("..") && typeof entry.indexReference === "boolean", `Invalid asset path: ${entry.path}`);
    phase0AssertResource(entry, entry.path.endsWith(".css") ? /^text\/css$/ : /^(?:text|application)\/(?:x-)?javascript$/);
  }
  const sourceSet = phase0SourceSet(lock);
  phase0Check(Array.isArray(side.sources) && side.sources.length === sourceSet.size
    && new Set(side.sources.map((entry) => entry.sourcePath)).size === side.sources.length, `Incorrect ${role} source count`);
  for (const entry of side.sources) {
    phase0Check(sourceSet.has(entry.sourcePath) && entry.path === `sources/${revision}/${entry.sourcePath}.txt`, `Unrecognized source URL: ${entry.path}`);
    phase0AssertResource(entry, /^text\/plain$/);
    phase0AssertBlob(entry, phase0Repo, revision, entry.sourcePath);
  }
  phase0AssertCoverage(side, lock);
}

function phase0BuildRecord(file, revision, expectedIndex) {
  if (!file) return null;
  const record = typeof file === "string" ? JSON.parse(phase0Fs.readFileSync(file, "utf8")) : file;
  phase0Check(record.revision === revision && typeof record.cleanBefore === "boolean" && typeof record.cleanAfter === "boolean"
    && /^v?\d+\.\d+\.\d+$/.test(record.nodeVersion) && /^\d+\.\d+\.\d+$/.test(record.npmVersion)
    && Number.isFinite(Date.parse(record.builtAt)) && Array.isArray(record.steps) && record.steps.length >= 2, "Invalid candidate build record");
  const commands = [];
  for (const { command, exitCode } of record.steps) {
    phase0Check(phase0IsText(command) && exitCode === 0 && !/https?:|(?:token|password|secret)\s*=/i.test(command), "Invalid candidate build command or exit code");
    commands.push({ command, exitCode });
  }
  phase0Check(commands.some(({ command }) => command.includes("npm ci")) && commands.some(({ command }) => command.includes("npm run build") || command.includes("npm run check")), "Candidate build record needs install and build commands");
  if (record.distIndexSha256 !== undefined) phase0Check(phase0IsSha(record.distIndexSha256)
    && (!expectedIndex || expectedIndex === record.distIndexSha256), "Candidate build record index differs from the preview");
  const preview = record.preview;
  if (preview !== undefined) phase0Check(Number.isSafeInteger(preview.pid) && preview.pid > 0 && phase0IsText(preview.command)
    && !/https?:|(?:token|password|secret)\s*=/i.test(preview.command), "Invalid candidate preview process record");
  return {
    revision, cleanBefore: record.cleanBefore, cleanAfter: record.cleanAfter,
    nodeVersion: record.nodeVersion, npmVersion: record.npmVersion, builtAt: record.builtAt, steps: commands,
    ...(record.distIndexSha256 === undefined ? {} : { distIndexSha256: record.distIndexSha256 }),
    ...(preview === undefined ? {} : { preview: { pid: preview.pid, command: preview.command } }),
  };
}

function phase0CheckAudit(audit, lock, lockBytes, expectedLock, governanceRepo) {
  phase0Check(audit.schemaVersion === 2 && audit.phase === 0 && phase0IsText(audit.generation)
    && audit.generation === lock.generation && audit.lockSha256 === phase0Sha(lockBytes), "Audit/lock generation or SHA-256 mismatch");
  phase0Check(Number.isFinite(Date.parse(audit.capturedAt)) && phase0IsText(audit.timeZone) && phase0IsText(audit.environment?.browser?.version)
    && phase0IsText(audit.environment?.browser?.driverVersion) && phase0IsText(audit.environment?.node), "Missing capture time or environment");
  phase0Check(lock.baselineRevision === phase0Revisions.candidate, "Legacy lock must describe the frozen candidate starting point");
  const counts = phase0CheckLock(lock, expectedLock.assets);
  const { generation: _generation, ...staticLock } = lock;
  phase0Assert.deepEqual(JSON.parse(phase0Json(staticLock)), JSON.parse(phase0Json(expectedLock)), "Lock differs from its frozen Git inputs");
  phase0Check(lock.generation === phase0Sha(phase0Json(staticLock)), "Incorrect lock generation digest");
  phase0Assert.deepEqual(audit.counts, counts, "Stored audit counts differ from lock data");
  phase0Check(audit.governance?.revision === phase0Revisions.governance, "Wrong governance revision");
  for (const [key, path] of Object.entries(phase0GovernancePaths)) {
    const record = audit.governance.inputs?.[key];
    phase0Check(record?.path === path && phase0IsSha(record.sha256) && /^[a-f0-9]{40}$/.test(record.gitBlob)
      && Number.isSafeInteger(record.size) && record.size > 0, `Missing governance anchor ${key}`);
    if (governanceRepo) phase0AssertBlob(record, governanceRepo, phase0Revisions.governance, path);
  }
  phase0Check(audit.baseline?.url !== audit.candidate?.url && audit.baseline?.index?.sha256 !== audit.candidate?.index?.sha256, "Baseline and candidate service evidence are identical");
  for (const name of ["baseline", "candidate"]) phase0AssertSide(audit[name], name, lock);
  const build = phase0BuildRecord(audit.candidate.build, phase0Revisions.candidate, audit.candidate.index.sha256);
  const { before, after } = audit.candidate.worktreeChecks ?? {};
  phase0Check(before && after && phase0Candidate(phase0Revisions.candidate, before, after, audit.candidate.reported.revision, build).revision === audit.candidate.revision,
    "Candidate SHA is unbound or isolated worktree was dirty");
  phase0Check(audit.release?.status === "pending-manual-approval" && Array.isArray(audit.release.blockers) && audit.release.blockers.length > 0
    && Array.isArray(audit.replay?.commands) && audit.replay.commands.length >= 3, "Missing manual disposition or replay commands");
  phase0Check(/^ole-gallery-harness-phase0-[a-zA-Z0-9]+$/.test(audit.evidence?.directoryName)
    && Array.isArray(audit.evidence.files) && audit.evidence.files.length > 0
    && audit.evidence.files.every(({ file, sha256, size }) => /^(?:baseline|candidate)\/[a-zA-Z0-9_.\/-]+$/.test(file)
      && !file.includes("..") && phase0IsSha(sha256) && Number.isSafeInteger(size) && size > 0), "Missing external evidence manifest");
  const evidence = new Map(audit.evidence.files.map(({ file, sha256 }) => [file, sha256]));
  phase0Check(evidence.size === audit.evidence.files.length, "Duplicate files in external evidence manifest");
  for (const name of ["baseline", "candidate"]) {
    const walk = (value) => {
      if (!phase0Nonempty(value)) return;
      const file = value.filename ?? value.file;
      if (typeof file === "string" && file.endsWith(".png") && value.sha256) {
        phase0Check(evidence.get(`${name}/${file}`) === value.sha256, `Screenshot digest differs from manifest: ${name}/${file}`);
      }
      Object.values(value).forEach(walk);
    };
    walk(audit[name]);
  }
}

function phase0Options(args) {
  const modes = ["--self-test", "--validate", "--write"];
  const options = new Set(["--baseline-url", "--baseline-revision", "--baseline-worktree", "--candidate-url", "--candidate-worktree",
    "--candidate-revision", "--candidate-build-record", "--governance-repo", "--governance-revision", "--evidence-dir"]);
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    phase0Check(modes.includes(arg) || options.has(arg), `Unknown argument ${arg}`);
    phase0Check(!Object.hasOwn(parsed, arg), `Duplicate argument ${arg}`);
    const next = modes.includes(arg) ? true : args[++index];
    phase0Check(next && (next === true || !next.startsWith("--")), `Missing value for ${arg}`);
    parsed[arg] = next;
  }
  phase0Check(modes.filter((mode) => parsed[mode]).length === 1, "Use one mode: --self-test, --validate or --write");
  const allowed = parsed["--self-test"] ? ["--self-test"] : parsed["--validate"] ? ["--validate", "--governance-repo", "--evidence-dir"] : ["--write", ...options];
  phase0Check(Object.keys(parsed).every((arg) => allowed.includes(arg)), "Options do not apply to this mode");
  if (parsed["--write"]) {
    for (const key of ["baseline-url", "baseline-revision", "candidate-url", "candidate-worktree", "candidate-revision", "governance-repo", "governance-revision"]) {
      phase0Check(parsed[`--${key}`], `Missing --${key}`);
    }
    for (const [name, revision] of Object.entries(phase0Revisions)) phase0Check(parsed[`--${name}-revision`] === revision, `Wrong frozen ${name} revision`);
    phase0Check(phase0Loopback(parsed["--baseline-url"]) !== phase0Loopback(parsed["--candidate-url"]), "Use two separate Gallery instances");
  }
  return parsed;
}

function phase0EvidenceRoot(requested) {
  const root = requested ? phase0Path.resolve(requested) : phase0Temp();
  const path = phase0Fs.realpathSync(root);
  // Existing workspace paths are not accepted as archive bases. Every run gets its own external directory.
  for (const worktree of [...phase0Worktrees(phase0Repo, phase0Revisions.baseline), ...phase0Worktrees(phase0Repo, phase0Revisions.candidate), phase0Repo]) {
    if (!phase0Fs.existsSync(worktree)) continue;
    const relative = phase0Path.relative(phase0Fs.realpathSync(worktree), path);
    phase0Check(relative.startsWith(`..${phase0Path.sep}`) || phase0Path.isAbsolute(relative), "Evidence directory must be outside the Gallery worktrees");
  }
  return phase0Fs.mkdtempSync(phase0Path.join(path, "ole-gallery-harness-phase0-"));
}

function phase0VerifyEvidence(directory, manifest) {
  const names = phase0ListFiles(directory);
  phase0Assert.deepEqual(names, manifest.map((entry) => entry.file).sort(), "External evidence directory differs from its manifest");
  for (const record of manifest) {
    const bytes = phase0Fs.readFileSync(phase0Path.join(directory, record.file));
    phase0Check(bytes.length === record.size && phase0Sha(bytes) === record.sha256, `Evidence digest mismatch: ${record.file}`);
  }
}

async function phase0Capture(options) {
  const worktree = phase0Path.resolve(options["--candidate-worktree"]);
  const governanceRepo = phase0Path.resolve(options["--governance-repo"]);
  const governanceRevision = phase0Revisions.governance;
  const revision = phase0Revisions.candidate;
  const before = phase0Snapshot(worktree);
  let buildRecord = phase0BuildRecord(options["--candidate-build-record"], revision);
  const preliminary = phase0Candidate(revision, before, before, revision, buildRecord);
  if (!preliminary.revision) {
    console.error(JSON.stringify({ candidate: { ...preliminary, expectedRevision: revision, worktreeChecks: { before } } }));
    throw new Error(preliminary.blockers.join("; "));
  }
  let candidate;
  let after = before;
  let captureFailure;
  let measurements;
  const lock = await buildGalleryLock({ repo: phase0Repo, revision, governanceRepo, governanceRevision });
  const counts = phase0CheckLock(lock, lock.assets);
  const evidenceDir = phase0EvidenceRoot(options["--evidence-dir"]);
  const require = phase0Require(import.meta.url);
  const { chromium } = require("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  const browserVersion = browser.version();
  try {
    const baseline = await phase0InspectBuild({ repo: phase0Repo, browser, revision: phase0Revisions.baseline,
      url: phase0Loopback(options["--baseline-url"]), worktree: options["--baseline-worktree"] });
    const capturedCandidate = await phase0InspectBuild({ repo: phase0Repo, browser, revision,
      url: phase0Loopback(options["--candidate-url"]), worktree });
    buildRecord = phase0BuildRecord(buildRecord, revision, capturedCandidate.index.sha256);
    candidate = capturedCandidate;
    const sides = { baseline, candidate };
    for (const [name, side] of Object.entries(sides)) {
      const sideEvidence = phase0Path.join(evidenceDir, name);
      phase0Fs.mkdirSync(sideEvidence);
      const { url, revision: sideRevision } = side;
      Object.assign(side, await inspectDirectory({ browser, url, revision: sideRevision, lock, evidenceDir: sideEvidence }));
      Object.assign(side, await inspectVisualControls({ browser, url, revision: sideRevision, evidenceDir: sideEvidence }));
      side.endpointCounts = { passed: 0, "access-failed": 0, "wrong-target": 0, "missing-action": 0 };
      for (const { status } of side.A2.entries) side.endpointCounts[status] += 1;
      const currentIndex = await phase0Http(url, /^text\/html$/);
      phase0Check(currentIndex.sha256 === side.index.sha256, `Gallery index changed during ${name} capture`);
    }
    measurements = sides;
  } catch (error) {
    captureFailure = error;
  } finally {
    after = phase0Snapshot(worktree);
    await browser.close();
  }
  const gate = phase0Candidate(revision, before, after, candidate?.revision, buildRecord);
  if (!gate.revision || captureFailure) {
    console.error(JSON.stringify({ candidate: { ...gate, expectedRevision: revision, worktreeChecks: { before, after } }, evidenceDir }));
    throw captureFailure ?? new Error(gate.blockers.join("; "));
  }
  candidate.worktreeChecks = { before, after };
  candidate.build = buildRecord;
  const evidence = phase0ListFiles(evidenceDir).map((file) => {
    const bytes = phase0Fs.readFileSync(phase0Path.join(evidenceDir, file));
    return { file, sha256: phase0Sha(bytes), size: bytes.length };
  });
  const now = new Date();
  lock.generation = phase0Sha(phase0Json(lock));
  const lockBytes = phase0Json(lock);
  const audit = {
    schemaVersion: 2, phase: 0, generation: lock.generation, lockSha256: phase0Sha(lockBytes),
    capturedAt: now.toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    localTime: now.toString(), counts,
    environment: { node: process.version, platform: process.platform, architecture: process.arch,
      browser: { engine: "chromium", version: browserVersion, driver: "playwright-core", driverVersion: require("playwright-core/package.json").version, headless: true } },
    governance: { revision: governanceRevision, checkout: phase0Path.basename(governanceRepo), inputs: phase0SourceEvidence(governanceRepo, governanceRevision, phase0GovernancePaths) },
    evidence: { directoryName: phase0Path.basename(evidenceDir), storage: "external", files: evidence },
    replay: {
      commands: [
        { command: "node scripts/audit-gallery-harness.mjs --self-test", exitCode: null },
        { command: `node scripts/audit-gallery-harness.mjs --baseline-url ${measurements.baseline.url} --baseline-revision ${phase0Revisions.baseline} --baseline-worktree $baselineWorktree --candidate-url ${candidate.url} --candidate-worktree $candidateWorktree --candidate-revision ${revision} --governance-repo $governanceRepo --governance-revision ${governanceRevision}${buildRecord ? " --candidate-build-record $buildRecord" : ""} --write`, exitCode: 0 },
        { command: "node scripts/audit-gallery-harness.mjs --validate --governance-repo $governanceRepo --evidence-dir $captureDirectory", exitCode: null },
      ],
      localAuditCommands: ["git rev-parse HEAD", "git status --porcelain=v1 -z --untracked-files=all", "git rev-parse --abbrev-ref HEAD"].map((command) => ({ command, exitCode: 0 })),
      notes: ["Use the same frozen Git revisions and a detached clean candidate. Use existing playwright-core and Chromium via NODE_PATH and GALLERY_CHROME_BIN as needed.", "Replay commands marked null run separately from the capture.", "Capture comparisons use synthetic examples in new Chromium contexts and fetch public assets from loopback services."],
    },
    release: { status: "pending-manual-approval", blockers: ["Obtain written lock approval with lock SHA-256, starting revision, approver and time.",
      ...(!buildRecord ? ["Candidate pre-build worktree check and build exit codes require the external build record."] : []),
      ...(buildRecord && (buildRecord.nodeVersion.replace(/^v/, "") !== "24.22.3" || buildRecord.npmVersion !== "11.9.0")
        ? ["Candidate build tool versions differ from the frozen Phase 0 toolchain."] : [])],
      boundary: "Production preview evidence concerns the Gallery examples. Workbench, public package release, deployed routes and any live database require their own acceptance.",
    },
    ...measurements,
  };
  phase0VerifyEvidence(evidenceDir, evidence);
  const { generation: _generation, ...expectedLock } = lock;
  phase0CheckAudit(audit, lock, lockBytes, expectedLock, governanceRepo);
  phase0Publish({ lock: lockBytes, audit: phase0Json(audit) });
  console.log(`Phase 0 audit and lock written. Lock SHA-256 ${audit.lockSha256}. External evidence: ${evidenceDir}`);
}

function phase0Publish(outputs) {
  // The two committed names are the only repository writes. Restore the old pair if either write fails.
  const paths = Object.keys(outputs).map((key) => ({ key, path: phase0Path.join(phase0Repo, phase0Files[key]) }));
  phase0Fs.mkdirSync(phase0Path.dirname(paths[0].path), { recursive: true });
  const previous = paths.map(({ path }) => phase0Fs.existsSync(path) ? phase0Fs.readFileSync(path) : null);
  let started = 0;
  try {
    for (const { key, path } of paths) {
      started += 1;
      phase0Fs.writeFileSync(path, outputs[key]);
    }
  } catch (error) {
    for (let index = started - 1; index >= 0; index -= 1) {
      const path = paths[index].path;
      if (previous[index] === null) phase0Fs.rmSync(path, { force: true });
      else phase0Fs.writeFileSync(path, previous[index]);
    }
    throw error;
  }
}

async function phase0Validate(options) {
  const lockBytes = phase0Fs.readFileSync(phase0Path.join(phase0Repo, phase0Files.lock));
  const lock = JSON.parse(lockBytes);
  const audit = JSON.parse(phase0Fs.readFileSync(phase0Path.join(phase0Repo, phase0Files.audit)));
  // Git's CRLF checkout conversion can change the working-copy bytes. Freeze the UTF-8/LF JSON digest.
  const canonicalLockBytes = Buffer.from(lockBytes.toString("utf8").replace(/\r\n/g, "\n"));
  const governanceRevision = phase0Revisions.governance;
  const requestedGovernance = options["--governance-repo"];
  const candidates = requestedGovernance ? [phase0Path.resolve(requestedGovernance)] : [
    phase0Path.resolve(phase0Repo, "..", audit.governance?.checkout ?? "open-learning-engine"),
    phase0Path.resolve(phase0Repo, "..", "open-learning-engine"),
    phase0Path.resolve(phase0Repo, "..", "..", "open-learning-engine"),
  ];
  const governanceRepo = candidates.find((dir) => phase0Fs.existsSync(phase0Path.join(dir, ".git")));
  phase0Check(governanceRepo, "Provide --governance-repo with the recorded governance commit for read-only validation");
  const expectedLock = await buildGalleryLock({ repo: phase0Repo, revision: phase0Revisions.candidate, governanceRepo, governanceRevision });
  phase0CheckAudit(audit, lock, canonicalLockBytes, expectedLock, governanceRepo);
  const evidenceDir = options["--evidence-dir"] ?? phase0Path.join(phase0Temp(), audit.evidence.directoryName);
  if (options["--evidence-dir"] || phase0Fs.existsSync(evidenceDir)) phase0VerifyEvidence(evidenceDir, audit.evidence.files);
  else console.log("External screenshots were validated at capture. Pass --evidence-dir to verify a restored archive.");
  console.log(`Phase 0 audit and lock validated. Lock SHA-256 ${audit.lockSha256}.`);
}

try {
  const options = phase0Options(process.argv.slice(2));
  if (options["--self-test"]) phase0SelfTest();
  else if (options["--validate"]) await phase0Validate(options);
  else await phase0Capture(options);
} catch (error) {
  console.error(`Gallery Phase 0 audit: ${error.message}`);
  process.exitCode = 1;
}
