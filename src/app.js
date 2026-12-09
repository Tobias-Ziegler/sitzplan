import { store, isApp, invoke, uid, newItem, rowsTemplate, lessonTemplate, examTemplate, autoWalls } from './store.js';
import { ITEM_DEFS, def, shapes, toWorld, center, seats, allSeats, bbox, layoutBounds, fullHeight, numberSeats, fitText, textWidth } from './geo.js';
import { planPdf } from './pdf.js';
import { _t, getLang, setLang } from './i18n.js';

// ======================= Hilfsfunktionen =======================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = (v) => Math.round(v * 10) / 10;
const D = () => store.data;
const byId = (arr, id) => arr.find((x) => x.id === id);
const today = () => new Date().toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'de-CH');
const isTyping = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);

const ui = {
  view: 'plans', classId: null, roomId: null, layoutId: null, planId: null,
  sel: new Set(), zoom: null, teacherView: false, pick: null,
};

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

// ----- Modale Dialoge -----
function modal({ title, body, buttons = [{ label: 'OK', value: true, primary: true }], onOpen, wide }) {
  return new Promise((resolve) => {
    const root = $('#modalRoot');
    const bd = document.createElement('div');
    bd.className = 'backdrop';
    bd.innerHTML = `<div class="modal" style="${wide ? 'width:min(820px,94vw)' : ''}"><h3>${esc(title)}</h3><div class="mbody">${body || ''}</div>
      <div class="mfoot">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
    root.appendChild(bd);
    const el = $('.modal', bd);
    const close = (v) => { bd.remove(); document.removeEventListener('keydown', key, true); resolve({ value: v, el }); };
    const key = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(null); }
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
        const p = buttons.findIndex((b) => b.primary);
        if (p >= 0) { e.preventDefault(); e.stopPropagation(); finish(p); }
      }
    };
    const finish = (i) => {
      const b = buttons[i];
      if (b.validate && !b.validate(el)) return;
      const v = typeof b.value === 'function' ? b.value(el) : b.value;
      close(v);
    };
    $$('.mfoot button', bd).forEach((b) => (b.onclick = () => finish(+b.dataset.i)));
    document.addEventListener('keydown', key, true);
    onOpen && onOpen(el, finish);
    const f = $('input,textarea,select', el); f && f.focus(); f && f.select && f.type === 'text' && f.select();
  });
}
async function confirmDlg(text, okLabel = _t('Löschen')) {
  const r = await modal({ title: _t('Bestätigen'), body: `<p>${text}</p>`, buttons: [{ label: _t('Abbrechen'), value: false }, { label: okLabel, value: true, primary: true }] });
  return !!r.value;
}
async function promptDlg(title, label, value = '') {
  const r = await modal({
    title, body: `<label>${esc(label)}</label><input type="text" id="pv" value="${esc(value)}">`,
    buttons: [{ label: _t('Abbrechen'), value: null }, { label: 'OK', primary: true, value: (el) => $('#pv', el).value.trim() || null }],
  });
  return r.value;
}

// ----- Dateien -----
async function saveBytes(name, bytes, filterName, ext) {
  if (isApp) return invoke('save_file', { defaultName: name, filterName, extension: ext, bytes: Array.from(bytes) });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes])); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
}
async function openText(filterName, extensions) {
  if (isApp) return invoke('open_text_file', { filterName, extensions });
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = extensions.map((e) => '.' + e).join(',');
    i.onchange = async () => resolve(i.files[0] ? await i.files[0].text() : null);
    i.click();
  });
}
const safeName = (s) => s.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Sitzplan';

// ======================= Rendering =======================
function render() {
  $$('#nav button').forEach((b) => b.classList.toggle('active', b.dataset.view === ui.view));
  const keep = {};
  $$('[data-keep-scroll]').forEach((el) => (keep[el.id] = [el.scrollLeft, el.scrollTop]));
  const m = $('#main');
  ({ classes: renderClasses, rooms: renderRooms, plans: renderPlans, settings: renderSettings })[ui.view](m);
  for (const [id, [l, t]] of Object.entries(keep)) { const el = document.getElementById(id); if (el) { el.scrollLeft = l; el.scrollTop = t; } }
}

// ======================= Klassen =======================
function renderClasses(m) {
  const d = D();
  if (!byId(d.classes, ui.classId)) ui.classId = d.classes[0]?.id || null;
  const cls = byId(d.classes, ui.classId);
  m.innerHTML = `<div class="view">
    <section class="list-col">
      <div class="col-head"><h2>${_t('Klassen')}</h2><button class="btn primary small" id="addClass">${_t('+ Neu')}</button></div>
      <ul class="list">${d.classes.map((c) => `<li data-id="${c.id}" class="${c.id === ui.classId ? 'active' : ''}"><b>${esc(c.name)}</b><small>${_t('{n} Schüler', { n: c.students.length })}</small></li>`).join('')}</ul>
    </section>
    <section class="detail">${cls ? `
      <div class="detail-head">
        <input type="text" class="title-input" id="className" value="${esc(cls.name)}">
        <span class="spacer"></span>
        <button class="btn" id="pasteNames">${_t('Namen einfügen …')}</button>
        <button class="btn" id="importFile">${_t('Datei importieren …')}</button>
        <button class="btn" id="sortNames">A–Z</button>
        <button class="btn danger" id="delClass">${_t('Klasse löschen')}</button>
      </div>
      <div class="scroll" id="studScroll" data-keep-scroll><div class="students">
        ${cls.students.map((s, i) => `<div class="srow"><span class="nr">${i + 1}</span><input type="text" data-sid="${s.id}" value="${esc(s.name)}"><button class="x" data-del="${s.id}" title="${_t('Entfernen')}">✕</button></div>`).join('')}
        <div class="srow"><span class="nr">+</span><input type="text" id="newStudent" placeholder="${_t('Name eingeben und Enter drücken')}"></div>
        <p class="muted" style="margin-top:14px">${_t('Tipp: Ganze Listen aus Excel, Word oder der Schulverwaltung mit „Namen einfügen“ übernehmen – ein Name pro Zeile.')}</p>
      </div></div>` : `<div class="empty">${_t('Noch keine Klasse.')}<br><br><button class="btn primary" id="addClass2">${_t('+ Klasse anlegen')}</button></div>`}
    </section></div>`;

  const addClass = async () => {
    const name = await promptDlg(_t('Neue Klasse'), _t('Name der Klasse'), '');
    if (!name) return;
    const c = { id: uid(), name, students: [] };
    store.change((d) => d.classes.push(c));
    ui.classId = c.id; render();
    pasteNames(c);
  };
  $('#addClass').onclick = addClass;
  $('#addClass2') && ($('#addClass2').onclick = addClass);
  $$('.list li', m).forEach((li) => (li.onclick = () => { ui.classId = li.dataset.id; render(); }));
  if (!cls) return;
  $('#className').onchange = (e) => store.change(() => (cls.name = e.target.value.trim() || cls.name));
  $$('[data-sid]', m).forEach((inp) => (inp.onchange = () => {
    const s = byId(cls.students, inp.dataset.sid);
    const v = inp.value.trim();
    if (!v) return render();
    store.change(() => (s.name = v));
  }));
  $$('[data-del]', m).forEach((b) => (b.onclick = () => store.change(() => (cls.students = cls.students.filter((s) => s.id !== b.dataset.del)))));
  $('#newStudent').onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    const v = e.target.value.trim();
    if (!v) return;
    store.change(() => cls.students.push({ id: uid(), name: v }));
    $('#newStudent').focus();
  };
  $('#sortNames').onclick = () => store.change(() => cls.students.sort((a, b) => a.name.localeCompare(b.name, 'de')));
  $('#pasteNames').onclick = () => pasteNames(cls);
  $('#importFile').onclick = async () => {
    try {
      const txt = await openText(_t('Namensliste (CSV/TXT)'), ['csv', 'txt', 'tsv']);
      if (txt != null) pasteNames(cls, txt);
    } catch (e) { toast(_t('Datei konnte nicht gelesen werden: ') + e); }
  };
  $('#delClass').onclick = async () => {
    const n = D().plans.filter((p) => p.classId === cls.id).length;
    if (!(await confirmDlg(_t('Klasse „{name}“ mit {n} Schülern löschen?', { name: esc(cls.name), n: cls.students.length }) + (n ? ' ' + _t('Auch {n} zugehörige Sitzpläne werden gelöscht.', { n }) : '')))) return;
    store.change((d) => { d.classes = d.classes.filter((c) => c.id !== cls.id); d.plans = d.plans.filter((p) => p.classId !== cls.id); });
  };
}

/** Text -> Namen. Tab/Semikolon/Komma trennen Spalten; Spalten werden mit Leerzeichen verbunden. */
export function parseNames(text, swap) {
  const out = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line) continue;
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : line.includes(',') ? ',' : null;
    let parts = sep ? line.split(sep).map((p) => p.trim().replace(/^"|"$/g, '').trim()).filter(Boolean) : [line];
    if (!parts.length) continue;
    if (out.length === 0 && parts.every((p) => /^(vor|nach|familien|schüler|schueler)?-?name|^(first|last) ?name|^schüler(in)?$/i.test(p))) continue; // Kopfzeile
    if (swap && parts.length >= 2) parts = [parts[1], parts[0], ...parts.slice(2)];
    out.push(parts.join(' ').replace(/\s+/g, ' '));
  }
  return out;
}

async function pasteNames(cls, initial = '') {
  const existing = new Set(cls.students.map((s) => s.name.toLowerCase()));
  const upd = (el) => {
    const names = parseNames($('#ptxt', el).value, $('#pswap', el).checked);
    const seen = new Set(existing);
    let ok = 0;
    $('#pprev', el).innerHTML = names.map((n) => {
      const dup = seen.has(n.toLowerCase()); seen.add(n.toLowerCase());
      if (!dup) ok++;
      return `<div class="${dup ? 'dup' : ''}">${esc(n)}</div>`;
    }).join('') || `<div class="muted">${_t('– Vorschau –')}</div>`;
    $('#pcount', el).textContent = _t('{n} neue Namen', { n: ok }) + (names.length - ok ? _t(', {n} doppelt (übersprungen)', { n: names.length - ok }) : '');
  };
  const r = await modal({
    title: _t('Namen einfügen – {name}', { name: cls.name }), wide: true,
    body: `<p class="muted" style="margin:0 0 8px">${_t('Ein Name pro Zeile. Spalten (Tab, Semikolon, Komma) werden zu einem Namen verbunden.')}</p>
      <div class="paste-grid"><div><textarea id="ptxt" placeholder="Anna Meier&#10;Ben Schmid&#10;…">${esc(initial)}</textarea></div>
      <div><div class="preview" id="pprev"></div></div></div>
      <div class="row" style="margin-top:8px"><label class="cb" style="margin:0"><input type="checkbox" id="pswap"> ${_t('Erste zwei Spalten tauschen (z. B. „Meier; Anna“ → „Anna Meier“)')}</label><span class="spacer"></span><b id="pcount"></b></div>`,
    buttons: [{ label: _t('Abbrechen'), value: null }, { label: _t('Übernehmen'), primary: true, value: (el) => parseNames($('#ptxt', el).value, $('#pswap', el).checked) }],
    onOpen: (el) => { $('#ptxt', el).oninput = () => upd(el); $('#pswap', el).onchange = () => upd(el); upd(el); },
  });
  if (!r.value || !r.value.length) return;
  const seen = new Set(existing);
  const add = r.value.filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
  store.change(() => cls.students.push(...add.map((name) => ({ id: uid(), name }))));
  toast(_t('{n} Namen hinzugefügt', { n: add.length }));
}

// ======================= Räume & Layouts (Editor) =======================
const MG = 60; // Rand um den Raum (cm)
let drag = null;

function curRoom() { const d = D(); if (!byId(d.rooms, ui.roomId)) ui.roomId = d.rooms[0]?.id || null; return byId(d.rooms, ui.roomId); }
function curLayout(room) { if (!room) return null; if (!byId(room.layouts, ui.layoutId)) ui.layoutId = room.layouts[0]?.id || null; return byId(room.layouts, ui.layoutId); }
const grid = () => D().settings.grid || 30;
const snapV = (v, alt) => (D().settings.snap && !alt ? Math.round(v / grid()) * grid() : Math.round(v));

function shapeSvg(sh, sw = 1) {
  if (sh.text) return `<text x="${r1(sh.x)}" y="${r1(sh.y)}" font-size="${r1(sh.size)}" text-anchor="middle" dominant-baseline="central" fill="${sh.fill}" style="pointer-events:none">${esc(sh.text)}</text>`;
  const pts = sh.pts.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');
  const tag = sh.open ? 'polyline' : 'polygon';
  return `<${tag} points="${pts}" fill="${sh.fill && !sh.open ? sh.fill : 'none'}" stroke="${sh.stroke}" stroke-width="${sh.sw * sw}" ${sh.dash ? `stroke-dasharray="${3 * sh.sw} ${2 * sh.sw}"` : ''} vector-effect="non-scaling-stroke"/>`;
}
const itemTransform = (it) => `translate(${r1(it.x)} ${r1(it.y)}) rotate(${r1(it.rot || 0)} ${r1(it.w / 2)} ${r1(it.h / 2)})`;

function palIcon(type) {
  const it = { ...ITEM_DEFS[type], type, x: 0, y: 0, rot: 0, chairs: true };
  const fh = fullHeight(it);
  const pad = 4;
  return `<svg viewBox="${-pad} ${-pad} ${it.w + 2 * pad} ${Math.max(fh, 20) + 2 * pad}" preserveAspectRatio="xMidYMid meet">${shapes(it).filter((s) => !s.text).map((s) => shapeSvg(s)).join('')}</svg>`;
}

function renderRooms(m) {
  const d = D();
  const room = curRoom(), layout = curLayout(room);
  if (!room) {
    m.innerHTML = `<div class="empty">${_t('Noch kein Raum.')}<br><br><button class="btn primary" id="addRoom">${_t('+ Raum anlegen')}</button></div>`;
    $('#addRoom').onclick = addRoom;
    return;
  }
  for (const id of [...ui.sel]) if (!layout.items.some((i) => i.id === id)) ui.sel.delete(id);
  m.innerHTML = `
  <div class="toolbar">
    <select id="roomSel" title="${_t('Raum wählen')}">${d.rooms.map((r) => `<option value="${r.id}" ${r.id === room.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
    <button class="btn small" id="addRoom" title="${_t('Neuen Raum anlegen')}">${_t('+ Raum')}</button>
    <button class="btn small" id="dupRoom" title="${_t('Raum kopieren')}">${_t('Kopieren')}</button>
    <button class="btn small danger" id="delRoom">${_t('Löschen')}</button>
    <span style="width:14px"></span>
    <div class="tabs">${room.layouts.map((l) => `<button class="tab ${l.id === layout.id ? 'active' : ''}" data-layout="${l.id}" title="${_t('Doppelklick: umbenennen')}">${esc(l.name)}</button>`).join('')}
      <button class="tab" id="addLayout" title="${_t('Neues Layout')}">${_t('+ Layout')}</button></div>
    <span class="spacer"></span>
    <button class="btn small" id="dupLayout">${_t('Layout duplizieren')}</button>
    <button class="btn small" id="renLayout">${_t('Umbenennen')}</button>
    <button class="btn small danger" id="delLayout">${_t('Layout löschen')}</button>
  </div>
  <div class="editor-body">
    <div class="palette">
      <h4>${_t('Elemente')}</h4>
      ${['desk1', 'desk2', 'chair', 'wall', 'teacher', 'board', 'door'].map((t) => `<div class="pal-item" data-type="${t}" title="${_t('Ziehen oder klicken')}">${palIcon(t)}<span>${_t(ITEM_DEFS[t].label)}</span></div>`).join('')}
      <h4>${_t('Vorlagen')}</h4>
      <button class="btn small" data-tpl="lesson">${_t('Standard Unterricht')}</button>
      <button class="btn small" data-tpl="exam">${_t('Standard Prüfung')}</button>
      <button class="btn small" data-tpl="rows2">${_t('Reihen mit 2er-Tischen')}</button>
      <button class="btn small" data-tpl="rows1">${_t('Reihen mit 1er-Tischen')}</button>
      <button class="btn small" data-tpl="exam1">${_t('Prüfung in Reihen')}</button>
      <h4>${_t('Werkzeuge')}</h4>
      <button class="btn small" id="autoWalls">${_t('Trennwände automatisch')}</button>
      <button class="btn small" id="splitDesks">${_t('2er → 2× 1er teilen')}</button>
      <h4>${_t('Raster')}</h4>
      <label class="row" style="gap:6px"><input type="checkbox" id="snapCb" ${d.settings.snap ? 'checked' : ''}> ${_t('Einrasten')}</label>
      <select id="gridSel">${[10, 15, 20, 30, 40, 60].map((g) => `<option value="${g}" ${g === grid() ? 'selected' : ''}>${g} cm${g === 30 ? _t(' (½ Tisch)') : ''}</option>`).join('')}</select>
    </div>
    <div class="canvas-wrap" id="canvasWrap" data-keep-scroll><svg id="edSvg" xmlns="http://www.w3.org/2000/svg"></svg></div>
    <div class="props" id="props"></div>
  </div>
  <div class="statusbar">
    <button class="btn small" id="zOut">−</button><span id="zLbl" style="width:42px;text-align:center"></span><button class="btn small" id="zIn">+</button>
    <button class="btn small" id="zFit">${_t('Einpassen')}</button>
    <span id="stat"></span><span class="spacer"></span>
    <span>${_t('Ziehen = verschieben')} · <kbd>Shift</kbd>-${_t('Klick = Mehrfachauswahl')} · <kbd>Alt</kbd> ${_t('= ohne Raster')} · <kbd>R</kbd> ${_t('= drehen')}</span>
  </div>`;

  $('#roomSel').onchange = (e) => { ui.roomId = e.target.value; ui.layoutId = null; ui.sel.clear(); ui.zoom = null; render(); };
  $('#addRoom').onclick = addRoom;
  $('#dupRoom').onclick = () => {
    const copy = JSON.parse(JSON.stringify(room));
    copy.id = uid(); copy.name = room.name + ' (Kopie)';
    copy.layouts.forEach((l) => { l.id = uid(); l.items.forEach((i) => (i.id = uid())); });
    store.change((d) => d.rooms.push(copy)); ui.roomId = copy.id; ui.layoutId = null; render();
  };
  $('#delRoom').onclick = async () => {
    const n = d.plans.filter((p) => p.roomId === room.id).length;
    if (!(await confirmDlg(_t('Raum „{name}“ mit allen Layouts löschen?', { name: esc(room.name) }) + (n ? ' ' + _t('Auch {n} Sitzpläne in diesem Raum werden gelöscht.', { n }) : '')))) return;
    store.change((d) => { d.rooms = d.rooms.filter((r) => r.id !== room.id); d.plans = d.plans.filter((p) => p.roomId !== room.id); });
  };
  $$('[data-layout]', m).forEach((b) => {
    b.onclick = () => { ui.layoutId = b.dataset.layout; ui.sel.clear(); render(); };
    b.ondblclick = () => renameLayout(byId(room.layouts, b.dataset.layout));
  });
  $('#addLayout').onclick = async () => {
    const name = await promptDlg(_t('Neues Layout'), _t('Name (z. B. Prüfung, Gruppenarbeit)'), _t('Layout {n}', { n: room.layouts.length + 1 }));
    if (!name) return;
    const l = { id: uid(), name, items: [] };
    store.change(() => room.layouts.push(l)); ui.layoutId = l.id; render();
  };
  $('#dupLayout').onclick = () => {
    const l = JSON.parse(JSON.stringify(layout)); l.id = uid(); l.name = layout.name + ' (Kopie)'; l.items.forEach((i) => (i.id = uid()));
    store.change(() => room.layouts.splice(room.layouts.indexOf(layout) + 1, 0, l)); ui.layoutId = l.id; render();
  };
  $('#renLayout').onclick = () => renameLayout(layout);
  $('#delLayout').onclick = async () => {
    if (room.layouts.length < 2) return toast(_t('Ein Raum braucht mindestens ein Layout.'));
    const n = d.plans.filter((p) => p.layoutId === layout.id).length;
    if (!(await confirmDlg(_t('Layout „{name}“ löschen?', { name: esc(layout.name) }) + (n ? ' ' + _t('Auch {n} Sitzpläne mit diesem Layout werden gelöscht.', { n }) : '')))) return;
    store.change((d) => { room.layouts = room.layouts.filter((l) => l !== layout); d.plans = d.plans.filter((p) => p.layoutId !== layout.id); });
  };
  $$('[data-tpl]', m).forEach((b) => (b.onclick = async () => {
    if (layout.items.length && !(await confirmDlg(_t('Alle Elemente in diesem Layout durch die Vorlage ersetzen?'), _t('Ersetzen')))) return;
    const t = b.dataset.tpl, g = grid();
    store.change(() => (layout.items = t === 'exam' ? examTemplate(room, { grid: g }) : t === 'lesson' ? lessonTemplate(room, { grid: g }) : t === 'exam1' ? (() => { const it = rowsTemplate(room, { type: 'desk1', cols: 6, rows: 4, grid: g }); return it.concat(autoWalls(it)); })() : rowsTemplate(room, { type: t === 'rows1' ? 'desk1' : 'desk2', cols: t === 'rows1' ? 5 : 3, rows: 4, grid: g })));
  }));
  $('#autoWalls').onclick = () => {
    const w = autoWalls(layout.items);
    if (!w.length) return toast(_t('Keine passenden Tischreihen gefunden (Tische müssen nebeneinander stehen).'));
    store.change(() => layout.items.push(...w)); toast(_t('{n} Trennwände eingefügt', { n: w.length }));
  };
  $('#splitDesks').onclick = () => {
    const targets = layout.items.filter((i) => i.type === 'desk2' && (!ui.sel.size || ui.sel.has(i.id)));
    if (!targets.length) return toast(_t('Keine 2er-Tische (in der Auswahl) gefunden.'));
    store.change(() => {
      for (const t of targets) {
        const a = newItem('desk1', 0, 0, { rot: t.rot, chairs: t.chairs }), b = newItem('desk1', 0, 0, { rot: t.rot, chairs: t.chairs });
        for (const [it, lx] of [[a, t.w / 4], [b, (3 * t.w) / 4]]) {
          const [cx, cy] = toWorld(t, [lx, t.h / 2]);
          it.x = cx - it.w / 2; it.y = cy - it.h / 2;
        }
        layout.items.splice(layout.items.indexOf(t), 1, a, b);
      }
    });
    ui.sel.clear(); render();
  };
  $('#snapCb').onchange = (e) => store.change((d) => (d.settings.snap = e.target.checked));
  $('#gridSel').onchange = (e) => store.change((d) => (d.settings.grid = +e.target.value));

  // Palette: klicken oder ziehen
  $$('.pal-item', m).forEach((p) => (p.onpointerdown = (e) => paletteDrag(e, p.dataset.type, room, layout)));

  // Zoom
  const wrap = $('#canvasWrap');
  const fit = () => { ui.zoom = Math.max(0.2, Math.min((wrap.clientWidth - 20) / (room.width + 2 * MG), (wrap.clientHeight - 20) / (room.height + 2 * MG))); drawEditor(); };
  $('#zIn').onclick = () => { ui.zoom = Math.min(4, ui.zoom * 1.2); drawEditor(); };
  $('#zOut').onclick = () => { ui.zoom = Math.max(0.15, ui.zoom / 1.2); drawEditor(); };
  $('#zFit').onclick = fit;
  wrap.onwheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); ui.zoom = Math.max(0.15, Math.min(4, ui.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); drawEditor(); };
  if (!ui.zoom) requestAnimationFrame(fit);

  const svg = $('#edSvg');
  svg.onpointerdown = (e) => editorDown(e, room, layout);
  svg.onpointermove = (e) => editorMove(e, room, layout);
  svg.onpointerup = svg.onpointercancel = () => editorUp();
  drawEditor();
}

async function addRoom() {
  const name = await promptDlg(_t('Neuer Raum'), _t('Name des Raums'), _t('Zimmer {n}', { n: D().rooms.length + 1 }));
  if (!name) return;
  const room = { id: uid(), name, width: 1000, height: 750, layouts: [] };
  room.layouts.push({ id: uid(), name: _t('Unterricht'), items: lessonTemplate(room, { grid: grid() }) });
  room.layouts.push({ id: uid(), name: _t('Prüfung'), items: examTemplate(room, { grid: grid() }) });
  store.change((d) => d.rooms.push(room));
  ui.roomId = room.id; ui.layoutId = null; ui.zoom = null; ui.sel.clear(); render();
}
async function renameLayout(l) {
  const name = await promptDlg(_t('Layout umbenennen'), 'Name', l.name);
  if (name) store.change(() => (l.name = name));
}

function svgPt(e) {
  const svg = $('#edSvg') || $('#planSvg');
  const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  const q = p.matrixTransform(svg.getScreenCTM().inverse());
  return [q.x, q.y];
}

function drawEditor() {
  const room = curRoom(), layout = curLayout(room), svg = $('#edSvg');
  if (!svg || !layout) return;
  const z = ui.zoom || 1, W = room.width + 2 * MG, H = room.height + 2 * MG;
  svg.setAttribute('viewBox', `${-MG} ${-MG} ${W} ${H}`);
  svg.style.width = W * z + 'px'; svg.style.height = H * z + 'px';
  const g = grid(), hs = 6 / z; // Griffgrösse in cm
  const parts = [`<defs><pattern id="gp" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><path d="M ${g} 0 L 0 0 0 ${g}" fill="none" stroke="#e7ecf2" stroke-width="1" vector-effect="non-scaling-stroke"/></pattern></defs>`];
  parts.push(`<rect x="0" y="0" width="${room.width}" height="${room.height}" fill="#fff"/><rect x="0" y="0" width="${room.width}" height="${room.height}" fill="url(#gp)" stroke="#94a3b8" stroke-width="2" vector-effect="non-scaling-stroke"/>`);
  parts.push(`<text x="${room.width / 2}" y="${room.height + 30}" font-size="${12 / z}" fill="#94a3b8" text-anchor="middle">${room.width / 100} m × ${room.height / 100} m</text>`);
  for (const it of layout.items) {
    const hit = it.type === 'wall' ? `<rect x="0" y="${it.h / 2 - 10}" width="${it.w}" height="20" fill="transparent"/>` : `<rect x="0" y="0" width="${it.w}" height="${fullHeight(it)}" fill="transparent"/>`;
    parts.push(`<g class="item" data-id="${it.id}" transform="${itemTransform(it)}">${shapes(it).map((s) => shapeSvg(s)).join('')}${hit}${it.label ? `<text x="${it.w / 2}" y="${it.h / 2}" font-size="11" text-anchor="middle" dominant-baseline="central" fill="#92400e" style="pointer-events:none">${esc(it.label)}</text>` : ''}</g>`);
  }
  const single = ui.sel.size === 1 ? layout.items.find((i) => ui.sel.has(i.id)) : null;
  for (const it of layout.items.filter((i) => ui.sel.has(i.id))) {
    const fh = fullHeight(it), p = 4 / z;
    let s = `<rect x="${-p}" y="${-p}" width="${it.w + 2 * p}" height="${fh + 2 * p}" fill="none" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    if (it === single) {
      s += `<line x1="${it.w / 2}" y1="${-p}" x2="${it.w / 2}" y2="${-p - 22 / z}" stroke="#2563eb" vector-effect="non-scaling-stroke"/><circle data-handle="rot" cx="${it.w / 2}" cy="${-p - 22 / z}" r="${hs}" fill="#fff" stroke="#2563eb" stroke-width="1.5" vector-effect="non-scaling-stroke"><title>${_t('Drehen')}</title></circle>`;
      if (it.type === 'wall') for (const [k, x] of [['end0', 0], ['end1', it.w]]) s += `<rect data-handle="${k}" x="${x - hs}" y="${it.h / 2 - hs}" width="${2 * hs}" height="${2 * hs}" fill="#fff" stroke="#2563eb" stroke-width="1.5" vector-effect="non-scaling-stroke"><title>${_t('Länge/Richtung ziehen')}</title></rect>`;
      else if (def(it).resizable) s += `<rect data-handle="resize" x="${it.w - hs}" y="${it.h / 2 - hs}" width="${2 * hs}" height="${2 * hs}" fill="#fff" stroke="#2563eb" stroke-width="1.5" vector-effect="non-scaling-stroke"><title>${_t('Breite ziehen')}</title></rect>`;
    }
    parts.push(`<g transform="${itemTransform(it)}">${s}</g>`);
  }
  if (drag && drag.mode === 'band') {
    const [a, b] = [drag.start, drag.cur];
    parts.push(`<rect x="${Math.min(a[0], b[0])}" y="${Math.min(a[1], b[1])}" width="${Math.abs(a[0] - b[0])}" height="${Math.abs(a[1] - b[1])}" fill="rgba(37,99,235,.08)" stroke="#2563eb" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`);
  }
  svg.innerHTML = parts.join('');
  $('#zLbl').textContent = Math.round(z * 100) + '%';
  const nSeats = allSeats(layout).length;
  $('#stat').textContent = _t('{n} Plätze · {w} Trennwände', { n: nSeats, w: layout.items.filter((i) => i.type === 'wall').length });
  if (!drag) renderProps(room, layout);
}

function editorDown(e, room, layout) {
  if (e.button !== 0) return;
  const p = svgPt(e);
  const h = e.target.closest('[data-handle]'), g = e.target.closest('[data-id]');
  store.checkpoint();
  if (h) {
    const it = layout.items.find((i) => ui.sel.has(i.id));
    drag = { mode: h.dataset.handle, it, orig: { ...it }, start: p };
  } else if (g) {
    const id = g.dataset.id;
    if (e.shiftKey || e.metaKey || e.ctrlKey) { ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); }
    else if (!ui.sel.has(id)) { ui.sel.clear(); ui.sel.add(id); }
    if (!ui.sel.has(id)) { drag = null; store.dropCheckpointIfUnchanged(); drawEditor(); return; }
    const items = layout.items.filter((i) => ui.sel.has(i.id));
    drag = { mode: 'move', start: p, primary: layout.items.find((i) => i.id === id), origs: new Map(items.map((i) => [i, [i.x, i.y]])) };
    drag.pb = bbox(drag.primary);
  } else {
    if (!e.shiftKey) ui.sel.clear();
    drag = { mode: 'band', start: p, cur: p, base: new Set(ui.sel) };
  }
  e.currentTarget.setPointerCapture(e.pointerId);
  drawEditor();
}

function editorMove(e, room, layout) {
  if (!drag) return;
  const p = svgPt(e), alt = e.altKey;
  const { it, orig } = drag;
  switch (drag.mode) {
    case 'move': {
      const dx = p[0] - drag.start[0], dy = p[1] - drag.start[1];
      let ddx, ddy;
      if (drag.primary.type === 'wall') { // Wände: Mitte einrasten
        const [cx, cy] = [drag.pb.x0 + (drag.pb.x1 - drag.pb.x0) / 2, drag.pb.y0 + (drag.pb.y1 - drag.pb.y0) / 2];
        ddx = snapV(cx + dx, alt) - cx; ddy = snapV(cy + dy, alt) - cy;
      } else { ddx = snapV(drag.pb.x0 + dx, alt) - drag.pb.x0; ddy = snapV(drag.pb.y0 + dy, alt) - drag.pb.y0; }
      for (const [i, [x, y]] of drag.origs) { i.x = x + ddx; i.y = y + ddy; }
      break;
    }
    case 'rot': {
      const [cx, cy] = center(it);
      let a = (Math.atan2(p[1] - cy, p[0] - cx) * 180) / Math.PI + 90;
      a = alt ? Math.round(a) : Math.round(a / 15) * 15;
      it.rot = ((a % 360) + 360) % 360;
      break;
    }
    case 'end0': case 'end1': {
      const fixed = toWorld(orig, drag.mode === 'end1' ? [0, orig.h / 2] : [orig.w, orig.h / 2]);
      const mv = [snapV(p[0], alt), snapV(p[1], alt)];
      const [A, B] = drag.mode === 'end1' ? [fixed, mv] : [mv, fixed];
      const L = Math.max(20, Math.hypot(B[0] - A[0], B[1] - A[1]));
      it.w = L; it.rot = Math.round(((Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI) * 10) / 10;
      const cx = (A[0] + B[0]) / 2, cy = (A[1] + B[1]) / 2;
      it.x = cx - L / 2; it.y = cy - it.h / 2;
      break;
    }
    case 'resize': {
      const left = toWorld(orig, [0, orig.h / 2]);
      const a = ((orig.rot || 0) * Math.PI) / 180, dir = [Math.cos(a), Math.sin(a)];
      const proj = (p[0] - left[0]) * dir[0] + (p[1] - left[1]) * dir[1];
      const w = Math.max(30, snapV(proj, alt));
      it.w = w;
      const cx = left[0] + (dir[0] * w) / 2, cy = left[1] + (dir[1] * w) / 2;
      it.x = cx - w / 2; it.y = cy - it.h / 2;
      break;
    }
    case 'band': {
      drag.cur = p;
      const x0 = Math.min(drag.start[0], p[0]), x1 = Math.max(drag.start[0], p[0]), y0 = Math.min(drag.start[1], p[1]), y1 = Math.max(drag.start[1], p[1]);
      ui.sel = new Set(drag.base);
      for (const i of layout.items) { const b = bbox(i); if (b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0) ui.sel.add(i.id); }
      break;
    }
  }
  drawEditor();
}

function editorUp() {
  if (!drag) return;
  drag = null;
  store.dropCheckpointIfUnchanged();
  store.commit();
}

function paletteDrag(e, type, room, layout) {
  e.preventDefault();
  const start = [e.clientX, e.clientY];
  let ghost = null;
  const move = (ev) => {
    if (!ghost && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 5) {
      ghost = document.createElement('div'); ghost.className = 'ghost pal'; ghost.textContent = ITEM_DEFS[type].label; document.body.appendChild(ghost);
    }
    if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; }
  };
  const up = (ev) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    const wrap = $('#canvasWrap');
    let pos;
    if (ghost) {
      ghost.remove();
      const r = wrap.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
      pos = svgPt(ev);
    } else {
      // Klick: in die Mitte des sichtbaren Bereichs
      const r = wrap.getBoundingClientRect();
      pos = svgPt({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    }
    const d = ITEM_DEFS[type];
    const it = newItem(type, snapV(pos[0] - d.w / 2, ev.altKey), snapV(pos[1] - d.h / 2, ev.altKey));
    if (type === 'wall') { it.rot = 90; it.x = snapV(pos[0], ev.altKey) - d.w / 2; it.y = snapV(pos[1], ev.altKey) - d.h / 2; }
    store.change(() => layout.items.push(it));
    ui.sel = new Set([it.id]); drawEditor();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}

function renderProps(room, layout) {
  const el = $('#props');
  const sel = layout.items.filter((i) => ui.sel.has(i.id));
  const num = (id, label, v, step = 1) => `<div><label>${label}</label><input type="number" id="${id}" value="${r1(v)}" step="${step}"></div>`;
  if (!sel.length) {
    el.innerHTML = `<h4>${_t('Raum')}</h4>
      <label>${_t('Name')}</label><input type="text" id="pRoomName" value="${esc(room.name)}">
      <div class="grid2">${num('pRoomW', _t('Breite (cm)'), room.width, 10)}${num('pRoomH', _t('Tiefe (cm)'), room.height, 10)}</div>
      <h4 style="margin-top:18px">${_t('Layout')}</h4>
      <label>${_t('Name')}</label><input type="text" id="pLayName" value="${esc(layout.name)}">
      <p class="muted">${_t('{n} Plätze, {m} Elemente', { n: allSeats(layout).length, m: layout.items.length })}</p>
      <div class="hint">${_t('TIPPS_HTML')}</div>`;
    $('#pRoomName').onchange = (e) => store.change(() => (room.name = e.target.value.trim() || room.name));
    $('#pRoomW').onchange = (e) => store.change(() => (room.width = Math.max(200, +e.target.value || room.width)));
    $('#pRoomH').onchange = (e) => store.change(() => (room.height = Math.max(200, +e.target.value || room.height)));
    $('#pLayName').onchange = (e) => store.change(() => (layout.name = e.target.value.trim() || layout.name));
    return;
  }
  const desks = sel.filter((i) => def(i).chairs);
  const btns = `<div class="btns"><button class="btn small" id="pRot">↻ 90°</button><button class="btn small" id="pDup">${_t('Duplizieren')}</button><button class="btn small danger" id="pDel">${_t('Löschen')}</button></div>`;
  if (sel.length === 1) {
    const it = sel[0], d = def(it);
    el.innerHTML = `<h4>${_t(d.label)}</h4>
      <div class="grid2">${num('pX', _t('X (cm)'), it.x)}${num('pY', _t('Y (cm)'), it.y)}</div>
      ${num('pRotV', _t('Drehung (°)'), it.rot || 0, 15)}
      ${d.resizable ? `<div class="grid2">${num('pW', it.type === 'wall' ? _t('Länge (cm)') : _t('Breite (cm)'), it.w, 10)}${it.type === 'wall' ? '' : num('pH', _t('Tiefe (cm)'), it.h, 5)}</div>` : ''}
      ${d.seats && it.type !== 'chair' ? `<label>${_t('Beschriftung (optional)')}</label><input type="text" id="pLabel" value="${esc(it.label || '')}" placeholder="${_t('z. B. A1')}">` : ''}
      ${d.chairs ? `<label class="row" style="gap:6px;color:var(--tx);font-size:13px;margin-top:10px"><input type="checkbox" id="pChairs" ${it.chairs !== false ? 'checked' : ''}> ${_t('Stühle anzeigen')}</label>` : ''}
      ${btns}`;
    const set = (fn) => store.change(fn);
    $('#pX').onchange = (e) => set(() => (it.x = +e.target.value));
    $('#pY').onchange = (e) => set(() => (it.y = +e.target.value));
    $('#pRotV').onchange = (e) => set(() => (it.rot = ((+e.target.value % 360) + 360) % 360));
    $('#pW') && ($('#pW').onchange = (e) => set(() => { const c = center(it); it.w = Math.max(20, +e.target.value); it.x = c[0] - it.w / 2; }));
    $('#pH') && ($('#pH').onchange = (e) => set(() => { const c = center(it); it.h = Math.max(5, +e.target.value); it.y = c[1] - it.h / 2; }));
    $('#pLabel') && ($('#pLabel').onchange = (e) => set(() => (it.label = e.target.value.trim())));
  } else {
    el.innerHTML = `<h4>${_t('{n} Elemente gewählt', { n: sel.length })}</h4>
      ${desks.length ? `<label class="row" style="gap:6px;color:var(--tx);font-size:13px;margin-top:10px"><input type="checkbox" id="pChairs" ${desks.every((i) => i.chairs !== false) ? 'checked' : ''}> ${_t('Stühle anzeigen')}</label>` : ''}
      ${btns}<p class="muted" style="margin-top:12px">${_t('Verschieben: eines der gewählten Elemente ziehen.')}</p>`;
  }
  $('#pChairs') && ($('#pChairs').onchange = (e) => store.change(() => desks.forEach((i) => (i.chairs = e.target.checked))));
  $('#pRot').onclick = () => rotateSel(layout, 90);
  $('#pDup').onclick = () => duplicateSel(layout);
  $('#pDel').onclick = () => deleteSel(layout);
}

function rotateSel(layout, deg) {
  store.change(() => layout.items.filter((i) => ui.sel.has(i.id)).forEach((i) => (i.rot = (((i.rot || 0) + deg) % 360 + 360) % 360)));
}
function duplicateSel(layout) {
  const g = grid();
  const copies = layout.items.filter((i) => ui.sel.has(i.id)).map((i) => ({ ...i, id: uid(), x: i.x + g, y: i.y + g }));
  if (!copies.length) return;
  store.change(() => layout.items.push(...copies));
  ui.sel = new Set(copies.map((c) => c.id)); drawEditor();
}
function deleteSel(layout) {
  if (!ui.sel.size) return;
  store.change(() => (layout.items = layout.items.filter((i) => !ui.sel.has(i.id))));
  ui.sel.clear(); render();
}

function editorKey(e) {
  const room = curRoom(), layout = curLayout(room);
  if (!layout) return;
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(layout); }
  else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSel(layout); }
  else if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); ui.sel = new Set(layout.items.map((i) => i.id)); drawEditor(); }
  else if (!mod && e.key.toLowerCase() === 'r' && ui.sel.size) { e.preventDefault(); rotateSel(layout, e.shiftKey ? 15 : 90); }
  else if (e.key === 'Escape') { ui.sel.clear(); drawEditor(); }
  else if (e.key.startsWith('Arrow') && ui.sel.size) {
    e.preventDefault();
    const st = e.shiftKey ? 1 : grid();
    const [dx, dy] = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    store.change(() => layout.items.filter((i) => ui.sel.has(i.id)).forEach((i) => { i.x += dx; i.y += dy; }));
  }
}

// ======================= Sitzpläne =======================
function planCtx(plan) {
  const d = D();
  const cls = byId(d.classes, plan.classId), room = byId(d.rooms, plan.roomId);
  const layout = room && byId(room.layouts, plan.layoutId);
  const seatList = layout ? allSeats(layout) : [];
  const seatKeys = new Set(seatList.map((s) => s.key));
  const students = cls ? cls.students : [];
  const sIds = new Set(students.map((s) => s.id));
  const assign = {}; // gültige Zuordnungen
  const placed = new Set();
  for (const [k, sid] of Object.entries(plan.assign || {})) if (seatKeys.has(k) && sIds.has(sid) && !placed.has(sid)) { assign[k] = sid; placed.add(sid); }
  return { cls, room, layout, seatList, students, assign, unplaced: students.filter((s) => !placed.has(s.id)) };
}

async function newPlanDlg() {
  const d = D();
  if (!d.classes.length || !d.rooms.length) return toast(_t('Zuerst eine Klasse und einen Raum anlegen.'));
  const layoutOpts = (roomId) => byId(d.rooms, roomId).layouts.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('');
  const r = await modal({
    title: _t('Neuer Sitzplan'),
    body: `<label>${_t('Name')}</label><input type="text" id="nName" value="${_t('Sitzplan {d}', { d: today() })}">
      <label>${_t('Klasse')}</label><select id="nCls">${d.classes.map((c) => `<option value="${c.id}" ${c.id === ui.classId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <div class="paste-grid"><div><label>${_t('Raum')}</label><select id="nRoom">${d.rooms.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div>
      <div><label>${_t('Layout')}</label><select id="nLay">${layoutOpts(d.rooms[0].id)}</select></div></div>`,
    onOpen: (el) => ($('#nRoom', el).onchange = (e) => ($('#nLay', el).innerHTML = layoutOpts(e.target.value))),
    buttons: [{ label: _t('Abbrechen'), value: null }, { label: _t('Erstellen'), primary: true, value: (el) => ({ name: $('#nName', el).value.trim() || 'Sitzplan', classId: $('#nCls', el).value, roomId: $('#nRoom', el).value, layoutId: $('#nLay', el).value }) }],
  });
  if (!r.value) return;
  const p = { id: uid(), ...r.value, assign: {}, created: new Date().toISOString() };
  store.change((d) => d.plans.push(p));
  ui.planId = p.id; ui.pick = null; render();
}

function renderPlans(m) {
  const d = D();
  if (!byId(d.plans, ui.planId)) ui.planId = d.plans[0]?.id || null;
  const plan = byId(d.plans, ui.planId);
  const label = (p) => { const c = planCtx(p); return `${esc(c.cls?.name || '?')} · ${esc(c.room?.name || '?')} / ${esc(c.layout?.name || '?')}`; };
  let detail = `<div class="empty">${_t('Noch kein Sitzplan.')}<br><br><button class="btn primary" id="newPlan2">${_t('+ Sitzplan erstellen')}</button></div>`;
  let ctx = null;
  if (plan) {
    ctx = planCtx(plan);
    const nPlaced = Object.keys(ctx.assign).length;
    detail = `
      <div class="detail-head">
        <input type="text" class="title-input" id="planName" value="${esc(plan.name)}">
        <select id="plCls" title="${_t('Klasse')}">${d.classes.map((c) => `<option value="${c.id}" ${c.id === plan.classId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <select id="plRoom" title="${_t('Raum')}">${d.rooms.map((x) => `<option value="${x.id}" ${x.id === plan.roomId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <select id="plLay" title="${_t('Layout')}">${(ctx.room?.layouts || []).map((l) => `<option value="${l.id}" ${l.id === plan.layoutId ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
        <span class="spacer"></span>
        <button class="btn" id="random">${_t('Zufällig verteilen …')}</button>
        <button class="btn" id="clear">${_t('Leeren')}</button>
        <button class="btn" id="view" title="${_t('Ansicht umschalten')}">${ui.teacherView ? _t('Lehrersicht') : _t('Schülersicht')} ⇅</button>
        <button class="btn primary" id="pdf">${_t('PDF exportieren')}</button>
      </div>
      <div class="plan-body">
        <div class="unplaced" id="unplaced">
          <h4 style="margin:0 0 8px;font-size:12px;color:var(--g)">${_t('NICHT PLATZIERT ({n})', { n: ctx.unplaced.length })}</h4>
          ${ctx.unplaced.map((s) => `<div class="chip ${ui.pick?.sid === s.id ? 'picked' : ''}" data-student="${s.id}" title="${esc(s.name)}">${esc(s.name)}</div>`).join('') || `<p class="muted">${_t('Alle Schüler sind platziert.')}</p>`}
          <p class="muted" style="font-size:11px;margin-top:14px">${_t('Namen auf einen Platz ziehen – oder Name anklicken, dann Platz anklicken. Auf besetzten Platz ziehen = tauschen. Zurück in diese Liste ziehen = entfernen.')}</p>
          <p class="muted" style="font-size:11px">${_t('{a} von {b} Plätzen belegt · {n} Schüler', { a: nPlaced, b: ctx.seatList.length, n: ctx.students.length })}</p>
          <div class="btns" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn small" id="dupPlan">${_t('Duplizieren')}</button><button class="btn small danger" id="delPlan">${_t('Löschen')}</button></div>
        </div>
        <div class="plan-canvas"><svg id="planSvg" xmlns="http://www.w3.org/2000/svg"></svg></div>
      </div>`;
  }
  m.innerHTML = `<div class="view">
    <section class="list-col">
      <div class="col-head"><h2>${_t('Sitzpläne')}</h2><button class="btn primary small" id="newPlan">${_t('+ Neu')}</button></div>
      <ul class="list">${d.plans.map((p) => `<li data-id="${p.id}" class="${p.id === ui.planId ? 'active' : ''}"><b>${esc(p.name)}</b><small>${label(p)}</small></li>`).join('')}</ul>
    </section>
    <section class="detail">${detail}</section></div>`;

  $('#newPlan').onclick = newPlanDlg;
  $('#newPlan2') && ($('#newPlan2').onclick = newPlanDlg);
  $$('.list li', m).forEach((li) => (li.onclick = () => { ui.planId = li.dataset.id; ui.pick = null; render(); }));
  if (!plan) return;

  $('#planName').onchange = (e) => store.change(() => (plan.name = e.target.value.trim() || plan.name));
  $('#plCls').onchange = (e) => store.change(() => { plan.classId = e.target.value; plan.assign = {}; });
  $('#plRoom').onchange = (e) => store.change((d) => { plan.roomId = e.target.value; plan.layoutId = byId(d.rooms, plan.roomId).layouts[0]?.id; });
  $('#plLay').onchange = (e) => store.change(() => (plan.layoutId = e.target.value));
  $('#view').onclick = () => { ui.teacherView = !ui.teacherView; render(); };
  $('#clear').onclick = async () => { if (await confirmDlg(_t('Alle Plätze in diesem Sitzplan leeren?'), _t('Leeren'))) store.change(() => (plan.assign = {})); };
  $('#random').onclick = () => randomDlg(plan);
  $('#pdf').onclick = () => pdfDlg(plan);
  $('#dupPlan').onclick = () => {
    const c = JSON.parse(JSON.stringify(plan)); c.id = uid(); c.name = plan.name + ' (Kopie)';
    store.change((d) => d.plans.splice(d.plans.indexOf(plan) + 1, 0, c)); ui.planId = c.id; render();
  };
  $('#delPlan').onclick = async () => { if (await confirmDlg(_t('Sitzplan „{name}“ löschen?', { name: esc(plan.name) }))) store.change((d) => (d.plans = d.plans.filter((p) => p !== plan))); };

  if (!ctx.layout) { $('#planSvg').outerHTML = `<div class="empty">${_t('Raum/Layout fehlt – bitte oben wählen.')}</div>`; return; }
  drawPlan(plan, ctx);
  bindPlanDrag(plan);
}

function drawPlan(plan, ctx) {
  const svg = $('#planSvg');
  const { room, layout, assign } = ctx;
  const b = layoutBounds(room, layout), pad = 30;
  svg.setAttribute('viewBox', `${b.x0 - pad} ${b.y0 - pad} ${b.x1 - b.x0 + 2 * pad} ${b.y1 - b.y0 + 2 * pad}`);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const T = ([x, y]) => (ui.teacherView ? [2 * cx - x, 2 * cy - y] : [x, y]);
  const names = new Map(ctx.students.map((s) => [s.id, s.name]));
  const out = [`<g transform="${ui.teacherView ? `rotate(180 ${cx} ${cy})` : ''}">`];
  out.push(`<rect x="0" y="0" width="${room.width}" height="${room.height}" fill="none" stroke="#cbd5e1" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`);
  for (const it of layout.items) {
    out.push(`<g transform="${itemTransform(it)}">${shapes(it).filter((s) => !s.text).map((s) => shapeSvg(s)).join('')}`);
    for (const s of seats(it)) {
      const x0 = s.local[0] - s.width / 2, h = it.type === 'chair' ? 36 : fullHeight(it);
      const picked = ui.pick?.seat === s.key;
      out.push(`<rect class="seat ${picked ? 'picked' : ''}" data-seat="${s.key}" x="${x0 + 1}" y="1" width="${s.width - 2}" height="${h - 2}" rx="3"/>`);
    }
    out.push('</g>');
  }
  out.push('</g>');
  // Beschriftungen (immer aufrecht)
  for (const it of layout.items) for (const sh of shapes(it).filter((s) => s.text)) {
    const [x, y] = T(toWorld(it, [sh.x, sh.y]));
    out.push(`<text x="${r1(x)}" y="${r1(y)}" font-size="${sh.size}" text-anchor="middle" dominant-baseline="central" fill="${sh.fill}" pointer-events="none">${esc(sh.text)}</text>`);
  }
  // Einheitliche Schriftgrösse für alle Namen
  const sizes = ctx.seatList.filter((s) => assign[s.key]).map((s) => fitText(names.get(assign[s.key]), s.fitW - 6, 13, 4).size);
  const uni = Math.max(5, Math.min(13, ...sizes));
  for (const s of ctx.seatList) {
    const sid = assign[s.key];
    if (!sid) continue;
    const [x, y] = T(s.label);
    const f = fitText(names.get(sid), s.fitW - 6, uni, uni);
    const lh = f.size * 1.1, y0 = y - ((f.lines.length - 1) * lh) / 2;
    const tw = Math.max(...f.lines.map((l) => textWidth(l, f.size, true))) + 4, th = f.lines.length * lh + 2;
    out.push(`<rect x="${r1(x - tw / 2)}" y="${r1(y - th / 2)}" width="${r1(tw)}" height="${r1(th)}" rx="2" fill="#fff" fill-opacity="0.9" pointer-events="none"/>`);
    out.push(`<text class="name" x="${r1(x)}" y="${r1(y0)}" font-size="${r1(f.size)}" text-anchor="middle" dominant-baseline="central" fill="#0f172a">${f.lines.map((l, i) => `<tspan x="${r1(x)}" dy="${i ? r1(lh) : 0}">${esc(l)}</tspan>`).join('')}</text>`);
  }
  svg.innerHTML = out.join('');
}

function placeStudent(plan, sid, toSeat) {
  store.change(() => {
    const a = { ...planCtx(plan).assign };
    const from = Object.keys(a).find((k) => a[k] === sid);
    const occ = a[toSeat];
    if (from) delete a[from];
    a[toSeat] = sid;
    if (occ && occ !== sid && from) a[from] = occ;
    plan.assign = a;
  });
}
function unplaceStudent(plan, sid) {
  store.change(() => { const a = { ...planCtx(plan).assign }; for (const k of Object.keys(a)) if (a[k] === sid) delete a[k]; plan.assign = a; });
}

function bindPlanDrag(plan) {
  const startDrag = (e, sid, fromSeat) => {
    e.preventDefault();
    const st = [e.clientX, e.clientY];
    const name = byId(planCtx(plan).students, sid)?.name || '';
    let ghost = null, over = null;
    const target = (ev) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      return el && (el.closest('[data-seat]') || el.closest('#unplaced'));
    };
    const move = (ev) => {
      if (!ghost && Math.hypot(ev.clientX - st[0], ev.clientY - st[1]) > 5) { ghost = document.createElement('div'); ghost.className = 'ghost'; ghost.textContent = name; document.body.appendChild(ghost); }
      if (!ghost) return;
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      const t = target(ev);
      if (t !== over) { over?.classList.remove('drop'); over = t; over?.classList.add('drop'); }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      over?.classList.remove('drop');
      if (!ghost) { // Klick: auswählen
        if (ui.pick && ui.pick.sid !== sid && fromSeat) { const p = ui.pick; ui.pick = null; return placeStudent(plan, p.sid, fromSeat); }
        ui.pick = ui.pick?.sid === sid ? null : { sid, seat: fromSeat };
        return render();
      }
      ghost.remove(); ui.pick = null;
      const t = target(ev);
      if (!t) return render();
      if (t.dataset.seat) placeStudent(plan, sid, t.dataset.seat);
      else if (fromSeat) unplaceStudent(plan, sid);
      else render();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  $$('[data-student]').forEach((c) => (c.onpointerdown = (e) => startDrag(e, c.dataset.student, null)));
  $('#planSvg').onpointerdown = (e) => {
    const seat = e.target.closest('[data-seat]');
    if (!seat) { if (ui.pick) { ui.pick = null; render(); } return; }
    const sid = planCtx(plan).assign[seat.dataset.seat];
    if (sid) return startDrag(e, sid, seat.dataset.seat);
    if (ui.pick) { const p = ui.pick; ui.pick = null; placeStudent(plan, p.sid, seat.dataset.seat); }
  };
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

async function randomDlg(plan) {
  const ctx = planCtx(plan);
  const nS = ctx.students.length, nP = ctx.seatList.length;
  const r = await modal({
    title: _t('Zufällig verteilen'),
    body: `<p>${_t('{s} Schüler · {p} Plätze', { s: nS, p: nP })}${nS > nP ? ` <b style="color:var(--warn)">${_t('– {n} Schüler haben keinen Platz!', { n: nS - nP })}</b>` : ''}</p>
      <label class="cb"><input type="radio" name="rm" value="all" checked> ${_t('Alle Schüler neu verteilen')}</label>
      <label class="cb"><input type="radio" name="rm" value="rest"> ${_t('Nur nicht platzierte Schüler auf freie Plätze')}</label>
      <label class="cb"><input type="checkbox" id="rSpread" checked> ${_t('Bei freien Plätzen: Lücken gleichmässig verteilen')}</label>`,
    buttons: [{ label: _t('Abbrechen'), value: null }, { label: _t('Verteilen'), primary: true, value: (el) => ({ mode: $('input[name=rm]:checked', el).value, spread: $('#rSpread', el).checked }) }],
  });
  if (!r.value) return;
  store.change(() => {
    const a = r.value.mode === 'all' ? {} : { ...ctx.assign };
    const used = new Set(Object.keys(a));
    const placed = new Set(Object.values(a));
    const studs = shuffle(ctx.students.filter((s) => !placed.has(s.id)));
    let free = ctx.seatList.filter((s) => !used.has(s.key));
    if (r.value.spread && studs.length < free.length) {
      // Plätze in Leserichtung sortieren und gleichmässig auswählen
      const nums = numberSeats(ctx.layout);
      free.sort((x, y) => nums.get(x.key) - nums.get(y.key));
      const step = free.length / studs.length, offs = Math.random() * step;
      free = Array.from({ length: studs.length }, (_, i) => free[Math.min(free.length - 1, Math.floor(offs + i * step))]);
    }
    free = shuffle(free);
    studs.forEach((s, i) => { if (free[i]) a[free[i].key] = s.id; });
    plan.assign = a;
  });
  toast(_t('Zufällig verteilt – rückgängig mit Strg+Z'));
}

async function pdfDlg(plan) {
  const ctx = planCtx(plan);
  const sub = `${ctx.cls?.name || ''} · ${ctx.room?.name || ''} · ${ctx.layout?.name || ''} · ${today()}`;
  const r = await modal({
    title: _t('PDF exportieren'),
    body: `<label>${_t('Titel')}</label><input type="text" id="xT" value="${esc(plan.name)}">
      <label>${_t('Untertitel')}</label><input type="text" id="xS" value="${esc(sub)}">
      <div class="paste-grid"><div><label>${_t('Papier')}</label><select id="xP"><option value="a4l">${_t('A4 quer')}</option><option value="a4p">${_t('A4 hoch')}</option><option value="a3l">${_t('A3 quer')}</option></select></div>
      <div><label>${_t('Ansicht')}</label><select id="xV"><option value="s">${_t('Schülersicht (Tafel oben)')}</option><option value="t" ${ui.teacherView ? 'selected' : ''}>${_t('Lehrersicht (Tafel unten)')}</option></select></div></div>
      <label class="cb"><input type="checkbox" id="xN"> ${_t('Platznummern anzeigen')}</label>
      <label class="cb"><input type="checkbox" id="xL"> ${_t('Zusätzliche Seite: Namensliste mit Platznummern')}</label>`,
    buttons: [{ label: _t('Abbrechen'), value: null }, { label: _t('PDF speichern'), primary: true, value: (el) => ({ title: $('#xT', el).value, subtitle: $('#xS', el).value, paper: $('#xP', el).value, teacherView: $('#xV', el).value === 't', numbers: $('#xN', el).checked, list: $('#xL', el).checked }) }],
  });
  if (!r.value) return;
  const names = new Map();
  const sn = new Map(ctx.students.map((s) => [s.id, s.name]));
  for (const [k, sid] of Object.entries(ctx.assign)) names.set(k, sn.get(sid));
  try {
    const bytes = planPdf({ ...r.value, room: ctx.room, layout: ctx.layout, names });
    const ok = await saveBytes(safeName(r.value.title) + '.pdf', bytes, 'PDF', 'pdf');
    if (ok) toast(_t('PDF gespeichert'));
  } catch (e) { console.error(e); toast(_t('Fehler beim Export: ') + e); }
}

// ======================= Einstellungen =======================
async function renderSettings(m) {
  const d = D();
  m.innerHTML = `<div class="scroll"><div class="settings">
    <h2 style="margin-bottom:14px">${_t('Einstellungen')}</h2>
    <section><h3>${_t('Daten')}</h3>
      <p class="muted">${_t('Alle Daten werden nur lokal auf diesem Computer gespeichert')}${isApp ? ':' : _t(' (Browser-Speicher).')}${isApp ? ' <br><code id="loc"></code>' : ''}</p>
      <p>${_t('{c} Klassen · {s} Schüler · {r} Räume · {p} Sitzpläne', { c: d.classes.length, s: d.classes.reduce((n, c) => n + c.students.length, 0), r: d.rooms.length, p: d.plans.length })}</p>
      <div class="row"><button class="btn" id="exp">${_t('Daten sichern (Datei exportieren) …')}</button><button class="btn" id="imp">${_t('Daten laden (Datei importieren) …')}</button></div>
      <p class="muted" style="font-size:12px">${_t('Für einen zweiten Computer: hier exportieren, Datei übertragen (USB-Stick, Mail, …) und dort importieren. Beim Import werden die aktuellen Daten ersetzt.')}</p>
    </section>
    <section><h3>Sprache / Language</h3>
      <select id="sLang"><option value="de" ${getLang() === 'de' ? 'selected' : ''}>Deutsch</option><option value="en" ${getLang() === 'en' ? 'selected' : ''}>English</option></select>
    </section>
    <section><h3>${_t('Raster im Raum-Editor')}</h3>
      <div class="row"><select id="sGrid">${[10, 15, 20, 30, 40, 60].map((g) => `<option value="${g}" ${g === grid() ? 'selected' : ''}>${g} cm${g === 30 ? _t(' (½ Tisch)') : ''}</option>`).join('')}</select>
      <label class="row" style="gap:6px"><input type="checkbox" id="sSnap" ${d.settings.snap ? 'checked' : ''}> ${_t('Einrasten')}</label></div>
      <p class="muted" style="font-size:12px">${_t('Masse: 1er-Tisch 60 × 40 cm, 2er-Tisch 120 × 40 cm.')}</p>
    </section>
    <section><h3>${_t('Über')}</h3><p>${_t('Sitzplan 0.1.0 – offline, ohne Konto, ohne Internetverbindung.')}</p></section>
  </div></div>`;
  if (isApp) invoke('data_location').then((p) => ($('#loc') && ($('#loc').textContent = p))).catch(() => {});
  $('#sLang').onchange = (e) => { setLang(e.target.value); applyStatic(); render(); };
  $('#sGrid').onchange = (e) => store.change((d) => (d.settings.grid = +e.target.value));
  $('#sSnap').onchange = (e) => store.change((d) => (d.settings.snap = e.target.checked));
  $('#exp').onclick = async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(D(), null, 1));
    const ok = await saveBytes(`Sitzplan-Daten-${new Date().toISOString().slice(0, 10)}.json`, bytes, _t('Sitzplan-Daten'), 'json');
    if (ok) toast(_t('Daten exportiert'));
  };
  $('#imp').onclick = async () => {
    const txt = await openText(_t('Sitzplan-Daten'), ['json']);
    if (txt == null) return;
    let data;
    try { data = JSON.parse(txt); if (!Array.isArray(data.classes) || !Array.isArray(data.rooms)) throw 0; } catch { return toast(_t('Keine gültige Sitzplan-Datei.')); }
    if (!(await confirmDlg(_t('Aktuelle Daten durch die Datei ersetzen? ({c} Klassen, {r} Räume, {p} Sitzpläne)', { c: data.classes.length, r: data.rooms.length, p: (data.plans || []).length }), _t('Ersetzen')))) return;
    store.replaceAll(data); toast(_t('Daten importiert (rückgängig mit Strg+Z)'));
  };
}

// ======================= Start =======================
document.addEventListener('keydown', (e) => {
  if (isTyping(e) || $('.backdrop')) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey ? store.redo() : store.undo()) toast(e.shiftKey ? _t('Wiederholt') : _t('Rückgängig')); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); store.redo() && toast(_t('Wiederholt')); return; }
  if (ui.view === 'rooms') editorKey(e);
  if (ui.view === 'plans' && e.key === 'Escape' && ui.pick) { ui.pick = null; render(); }
});
document.addEventListener('savestatus', () => {
  const el = $('#saveState');
  el.textContent = store.status === 'gespeichert' ? _t('Daten lokal gespeichert') : _t(store.status);
  el.classList.toggle('err', store.status.startsWith('Fehler'));
});
$$('#nav button').forEach((b) => (b.onclick = () => { ui.view = b.dataset.view; ui.sel.clear(); ui.pick = null; render(); }));
window.addEventListener('resize', () => { if (ui.view === 'plans') render(); });
document.addEventListener('contextmenu', (e) => { if (!isTyping(e)) e.preventDefault(); });

function applyStatic() {
  $$('[data-i18n]').forEach((el) => (el.textContent = _t(el.dataset.i18n)));
  document.title = _t('Sitzplan');
  document.dispatchEvent(new CustomEvent('savestatus'));
}
applyStatic();
store.onChange(render);
await store.load();
render();
