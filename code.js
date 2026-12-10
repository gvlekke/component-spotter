// Component Spotter — lists every component used on the current page, or in the whole file.

figma.showUI(__html__, { width: 380, height: 560, themeColors: true });

function sendPage() {
  figma.ui.postMessage({
    type: 'page',
    page: { id: figma.currentPage.id, name: figma.currentPage.name },
    pageCount: figma.root.children.length,
  });
}

function hasInstanceAncestor(node) {
  let p = node.parent;
  while (p && p.type !== 'PAGE') {
    if (p.type === 'INSTANCE') return true;
    p = p.parent;
  }
  return false;
}

async function scan(scope, includeNested, scanId) {
  const allPages = scope === 'file';
  const pages = allPages ? figma.root.children : [figma.currentPage];
  const progress = (text) => figma.ui.postMessage({ type: 'progress', scanId, text });

  let instances = [];
  for (let p = 0; p < pages.length; p++) {
    const page = pages[p];
    if (allPages) progress(`Loading page ${p + 1} of ${pages.length} — "${page.name}"…`);
    await page.loadAsync();
    let found = page.findAllWithCriteria({ types: ['INSTANCE'] });
    if (!includeNested) found = found.filter((n) => !hasInstanceAncestor(n));
    for (const n of found) instances.push(n);
  }

  // Grouped by component set (or standalone component).
  const groups = new Map();
  const total = instances.length;

  for (let i = 0; i < total; i++) {
    const inst = instances[i];
    const main = await inst.getMainComponentAsync();

    let key, name, kind, remote, variantName;
    if (!main) {
      key = '__missing__';
      name = 'Missing component';
      kind = 'missing';
      remote = false;
      variantName = null;
    } else if (main.parent && main.parent.type === 'COMPONENT_SET') {
      const set = main.parent;
      key = set.id;
      name = set.name;
      kind = 'set';
      remote = set.remote;
      variantName = main.name;
    } else {
      key = main.id;
      name = main.name;
      kind = 'component';
      remote = main.remote;
      variantName = null;
    }

    let g = groups.get(key);
    if (!g) {
      g = { key, name, kind, remote, mainId: main ? (kind === 'set' ? main.parent.id : main.id) : null, instanceIds: [], variants: {} };
      groups.set(key, g);
    }
    g.instanceIds.push(inst.id);
    if (variantName) {
      if (!g.variants[variantName]) g.variants[variantName] = [];
      g.variants[variantName].push(inst.id);
    }

    if (i % 200 === 0) progress(`Checking ${i} of ${total} instances…`);
  }

  const components = [...groups.values()]
    .map((g) =>
      Object.assign({}, g, {
        count: g.instanceIds.length,
        variants: Object.entries(g.variants)
          .map(([name, ids]) => ({ name, ids, count: ids.length }))
          .sort((a, b) => b.count - a.count),
      })
    )
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  figma.ui.postMessage({
    type: 'result',
    scanId,
    scope,
    pageId: allPages ? null : pages[0].id,
    pageName: allPages ? null : pages[0].name,
    pageCount: pages.length,
    totalInstances: total,
    components,
  });
}

function pageOf(node) {
  let n = node;
  while (n && n.type !== 'PAGE') n = n.parent;
  return n;
}

async function selectNodes(ids) {
  const nodes = (await Promise.all(ids.map((id) => figma.getNodeByIdAsync(id)))).filter(Boolean);

  // Selection is per page: group by page, prefer the current one, else the page with the most.
  const byPage = new Map(); // page id -> { page, nodes }
  for (const n of nodes) {
    const page = pageOf(n);
    if (!page) continue;
    if (!byPage.has(page.id)) byPage.set(page.id, { page, nodes: [] });
    byPage.get(page.id).nodes.push(n);
  }
  if (!byPage.size) return;

  let target = byPage.get(figma.currentPage.id);
  if (!target) {
    for (const entry of byPage.values()) {
      if (!target || entry.nodes.length > target.nodes.length) target = entry;
    }
  }
  if (figma.currentPage.id !== target.page.id) await figma.setCurrentPageAsync(target.page);

  const sel = target.nodes;
  figma.currentPage.selection = sel;
  figma.viewport.scrollAndZoomIntoView(sel);

  const elsewhere = nodes.length - sel.length;
  const otherPages = byPage.size - 1;
  figma.notify(
    `Selected ${sel.length} instance${sel.length === 1 ? '' : 's'}` +
      (elsewhere ? ` on "${target.page.name}" (${elsewhere} more on ${otherPages} other page${otherPages === 1 ? '' : 's'})` : '')
  );
}

figma.ui.onmessage = async (msg) => {
  try {
    if (msg.type === 'ready') sendPage();
    else if (msg.type === 'scan') await scan(msg.scope, msg.includeNested, msg.scanId);
    else if (msg.type === 'select') await selectNodes(msg.ids);
    else if (msg.type === 'resize') figma.ui.resize(msg.width, msg.height);
  } catch (e) {
    figma.ui.postMessage({ type: 'error', scanId: msg && msg.scanId, message: String(e && e.message ? e.message : e) });
  }
};

figma.on('currentpagechange', sendPage);
