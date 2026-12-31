// Plano eléctrico automático en A3 horizontal (mm, y hacia abajo). Genera primitivas y las exporta a SVG, DXF y PDF.
import { dibujarRotulo, valores } from './rotulo.js';
import { COL, POTNOM, POTCOL, TERMINALES, FER, rating, codigo, enPuerta } from './catalogo.js';
import { K, unK, nomItem, itemPos, FIELDY, puentes, tiraPuente } from './electrico.js';
import { materiales, listaCables, punteras } from './bom.js';

export const W = 420, H = 297;
const X0 = 15, X1 = 410, Y0 = 13, Y1 = 262, NC = 21, NR = 10, PIT = 10;
const mmT = m => String(m).replace('.', ',');
export const colDe = x => Math.max(0, Math.min(NC - 1, Math.floor((x - X0) / ((X1 - X0) / NC)))), filaDe = y => 'ABCDEFGHIJ'[Math.max(0, Math.min(NR - 1, Math.floor((y - Y0) / ((Y1 - Y0) / NR))))];

export { X0, X1, Y0, Y1, PIT, ABR };
export class Hoja {
  constructor(titulo) { this.titulo = titulo; this.p = []; }
  l(x1, y1, x2, y2, w = .25, c = '#000', d) { this.p.push({ t: 'l', x1, y1, x2, y2, w, c, d }); }
  r(x, y, w, h, lw = .25, f = null, c = '#000') { this.p.push({ t: 'r', x, y, w, h, lw, f, c }); }
  c(x, y, r, lw = .25, f = null, c = '#000') { this.p.push({ t: 'c', x, y, r, lw, f, c }); }
  t(x, y, s, h = 2.2, o = {}) { s = String(s ?? ''); if (s) this.p.push({ t: 't', x, y, s, h, a: o.a || 'i', rot: o.rot || 0, b: !!o.b, c: o.c || '#000' }); }
  fit(x, y, s, h, max, o) { s = String(s ?? ''); const m = Math.floor(max / (h * .56)); this.t(x, y, s.length > m ? s.slice(0, Math.max(1, m - 1)) + '…' : s, h, o); }
}
export function marco(h, P, n, tot, fecha, T) {
  h.r(5, 5, W - 10, H - 10, .5); h.r(X0, Y0, X1 - X0, Y1 - Y0, .35);
  const cw = (X1 - X0) / NC, rh = (Y1 - Y0) / NR;
  for (let i = 0; i < NC; i++) { h.t(X0 + cw * (i + .5), 10.6, i, 2.4, { a: 'm' }); if (i) h.l(X0 + cw * i, 5, X0 + cw * i, Y0, .15); }
  for (let i = 0; i < NR; i++) { h.t(10, Y0 + rh * (i + .5) + 1, 'ABCDEFGHIJ'[i], 2.4, { a: 'm' }); if (i) h.l(5, Y0 + rh * i, X0, Y0 + rh * i, .15); }
  if (T) { h.l(5, Y1, W - 5, Y1, .35); dibujarRotulo(h, T, valores(P, h.titulo, fecha), 5, Y1, W - 10, H - 5 - Y1, n, tot); return; }
  const y = Y1 + 2, c = [5, 95, 215, 300, 345, 380, W - 5], d = [['Cliente', P.rot.cliente], ['Proyecto', P.rot.proyecto || P.name], ['Plano', P.rot.plano], ['Fecha', fecha], ['Revisión', P.rot.rev], ['Folio', `${n} / ${tot}`]];
  h.l(5, y, W - 5, y, .35); d.forEach(([k, v], i) => { if (i) h.l(c[i], y, c[i], y + 14, .2); h.t(c[i] + 2, y + 4, k, 1.9, { c: '#555' }); h.fit(c[i] + 2, y + 10, v, 3, c[i + 1] - c[i] - 4, { b: true }); });
  h.l(5, y + 14, W - 5, y + 14, .2); h.t(7, y + 21, h.titulo, 3.6, { b: true }); if (P.rot.autor) h.t(W - 7, y + 21, 'Dibujó: ' + P.rot.autor, 2.4, { a: 'f' });
}

