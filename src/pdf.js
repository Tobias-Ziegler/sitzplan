// Minimaler Vektor-PDF-Generator (PDF 1.4, Helvetica, WinAnsi) – ohne externe Bibliotheken.
import { _t } from './i18n.js';
import { shapes, toWorld, allSeats, layoutBounds, numberSeats, fitText, textWidth } from './geo.js';

const CP1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };

function winAnsiHex(str) {
  let hex = '';
  for (const ch of str) {
    let c = ch.codePointAt(0);
    if (c > 0xff || (c >= 0x80 && c < 0xa0)) {
      if (CP1252[c]) c = CP1252[c];
      else {
        const base = ch.normalize('NFD')[0].codePointAt(0);
        c = base < 0x100 ? base : 0x3f;
      }
    }
    if (c < 0x20) c = 0x20;
    hex += c.toString(16).padStart(2, '0');
  }
  return `<${hex}>`;
}

function utf16Hex(str) {
  let hex = 'FEFF';
  for (let i = 0; i < str.length; i++) hex += str.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex}>`;
}

const n = (v) => (Math.round(v * 100) / 100).toString();
function rgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => n(c / 255)).join(' ');
}

export class PdfDoc {
  constructor() { this.pages = []; }
  addPage(w, h) { this.page = { w, h, ops: [] }; this.pages.push(this.page); return this.page; }
  op(s) { this.page.ops.push(s); }
  y(v) { return this.page.h - v; }
  /** Polygon/Linienzug in Seitenkoordinaten (Ursprung oben links). */
  path(pts, { fill = null, stroke = null, sw = 1, closed = true, dash = false } = {}) {
    if (pts.length < 2) return;
    const o = ['q'];
    if (dash) o.push(`[${n(sw * 3)} ${n(sw * 2)}] 0 d`);
    o.push(`${n(sw)} w`);
    if (fill && fill !== 'none') o.push(`${rgb(fill)} rg`);
    if (stroke) o.push(`${rgb(stroke)} RG`);
    o.push(`${n(pts[0][0])} ${n(this.y(pts[0][1]))} m`);
    for (const p of pts.slice(1)) o.push(`${n(p[0])} ${n(this.y(p[1]))} l`);
    const f = fill && fill !== 'none', s = !!stroke;
    o.push(closed ? (f && s ? 'b' : f ? 'f' : 'h S') : 'S');
    o.push('Q');
    this.op(o.join(' '));
  }
  text(str, x, y, size, { bold = false, align = 'left', color = '#000000' } = {}) {
    const w = textWidth(str, size, bold);
    const dx = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
    this.op(`BT /${bold ? 'F2' : 'F1'} ${n(size)} Tf ${rgb(color)} rg ${n(x + dx)} ${n(this.y(y))} Td ${winAnsiHex(str)} Tj ET`);
  }
  build(title) {
    const objs = [];
    const add = (s) => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(null); // Pages, später
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const info = add(`<< /Title ${utf16Hex(title || 'Sitzplan')} /Producer (Sitzplan) /Creator (Sitzplan) >>`);
    const kids = [];
    for (const p of this.pages) {
      const content = p.ops.join('\n');
      const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(p.w)} ${n(p.h)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`));
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (const o of offs) out += `${String(o).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    // Alle Zeichen sind < 256 -> 1 Byte pro Zeichen
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}

const PAPER = { a4l: [842, 595], a4p: [595, 842], a3l: [1191, 842] };

/**
 * Sitzplan als PDF.
 * opts: { title, subtitle, room, layout, names: Map(seatKey -> Name), teacherView, numbers, paper, list }
 */
export function planPdf(opts) {
  const { room, layout, names, teacherView } = opts;
  const doc = new PdfDoc();
  const [PW, PH] = PAPER[opts.paper] || PAPER.a4l;
  doc.addPage(PW, PH);
  const M = 36;
  doc.text(opts.title || _t('Sitzplan'), M, M + 16, 18, { bold: true });
  if (opts.subtitle) doc.text(opts.subtitle, M, M + 34, 10, { color: '#555555' });
  doc.text(_t('Erstellt mit Sitzplan'), M, PH - 20, 7, { color: '#888888' });

  // Zeichenfläche
  const top = M + 52, area = { x: M, y: top, w: PW - 2 * M, h: PH - top - M - 6 };
  const b = layoutBounds(room, layout);
  const pad = 10;
  const bw = b.x1 - b.x0 + 2 * pad, bh = b.y1 - b.y0 + 2 * pad;
  const s = Math.min(area.w / bw, area.h / bh);
  const ox = area.x + (area.w - bw * s) / 2, oy = area.y + (area.h - bh * s) / 2;
  // Welt -> Seite (Lehrersicht: 180° gedreht)
  const T = ([x, y]) => {
    if (teacherView) { x = b.x1 + b.x0 - x; y = b.y1 + b.y0 - y; }
    return [ox + (x - b.x0 + pad) * s, oy + (y - b.y0 + pad) * s];
  };

  // Raumumriss
  doc.path([[0, 0], [room.width, 0], [room.width, room.height], [0, room.height]].map(T), { stroke: '#bbbbbb', sw: 0.8 });

  for (const it of layout.items) {
    for (const sh of shapes(it, 'print')) {
      if (sh.text) {
        const [x, y] = T(toWorld(it, [sh.x, sh.y]));
        doc.text(sh.text, x, y + (sh.size * s) / 3, Math.max(5, sh.size * s), { align: 'center', color: '#555555' });
      } else {
        doc.path(sh.pts.map((p) => T(toWorld(it, p))), { fill: sh.fill, stroke: sh.stroke, sw: Math.max(0.4, sh.sw * Math.min(1, s * 1.5)), closed: !sh.open, dash: sh.dash });
      }
    }
  }

  const nums = numberSeats(layout);
  // Einheitliche Schriftgrösse: kleinste passende Grösse aller Namen (mind. 5 pt)
  const fitOf = (seat, name) => fitText(name, (seat.fitW - 6) * s, 12, 4, true);
  const sizes = allSeats(layout).filter((st) => names.get(st.key)).map((st) => fitOf(st, names.get(st.key)).size);
  const uni = Math.max(5, Math.min(12, ...sizes));
  for (const seat of allSeats(layout)) {
    const [x, y] = T(seat.label);
    const name = names.get(seat.key);
    if (opts.numbers) {
      const [nx, ny] = T(toWorld(seat.item, [seat.local[0] - seat.width / 2 + 4, 9]));
      doc.text(String(nums.get(seat.key)), nx, ny, Math.max(4, 6 * s * 1.4), { color: '#888888', align: teacherView ? 'right' : 'left' });
    }
    if (!name) continue;
    const f = fitText(name, (seat.fitW - 6) * s, uni, uni, true);
    const lh = f.size * 1.1;
    const y0 = y - ((f.lines.length - 1) * lh) / 2 + f.size * 0.35;
    // weisses Namensschild hinter dem Text (überdeckt Tisch-/Stuhlkanten)
    const tw = Math.max(...f.lines.map((l) => textWidth(l, f.size, true))) + 3, th = f.lines.length * lh + 1.5;
    const bx = x - tw / 2, by = y - th / 2;
    doc.path([[bx, by], [bx + tw, by], [bx + tw, by + th], [bx, by + th]], { fill: '#ffffff', stroke: null });
    f.lines.forEach((l, i) => doc.text(l, x, y0 + i * lh, f.size, { bold: true, align: 'center' }));
  }
  doc.text(teacherView ? _t('Ansicht: Lehrersicht (Tafel unten)') : _t('Ansicht: Schülersicht (Tafel oben)'), PW - M, PH - 20, 7, { color: '#888888', align: 'right' });

  if (opts.list) {
    const rows = [...names.entries()].map(([k, nm]) => [nm, nums.get(k)]).filter((r) => r[1]).sort((a, b) => a[0].localeCompare(b[0], 'de'));
    const [LW, LH] = PAPER.a4p;
    const perCol = 40;
    for (let p = 0; p * perCol * 2 < Math.max(rows.length, 1); p++) {
      doc.addPage(LW, LH);
      doc.text((opts.title || _t('Sitzplan')) + _t(' – Namensliste'), M, M + 16, 14, { bold: true });
      const chunk = rows.slice(p * perCol * 2, (p + 1) * perCol * 2);
      chunk.forEach(([nm, nr], i) => {
        const col = Math.floor(i / perCol), row = i % perCol;
        const x = M + col * 260, y = M + 44 + row * 18;
        doc.text(String(nr), x + 22, y, 10, { align: 'right', color: '#555555' });
        doc.text(nm, x + 32, y, 10);
        doc.path([[x, y + 5], [x + 240, y + 5]], { stroke: '#dddddd', sw: 0.4, closed: false });
      });
    }
  }
  return doc.build(opts.title);
}
