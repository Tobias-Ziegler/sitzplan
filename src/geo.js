import { _t } from './i18n.js';

// Geometrie & Formen der Raum-Elemente (Einheit: cm). Wird von Editor, Sitzplan und PDF genutzt.

export const ITEM_DEFS = {
  desk1:   { label: '1er-Tisch',  w: 60,  h: 40, seats: [30],     chairs: true },
  desk2:   { label: '2er-Tisch',  w: 120, h: 40, seats: [30, 90], chairs: true },
  chair:   { label: 'Stuhl',      w: 40,  h: 36, seats: [20] },
  wall:    { label: 'Trennwand',  w: 100, h: 6,  resizable: true },
  teacher: { label: 'Lehrerpult', w: 120, h: 60, resizable: true },
  board:   { label: 'Tafel',      w: 240, h: 10, resizable: true },
  door:    { label: 'Tür',        w: 90,  h: 90 },
};

export const CHAIR = { w: 34, h: 26, gap: 5, back: 6 };

const PALETTES = {
  screen: {
    desk: ['#fef3c7', '#a16207'], chair: ['#e2e8f0', '#64748b'], chairBack: '#94a3b8',
    wall: ['#ea580c', '#c2410c'], teacher: ['#e2e8f0', '#64748b'], board: ['#334155', '#334155'],
    door: '#64748b', text: '#475569',
  },
  print: {
    desk: ['#ffffff', '#000000'], chair: ['#ececec', '#7a7a7a'], chairBack: '#9a9a9a',
    wall: ['#444444', '#222222'], teacher: ['#eeeeee', '#555555'], board: ['#333333', '#333333'],
    door: '#777777', text: '#555555',
  },
};

export const def = (item) => ITEM_DEFS[item.type];
export const hasChairs = (item) => !!def(item).chairs && item.chairs !== false;

/** Gesamthöhe inkl. Stühle (lokal). */
export function fullHeight(item) {
  return item.h + (hasChairs(item) ? CHAIR.gap + CHAIR.h + CHAIR.back : 0);
}

/** Lokale Formen eines Elements: [{pts, fill, stroke, sw} | {text, x, y, size}] */
export function shapes(item, paletteName = 'screen') {
  const P = PALETTES[paletteName];
  const { w, h } = item;
  const rect = (x, y, rw, rh) => [[x, y], [x + rw, y], [x + rw, y + rh], [x, y + rh]];
  const out = [];
  switch (item.type) {
    case 'desk1':
    case 'desk2': {
      if (hasChairs(item)) {
        for (const sx of def(item).seats) {
          const cx = (sx / def(item).w) * w;
          out.push({ pts: rect(cx - CHAIR.w / 2, h + CHAIR.gap, CHAIR.w, CHAIR.h), fill: P.chair[0], stroke: P.chair[1], sw: 0.8 });
          out.push({ pts: rect(cx - CHAIR.w / 2, h + CHAIR.gap + CHAIR.h, CHAIR.w, CHAIR.back), fill: P.chairBack, stroke: P.chair[1], sw: 0.8 });
        }
      }
      out.push({ pts: rect(0, 0, w, h), fill: P.desk[0], stroke: P.desk[1], sw: 1.2 });
      if (item.type === 'desk2') out.push({ pts: [[w / 2, 3], [w / 2, h - 3]], stroke: P.desk[1], sw: 0.5, dash: true, open: true });
      break;
    }
    case 'chair':
      out.push({ pts: rect(3, 0, 34, 28), fill: P.chair[0], stroke: P.chair[1], sw: 0.8 });
      out.push({ pts: rect(3, 28, 34, 8), fill: P.chairBack, stroke: P.chair[1], sw: 0.8 });
      break;
    case 'wall':
      out.push({ pts: rect(0, 0, w, h), fill: P.wall[0], stroke: P.wall[1], sw: 0.5 });
      break;
    case 'teacher':
      out.push({ pts: rect(0, 0, w, h), fill: P.teacher[0], stroke: P.teacher[1], sw: 1 });
      out.push({ text: _t('Lehrerpult'), x: w / 2, y: h / 2, size: Math.min(14, w / 7), fill: P.text });
      break;
    case 'board':
      out.push({ pts: rect(0, 0, w, h), fill: P.board[0], stroke: P.board[1], sw: 1 });
      out.push({ text: _t('Tafel'), x: w / 2, y: h + 14, size: 12, fill: P.text });
      break;
    case 'door': {
      const arc = [[0, 0]];
      for (let a = 0; a <= 90; a += 6) {
        const r = (a * Math.PI) / 180;
        arc.push([w * Math.cos(r), w * Math.sin(r)]);
      }
      out.push({ pts: arc, stroke: P.door, sw: 1, fill: 'none', dash: true });
      out.push({ pts: [[0, 0], [0, w]], stroke: P.door, sw: 2.5, open: true });
      out.push({ pts: [[0, 0], [w, 0]], stroke: P.door, sw: 4, open: true });
      break;
    }
  }
  return out;
}