/* ---------- unidades de dibujo ---------- */
function unidades(P, cat, A) {
  const out = [], tiras = new Map(), usado = k => (A.netOf(k)?.wires || []).some(w => w.a === k || w.b === k);
  const porId = new Map(P.items.map(i => [i.id, i]));
  for (const id of A.orden) {
    const it = porId.get(id), c = cat.get(it.ref); if (c.sym === 'nada') continue; const cols = [], k = t => K(id, t), hecho = new Set();
    if (c.sym === 'borne' && it.pos) { if (!tiras.has(it.tag)) tiras.set(it.tag, []); const g = tiras.get(it.tag); if (!g.length) out.push({ tira: it.tag, g }); g.push(it); continue; }
    const flip = c.kind === 'psu' && Object.keys(c.sup || {}).some(t => c.bot.includes(t));
    const arr = flip ? c.bot : c.top, aba = flip ? c.top : c.bot;
    if (c.coil) { cols.push({ u: k(c.coil[0]), un: c.coil[0], d: k(c.coil[1]), dn: c.coil[1], s: 'bobina' }); c.coil.forEach(t => hecho.add(t)); }
    if (['polos'].includes(c.sym)) for (const [a, b] of c.links || []) { const s = (c.nc || []).includes(a) ? 'nc' : c.pol; cols.push({ u: k(a), un: a, d: k(b), dn: b, s }); hecho.add(a); hecho.add(b); }
    let u = arr.filter(t => !hecho.has(t)), d = aba.filter(t => !hecho.has(t));
    if (c.sym === 'dist') { u = u.filter(t => usado(k(t))); d = d.filter(t => usado(k(t))); if (c.kind === 'ptfix' || c.kind === 'barra') { const all = [...u, ...d]; u = all.filter(t => t === 'a' || t === '1' && c.kind === 'barra'); d = all.filter(t => !u.includes(t)); } }
    for (let i = 0; i < Math.max(u.length, d.length); i++) cols.push({ u: u[i] && k(u[i]), un: u[i], d: d[i] && k(d[i]), dn: d[i], s: 'x' });
    if (!cols.length) continue;
    out.push({ ids: [id], it, c, tag: nomItem(it), sub: [rating(c, it.o), it.cod || codigo(c, it.o)].filter(Boolean), cols });
  }
  return out.flatMap(o => {
    if (!o.tira) return [o]; const r = [], g = o.g.sort((a, b) => a.pos - b.pos);
    for (let i = 0; i < g.length; i += 20) { const s = g.slice(i, i + 20); r.push({ ids: s.map(x => x.id), tag: o.tira, borne: true, sub: g.length > 20 ? [`bornes ${s[0].pos} a ${s.at(-1).pos}`] : [], cols: s.map(x => ({ u: K(x.id, 'a'), d: K(x.id, 'b'), un: String(x.pos), dn: '', s: 'borne', pte: x.pte && s.some(y => y.id === x.pte), pe: cat.get(x.ref).col === 'pe' })) }); }
    return r;
  }).map(u => ({ ...u, w: u.cols.length * PIT, h: u.borne ? 12 : u.c.sym === 'motor' ? 24 : 22, ac: u.cols.some(q => ['L1', 'L2', 'L3', 'N'].includes(A.netOf(q.u || q.d)?.pot)) }));
}
const ABR = { azul: 'AZ', negro: 'NE', rojo: 'RO', blanco: 'BL', 'verde-amarillo': 'VA', café: 'CA', celeste: 'CE', amarillo: 'AM', naranja: 'NA', gris: 'GR', violeta: 'VI' };

