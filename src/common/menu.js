// Menu model shared by the hub (Node) and the ring (browser).
//
// A menu file is a list of categories. Each category is one ring; the ring's
// center switches between them. A category holds items; an item either runs
// an action or holds more items (a smaller ring that opens in its direction).
//
//   { "categories": [ { "id", "name", "color", "icon", "apps": [...],
//                       "items": [ { "name", "icon", "action" | "items" } ] } ] }
//
// Actions are strings so the file stays easy to edit by hand:
//   helper:<id>      run something in the AutoHotkey helper (AI tools, keys)
//   url:<address>    open a website
//   file:<path>      open a file or folder (%VARS% are expanded)
//   search:<url>     open a website with {clipboard} replaced by copied text
//   hub:<id>         hub commands (edit-menu, open-folder, reload-menu, ref-browse, calc, calc:<id>)
//   ref:<id>         open one of the Reference Library's notes / pictures

(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RGMenu = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const ACTION_KINDS = ['helper', 'url', 'file', 'search', 'hub', 'app', 'ref'];
  const MAX_ITEMS = 8; // more than 8 directions stops being flickable

  function parseAction(action) {
    if (typeof action !== 'string') return null;
    const i = action.indexOf(':');
    if (i < 1) return null;
    const kind = action.slice(0, i);
    const value = action.slice(i + 1);
    if (!ACTION_KINDS.includes(kind) || value === '') return null;
    return { kind, value };
  }

  function validateItems(items, where, errors) {
    if (!Array.isArray(items) || items.length === 0) {
      errors.push(`${where}: needs a non-empty "items" list`);
      return;
    }
    if (items.length > MAX_ITEMS) errors.push(`${where}: has ${items.length} items, the most is ${MAX_ITEMS}`);
    items.forEach((it, n) => {
      const here = `${where} > ${it && it.name ? it.name : '#' + (n + 1)}`;
      if (!it || typeof it !== 'object') return errors.push(`${here}: is not an item`);
      if (typeof it.name !== 'string' || !it.name.trim()) errors.push(`${here}: needs a "name"`);
      const hasAction = it.action !== undefined;
      const hasItems = it.items !== undefined;
      if (hasAction === hasItems) return errors.push(`${here}: needs exactly one of "action" or "items"`);
      if (hasAction && !parseAction(it.action)) errors.push(`${here}: action "${it.action}" is not one of ${ACTION_KINDS.join(', ')}`);
      if (hasItems) validateItems(it.items, here, errors);
    });
  }

  // Returns { ok, errors } - errors are plain sentences for the tray message.
  function validateMenu(menu) {
    const errors = [];
    if (!menu || !Array.isArray(menu.categories) || menu.categories.length === 0) {
      return { ok: false, errors: ['the file needs a non-empty "categories" list'] };
    }
    menu.categories.forEach((c, n) => {
      const where = c && c.name ? c.name : `category #${n + 1}`;
      if (typeof c.name !== 'string' || !c.name.trim()) errors.push(`${where}: needs a "name"`);
      if (c.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(c.color)) errors.push(`${where}: color must look like #7aa2ff`);
      if (c.apps !== undefined && !Array.isArray(c.apps)) errors.push(`${where}: "apps" must be a list of program names`);
      validateItems(c.items, where, errors);
    });
    return { ok: errors.length === 0, errors };
  }

  // Which ring opens first: the first category that lists the program in
  // front (e.g. "Nuance.PowerScribe360.exe"), otherwise the first one.
  function categoryForApp(menu, exe) {
    if (exe) {
      const want = String(exe).toLowerCase();
      const i = menu.categories.findIndex((c) => (c.apps || []).some((a) => String(a).toLowerCase() === want));
      if (i >= 0) return i;
    }
    return 0;
  }

  // ---------------------------------------------------------------- arranging

  // The rings as the ring draws them: directions marked hidden are left out
  // (they stay in Settings, ready to show again), and so is a smaller ring
  // or a ring with nothing left to show.
  function visible(menu) {
    const keep = (items) => (items || []).filter((it) => it && !it.hidden).map((it) => {
      if (!Array.isArray(it.items)) return it;
      const inner = keep(it.items);
      return inner.length ? Object.assign({}, it, { items: inner }) : null;
    }).filter(Boolean);
    const cats = (menu.categories || []).filter((c) => !c.hidden).map((c) => Object.assign({}, c, { items: keep(c.items) })).filter((c) => c.items.length);
    return Object.assign({}, menu, { categories: cats.length ? cats : (menu.categories || []).slice(0, 1) });
  }

  const itemsAt = (menu, ci, path) => {
    let items = menu.categories[ci] && menu.categories[ci].items;
    for (const i of path || []) items = items && items[i] && items[i].items;
    return Array.isArray(items) ? items : null;
  };

  // Every place a direction can go: each ring and each smaller ring in it,
  // at any depth. { ci, path, label: "PACS > Image", count }.
  function destinations(menu) {
    const out = [];
    (menu.categories || []).forEach((c, ci) => {
      const walk = (items, path, label) => {
        out.push({ ci, path, label, count: items.length });
        items.forEach((it, i) => { if (Array.isArray(it.items)) walk(it.items, path.concat(i), label + ' > ' + it.name); });
      };
      walk(c.items || [], [], c.name);
    });
    return out;
  }

  const samePlace = (a, b) => a.ci === b.ci && (a.path || []).join('/') === (b.path || []).join('/');
  // Is place b inside the direction at a (a smaller ring moved into itself)?
  const inside = (from, to) => from.ci === to.ci && (to.path || []).length > (from.path || []).length &&
    (from.path || []).every((x, k) => to.path[k] === x) && to.path[from.path.length] === from.i;

  // Why a direction cannot go there, in words, or '' when it can.
  function whyNot(menu, from, to, copy) {
    const dest = itemsAt(menu, to.ci, to.path);
    if (!dest) return 'That ring is gone.';
    if (!copy && samePlace(from, to)) return 'It is already there.';
    if (inside(from, to)) return 'A smaller ring cannot go inside itself.';
    if (dest.length >= MAX_ITEMS) return `That ring is full (${MAX_ITEMS} directions).`;
    if (!copy && itemsAt(menu, from.ci, from.path).length <= 1) return 'A ring needs at least one direction: add another here first.';
    return '';
  }

  // Move (or copy) the direction at from = { ci, path, i } to the end of
  // the ring or smaller ring at to = { ci, path }. Changes menu. Returns
  // { ok, error } and, when ok, where it landed: { ci, path, i }.
  function relocate(menu, from, to, copy) {
    const err = whyNot(menu, from, to, copy);
    if (err) return { ok: false, error: err };
    const src = itemsAt(menu, from.ci, from.path);
    const dest = itemsAt(menu, to.ci, to.path);
    const it = copy ? JSON.parse(JSON.stringify(src[from.i])) : src.splice(from.i, 1)[0];
    dest.push(it);
    // Where the destination is now (a move can shift the indexes above it).
    const d = destinations(menu).find((x) => itemsAt(menu, x.ci, x.path) === dest);
    return { ok: true, at: { ci: d.ci, path: d.path, i: dest.length - 1 } };
  }

  return { parseAction, validateMenu, categoryForApp, MAX_ITEMS, ACTION_KINDS, visible, destinations, whyNot, relocate };
});
