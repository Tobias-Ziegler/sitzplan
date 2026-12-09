// Datenhaltung: lokale JSON-Datei (über Tauri) bzw. localStorage im Browser, mit Rückgängig/Wiederholen.
import { ITEM_DEFS } from './geo.js';
import { _t } from './i18n.js';

const tauri = window.__TAURI__;
export const isApp = !!(tauri && tauri.core);
export const invoke = (cmd, args) => tauri.core.invoke(cmd, args);

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 12);

export function newItem(type, x, y, extra = {}) {
  const d = ITEM_DEFS[type];
  const it = { id: uid(), type, x, y, w: d.w, h: d.h, rot: 0, ...extra };
  if (d.chairs) it.chairs = extra.chairs ?? true;
  return it;
}

function emptyData() {
  return { version: 1, settings: { grid: 30, snap: true }, classes: [], rooms: [], plans: [] };
}

const listeners = new Set();
let undoStack = [], redoStack = [], saveTimer = null;

export const store = {
  data: emptyData(),
  status: 'gespeichert',
  onChange(fn) { listeners.add(fn); },
  emit() { listeners.forEach((fn) => fn()); },

  async load() {
    let raw = null;
    try { raw = isApp ? await invoke('load_data') : localStorage.getItem('sitzplan'); } catch (e) { console.error(e); }
    if (raw) {
      try { this.data = migrate(JSON.parse(raw)); return; } catch (e) { console.error('Datei defekt', e); }
    }
    this.data = seed();
    this.save();
  },

  /** Vor einer Änderung aufrufen (für Rückgängig). */
  checkpoint() {
    undoStack.push(JSON.stringify(this.data));
    if (undoStack.length > 200) undoStack.shift();
    redoStack = [];
  },
  /** Letzten Checkpoint verwerfen, falls sich nichts geändert hat. */
  dropCheckpointIfUnchanged() {
    if (undoStack.length && undoStack[undoStack.length - 1] === JSON.stringify(this.data)) undoStack.pop();
  },
  /** Änderung mit Checkpoint ausführen. */
  change(fn) { this.checkpoint(); fn(this.data); this.commit(); },
  commit() { this.scheduleSave(); this.emit(); },
  undo() {
    if (!undoStack.length) return false;
    redoStack.push(JSON.stringify(this.data));
    this.data = JSON.parse(undoStack.pop());
    this.commit(); return true;
  },
  redo() {
    if (!redoStack.length) return false;
    undoStack.push(JSON.stringify(this.data));
    this.data = JSON.parse(redoStack.pop());
    this.commit(); return true;
  },
  replaceAll(data) { this.checkpoint(); this.data = migrate(data); this.commit(); },

  scheduleSave() {
    this.status = 'speichert …';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => this.save(), 400);
  },
  async save() {
    const json = JSON.stringify(this.data);
    try {
      if (isApp) await invoke('save_data', { json });
      else localStorage.setItem('sitzplan', json);
      this.status = 'gespeichert';
    } catch (e) {
      console.error(e);
      this.status = 'Fehler beim Speichern!';
    }
    document.dispatchEvent(new CustomEvent('savestatus'));
  },
};

export function migrate(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.classes) || !Array.isArray(d.rooms)) throw new Error('Keine gültige Sitzplan-Datei');
  const e = emptyData();
  d.settings = { ...e.settings, ...(d.settings || {}) };
  d.plans = d.plans || [];
  d.version = 1;
  return d;
}

// ---------- Vorlagen ----------
export function rowsTemplate(room, { type = 'desk2', rows = 3, cols = 4, grid = 30 } = {}) {
  const d = ITEM_DEFS[type];
  const snap = (v) => Math.round(v / grid) * grid;
  const items = [];
  items.push(newItem('board', snap(room.width / 2 - 120), 0));
  items.push(newItem('teacher', snap(room.width - 180), 60));
  const gapX = type === 'desk2' ? 90 : 60;
  const stepY = 150;
  const totalW = cols * d.w + (cols - 1) * gapX;
  const x0 = snap((room.width - totalW) / 2);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) items.push(newItem(type, x0 + c * (d.w + gapX), 180 + r * stepY));
  return items;
}

/** Standard-Unterricht: je ein 2er-Tisch (= zwei Tische zusammen), dazwischen ein Gang. */
export function lessonTemplate(room, { rows = 3, cols = 4, grid = 30 } = {}) {
  return rowsTemplate(room, { type: 'desk2', rows, cols, grid });
}