function cableado(P, cat, A) {
  const U = unidades(P, cat, A), donde = new Map(); // clave de borne -> {u,col,lado}
  U.forEach(u => u.cols.forEach((q, i) => { if (q.u) donde.set(q.u, { u, i, up: true }); if (q.d) donde.set(q.d, { u, i, up: false }); }));
  const alBorne = new Map(); for (const w of P.wires) for (const [k, o] of [[w.a, w.b], [w.b, w.a]]) { if (!alBorne.has(k)) alBorne.set(k, []); alBorne.get(k).push({ w, o }); }
  const dir = new Set(), puesto = new Set(), cadenas = [], STUB = 40, HUECO = 30;
  const pts = new Map(); for (const { a, t } of puentes(P, cat)) for (const i of tiraPuente(P, cat, a, t)) if (!pts.has(K(i.id, t))) { const l = tiraPuente(P, cat, a, t); pts.set(K(i.id, t), `Puente ${nomItem(l[0])} a ${nomItem(l.at(-1))}`); }
  const nRef = (u, up) => u.cols.some(q => pts.has(up ? q.u : q.d) || (alBorne.get(up ? q.u : q.d) || []).some(x => !dir.has(x.w.id)));
  const enlaces = (p, h) => p.cols.flatMap((q, i) => (alBorne.get(q.d) || []).filter(x => { const t = donde.get(x.o); return t && t.u === h && t.up; }).map(x => ({ w: x.w, i, j: donde.get(x.o).i })));
  for (const cl of [true, false]) for (const u of U) {
    if (puesto.has(u) || u.ac !== cl) continue; const cad = [{ u, dx: 0 }]; puesto.add(u); let alto = u.h, p = cad[0];
    while (cad.length < 4) {
      let best = null; for (const h of U) if (!puesto.has(h) && h.ac === u.ac && h.w <= 200) { const e = enlaces(p.u, h); if (!e.length) continue; const m = new Map(); e.forEach(x => m.set(x.i - x.j, (m.get(x.i - x.j) || 0) + 1)); const [d, n] = [...m].sort((a, b) => b[1] - a[1])[0]; if (!best || n > best.n) best = { h, d, n, e: e.filter(x => x.i - x.j === d) }; }
      if (!best || (best.n < 2 && best.h.cols.length > 3)) break;
      const g = STUB * 2 + 6; if (alto + g + best.h.h + STUB * 2 > Y1 - Y0 - 14) break;
      best.e.forEach(x => dir.add(x.w.id)); puesto.add(best.h); p = { u: best.h, dx: p.dx + best.d * PIT, g }; cad.push(p); alto += g + best.h.h;
    }
    cadenas.push({ ac: u.ac, cad });
  }
  /* reparto en folios: las cadenas se ponen de izquierda a derecha y, si caben, en dos filas */
  const folios = []; let F = null; const nuevo = ac => { F = { ac, us: [], x: X0 + 19, y: Y0 + 6, alto: 0 }; folios.push(F); };
  for (const ch of cadenas) {
    const mn = Math.min(...ch.cad.map(q => q.dx)), mx = Math.max(...ch.cad.map(q => q.dx + q.u.w)), up0 = nRef(ch.cad[0].u, true) ? STUB : 6;
    let y = up0; ch.cad.forEach((q, i) => { if (i) { const pr = ch.cad[i - 1], a = nRef(pr.u, false), b = nRef(q.u, true); y += a && b ? STUB * 2 + 4 : a || b ? STUB + 6 : HUECO; } q.y = y; y += q.u.h; }); y += nRef(ch.cad.at(-1).u, false) ? STUB : 4;
    const an = Math.max(mx - mn, 24) + 20; if (!F || F.ac !== ch.ac) nuevo(ch.ac);
    if (F.x + an - 20 > X1 - 4) { if (F.y + F.alto + 6 + y <= Y1 - 2) { F.y += F.alto + 6; F.x = X0 + 19; F.alto = 0; } else nuevo(ch.ac); }
    else if (F.y + y > Y1 - 2) nuevo(ch.ac);
    ch.cad.forEach((q, i) => { q.u.x = F.x + q.dx - mn; q.u.y = F.y + q.y; q.u.f = F; F.us.push(q.u); }); F.x += an; F.alto = Math.max(F.alto, y);
  }
  return { folios, donde, alBorne, dir, U, pts };
}