export function center(item) {
  return [item.x + item.w / 2, item.y + item.h / 2];
}

/** Lokaler Punkt -> Weltkoordinaten (Drehung um die Tischmitte, ohne Stühle). */
export function toWorld(item, [lx, ly]) {
  const [cx, cy] = center(item);
  const a = ((item.rot || 0) * Math.PI) / 180;
  const dx = lx - item.w / 2, dy = ly - item.h / 2;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}

/** Sitzplätze eines Elements mit Schlüssel und Weltposition. */
export function seats(item) {
  const d = def(item);
  if (!d.seats) return [];
  return d.seats.map((sx, i) => {
    const lx = (sx / d.w) * item.w;
    const ly = item.type === 'chair' ? 14 : item.h / 2;
    const width = d.seats.length > 1 ? item.w / d.seats.length : item.w;
    // sichtbare horizontale Breite (Namen stehen immer aufrecht)
    const a = ((item.rot || 0) * Math.PI) / 180;
    // Quer gedrehte Tische: Name über Tisch + Stuhl (mehr Platz für aufrechten Text)
    const side = Math.abs(Math.sin(a)) > 0.7;
    const fh = item.type === 'chair' ? item.h : fullHeight(item);
    const fitW = side ? fh : Math.min(width, Math.abs(Math.cos(a)) * width + Math.abs(Math.sin(a)) * item.h);
    const label = side ? toWorld(item, [lx, fh / 2]) : toWorld(item, [lx, ly]);
    return { key: `${item.id}:${i}`, item, idx: i, local: [lx, ly], world: toWorld(item, [lx, ly]), label, width, fitW };
  });
}

export function allSeats(layout) {
  return layout.items.flatMap(seats);
}

/** Achsparallele Hülle in Weltkoordinaten. */
export function bbox(item) {
  const fh = fullHeight(item);
  const corners = [[0, 0], [item.w, 0], [item.w, fh], [0, fh]].map((p) => toWorld(item, p));
  const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

export function layoutBounds(room, layout) {
  let b = { x0: 0, y0: 0, x1: room.width, y1: room.height };
  for (const it of layout.items) {
    const ib = bbox(it);
    b = { x0: Math.min(b.x0, ib.x0), y0: Math.min(b.y0, ib.y0), x1: Math.max(b.x1, ib.x1), y1: Math.max(b.y1, ib.y1) };
  }
  return b;
}

/** Nummeriert Plätze in Leserichtung (aus Sicht der Schüler, Tafel oben). */
export function numberSeats(layout, rowTol = 30) {
  const list = allSeats(layout).slice().sort((a, b) => {
    const ra = Math.round(a.world[1] / rowTol), rb = Math.round(b.world[1] / rowTol);
    return ra - rb || a.world[0] - b.world[0];
  });
  const map = new Map();
  list.forEach((s, i) => map.set(s.key, i + 1));
  return map;
}

// ---- Textbreiten (Helvetica / Helvetica-Bold, 1/1000 em) ----
const HV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

export function textWidth(str, size, bold = false) {
  const T = bold ? HB : HV;
  let w = 0;
  for (const ch of str) {
    let c = ch.codePointAt(0);
    if (c < 32 || c > 126) {
      const base = ch.normalize('NFD')[0].codePointAt(0);
      c = base >= 32 && base <= 126 ? base : 110; // 'n' als Durchschnitt
    }
    w += T[c - 32];
  }
  return (w / 1000) * size;
}

/** Name in Breite einpassen: max. 2 Zeilen, Schrift verkleinern. */
export function fitText(str, maxW, maxSize, minSize, bold = true) {
  str = (str || '').trim();
  const one = Math.min(maxSize, (maxSize * maxW) / Math.max(1, textWidth(str, maxSize, bold)));
  if (one >= maxSize * 0.8 || !str.includes(' ')) return { lines: [str], size: Math.max(minSize, one) };
  // An der Leerstelle teilen, die die längere Zeile minimiert
  const words = str.split(/\s+/);
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const wmax = Math.max(...l.map((s) => textWidth(s, maxSize, bold)));
    if (!best || wmax < best.wmax) best = { l, wmax };
  }
  const two = Math.min(maxSize * 0.9, (maxSize * maxW) / best.wmax);
  return two > one * 1.15 ? { lines: best.l, size: Math.max(minSize, two) } : { lines: [str], size: Math.max(minSize, one) };
}