/**
 * Standard-Prüfung: Paare aus zwei Einzeltischen, Schüler sitzen sich gegenüber (Blick links/rechts),
 * dazwischen eine Trennwand. 4 Paare pro Reihe, jede zweite Reihe um ein halbes Paar versetzt.
 */
export function examTemplate(room, { rows = 3, pairs = 4, grid = 30 } = {}) {
  const snap = (v) => Math.round(v / grid) * grid;
  const items = [];
  items.push(newItem('board', snap(room.width / 2 - 120), 0));
  items.push(newItem('teacher', snap(room.width - 180), 60));
  const d = ITEM_DEFS.desk1; // 60 x 40, gedreht: 40 breit, 60 tief
  const wallGap = 10; // Platz für die Trennwand zwischen den Tischen
  const chairDepth = 37; // Stuhl inkl. Abstand
  const pairW = 2 * (d.h + chairDepth) + wallGap; // ~164 cm inkl. Stühle
  const pitch = Math.min(240, (room.width - 60 - pairW) / (pairs - 0.5));
  const totalW = (pairs - 0.5) * pitch + pairW;
  const x0 = (room.width - totalW) / 2 + pairW / 2; // Mitte des ersten Paars
  const rowStep = 160;
  for (let r = 0; r < rows; r++) {
    const cy = 210 + r * rowStep;
    const shift = r % 2 ? pitch / 2 : 0;
    for (let p = 0; p < pairs; p++) {
      const cx = x0 + shift + p * pitch;
      const lx = cx - wallGap / 2 - d.h / 2, rx = cx + wallGap / 2 + d.h / 2;
      // rot 90: Stuhl links, Blick nach rechts; rot 270: Stuhl rechts, Blick nach links
      items.push(newItem('desk1', lx - d.w / 2, cy - d.h / 2, { rot: 90 }));
      items.push(newItem('desk1', rx - d.w / 2, cy - d.h / 2, { rot: 270 }));
      const L = d.w + 20;
      items.push(newItem('wall', cx - L / 2, cy - 3, { w: L, rot: 90 }));
    }
  }
  return items;
}

/** Trennwände zwischen benachbarten Tischen einer Reihe (nur ungedrehte Tische). */
export function autoWalls(items) {
  const desks = items.filter((i) => (i.type === 'desk1' || i.type === 'desk2') && ((i.rot || 0) % 180 === 0));
  const walls = items.filter((i) => i.type === 'wall');
  const out = [];
  for (const a of desks) {
    // nächster Tisch rechts in derselben Reihe
    let best = null;
    for (const b of desks) {
      if (b === a || Math.abs(b.y + b.h / 2 - (a.y + a.h / 2)) > 15) continue;
      const gap = b.x - (a.x + a.w);
      if (gap >= 0 && gap <= 180 && (!best || gap < best.gap)) best = { b, gap };
    }
    if (!best) continue;
    const cx = a.x + a.w + best.gap / 2, cy = a.y + a.h / 2 + 10;
    const L = a.h + 50;
    const exists = walls.concat(out).some((w) => Math.abs(w.x + w.w / 2 - cx) < 15 && Math.abs(w.y + w.h / 2 - cy) < 30);
    if (!exists) out.push(newItem('wall', cx - L / 2, cy - 3, { w: L, rot: 90 }));
  }
  return out;
}

function seed() {
  const d = emptyData();
  const room = { id: uid(), name: _t('Zimmer 1 (Beispiel)'), width: 1000, height: 750, layouts: [] };
  room.layouts.push({ id: uid(), name: _t('Unterricht'), items: lessonTemplate(room) });
  room.layouts.push({ id: uid(), name: _t('Prüfung'), items: examTemplate(room) });
  d.rooms.push(room);
  const names = ['Anna Meier', 'Ben Schmid', 'Chiara Rossi', 'David Keller', 'Elias Brunner', 'Fatima Hoxha', 'Gian Frei', 'Hanna Weber', 'Ivo Lang', 'Jana Peter', 'Kai Thaler', 'Lea Vogel', 'Mia Zürcher', 'Noah Arnold'];
  const cls = { id: uid(), name: _t('Beispielklasse'), students: names.map((name) => ({ id: uid(), name })) };
  d.classes.push(cls);
  d.plans.push({ id: uid(), name: _t('Beispiel-Sitzplan'), classId: cls.id, roomId: room.id, layoutId: room.layouts[0].id, assign: {}, created: new Date().toISOString() });
  return d;
}