export function simbolo(h, u, solo) {
  const { x, y } = u, bx = i => x + PIT * (i + .5), n = u.cols.length;
  if (u.borne) {
    u.cols.forEach((q, i) => { h.r(x + PIT * i + 1, y, PIT - 2, u.h, .25, q.pe ? '#e2f2dc' : null); h.c(bx(i), y + 2.6, .9); h.c(bx(i), y + u.h - 2.6, .9); h.l(bx(i), y + 3.5, bx(i), y + 4.2, .2); h.l(bx(i), y + u.h - 4.2, bx(i), y + u.h - 3.5, .2); h.t(bx(i), y + 7, q.un, 2.4, { a: 'm', b: true }); if (q.pte) h.l(bx(i - 1), y + 2.6, bx(i), y + 2.6, .6); });
    h.t(x + 1, y - 1, '', 2);
  } else if (u.c.sym === 'motor') { const cx = x + u.w / 2, r = 9; u.cols.forEach((q, i) => { const dx = Math.abs(bx(i) - cx); h.l(bx(i), y, bx(i), y + 4, .25); h.l(bx(i), y + 4, cx + Math.sign(bx(i) - cx) * Math.min(dx, 6), y + 8, .25); }); h.c(cx, y + 14.5, r, .35, '#fff'); h.t(cx, y + 14.5, u.c.kind === 'vent' ? 'VE' : 'M', 4, { a: 'm', b: true }); h.t(cx, y + 19, u.c.kind === 'vent' ? '1~' : '3~', 2.6, { a: 'm' }); }
  else {
    const caja = u.cols.some(q => q.s === 'x') || u.c.coil;
    if (caja) h.r(x, y, u.w, u.h, .3); else if (u.c.kind !== 'pfus') h.r(x, y, u.w, u.h, .15, null, '#777');
    let ant = -1; u.cols.forEach((q, i) => {
      const c = bx(i), a = y, b = y + u.h, m = y + u.h / 2;
      if (q.s === 'x') return;
      if (q.s === 'bobina') { h.l(c, a, c, m - 3, .25); h.r(c - 4, m - 3, 8, 6, .35); h.l(c, m + 3, c, b, .25); return; }
      h.l(c, a, c, m - 4, .25);
      if (q.s === 'fus') { h.r(c - 1.5, m - 4, 3, 8, .3); h.l(c, m - 4, c, b, .25); }
      else if (q.s === 'nc') { h.l(c, m - 4, c + 2.4, m - 4, .3); h.l(c, m + 4, c + 2.6, m - 4.8, .35); h.l(c, m + 4, c, b, .25); }
      else {
        h.l(c, m + 4, c - 3, m - 3.6, .35); h.l(c, m + 4, c, b, .25);
        if (q.s === 'mcb') { h.l(c - 1, m - 5, c + 1, m - 3, .3); h.l(c - 1, m - 3, c + 1, m - 5, .3); h.r(c - .9, m + 4.6, 1.8, 2.4, .25); }
        if (q.s === 'sec') { h.l(c - 1.2, m - 4, c + 1.2, m - 4, .3); h.c(c, m - 3.4, .6, .2); }
        if (q.s === 'rcd') h.l(c - 1.2, m - 4, c + 1.2, m - 4, .3);
        if (ant >= 0) h.l(bx(ant) - 1.5, m, c - 1.5, m, .2, '#000', [1, .8]); ant = i;
      }
    });
    if (u.c.sym === 'polos' && u.c.kind === 'rcd') h.p.push({ t: 'e', x: x + u.w / 2, y: y + u.h / 2 + 6.2, rx: u.w / 2 - 2, ry: 1.3, lw: .25 });
    if (u.c.sym === 'dist') h.l(x + 2, y + u.h / 2, x + u.w - 2, y + u.h / 2, u.c.bridge.length > 1 ? .2 : .8, '#000');
    if (u.c.sym === 'fuente') { h.l(x, y + u.h, x + u.w, y, .15, '#999'); h.t(x + 3, y + u.h / 2 - .5, '~', 4); h.t(x + u.w - 3, y + u.h / 2 + 3.5, '=', 4, { a: 'f' }); }
    if (u.c.sym === 'lampara') { const c = x + u.w / 2, m = y + u.h / 2; if (u.c.carga) h.t(c, m + 1, u.c.carga, 3, { a: 'm' }); else { h.c(c, m, 3.4, .3); h.l(c - 2.4, m - 2.4, c + 2.4, m + 2.4, .25); h.l(c - 2.4, m + 2.4, c + 2.4, m - 2.4, .25); } }
    if (u.c.sym === 'caja' || u.c.sym === 'enchufe' || u.c.sym === 'origen') h.fit(x + u.w / 2, y + u.h / 2 + 1, u.c.name, 2.2, u.w - 2, { a: 'm' });
    u.cols.forEach((q, i) => { const s = q.s === 'x' ? 0 : 1; if (q.un) h.t(bx(i) + s, y + 3.2, q.un.trim(), 1.9, { a: s ? 'i' : 'm' }); if (q.dn) h.t(bx(i) + s, y + u.h - 1.2, q.dn.trim(), 1.9, { a: s ? 'i' : 'm' }); });
  }
  if (solo) return;
  h.t(x - 1.5, y + 3.5, u.tag, 3, { a: 'f', b: true }); // etiqueta a la izquierda
  u.sub.forEach((s, i) => h.fit(x - 1.5, y + 7 + i * 3, s, 1.9, 16, { a: 'f' }));
}

function dibujarFolio(h, F, D, A, numF) {
  for (const u of F.us) {
    simbolo(h, u);
    u.cols.forEach((q, i) => { for (const up of [true, false]) {
      const k = up ? q.u : q.d; if (!k) continue; const x = u.x + PIT * (i + .5), y = up ? u.y : u.y + u.h, s = up ? -1 : 1, L = (D.alBorne.get(k) || []), pt = D.pts.get(k); if (pt) { h.l(x - 1.6, y + s * 1, x + 1.6, y + s * 1, .7); h.t(x + (L.length ? 4.6 : -1), y + (up ? -2.5 : 2.5 + pt.length * 1.05), pt, 1.8, { rot: -90 }); } if (!L.length) continue; const net = A.netOf(k);
      let r = 0; h.c(x, y, .5, .2, '#000');
      for (const { w, o } of L) {
        const c = COL[w.color] === COL.blanco ? '#8a8a84' : COL[w.color], esp = `${net.label}  ${mmT(w.mm)} ${ABR[w.color] || ''}`;
        if (D.dir.has(w.id)) { if (!up) { const t = D.donde.get(o), y2 = t.u.y; h.l(x, y, x, y2, .35, c); h.t(x - 1, y + (y2 - y > 60 ? 38 : (y2 - y) - 2), esp, 1.9, { rot: -90 }); } continue; }
        const t = D.donde.get(o), xx = x + r * 5; if (r) h.l(x, y + s * 2, xx, y + s * 2, .3, c);
        h.l(xx, y + (r ? s * 2 : 0), xx, y + s * 36, .3, c); h.p.push({ t: 'p', pts: [[xx - .8, y + s * 36], [xx + .8, y + s * 36], [xx, y + s * 38]], f: c });
        const dest = t ? `${t.u.tag}:${t.u.borne ? t.u.cols[t.i].un : unK(o)[1].trim()} /${numF(t.u.f)}-${filaDe(t.up ? t.u.y : t.u.y + t.u.h)}${colDe(t.u.x + PIT * (t.i + .5))}` : '';
        const y0 = up ? y - 3 : y + 35; h.t(xx - .7, y0, r ? `${mmT(w.mm)} ${ABR[w.color] || ''}` : esp, 1.8, { rot: -90 }); h.t(xx + 2.1, y0, dest, 1.8, { rot: -90 }); r++; if (r > 1) break;
      }
      if (L.length > 2) h.t(x + 2.5, y + s * 40, `+${L.length - 2}`, 1.8, { a: 'm' });
    } });
  }
}

