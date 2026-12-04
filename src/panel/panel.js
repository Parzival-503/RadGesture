// The helper's small windows, one page: ?mode=toolbar | card | pick | secret | toast.
// The hub sends what to show (rgpn:data); buttons go back to the helper.
(function () {
  const api = window.rgpn;
  const T = window.RGThemes;
  const mode = new URLSearchParams(location.search).get('mode') || 'card';
  const $shell = document.getElementById('shell');
  document.body.classList.add('pn-' + mode);
  let data = null;

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const msym = (n, cls) => h('span', { class: 'msym' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }, n);

  // Report the height, so the window fits its content.
  function fit() {
    requestAnimationFrame(() => api.size($shell.scrollHeight + 18));
  }

  // Drag the window by its header (a press on a button stays a click).
  function draggable(el) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const sx = e.screenX, sy = e.screenY;
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      api.drag('start', 0, 0);
      const move = (ev) => api.drag('move', ev.screenX - sx, ev.screenY - sy);
      const up = (ev) => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.classList.remove('dragging');
        api.drag('end', ev.screenX - sx, ev.screenY - sy);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    });
    return el;
  }

  // A button that tells the helper; it glows for a moment so the click registers.
  function act(id, el) {
    api.act(id);
    if (el) {
      el.classList.add('sent');
      setTimeout(() => el.classList.remove('sent'), 700);
    }
  }
  const iconBtn = (icon, title, onclick, extra) => h('button', Object.assign({ class: 'ib', title, 'aria-label': title, onclick }, extra || {}), msym(icon));

  // ------------------------------------------------------------ toolbar

  function chips(list, letter, removeId, empty) {
    if (!list.length) return h('div', { class: 'none' }, empty);
    return h('div', { class: 'chips' }, list.map((x, i) => h('div', { class: 'chip2', title: x.peek },
      h('b', {}, letter + (i + 1)),
      h('span', { class: 'peek' }, x.peek || '(text)'),
      h('button', { class: 'x', title: 'Remove ' + letter + (i + 1), 'aria-label': 'Remove ' + letter + (i + 1), onclick: (e) => act(removeId + ':' + (i + 1), e.currentTarget) }, msym('close')))));
  }

  function toolbar(d) {
    const P = d.priors || [], C = d.chart || [], O = d.oneliners || [];
    const collapsed = !!d.collapsed;
    const head = draggable(h('header', { class: 'head' },
      h('span', { class: 'plogo' }, msym('radiology')),
      h('span', { class: 'ttl' }, 'AI toolbar'),
      h('span', { class: 'grow' }),
      iconBtn(collapsed ? 'unfold_more' : 'unfold_less', collapsed ? 'Show everything' : 'Make it small', () => { data.collapsed = !collapsed; api.collapse(!collapsed); render(); }, { id: 'tbCollapse' }),
      iconBtn('close', 'Hide the toolbar (ring > AI Tools > Toolbar brings it back)', (e) => act('toolbar:hide', e.currentTarget), { id: 'tbClose' })));
    if (collapsed) {
      const badge = (n) => (n ? h('span', { class: 'badge' }, String(n)) : null);
      return [head, h('div', { class: 'tbmini' },
        h('button', { class: 'ib big', title: 'Add prior (highlighted text, or what you copied)', onclick: (e) => act('prior:add', e.currentTarget) }, msym('post_add'), badge(P.length)),
        h('button', { class: 'ib big', title: 'Make the prior checklist', disabled: !P.length, onclick: (e) => act('prior:checklist', e.currentTarget) }, msym('checklist')),
        h('span', { class: 'sep' }),
        h('button', { class: 'ib big', title: 'Add chart text for the one-liner', onclick: (e) => act('chart:add', e.currentTarget) }, msym('playlist_add'), badge(C.length)),
        h('span', { class: 'sep' }),
        h('button', { class: 'ib big', title: 'Proofread the report', onclick: (e) => act('proofread', e.currentTarget) }, msym('spellcheck')),
        h('button', { class: 'ib big', title: 'Impression', onclick: (e) => act('impression', e.currentTarget) }, msym('summarize')),
        h('button', { class: 'ib big', title: 'One-liner', onclick: (e) => act('oneliner', e.currentTarget) }, msym('short_text')))];
    }
    const group = (icon, title, n, ...body) => h('section', { class: 'grp' },
      h('div', { class: 'gh' }, msym(icon), h('span', {}, title), n ? h('span', { class: 'pcount' }, String(n)) : null),
      ...body);
    return [head,
      group('history', 'Prior checklist', P.length,
        chips(P, 'P', 'prior:remove', 'Highlight a prior report, then Add prior.'),
        h('div', { class: 'prow' },
          // The next step is the highlighted one: Add prior, then Checklist.
          h('button', { class: 'btn small' + (P.length ? '' : ' primary'), id: 'tbPriorAdd', onclick: (e) => act('prior:add', e.currentTarget) }, msym('add'), 'Add prior'),
          h('button', { class: 'btn small' + (P.length ? ' primary' : ''), id: 'tbChecklist', disabled: !P.length, onclick: (e) => act('prior:checklist', e.currentTarget) }, msym('checklist'), 'Checklist'),
          h('span', { class: 'grow' }),
          iconBtn('delete_sweep', 'Empty the prior list (and its checklist)', (e) => act('prior:clear', e.currentTarget), { disabled: !P.length || null, id: 'tbPriorClear' })),
        // The last checklist stays until the priors are emptied: one click brings it back.
        d.checklist ? h('button', { class: 'kept', id: 'tbChecklistShow', title: 'Show the checklist again', onclick: (e) => act('priorlist:show', e.currentTarget) },
          msym('fact_check'), h('span', {}, h('b', {}, 'Checklist'), ` ${d.checklist} finding${d.checklist === 1 ? '' : 's'}`), h('span', { class: 'go' }, 'Show')) : null),
      group('description', 'One-liner chart text', C.length,
        chips(C, 'C', 'chart:remove', 'Highlight parts of the chart, Add each one, then One-liner.'),
        h('div', { class: 'prow' },
          h('button', { class: 'btn small', id: 'tbChartAdd', onclick: (e) => act('chart:add', e.currentTarget) }, msym('add'), 'Add chart text'),
          h('span', { class: 'grow' }),
          iconBtn('delete_sweep', 'Empty the chart text (and its one-liners)', (e) => act('chart:clear', e.currentTarget), { disabled: !C.length && !O.length || null, id: 'tbChartClear' })),
        // One-liners made for this patient, one per kind, until the chart text
        // is emptied or a new patient starts: copying something else never loses them.
        O.length ? h('div', { class: 'olist', id: 'tbOneLiners' }, h('div', { class: 'olh' }, 'Made for this patient'),
          O.map((o, i) => h('div', { class: 'oli', 'data-n': String(i + 1) },
            h('div', { class: 'olt', title: o.text }, h('b', {}, o.label), ' ', o.text),
            h('div', { class: 'olb' },
              iconBtn('input', 'Insert into the report (where the cursor is)', (e) => act('ol:insert:' + (i + 1), e.currentTarget), { 'data-ins': String(i + 1) }),
              iconBtn('content_copy', 'Copy', async (e) => {
                const el = e.currentTarget;
                await api.copy(o.text);
                el.replaceChildren(msym('check'));
                setTimeout(() => el.replaceChildren(msym('content_copy')), 1200);
              }, { 'data-copy': String(i + 1) }))))) : null),
      group('edit_note', 'Write and check', 0,
        h('div', { class: 'prow three' },
          h('button', { class: 'btn small', id: 'tbProofread', title: 'Proofread the report the cursor is in', onclick: (e) => act('proofread', e.currentTarget) }, msym('spellcheck'), 'Proofread'),
          h('button', { class: 'btn small', id: 'tbImpression', onclick: (e) => act('impression', e.currentTarget) }, msym('summarize'), 'Impression'),
          h('button', { class: 'btn small', id: 'tbOneLiner', onclick: (e) => act('oneliner', e.currentTarget) }, msym('short_text'), 'One-liner'))),
      h('div', { class: 'foot' }, msym('ads_click'), 'Highlight text, then Add: RadGesture copies it for you.')];
  }

  // ------------------------------------------------------------ card

  function card(d) {
    const kids = [draggable(h('header', { class: 'head' },
      h('span', { class: 'plogo' + (d.error ? ' bad' : '') }, msym(d.error ? 'error' : d.icon || 'auto_awesome')),
      h('div', { class: 'tt' }, h('div', { class: 'ttl' }, d.title || 'RadGesture'), d.sub ? h('div', { class: 'sub' }, d.sub) : null),
      h('span', { class: 'grow' }),
      iconBtn('close', 'Close', () => api.close(), { id: 'cardClose' })))];
    if (d.error) kids.push(h('div', { class: 'errbox' }, d.error));
    if (d.text && d.checks) kids.push(checklist(d));
    else if (d.text) {
      if (d.list) kids.push(h('ul', { class: 'lines' }, d.text.split('\n').filter((l) => l.trim()).map((l) => h('li', {}, l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')))));
      else kids.push(h('div', { class: 'text', id: 'cardText' }, d.text));
    }
    if (d.buttons && d.buttons.length) {
      kids.push(h('div', { class: 'prow acts' }, d.buttons.map((b) => h('button', {
        class: 'btn small' + (b.primary ? ' primary' : ''), 'data-id': b.id,
        onclick: async (e) => {
          const el = e.currentTarget;
          if (b.id === 'copy') {
            await api.copy(d.copy || d.text);
            el.replaceChildren(msym('check'), 'Copied');
            setTimeout(() => el.replaceChildren(msym(b.icon || 'content_copy'), b.label), 1400);
            return;
          }
          if (b.id === 'close') return api.close();
          act(b.id, el);
          if (!b.keep) setTimeout(() => api.close(), 120);
        },
      }, b.icon ? msym(b.icon) : null, b.label))));
    }
    return kids;
  }

  // A checklist the radiologist ticks off as each item goes into the report.
  // Each line is Markdown ("- **Finding**: what to check [P2 3/14/2025]");
  // the source in brackets becomes a small tag. Ticks stay while the same
  // checklist is shown.
  let ticks = { text: null, done: new Set(), f: { p: 0, mod: '', sys: '', pri: '' } };
  // The prior checklist. Each line carries its place and organ system and
  // the priors it came from ("[P1 3/14/2025]"). Its place is a PET lesion's
  // own number when the priors include a PET ("{L2; Liver}"), else a rank by
  // importance ("{1; Lungs}"), else "other". The card lists them in that
  // order, groups them, and filters by prior, modality, organ system and
  // key / other. A line missing a label is never hidden.
  function checklist(d) {
    const PT = window.RGPriorTags;
    if (ticks.text !== d.text) ticks = { text: d.text, done: new Set(), f: { p: 0, mod: '', sys: '', pri: '' } };
    let group = 'pri';
    try { group = localStorage.getItem('rg.clGroup') || 'pri'; } catch (_) {}
    const raw = d.text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
    const items = raw.map((line, i) => Object.assign({ i, line }, PT.parse(line)));
    const known = d.priors || [];
    const labelled = items.some((x) => x.pri || x.sys);
    const pet = items.some((x) => x.lesion);
    // What the two kinds are called: with a PET the key findings are its lesions.
    const PRI = { key: pet ? 'Lesions' : 'Key', other: 'Other' };

    const count = h('span', { class: 'clcount', id: 'clCount' });
    const bar = h('span', { class: 'clbar' }, h('i', {}));
    const all = h('div', { class: 'alldone' }, msym('task_alt'), 'All checked');
    const update = () => {
      count.textContent = `${ticks.done.size} of ${items.length} checked`;
      bar.firstChild.style.width = (items.length ? (100 * ticks.done.size) / items.length : 0) + '%';
      all.classList.toggle('on', items.length > 0 && ticks.done.size === items.length);
    };

    const row = (x) => {
      const body = h('div', { class: 'ckt' });
      // inline() escapes everything; the tag is added on that escaped text.
      body.innerHTML = window.RGMarkdown.inline(x.text).replace(/\s*\[(P\d[^\]<]{0,80})\]\s*$/, ' <span class="src">$1</span>');
      if (x.sys && group !== 'sys') body.append(h('span', { class: 'sys' }, x.sys));
      // Its number: the PET's lesion number, or the rank by importance.
      if (x.rank) body.prepend(h('span', { class: 'rank' + (x.lesion ? ' les' : ''), title: x.lesion ? 'Lesion ' + x.rank + ' on the PET report' : 'Number ' + x.rank + ' by importance' }, PT.placeLabel(x)));
      const tick = h('span', { class: 'tk' }, msym(ticks.done.has(x.i) ? 'check_circle' : 'radio_button_unchecked'));
      const li = h('li', { class: 'ck' + (x.pri ? ' pri-' + x.pri : '') + (ticks.done.has(x.i) ? ' done' : ''), 'data-i': String(x.i), 'data-pri': x.pri, 'data-sys': x.sys,
        role: 'checkbox', 'aria-checked': ticks.done.has(x.i) ? 'true' : 'false',
        onclick: () => {
          if (ticks.done.has(x.i)) ticks.done.delete(x.i); else ticks.done.add(x.i);
          li.classList.toggle('done', ticks.done.has(x.i));
          li.setAttribute('aria-checked', ticks.done.has(x.i) ? 'true' : 'false');
          tick.replaceChildren(msym(ticks.done.has(x.i) ? 'check_circle' : 'radio_button_unchecked'));
          update();
        } });
      li.append(tick, body);
      return li;
    };

    // In order: the PET's lesions by number (or the key findings by rank),
    // then the rest; grouped that way, by organ system, or not at all.
    const sorted = items.slice().sort((a, b) => PT.sortKey(a) - PT.sortKey(b) || a.i - b.i);
    const list = h('div', { class: 'checks', id: 'clList' });
    if (labelled && group !== 'none') {
      // With a PET, its numbered lesions come first, then anything else
      // that matters ("Also check"), then the rest.
      const key = (x) => (group === 'sys' ? x.sys || 'Not labelled' : x.pri === 'key' && pet && !x.lesion ? 'also' : x.pri || '');
      const NAMES = { key: pet ? 'Lesions, as numbered on the PET' : 'Most important first', also: 'Also check', other: 'Other', '': 'Not labelled' };
      const order = group === 'sys'
        ? [...new Set(sorted.map(key))].sort((a, b) => (PT.SYSTEMS.indexOf(a) + 99) % 99 - (PT.SYSTEMS.indexOf(b) + 99) % 99)
        : ['key', 'also', 'other', ''].filter((k) => sorted.some((x) => key(x) === k));
      for (const k of order) {
        const rows = sorted.filter((x) => key(x) === k);
        const name = group === 'sys' ? k : NAMES[k];
        list.append(h('div', { class: 'clgroup' + (group === 'pri' && k ? ' pri-' + (k === 'also' ? 'key' : k) : ''), 'data-g': k },
          h('div', { class: 'clgh' }, group === 'pri' && k ? h('i', { class: 'pdot' }) : null, h('span', {}, name), h('span', { class: 'n' }, String(rows.length))),
          h('ul', { class: 'clul' }, rows.map(row))));
      }
    } else list.append(h('ul', { class: 'clul' }, sorted.map(row)));
    update();

    // Filters: only the ones that can tell something apart.
    const f = ticks.f;
    const priors = PT.priorList(raw);
    const mods = [...new Set(items.flatMap((x) => PT.modalitiesOf(x.text, known)))];
    const systems = PT.SYSTEMS.filter((sy) => items.some((x) => x.sys === sy));
    const pris = ['key', 'other'].filter((k) => items.some((x) => x.pri === k));
    const nOf = (test) => items.filter(test).length;
    const filters = h('div', { class: 'clfilters', id: 'clFilter' });
    const apply = () => {
      list.querySelectorAll('li.ck').forEach((li) => { li.hidden = !PT.passes(raw[+li.dataset.i], f, known); });
      list.querySelectorAll('.clgroup').forEach((g) => { g.hidden = ![...g.querySelectorAll('li.ck')].some((li) => !li.hidden); });
      filters.querySelectorAll('button[data-k]').forEach((b) => b.classList.toggle('on', String(f[b.dataset.k]) === b.dataset.v));
      const any = [f.p, f.mod, f.sys, f.pri].filter(Boolean).length;
      clear.hidden = !any;
      if (toggle) {
        toggle.classList.toggle('on', !!any);
        toggle.querySelector('.fn').textContent = any ? String(any) : '';
      }
      fit();
    };
    const chip = (k, v, label, title, extra) => h('button', { class: 'fchip' + (extra ? ' ' + extra : ''), 'data-k': k, 'data-v': String(v), title,
      onclick: () => { f[k] = String(f[k]) === String(v) && v !== 0 && v !== '' ? (k === 'p' ? 0 : '') : v; apply(); } }, label);
    const frow = (name, ...chips) => h('div', { class: 'frow' }, h('span', { class: 'flab' }, name), ...chips);
    if (priors.length > 1) {
      filters.append(frow('Prior', chip('p', 0, 'All', 'Findings from every prior'), priors.map((p) => {
        const k = known.find((x) => +x.n === p.n);
        return chip('p', p.n, PT.chipLabel(p, known), k && k.title ? `Only findings from P${p.n}: ${k.title}` : `Only findings from prior ${p.n}`);
      })));
    }
    if (mods.length > 1) {
      filters.append(frow('Modality', chip('mod', '', 'All', 'Every modality'),
        mods.map((m) => chip('mod', m, `${m} ${nOf((x) => PT.modalitiesOf(x.text, known).includes(m))}`, `Only findings from ${m} priors`))));
    }
    if (pris.length > 1) {
      filters.append(frow('Show', chip('pri', '', 'All', 'Every finding'),
        pris.map((k) => chip('pri', k, `${PRI[k]} ${nOf((x) => x.pri === k)}`, k === 'key' ? (pet ? 'Only the PET lesions and what else matters' : 'Only the numbered findings') : 'Only the other findings', 'pc-' + k))));
    }
    if (systems.length > 1) {
      filters.append(frow('System', chip('sys', '', 'All', 'Every organ system'),
        systems.map((sy) => chip('sys', sy, `${sy} ${nOf((x) => x.sys === sy)}`, `Only ${sy}`))));
    }
    const clear = h('button', { class: 'linkbtn', id: 'clClear', hidden: true, onclick: () => { Object.assign(f, { p: 0, mod: '', sys: '', pri: '' }); apply(); } }, 'Clear filters');
    // How the list is laid out: in order (default), by organ system, or a plain list.
    const groupSeg = labelled ? h('div', { class: 'clgroupby', role: 'radiogroup', 'aria-label': 'Group by' }, h('span', { class: 'flab' }, 'Group'),
      [['pri', 'Order'], ['sys', 'System'], ['none', 'None']].map(([v, label]) => h('button', { class: 'fchip' + (group === v ? ' on' : ''), 'data-group': v, role: 'radio', 'aria-checked': String(group === v),
        onclick: () => { try { localStorage.setItem('rg.clGroup', v); } catch (_) {} render(); } }, label)), clear) : null;
    if (!labelled) filters.append(clear);
    // Folded by default: one line with the counts and a Filters
    // button (showing how many are on); open, it holds the filter rows and
    // the Group choice. Open or folded is remembered.
    let open = false;
    try { open = localStorage.getItem('rg.clFilters') === '1'; } catch (_) {}
    const panelKids = [filters.childNodes.length ? filters : null, groupSeg].filter(Boolean);
    const fpanel = panelKids.length ? h('div', { class: 'clfpanel', id: 'clFilterPanel', hidden: !open }, ...panelKids) : null;
    const toggle = fpanel ? h('button', { class: 'fchip cltoggle', id: 'clFilterToggle', 'aria-expanded': String(open), title: 'Filter and group the findings',
      onclick: () => {
        open = !open;
        try { localStorage.setItem('rg.clFilters', open ? '1' : '0'); } catch (_) {}
        fpanel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.querySelector('.chev').textContent = open ? 'expand_less' : 'expand_more';
        fit();
      } }, msym('tune'), 'Filters', h('span', { class: 'fn' }), h('span', { class: 'msym chev' }, open ? 'expand_less' : 'expand_more')) : null;
    // A line of counts ("4 lesions  2 other"), with the Filters button.
    const tallyWord = (k, n) => (k === 'other' ? 'other' : pet ? (n === 1 ? 'lesion' : 'lesions') : n === 1 ? 'key finding' : 'key findings');
    const tally = pris.length || toggle ? h('div', { class: 'cltally', id: 'clTally' },
      pris.map((k) => {
        const n = nOf((x) => x.pri === k && (k !== 'key' || !pet || x.lesion));
        return n ? h('span', { class: 'tal pri-' + k }, h('i', { class: 'pdot' }), `${n} ${tallyWord(k, n)}`) : null;
      }),
      pet && nOf((x) => x.pri === 'key' && !x.lesion) ? h('span', { class: 'tal pri-key' }, h('i', { class: 'pdot' }), `${nOf((x) => x.pri === 'key' && !x.lesion)} also`) : null,
      h('span', { class: 'grow' }), toggle) : null;
    setTimeout(apply, 0);
    return h('div', { class: 'cl' }, h('div', { class: 'clhead' }, count, bar), tally, fpanel, list, all);
  }

  // ------------------------------------------------------------ pick

  let sel = 0;
  function pick(d) {
    const opts = d.options || [];
    sel = Math.min(sel, Math.max(0, opts.length - 1));
    return [draggable(h('header', { class: 'head' },
      h('span', { class: 'plogo' }, msym('short_text')),
      h('div', { class: 'tt' }, h('div', { class: 'ttl' }, d.title || 'Choose'), d.sub ? h('div', { class: 'sub' }, d.sub) : null),
      h('span', { class: 'grow' }),
      iconBtn('close', 'Cancel (Esc)', () => choose(d.cancel)))),
    h('div', { class: 'opts' }, opts.map((o, i) => h('button', { class: 'opt' + (i === sel ? ' on' : ''), 'data-id': o.id, onclick: () => choose(o.id), onmouseenter: () => { sel = i; mark(); } },
      h('kbd', {}, String(i + 1)),
      o.icon ? msym(o.icon) : null,
      h('span', { class: 'ol' }, h('b', {}, o.label), o.hint ? h('span', { class: 'ohint' }, o.hint) : null)))),
    h('div', { class: 'foot' }, h('kbd', {}, '1'), '-', h('kbd', {}, String(opts.length || 1)), ' or ', h('kbd', {}, '↑'), h('kbd', {}, '↓'), h('kbd', {}, 'Enter'), '  ', h('kbd', {}, 'Esc'), ' cancel')];
  }
  function mark() { document.querySelectorAll('.opt').forEach((b, i) => b.classList.toggle('on', i === sel)); }
  function choose(id) {
    if (id) api.act(id);
    api.close();
  }
  window.addEventListener('keydown', (e) => {
    if (mode !== 'pick' || !data) return;
    const opts = data.options || [];
    if (e.key === 'Escape') return choose(data.cancel);
    if (/^[1-9]$/.test(e.key) && opts[Number(e.key) - 1]) return choose(opts[Number(e.key) - 1].id);
    if (e.key === 'ArrowDown') { sel = (sel + 1) % opts.length; mark(); }
    else if (e.key === 'ArrowUp') { sel = (sel - 1 + opts.length) % opts.length; mark(); }
    else if (e.key === 'Enter' && opts[sel]) choose(opts[sel].id);
    else return;
    e.preventDefault();
  });

  // ------------------------------------------------------------ secret

  // The login password. It goes back to the helper once and is cleared from
  // this page straight away; nothing here keeps or saves it.
  function secretBox(d) {
    const input = h('input', { type: 'password', id: 'pwInput', class: 'pwin', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Password' });
    const eye = iconBtn('visibility', 'Show the password', () => {
      const on = input.type === 'password';
      input.type = on ? 'text' : 'password';
      eye.replaceChildren(msym(on ? 'visibility_off' : 'visibility'));
      input.focus();
    }, { id: 'pwEye' });
    const send = (value) => { api.secret(value); input.value = ''; };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value) { e.preventDefault(); send(input.value); }
      else if (e.key === 'Escape') { e.preventDefault(); send(''); }
    });
    setTimeout(() => input.focus(), 30);
    window.addEventListener('focus', () => { if (input.isConnected) input.focus(); });
    return [draggable(h('header', { class: 'head' },
      h('span', { class: 'plogo' }, msym('lock')),
      h('div', { class: 'tt' }, h('div', { class: 'ttl' }, d.title || 'Password'), h('div', { class: 'sub' }, d.sub || 'RadGesture types it in to sign you in.')),
      h('span', { class: 'grow' }),
      iconBtn('close', 'Cancel (Esc)', () => send(''), { id: 'pwClose' }))),
    h('div', { class: 'pwrow' }, input, eye),
    h('div', { class: 'pwnote' }, msym('shield_lock'), h('span', {}, h('b', {}, 'Never saved. '), 'RadGesture forgets it when you quit, sign out or restart.')),
    h('div', { class: 'prow acts' },
      h('button', { class: 'btn small', id: 'pwCancel', onclick: () => send('') }, 'Cancel'),
      h('button', { class: 'btn small primary', id: 'pwOk', onclick: () => { if (input.value) send(input.value); else input.focus(); } }, msym('login'), 'Sign in'))];
  }

  // ------------------------------------------------------------ toast

  function toast(d) {
    const icon = { info: 'info', ok: 'check_circle', warn: 'warning', error: 'error' }[d.kind] || 'info';
    return [h('div', { class: 'tst ' + d.kind },
      d.ms === 0 && d.kind === 'info' ? msym('progress_activity', 'spin') : msym(icon),
      h('div', { class: 'ttx' }, d.text))];
  }

  // ------------------------------------------------------------

  function render() {
    if (!data) return;
    T.apply(document.documentElement, data.theme, 'ui');
    const view = { toolbar, card, pick, toast, secret: secretBox }[mode] || card;
    $shell.replaceChildren(...view(data));
    $shell.classList.toggle('collapsed', mode === 'toolbar' && !!data.collapsed);
    fit();
    if (mode === 'pick' || mode === 'secret') window.focus();
  }
  api.onData((d) => { data = d; if (mode === 'pick') sel = 0; render(); });
  api.get().then((d) => { if (d && !data) { data = d; render(); } });
  window.__panelMode = mode;
})();