/* ---------- vistas de distribución ---------- */
const ESC = [1, 2, 2.5, 4, 5, 7.5, 10, 15, 20];
function layout(P, cat, A, puerta) {
  const e = P.enc, h = new Hoja(puerta ? 'Distribución en puerta, vista frontal' : 'Distribución en placa de montaje, vista frontal'), k = ESC.find(k => e.h / k <= 205 && e.w / k <= 215) || 25, ox = X0 + 28, oy = Y0 + 16 + e.h / k;
  const X = x => ox + x / k, Y = y => oy - y / k; h.r(X(0), Y(e.h), e.w / k, e.h / k, .6);
  if (!puerta) {
    for (const d of P.ducts) { const v = d.o === 'v', w = v ? d.w : d.len, a = v ? d.len : d.w; h.r(X(d.x), Y(d.y + a), w / k, a / k, .2, '#eceff3'); const n = Math.floor((v ? a : w) / k / 2.5); for (let i = 1; i < n; i++) { if (v) { const yy = Y(d.y + a) + i * 2.5; h.l(X(d.x), yy, X(d.x) + .8, yy, .1); h.l(X(d.x + w) - .8, yy, X(d.x + w), yy, .1); } else { const xx = X(d.x) + i * 2.5; h.l(xx, Y(d.y + a), xx, Y(d.y + a) + .8, .1); h.l(xx, Y(d.y) - .8, xx, Y(d.y), .1); } } h.t(X(d.x + (v ? d.w / 2 : d.len / 2)) + (v ? .7 : 0), Y(d.y + (v ? d.len / 2 : d.w / 2)) + (v ? 0 : .7), `${d.w}x${d.h}`, 1.8, { a: 'm', rot: v ? -90 : 0, c: '#667' }); }
    for (const r of P.rails) { h.r(X(r.x), Y(r.y + 17.5), r.len / k, 35 / k, .15, '#f6f6f6'); h.l(X(r.x), Y(r.y + 12), X(r.x + r.len), Y(r.y + 12), .1); h.l(X(r.x), Y(r.y - 12), X(r.x + r.len), Y(r.y - 12), .1); }
  }
  const L = P.items.filter(i => { const c = cat.get(i.ref); return c && (puerta ? c.mount === 'door' || enPuerta(c, i.o) : ['din', 'plate'].includes(c.mount)); }), ley = new Map();
  for (const it of L) { const c = cat.get(it.ref), p = itemPos(P, it, c), t = nomItem(it); const M = puerta && enPuerta(c, it.o), W = M ? 75 : c.w, H = M ? 75 : c.h; if (M) p.x += (c.poles - 3) * 17.5; h.r(X(p.x - W / 2), Y(p.y + H / 2), W / k, H / k, .25, '#ffffff'); const cab = W / k, m = it.pos ? String(it.pos) : it.tag; if (m) { if (cab > m.length * 1.5 + .6) h.t(X(p.x), Y(p.y) + .7, m, Math.min(2.4, cab / m.length * 1.5), { a: 'm', b: true }); else h.t(X(p.x) + .7, Y(p.y), m, Math.min(2, Math.max(1.1, cab * .85)), { a: 'm', rot: -90 }); }
    if (it.tag && !ley.has(it.tag)) ley.set(it.tag, [c, it, 1]); else if (it.tag) ley.get(it.tag)[2]++; }
  const cota = (x1, y1, x2, y2, s) => { h.l(x1, y1, x2, y2, .15); const v = x1 === x2; for (const [x, y] of [[x1, y1], [x2, y2]]) h.l(x - 1, y + 1, x + 1, y - 1, .3); h.t(v ? x1 - 1.2 : (x1 + x2) / 2, v ? (y1 + y2) / 2 : y1 - 1.2, s, 2.4, { a: 'm', rot: v ? -90 : 0 }); };
  cota(X(0), Y(e.h) - 6, X(e.w), Y(e.h) - 6, e.w); cota(X(0) - 8, Y(e.h), X(0) - 8, Y(0), e.h); h.t(X(0), Y(0) + 6, `Fondo ${e.d} mm. Escala 1:${mmT(k)} en A3. Medidas en mm.`, 2.4);
  const lx = X(e.w) + 14, cw = X1 - lx - 3; h.t(lx, Y0 + 9, 'Referencias', 3, { b: true }); let i = 0; const cols = ley.size > 46 ? 2 : 1;
  for (const [tag, [c, it, n]] of ley) { const cx = lx + (cols > 1 && i >= 46 ? cw / 2 : 0), y = Y0 + 15 + (i % 46) * 5; if (i < 92) { h.t(cx, y, tag, 2.1, { b: true }); h.fit(cx + 17, y, `${c.name}${n > 1 ? ` (${n})` : ''} ${rating(c, it.o)}`, 2.1, cw / cols - 19); } i++; }
  return h;
}
function tabla(titulo, cab, filas, anchos) {
  const out = [], max = 47, tot = anchos.reduce((a, b) => a + b, 0), f = (X1 - X0 - 8) / tot, an = anchos.map(a => a * f);
  for (let i = 0; i < Math.max(1, filas.length); i += max) {
    const h = new Hoja(titulo + (filas.length > max ? ` (${i / max + 1}/${Math.ceil(filas.length / max)})` : '')), x0 = X0 + 4, y0 = Y0 + 4, rh = 5; h.r(x0, y0, tot * f, 6, .2, '#e8ecf5'); let x = x0; cab.forEach((c, j) => { h.fit(x + 1.2, y0 + 4.2, c, 2.2, an[j] - 2, { b: true }); x += an[j]; });
    const S = filas.slice(i, i + max); S.forEach((r, n) => { let x = x0; const y = y0 + 6 + rh * n; r.forEach((v, j) => { h.fit(x + 1.2, y + 3.6, v, 2.1, an[j] - 2); x += an[j]; }); h.l(x0, y + rh, x0 + tot * f, y + rh, .1, '#999'); });
    x = x0; for (let j = 0; j <= an.length; j++) { h.l(x, y0, x, y0 + 6 + rh * S.length, .1, '#999'); x += an[j] || 0; } out.push(h);
  } return out;
}

export function plano(P, cat, A, R, fecha, T) {
  const D = cableado(P, cat, A), hojas = []; hojas.D = D; const port = new Hoja('Portada'), ind = new Hoja('Índice'); hojas.push(port, ind);
  for (const p of P.partes || [P]) for (const puerta of [false, true]) { if (puerta && !p.items.some(i => cat.get(i.ref)?.mount === 'door' || enPuerta(cat.get(i.ref), i.o))) continue; const h = layout(p, cat, A, puerta); if (P.partes) h.titulo = `${p.maq?.tablero || p.name}: ${puerta ? 'puerta' : 'placa de montaje'}`; hojas.push(h); }
  const base = hojas.length + 1, nf = f => D.folios.indexOf(f) + base; let a = 0, b = 0;
  for (const F of D.folios) { const h = new Hoja(F.ac ? `Circuitos de fuerza ${++a}` : `Circuitos de control ${++b}`); dibujarFolio(h, F, D, A, nf); h.F = F; hojas.push(h); }
  const LC = listaCables(P, cat, A, R), bor = P.items.filter(i => i.pos && cat.get(i.ref)).sort((x, y) => x.tag < y.tag ? -1 : x.tag > y.tag ? 1 : x.pos - y.pos), byK = new Map();
  for (const w of P.wires) for (const [k, o] of [[w.a, w.b], [w.b, w.a]]) { const [id, t] = unK(o); if (!byK.has(k)) byK.set(k, []); byK.get(k).push(`${nomItem(A.byId.get(id) || {})}:${t.trim()}`); }
  if (bor.length) hojas.push(...tabla('Borneras', ['Bornera', 'Borne', 'Conductor', 'Potencial', 'Lado superior', 'Lado inferior', 'Puente', 'Tipo'], bor.map(i => { const n = A.netOf(K(i.id, 'a')); return [i.tag, i.pos, n?.label, POTNOM[n?.pot] || '', (byK.get(K(i.id, 'a')) || []).join(' / '), (byK.get(K(i.id, 'b')) || []).join(' / '), i.pte ? 'con ' + nomItem(A.byId.get(i.pte) || {}).split(':')[1] : '', cat.get(i.ref).name]; }), [16, 10, 16, 18, 42, 42, 14, 34]));
  hojas.push(...tabla('Lista de conductores', ['Marca', 'Potencial', 'Desde', 'Hasta', 'mm²', 'Color', 'Largo (m)', 'Terminal desde', 'Terminal hasta', 'Cable'], LC.map(c => [c.num, c.pot, `${c.de}:${c.bde}`, `${c.a}:${c.ba}`, mmT(c.mm), c.color, (c.largo / 1000).toFixed(2).replace('.', ','), c.fa, c.fb, c.cable]), [14, 16, 26, 26, 10, 20, 14, 24, 24, 12]));
  const M = materiales(P, cat, A, R); hojas.push(...tabla('Lista de materiales', ['Cant.', 'Un.', 'Descripción', 'Marca', 'Código', 'Etiquetas'], M.map(m => [mmT(m.cant), m.un, m.desc, m.marca, m.cod, m.tags.filter(Boolean).join(', ')]), [10, 8, 70, 34, 34, 70]));
  port.t(W / 2, 95, 'PLANO ELÉCTRICO', 5, { a: 'm' }); port.t(W / 2, 112, P.rot.proyecto || P.name, 9, { a: 'm', b: true }); port.t(W / 2, 124, P.rot.cliente, 5, { a: 'm' });
  const cp = P.items.filter(i => i.tag && !i.pos).length; [[P.partes ? 'Gabinetes' : 'Gabinete', (P.partes || [P]).map(p => `${p.enc.w} x ${p.enc.h} x ${p.enc.d}`).join(' · ') + ' mm'], ['Componentes', cp], ['Conductores', P.wires.length], ['Temperatura de cálculo', `${P.temp} °C`], ['Plano', P.rot.plano || '-'], ['Fecha', fecha]].forEach(([k, v], i) => { port.l(130, 152 + i * 8, 290, 152 + i * 8, .1, '#999'); port.t(132, 150 + i * 8, k, 3, { c: '#444' }); port.t(288, 150 + i * 8, v, 3, { a: 'f', b: true }); });
  port.t(W / 2, 215, 'Generado desde el modelo 3D del tablero. Debe revisarlo y aprobarlo un profesional competente antes de fabricar.', 2.8, { a: 'm', c: '#444' });
  ind.t(X0 + 20, Y0 + 14, 'Folio', 3, { b: true }); ind.t(X0 + 40, Y0 + 14, 'Contenido', 3, { b: true }); hojas.forEach((h, i) => { const c = i % 32, x = X0 + 20 + Math.floor(i / 32) * 190; ind.t(x, Y0 + 22 + c * 7, i + 1, 3); ind.t(x + 20, Y0 + 22 + c * 7, h.titulo, 3); });
  if (hojas.length < 22) { const y = 200; ind.t(X0 + 200, Y0 + 14, 'Colores de conductores', 3, { b: true }); Object.entries(POTCOL).filter(([k]) => !k.startsWith('ASi')).forEach(([k, c], i) => { ind.r(X0 + 200, Y0 + 19 + i * 7, 10, 3.6, .15, COL[c]); ind.t(X0 + 214, Y0 + 22 + i * 7, `${POTNOM[k]}: ${c} (${ABR[c]})`, 3); }); ind.t(X0 + 200, Y0 + 86, 'Cada conductor indica número, sección en mm² y color. La flecha indica el destino:', 2.6); ind.t(X0 + 200, Y0 + 91, 'equipo:borne /folio-fila y columna.', 2.6); }
  hojas.forEach((h, i) => { h.sinMarco = h.p.length; marco(h, P, i + 1, hojas.length, fecha, T); }); return hojas;
}

/* ---------- salidas ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n2 = v => +v.toFixed(2);
export function aSVG(h) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>` + h.p.map(p => {
    switch (p.t) {
      case 'l': return `<path d="M${n2(p.x1)} ${n2(p.y1)}L${n2(p.x2)} ${n2(p.y2)}" stroke="${p.c}" stroke-width="${p.w}"${p.d ? ` stroke-dasharray="${p.d}"` : ''}/>`;
      case 'r': return `<rect x="${n2(p.x)}" y="${n2(p.y)}" width="${n2(p.w)}" height="${n2(p.h)}" fill="${p.f || 'none'}" stroke="${p.c}" stroke-width="${p.lw}"/>`;
      case 'c': return `<circle cx="${n2(p.x)}" cy="${n2(p.y)}" r="${p.r}" fill="${p.f || 'none'}" stroke="${p.c}" stroke-width="${p.lw}"/>`;
      case 'e': return `<ellipse cx="${n2(p.x)}" cy="${n2(p.y)}" rx="${p.rx}" ry="${p.ry}" fill="none" stroke="#000" stroke-width="${p.lw}"/>`;
      case 'i': return `<image x="${n2(p.x)}" y="${n2(p.y)}" width="${n2(p.w)}" height="${n2(p.h)}" href="data:image/${p.tipo};base64,${p.b64}"/>`;
      case 'p': return `<polygon points="${p.pts.map(q => q.map(n2).join(',')).join(' ')}" fill="${p.f}"/>`;
      default: return `<text x="${n2(p.x)}" y="${n2(p.y)}" font-size="${n2(p.h * 1.25)}" fill="${p.c}"${p.b ? ' font-weight="700"' : ''}${p.a !== 'i' ? ` text-anchor="${p.a === 'm' ? 'middle' : 'end'}"` : ''}${p.rot ? ` transform="rotate(${p.rot} ${n2(p.x)} ${n2(p.y)})"` : ''}>${esc(p.s)}</text>`;
    }
  }).join('') + '</svg>';
}
export function aPDF(hojas, jsPDF) {
  const d = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true });
  hojas.forEach((h, i) => { if (i) d.addPage('a3', 'landscape'); for (const p of h.p) {
    if (p.t === 'i') { d.addImage(`data:image/${p.tipo};base64,${p.b64}`, p.tipo.toUpperCase(), p.x, p.y, p.w, p.h, p.b64.slice(-24), 'FAST'); continue; }
    if (p.t === 't') { d.setFont('helvetica', p.b ? 'bold' : 'normal'); d.setFontSize(p.h * 1.25 * 2.8346); d.setTextColor(p.c); const s = p.s.replace(/…/g, '...').replace(/→/g, '>').replace(/Ω/g, 'ohm').replace(/φ/g, 'fi').replace(/ρ/g, 'resist.'); let { x, y } = p; if (p.a !== 'i') { const w = d.getTextWidth(s) * (p.a === 'm' ? .5 : 1), r = -p.rot * Math.PI / 180; x -= w * Math.cos(r); y += w * Math.sin(r); } d.text(s, x, y, p.rot ? { angle: -p.rot } : undefined); continue; }
    d.setLineWidth(p.w && p.t === 'l' ? p.w : p.lw || .2); d.setDrawColor(p.c || '#000'); d.setLineDashPattern(p.d || [], 0); if (p.f) d.setFillColor(p.f); const st = p.f ? 'FD' : 'S';
    if (p.t === 'l') d.line(p.x1, p.y1, p.x2, p.y2); else if (p.t === 'r') d.rect(p.x, p.y, p.w, p.h, st); else if (p.t === 'c') d.circle(p.x, p.y, p.r, st); else if (p.t === 'e') d.ellipse(p.x, p.y, p.rx, p.ry, 'S'); else if (p.t === 'p') d.triangle(...p.pts.flat(), 'F');
  } }); return d;
}
// todos los folios en un solo dibujo, uno al lado del otro
export const juntas = hojas => ({ p: hojas.flatMap((h, i) => { const d = i * (W + 20); return h.p.map(p => p.t === 'l' ? { ...p, x1: p.x1 + d, x2: p.x2 + d } : p.t === 'p' ? { ...p, pts: p.pts.map(q => [q[0] + d, q[1]]) } : { ...p, x: p.x + d }); }) });
// las líneas de trazos van como tramos sueltos, para que se vean igual en cualquier CAD
function tramos(p) {
  if (!p.d) return [p]; const L = Math.hypot(p.x2 - p.x1, p.y2 - p.y1), d = Array.isArray(p.d) ? p.d : String(p.d).split(/[ ,]+/).map(Number), o = []; if (!(d[0] > 0) || !(d[1] > 0) || !L) return [p];
  for (let a = 0; a < L; a += d[0] + d[1]) { const u = a / L, v = Math.min(L, a + d[0]) / L; o.push({ ...p, x1: p.x1 + (p.x2 - p.x1) * u, y1: p.y1 + (p.y2 - p.y1) * u, x2: p.x1 + (p.x2 - p.x1) * v, y2: p.y1 + (p.y2 - p.y1) * v }); }
  return o;
}
export function aDXF(h) { // DXF R12, texto ANSI con escapes \U+XXXX
  const o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'], q = (...a) => o.push(...a.map(String)), y = v => n2(H - v);
  const aci = c => ({ '#c81e25': 1, '#1746c7': 5, '#58aee6': 4, '#3aa33a': 3, '#7a4a24': 34, '#ee7a16': 30, '#f0c419': 2 }[c] || 7), u = s => s.replace(/[^\x20-\x7e]/g, c => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
  const lin = (a, b, c, d, k, capa) => q(0, 'LINE', 8, capa || (k === 7 ? 'DIBUJO' : 'CONDUCTORES'), 62, k, 10, n2(a), 20, y(b), 11, n2(c), 21, y(d));
  for (const p of h.p) {
    if (p.t === 'l') for (const s of tramos(p)) lin(s.x1, s.y1, s.x2, s.y2, aci(p.c), p.capa); else if (p.t === 'r') { const a = [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]]; a.forEach((v, i) => lin(...v, ...a[(i + 1) % 4], 7)); }
    else if (p.t === 'c') q(0, 'CIRCLE', 8, 'DIBUJO', 10, n2(p.x), 20, y(p.y), 40, p.r); else if (p.t === 'p') p.pts.forEach((v, i) => lin(...v, ...p.pts[(i + 1) % p.pts.length], aci(p.f)));
    else if (p.t === 'e') for (let i = 0; i < 24; i++) { const f = a => [p.x + p.rx * Math.cos(a * Math.PI / 12), p.y + p.ry * Math.sin(a * Math.PI / 12)]; lin(...f(i), ...f(i + 1), 7); }
    else if (p.t === 't') { const j = p.a === 'm' ? 1 : p.a === 'f' ? 2 : 0; q(0, 'TEXT', 8, 'TEXTO', 10, n2(p.x), 20, y(p.y), 40, n2(p.h * .9), 1, u(p.s), 50, -p.rot); if (j) q(72, j, 11, n2(p.x), 21, y(p.y)); }
  } q(0, 'ENDSEC', 0, 'EOF'); return o.join('\r\n');
}
