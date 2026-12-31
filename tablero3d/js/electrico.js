// Motor eléctrico: geometría de bornes, redes, numeración, ruteo por canaletas y revisión. Sin DOM: se prueba en Node.
import { AMP, corriente, FTEMP, MM, OD, POTCOL, POTNOM, rating } from './catalogo.js';

export const RAILH = 7.5, FIELDY = -170;
/* perfiles EN 60715 (y el G32 asimétrico): h = alto, d = fondo, base = ancho del fondo del perfil */
export const RIELES = { '35x7.5': { nombre: 'DIN 35x7,5 (TS35)', h: 35, d: 7.5, base: 25 }, '35x15': { nombre: 'DIN 35x15 (TS35 alto)', h: 35, d: 15, base: 25 }, '15x5.5': { nombre: 'DIN 15x5,5 (TS15)', h: 15, d: 5.5, base: 9 }, G32: { nombre: 'G32 asimétrico', h: 32, d: 15, base: 29 } };
export const tipoRiel = r => RIELES[r?.tipo] || RIELES['35x7.5'];

/* ---------- geometría ---------- */
// Coordenadas de placa: x a la derecha, y hacia arriba, origen en la esquina inferior izquierda; z sale de la placa.
export function itemPos(P, it, c) {
  if (c.mount === 'din') { const r = P.rails.find(r => r.id === it.rail); return { x: it.x, y: r ? r.y : it.y || 0, z: tipoRiel(r).d }; }
  if (c.mount === 'field') return { x: it.x, y: FIELDY, z: 0 };
  if (c.mount === 'piso') return { x: it.x, y: -30, z: Math.round(P.enc.d / 2) - 16 }; // atraviesa el fondo del gabinete
  return { x: it.x, y: it.y, z: c.mount === 'door' ? P.enc.d - 2 : 0 }; // la puerta queda delante de la placa
}
const memoT = new Map();
function girarBorne(t, c) {
  let { x, y, z } = t, [vx, vy, vz] = t.v || [0, t.s * 9, 2];
  if (c.canto) { [x, z] = [z - c.base.d / 2, c.base.w / 2 - x]; [vx, vz] = [vz, -vx]; }
  for (let i = 0; i < c.giro; i += 90) { [x, y] = [-y, x]; [vx, vy] = [-vy, vx]; }
  return { id: t.id, x: x || 0, y: y || 0, z, v: [vx || 0, vy || 0, vz], s: (Math.abs(vy) > 1 ? vy : y) < 0 ? -1 : 1 };
}
export function localTerms(c) {
  const key = c.id + '|' + c.w + '|' + c.h + '|' + c.d + '|' + c.top + '|' + c.bot + '|' + (c.base ? c.giro + (c.canto ? 'c' : '') : '');
  if (memoT.has(key)) return memoT.get(key);
  if (c.base) { const l = localTerms(c.base).map(t => girarBorne(t, c)); memoT.set(key, l); return l; }
  const out = [];
  const pon = (id, x, y, z, s, v) => out.push({ id, x, y, z, s, v }); // v = por dónde sale el cable del borne
  if (c.kind === 'ptfix') { // va vertical: dos columnas de 9 y la entrada de 6 mm² arriba
    const e = Math.min(1, c.w / 28.6); pon('a', -7 * e, 23.4, c.d, 1, [-1, 8, 6]);
    for (const [ls, k] of [[c.top.slice(1), -1], [c.bot, 1]]) ls.forEach((id, i) => { const n = 8 - i; pon(id, k * 7 * e, 16.6 - i * 4.9, c.d, -1, [k * (1.4 + n * .62), -4, 5 + n * 2.2]); }); // solo la alimentación entra por arriba; el resto baja por delante, escalonado
    memoT.set(key, out); return out;
  }
  if (c.kind === 'sec' && !c.propio) { // polos cada 18 mm; en 3P queda ciego el primero. El cable entra por la cara de arriba o de abajo
    for (const [ls, s] of [[c.top, 1], [c.bot, -1]]) ls.forEach((id, i) => pon(id, 18 * (i + 4 - ls.length) - 36, s * 37, 25, s)); memoT.set(key, out); return out;
  }
  if (c.kind === 'cm') { // polos cada 45 o 35 mm sobre las barras; el neutro va a la izquierda
    if (c.kA) { const a = c.paso || (c.g ? 45 : 35), y = c.h / 2 - (c.g ? 15 : 11.5); for (const [ls, s] of [[c.top, 1], [c.bot, -1]]) ls.forEach((id, i) => pon(id, a * ((c.poles === 4 && !c.nder ? (i + 1) % 4 : i) - (c.poles - 1) / 2), s * y, c.g ? 32 : 24, s, [0, s * (c.g ? 24 : 18), 5])); memoT.set(key, out); return out; }
    const a = c.g ? 45 : 35; for (const [ls, s] of [[c.top, 1], [c.bot, -1]]) ls.forEach((id, i) => pon(id, a * (c.poles === 4 ? (i + 1) % 4 - 1.5 : i - 1), s * (c.g ? 112 : 69), c.g ? 32 : 24, s, [0, s * (c.g ? 24 : 18), 5])); memoT.set(key, out); return out;
  }
  if (c.kind === 'psu' && c.id !== 'psasi' && !c.propio && !c.gen) { // conectores enchufables en el frente
    c.top.forEach((id, i) => pon(id, 16 - c.w / 2, i < 4 ? 55 - i * 5.2 : 23 - (i - 4) * 4.4, c.d + 4, 1, [i * 1.9 - 4, 7, 5 + i * .6]));
    c.bot.forEach((id, i, a) => pon(id, 16 - c.w / 2, -28 - i * (a.length > 3 ? 6 : 8), c.d + 4, -1, [3 - i * 2.4, -7, 7 - i * .7])); memoT.set(key, out); return out;
  }
  if (c.kind === 'rep') { // barras escalonadas con tapa: entradas y salidas van todas por abajo
    const n = c.bot.length / 4, e = c.w / 2 - 11.5, pe = c.w > 100 ? 8 : 4, x0 = c.w > 100 ? 45.5 : 25, pk = Math.min(6.4, (c.w - x0 - 8) / n); c.top.forEach((id, i) => pon(id, -e + i * pe, 30 - i * 20, c.d * .5 + 8, -1, [0, -8, 9 - i * 2])); c.bot.forEach((id, i) => { const f = Math.floor(i / n), k = i % n; pon(id, -c.w / 2 + x0 + k * pk + f * 1, 30 - f * 20, c.d * .5 + 8, -1, [0, -8, 8 - f]); }); memoT.set(key, out); return out;
  }
  if (c.frente) { // bornes en la cara del equipo, donde están en el aparato real
    for (const id of [...c.top, ...c.bot]) { const [x, y, z, vx, vy, vz] = c.frente[id]; pon(id, x, y, z, y >= 0 ? 1 : -1, [vx, vy, vz]); } memoT.set(key, out); return out;
  }
  const fila = (ls, s) => {
    const n = ls.length; if (!n) return;
    const filas = c.dosfilas ? n : n > 10 && c.w / n < 5 ? 2 : 1; // muchos bornes: se escalonan
    ls.forEach((id, i) => {
      let x, y = s * (c.h / 2 - Math.min(9, c.h * .16)), z = Math.min(c.d * .62, c.d - 6);
      if (c.kind === 'borne' || c.kind === 'fusb') { y = s * (c.h / 2 - 5.5); z = Math.min(34, c.d * .86); } else if (c.kind === 'switch') { x *= .55; y = c.h / 2 + 7; z = c.d * .66; } else if (c.kind === 'vdf') y = s * (c.h / 2 - 1);
      if (c.dosfilas) { x = 0; z = c.d * (.35 + .5 * i / Math.max(1, n - 1)); y = s * (c.h / 2 - 4); }
      else {
        const m = Math.ceil(n / filas), f = Math.floor(i / m), k = i % m, q = filas > 1 && f === filas - 1 ? n - m * f : m;
        x = -c.w / 2 + c.w * (k + .5) / q; if (f) { y -= s * 9; z += 4; }
      }
      out.push({ id, x, y, z, s });
    });
  };
  if (c.src) { fila(c.top, -1); fila(c.bot, 1); } // la acometida entra por abajo y sale hacia arriba
  else { fila(c.top, 1); fila(c.bot, -1); }
  memoT.set(key, out); return out;
}
export function termPos(P, it, c, tid) {
  const t = localTerms(c).find(t => t.id === tid); if (!t) return null;
  const p = itemPos(P, it, c); return { x: p.x + t.x, y: p.y + t.y, z: c.mount === 'door' ? P.enc.d - 64 : p.z + t.z, v: t.v, s: c.mount === 'field' ? 1 : t.s };
}
export const K = (i, t) => i + '|' + t;
export const unK = k => { const j = k.indexOf('|'); return [k.slice(0, j), k.slice(j + 1)]; };
export const nomItem = it => it.pos ? `${it.tag}:${it.pos}` : it.tag;

/* ---------- puentes enchufables ---------- */
/* it.pts = { borne: id del equipo vecino }. Une el mismo borne de portafusibles o relés iguales puestos lado a lado. */
export const puentes = (P, cat) => { const m = new Map(P.items.map(i => [i.id, i])), l = []; for (const a of P.items) for (const [t, id] of Object.entries(a.pts || {})) { const b = m.get(id), c = cat.get(a.ref); if (b && b !== a && b.ref === a.ref && c?.pte?.includes(t)) l.push({ a, b, t }); } return l; };
export const juntos = (cat, a, b) => a.rail === b.rail && Math.abs(Math.abs(a.x - b.x) - cat.get(a.ref).w) < 1.5;
export function filaDePuente(P, cat, it) { // equipos iguales que están pegados a este, en orden
  const l = P.items.filter(i => i.ref === it.ref && i.rail === it.rail).sort((a, b) => a.x - b.x); let i = l.indexOf(it), j = i; while (i > 0 && juntos(cat, l[i - 1], l[i])) i--; while (j < l.length - 1 && juntos(cat, l[j], l[j + 1])) j++; return l.slice(i, j + 1);
}
export function tiraPuente(P, cat, it, t) { // todos los que comparten el puente en ese borne
  const l = puentes(P, cat).filter(q => q.t === t), v = new Set([it]); let n = 0; while (n !== v.size) { n = v.size; for (const q of l) if (v.has(q.a) || v.has(q.b)) { v.add(q.a); v.add(q.b); } } return [...v].sort((a, b) => a.x - b.x);
}
export function ponerPuente(l, t, si) { l.forEach((i, n) => { const p = { ...i.pts }; delete p[t]; if (si && n) p[t] = l[n - 1].id; if (Object.keys(p).length) i.pts = p; else delete i.pts; }); }
export function soltarPuentes(P, ids) { for (const i of P.items) for (const [t, id] of Object.entries(i.pts || {})) if (ids.has(id)) { delete i.pts[t]; if (!Object.keys(i.pts).length) delete i.pts; } }

/* ---------- redes ---------- */
export function analizar(P, cat) {
  const par = new Map(), find = k => { let r = k; while (par.get(r) !== r) r = par.get(r); while (par.get(k) !== r) { const n = par.get(k); par.set(k, r); k = n; } return r; };
  const uni = (a, b) => { if (!par.has(a) || !par.has(b)) return; a = find(a); b = find(b); if (a !== b) par.set(b, a); };
  const byId = new Map(P.items.map(i => [i.id, i])), C = it => cat.get(it.ref);
  const items = P.items.filter(C);
  for (const it of items) for (const t of [...C(it).top, ...C(it).bot]) par.set(K(it.id, t), K(it.id, t));
  for (const it of items) for (const g of C(it).bridge || []) for (let i = 1; i < g.length; i++) uni(K(it.id, g[0]), K(it.id, g[i]));
  for (const it of items) if (it.pte && byId.get(it.pte)) uni(K(it.id, 'a'), K(it.pte, 'a'));
  for (const { a, b, t } of puentes(P, cat)) uni(K(a.id, t), K(b.id, t));
  for (const w of P.wires) uni(w.a, w.b);
  const nets = new Map(), netOf = k => par.has(k) ? nets.get(find(k)) : null;
  for (const k of par.keys()) { const r = find(k); if (!nets.has(r)) nets.set(r, { id: r, keys: [], wires: [], pot: null, label: '', prot: null, from: null, items: new Set() }); const n = nets.get(r); n.keys.push(k); n.items.add(unK(k)[0]); }
  for (const w of P.wires) { const n = netOf(w.a); if (n) n.wires.push(w); }
  const conf = [];
  const poner = (n, pot, de, prot) => {
    if (!n) return false;
    if (n.pot) { if (n.pot !== pot && n.pot !== 'S' && pot !== 'S') conf.push({ net: n, a: n.pot, b: pot, de }); return false; }
    n.pot = pot; n.from = de; n.prot = prot; return true;
  };
  /* propagación desde las acometidas; cada equipo de paso abre una etapa de numeración */
  let etapa = 0, nps = 0, ns = 0; const orden = [], cola = [], visto = new Set(), emitio = new Set();
  const LET = { L1: 'R', L2: 'S', L3: 'T', N: 'N' };
  const etiquetar = (n, k, ps) => {
    if (n.pot === 'PE') n.label = 'TP000';
    else if (LET[n.pot]) n.label = `${LET[n.pot]}-${String(k).padStart(3, '0')}`;
    else if (ps && n.pot === '0V') n.label = `F-${ps.n}00`;
    else if (ps && n.pot === '+24') n.label = `F-${ps.n}${String(++ps.k).padStart(2, '0')}`;
    else if (n.pot === 'ASi+' || n.pot === 'ASi-') n.label = n.pot === 'ASi+' ? 'A-001' : 'A-002';
    else { ns++; n.label = `A-${String(100 + ns)}`; }
    n.ps = ps;
  };
  const encolar = (ns_, de) => { const s = new Set(); for (const n of ns_) for (const id of n.items) if (id !== de) s.add(id); for (const it of items) if (s.has(it.id)) cola.push(it.id); };
  const emitir = it => {
    const c = C(it); if (emitio.has(it.id)) return; emitio.add(it.id);
    const nn = [], ps = c.src ? null : { n: ++nps, k: 0 }, k = etapa++;
    if (!c.src) etapa--;
    for (const [t, pot] of Object.entries(c.emit)) { const n = netOf(K(it.id, t)); if (poner(n, pot, it.id, null)) { etiquetar(n, k, ps); if (pot !== 'PE') nn.push(n); } }
    encolar(nn, it.id);
  };
  const correr = () => {
    while (cola.length) {
      const id = cola.shift(), it = byId.get(id), c = C(it); if (!visto.has(id)) { visto.add(id); orden.push(id); }
      const nn = []; let k = null;
      for (const [a, b] of c.links || []) {
        const A = netOf(K(id, a)), B = netOf(K(id, b)); let o, d;
        if (A.pot && !B.pot) [o, d] = [A, B]; else if (B.pot && !A.pot) [o, d] = [B, A];
        else { if (A !== B && A.pot && B.pot && c.power && A.pot !== 'S' && B.pot !== 'S' && A.pot !== B.pot && (c.kind !== 'cont' || A.from === id || B.from === id)) /* un inversor de giro cruza fases a propósito */ conf.push({ net: B, a: A.pot, b: B.pot, de: id }); continue; }
        if (d.wires.length === 0 && d.keys.length === 1) { d.pot = o.pot; d.from = id; d.prot = c.prot ? corriente(c, it.o) : o.prot; d.mudo = true; d.label = ''; continue; }
        const dc = o.pot === '+24' || o.pot === '0V', paso = c.prot || (c.power && c.kind !== 'cont');
        poner(d, dc && !paso ? 'S' : o.pot, id, c.prot ? corriente(c, it.o) : o.prot);
        if (!dc && k === null && LET[d.pot]) k = etapa++;
        etiquetar(d, k ?? 0, dc && paso ? o.ps : null); nn.push(d);
      }
      if (c.emit && !c.src && !emitio.has(id) && Object.keys(c.sup || {}).some(t => netOf(K(id, t))?.pot)) emitir(it);
      for (const t of c.load || []) { const n = netOf(K(id, t)); if (n && !n.pot && n.wires.length) { poner(n, 'S', id, null); n.label = `${t}-${String(P.items.filter(x => C(x)?.load && P.items.indexOf(x) <= P.items.indexOf(it)).length).padStart(3, '0')}`; nn.push(n); } }
      if (nn.length) encolar(nn, id);
    }
  };
  for (const it of items) if (C(it).src) { visto.add(it.id); orden.push(it.id); emitir(it); correr(); }
  for (const it of items) if (C(it).emit && !emitio.has(it.id)) { if (!visto.has(it.id)) { visto.add(it.id); orden.push(it.id); } emitir(it); correr(); }
  /* señales que quedaron sin alimentación directa */
  for (const it of items) for (const t of [...C(it).top, ...C(it).bot]) { const n = netOf(K(it.id, t)); if (n && !n.pot && n.wires.length) { n.pot = 'S'; n.from = it.id; if ((C(it).pe || []).includes(t) || C(it).col === 'pe') { n.pot = 'PE'; n.label = 'TP000'; } else etiquetar(n, 0, null); encolar([n], null); correr(); } }
  for (const w of P.wires) if (w.num) { const n = netOf(w.a); if (n) n.label = w.num; }
  for (const it of items) if (!visto.has(it.id)) orden.push(it.id);
  return { nets: [...nets.values()], netOf, orden, conf, byId, C, items, energ: visto };
}

/* ---------- marcas ---------- */
/* La marca es del punto eléctrico: la comparten todos los cables unidos por un borne o un PTFIX, y cambia al pasar por un equipo. */
export function marcar(P, A, w, t) { const n = A.netOf(w.a); if (!n) return 0; t = String(t ?? '').trim(); for (const x of n.wires) if (t) x.num = t; else delete x.num; return n.wires.length; }
export function marcasSerie(t, n) { // «R-010» con 3 conductores: R-010, R-011, R-012. También acepta la lista separada por comas
  const l = String(t || '').split(',').map(s => s.trim()).filter(Boolean); if (!l.length) return Array(n).fill('');
  while (l.length < n) { const m = l[l.length - 1].match(/^(.*?)(\d+)(\D*)$/); l.push(m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') + m[3] : `${l[l.length - 1]}-${l.length + 1}`); } return l.slice(0, n);
}

/* ---------- ruteo por canaletas ---------- */
export function rutear(P, cat) {
  const H = P.ducts.filter(d => d.o === 'h'), V = P.ducts.filter(d => d.o === 'v');
  const nodes = [], onD = new Map(P.ducts.map(d => [d.id, []]));
  for (const h of H) for (const v of V) {
    const x = v.x + v.w / 2, y = h.y + h.w / 2;
    if (x >= h.x - v.w && x <= h.x + h.len + v.w && y >= v.y - h.w && y <= v.y + v.len + h.w) { const n = { i: nodes.length, x, y, h: h.id, v: v.id }; nodes.push(n); onD.get(h.id).push(n); onD.get(v.id).push(n); }
  }
  const eje = d => d.o === 'h' ? { y: d.y + d.w / 2 } : { x: d.x + d.w / 2 };
  const entrada = p => {
    const c = [];
    for (const h of H) if (p.x >= h.x - 25 && p.x <= h.x + h.len + 25) { const y = eje(h).y, dy = (y - p.y) * p.s; c.push({ d: h, x: Math.min(Math.max(p.x, h.x + 4), h.x + h.len - 4), y, cost: dy > 0 ? dy : 260 - dy * 1.5 }); }
    for (const v of V) if (p.y >= v.y && p.y <= v.y + v.len) { const x = eje(v).x; c.push({ d: v, x, y: p.y, cost: 120 + Math.abs(x - p.x) * 1.6 }); }
    return c.sort((a, b) => a.cost - b.cost)[0];
  };
  const byId = new Map(P.items.map(i => [i.id, i]));
  // en la canaleta cada color tiene su carril, siempre en el mismo orden: así van paralelos y en grupos
  const ORDEN = ['azul', 'negro', 'rojo', 'blanco', 'verde-amarillo', 'café', 'celeste', 'gris'], pos = c => { const i = ORDEN.indexOf(c); return i < 0 ? ORDEN.length : i; };
  const carriles = [...new Set(P.wires.map(w => w.color))].sort((a, b) => pos(a) - pos(b) || String(a).localeCompare(String(b)));
  const out = new Map(), uso = new Map(P.ducts.map(d => [d.id, 0]));
  P.wires.forEach(w => {
    const [ia, ta] = unK(w.a), [ib, tb] = unK(w.b), A = byId.get(ia), B = byId.get(ib); if (!A || !B) return;
    const ca = cat.get(A.ref), cb = cat.get(B.ref), p = ca && termPos(P, A, ca, ta), q = cb && termPos(P, B, cb, tb); if (!p || !q) return;
    const k = carriles.indexOf(w.color), f1 = carriles.length > 1 ? k / (carriles.length - 1) : .5;
    const sale = t => t.v ? [t.x + t.v[0], t.y + t.v[1], t.z + t.v[2]] : [t.x, t.y + t.s * 9, t.z + 2], ps = sale(p), qs = sale(q);
    const E = entrada({ ...p, x: ps[0] }), F = entrada({ ...q, x: qs[0] }); let mid = [], usados = [];
    if (E && F) {
      if (E.d === F.d) { mid = [[E.x, E.y, E.d], [F.x, F.y, F.d]]; usados = [E.d]; }
      else {
        const dist = nodes.map(() => Infinity), prev = [], done = new Set();
        for (const n of onD.get(E.d.id)) dist[n.i] = Math.abs(n.x - E.x) + Math.abs(n.y - E.y);
        for (; ;) { let u = -1; nodes.forEach((n, i) => { if (!done.has(i) && dist[i] < (u < 0 ? Infinity : dist[u])) u = i; }); if (u < 0) break; done.add(u); const n = nodes[u]; for (const d of [n.h, n.v]) for (const m of onD.get(d)) { const g = dist[u] + Math.abs(n.x - m.x) + Math.abs(n.y - m.y); if (g < dist[m.i] - 1e-6) { dist[m.i] = g; prev[m.i] = u; } } }
        let best = -1, bd = Infinity; for (const n of onD.get(F.d.id)) { const g = dist[n.i] + Math.abs(n.x - F.x) + Math.abs(n.y - F.y); if (g < bd) { bd = g; best = n.i; } }
        if (best >= 0) { const pts = []; for (let u = best; u !== undefined; u = prev[u]) pts.unshift(nodes[u]); mid = [[E.x, E.y, E.d], ...pts.map(n => [n.x, n.y, null, n]), [F.x, F.y, F.d]]; const s = new Set([E.d, F.d]); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = a.h === b.h ? a.h : a.v === b.v ? a.v : null; if (d) s.add(P.ducts.find(x => x.id === d)); } usados = [...s]; }
      }
    }
    const pts = [[p.x, p.y, p.z]];
    const lz = d => 7 + .6 * Math.max(4, (d?.h || 60) - 18) + k * .35, off = d => (f1 - .5) * Math.max(0, (d?.w || 40) - 10);
    pts.push(ps);
    if (mid.length) {
      const z = lz(usados[0]), o = off(usados[0]);
      const m = mid.map(([x, y, d, n]) => n ? [x + o, y + o] : d.o === 'h' ? [x, y + o] : [x + o, y]);
      const cruza = (P0, X, Y, d) => d.o === 'h' ? [X, P0[1] < Y ? d.y - 4 : d.y + d.w + 4] : [P0[0] < X ? d.x - 4 : d.x + d.w + 4, Y];
      const e = cruza(pts[1], ...m[0], mid[0][2]), last = m.length - 1, qv = qs, g = cruza(qv, ...m[last], mid[last][2]);
      pts.push([e[0], e[1], Math.max(z, p.z * .75)]); m.forEach(([x, y]) => pts.push([x, y, z])); pts.push([g[0], g[1], Math.max(z, q.z * .75)]);
    } else if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 30) pts.push([p.x, (p.y + p.s * 25 + q.y + q.s * 25) / 2, Math.max(p.z, q.z)], [q.x, (p.y + p.s * 25 + q.y + q.s * 25) / 2, Math.max(p.z, q.z)]);
    pts.push(qs, [q.x, q.y, q.z]);
    const pp = pts.filter((a, i) => !i || Math.hypot(a[0] - pts[i - 1][0], a[1] - pts[i - 1][1], a[2] - pts[i - 1][2]) > .5);
    let L = 0; for (let i = 1; i < pp.length; i++) L += Math.hypot(pp[i][0] - pp[i - 1][0], pp[i][1] - pp[i - 1][1], pp[i][2] - pp[i - 1][2]);
    const campo = ca.mount === 'field' ? A : cb.mount === 'field' ? B : null;
    if (campo) L += (campo.dist ?? 5) * 1000;
    L += w.extra ?? 40;
    for (const d of usados) uso.set(d.id, uso.get(d.id) + Math.PI * OD[w.mm] ** 2 / 4);
    out.set(w.id, { pts: pp, largo: Math.ceil(L / 10) * 10, sinCanal: !mid.length && !campo });
  });
  const lleno = new Map(P.ducts.map(d => [d.id, uso.get(d.id) / ((d.w - 4) * (d.h - 4)) * 100]));
  return { rutas: out, lleno };
}

/* ---------- colocación en riel ---------- */
export function huecos(P, cat, rail, sin) {
  const placa = i => { const c = cat.get(i.ref); return c.mount === 'plate' && Math.abs(i.y - rail.y) < c.h / 2 + 45; }; // lo atornillado a la placa también ocupa
  const oc = P.items.filter(i => i.id !== sin && cat.get(i.ref) && (i.rail === rail.id || placa(i))).map(i => { const w = cat.get(i.ref).w; return [i.x - w / 2, i.x + w / 2]; }).filter(([a, b]) => b > rail.x && a < rail.x + rail.len).sort((a, b) => a[0] - b[0]);
  const g = []; let x = rail.x; for (const [a, b] of oc) { if (a > x + .01) g.push([x, a]); x = Math.max(x, b); } if (x < rail.x + rail.len) g.push([x, rail.x + rail.len]); return g;
}
export function encajar(P, cat, rail, w, x, sin) {
  let best = null; for (const [a, b] of huecos(P, cat, rail, sin)) if (b - a >= w - .01) {
    let c = Math.min(Math.max(x, a + w / 2), b - w / 2);
    if (c - w / 2 - a < 6) c = a + w / 2; else if (b - c - w / 2 < 6 && b < rail.x + rail.len - .5) c = b - w / 2;
    if (!best || Math.abs(c - x) < Math.abs(best - x)) best = c;
  } return best;
}
let reservadas = [];
export const reservar = l => { reservadas = l; }; // etiquetas ya usadas en los otros tableros de la misma máquina
export function nuevoTag(P, cat, c) {
  if (!c.prefix) return ''; const s = new Set([...P.items.map(i => i.tag), ...reservadas]); const f = n => ['PLC', 'HMI'].includes(c.prefix) ? `${c.prefix}-${String(n).padStart(2, '0')}` : ['X', 'PTFX'].includes(c.prefix) ? `${c.prefix}-${String(n).padStart(3, '0')}` : `${c.prefix}-${String(n).padStart(2, '0')}`;
  let n = 1; while (s.has(f(n))) n++; return f(n);
}
/* rieles y canaletas que pisa un equipo atornillado a la placa */
export function estorban(P, cat, x, y, c, m = 0, my = m) {
  const x0 = x - c.w / 2 - m, x1 = x + c.w / 2 + m, y0 = y - c.h / 2 - my, y1 = y + c.h / 2 + my, out = [];
  for (const r of P.rails) if (r.x < x1 - 1 && r.x + r.len > x0 + 1) {
    const eq = P.items.filter(i => i.rail === r.id && cat.get(i.ref)).filter(i => { const q = cat.get(i.ref); return i.x - q.w / 2 < x1 - 1 && i.x + q.w / 2 > x0 + 1 && r.y - q.h / 2 < y1 - 1 && r.y + q.h / 2 > y0 + 1; });
    if (eq.length) out.push({ t: eq.slice(0, 2).map(nomItem).filter(Boolean).join(', ') || 'un tope', r, eq }); if (r.y - 17.5 < y1 - 1 && r.y + 17.5 > y0 + 1) out.push({ t: 'un riel', r });
  }
  for (const d of P.ducts) { const h = d.o === 'h', w = h ? d.len : d.w, a = h ? d.w : d.len; if (d.x < x1 - 1 && d.x + w > x0 + 1 && d.y < y1 - 1 && d.y + a > y0 + 1) out.push({ t: 'una canaleta', d }); }
  return out;
}
/* corta los rieles y canaletas horizontales que pisa el equipo; devuelve lo que no pudo despejar */
export function hacerEspacio(P, cat, x, y, c, nid, m = 25) {
  const q = estorban(P, cat, x, y, c, m, Math.min(m, 8)), no = [], x0 = x - c.w / 2 - m, x1 = x + c.w / 2 + m;
  for (const e of q) if (e.eq) no.push(e.t); else if (e.d?.o === 'v') { if (estorban({ rails: [], ducts: [e.d], items: [] }, cat, x, y, c).length) no.push('una canaleta vertical'); }
  if (no.length) return no;
  for (const e of q) {
    const o = e.r || e.d; if (e.d?.o === 'v') continue; const fin = o.x + o.len, izq = x0 - o.x, der = fin - x1, lista = e.r ? P.rails : P.ducts, tr = [];
    const con = (a, b) => e.r && P.items.some(i => i.rail === o.id && i.x > a && i.x < b);
    if (izq >= 60 || con(o.x, x0)) tr.push({ ...o, len: izq }); if (der >= 60 || con(x1, fin)) tr.push({ ...o, id: tr.length ? nid('s') : o.id, x: x1, len: der });
    if (e.r) for (const i of P.items) if (i.rail === o.id && tr[1] && i.x > x) i.rail = tr[1].id;
    lista.splice(lista.indexOf(o), 1, ...tr);
  }
  return [];
}
/* lo que va a terreno sale por bornes: cables que unen un equipo de terreno con uno del tablero sin pasar por una bornera */
const SALIDA = ['borne', 'bpiso', 'fusb', 'acom', 'barra'];
export function sinBornera(P, cat) {
  const m = new Map(P.items.map(i => [i.id, i])), q = k => cat.get(m.get(unK(k)[0])?.ref);
  return P.wires.filter(w => { const a = q(w.a), b = q(w.b); return a && b && (a.mount === 'field') !== (b.mount === 'field') && !SALIDA.includes((a.mount === 'field' ? b : a).kind); });
}
/* corta cada uno de esos cables e intercala un borne de paso al final del tablero (riel de más abajo). Fuerza y mando van en tiras separadas. Devuelve los bornes puestos y cuántos cables no cupieron */
export function porBornera(P, cat, nid, solo) {
  const L = sinBornera(P, cat).filter(w => !solo || solo.has(w.id)), puestos = []; let faltan = 0; if (!L.length) return { puestos, faltan };
  const it = k => P.items.find(i => i.id === unK(k)[0]), campo = k => cat.get(it(k).ref).mount === 'field', A = analizar(P, cat), DC = ['+24', '0V', 'S', 'ASi+', 'ASi-'], esBorne = i => cat.get(i.ref)?.kind === 'borne';
  const clase = p => p === 'PE' ? 'PE' : !p || DC.includes(p) ? 'mando' : 'fuerza', an = i => cat.get(i.ref).w, rieles = [...P.rails].sort((a, b) => a.y - b.y), nueva = {};
  const tiraDe = cl => { // la tira que ya lleva a terreno ese tipo de cable
    if (nueva[cl]) return nueva[cl]; const v = P.wires.flatMap(w => [[w.a, w.b], [w.b, w.a]]).find(([x, y]) => it(x) && it(y) && esBorne(it(x)) && campo(y) && clase(A.netOf(x)?.pot) === cl); if (v) return nueva[cl] = it(v[0]).tag;
    return nueva[cl] = cl === 'PE' ? tiraDe('fuerza') : nuevoTag(P, cat, cat.get('borne25'));
  };
  for (const w of L) {
    const n = A.netOf(w.a), pe = n?.pot === 'PE', ref = w.mm > 4 || (n?.prot || 0) > 24 && !pe ? 'borne10' : pe ? 'bornePE' : n?.pot === 'N' ? 'borneN' : 'borne25', c = cat.get(ref); if (w.mm > c.maxmm) { faltan++; continue; }
    const tag = tiraDe(clase(n?.pot)), tira = P.items.filter(i => i.tag === tag && esBorne(i)).sort((a, b) => a.pos - b.pos), u = tira.at(-1); let rail, x = null;
    for (const r of u ? [P.rails.find(r => r.id === u.rail), ...rieles.filter(r => r.id !== u.rail)] : rieles) {
      if (!r) continue; const en = P.items.filter(i => i.rail === r.id && cat.get(i.ref)).sort((a, b) => a.x - b.x), z = u?.rail === r.id ? u : en.at(-1), ini = z ? z.x + an(z) / 2 : r.x, sig = z && en[en.indexOf(z) + 1], tope = sig && cat.get(sig.ref).kind === 'tope' && sig.x - an(sig) / 2 < ini + 2 ? sig : null;
      if (!z) { x = encajar(P, cat, r, c.w, r.x + c.w / 2); } else {
        const lim = en[en.indexOf(tope || z) + 1], fin = lim ? lim.x - an(lim) / 2 : r.x + r.len; // el tope que cierra la tira se corre para dejar sitio
        if (ini + c.w + (tope ? an(tope) : 0) <= fin + .01) { x = ini + c.w / 2; if (tope) tope.x = Math.max(tope.x, ini + c.w + an(tope) / 2); }
      }
      if (x !== null) { rail = r; break; }
    }
    if (!rail) { faltan++; continue; }
    const b = { id: nid('i'), ref, tag, o: { ...(c.def || {}) }, rail: rail.id, x, pos: (u?.pos || 0) + 1 }; P.items.push(b); puestos.push(b);
    const l = campo(w.b) ? 'b' : 'a', f = 'f' + l, dentro = c.ojo ? 'ojo' : 'puntera', s = { ...w, id: nid('w') }; s.a = K(b.id, 'b'); s.b = w[l]; s.fa = dentro; s.fb = w[f]; if (l === 'a') { w.a = w.b; w.fa = w.fb; } w.b = K(b.id, 'a'); w.fb = dentro; P.wires.push(s);
  }
  const ult = puestos.at(-1); if (ult) { // cierra la tira con su tope si quedó abierta
    const c = cat.get('tope'), r = P.rails.find(r => r.id === ult.rail), en = P.items.filter(i => i.rail === r.id && cat.get(i.ref) && i.x > ult.x); if (!en.length) { const x = encajar(P, cat, r, c.w, ult.x + an(ult) / 2 + c.w / 2); if (x !== null && x > ult.x) P.items.push({ id: nid('i'), ref: 'tope', tag: '', o: {}, rail: r.id, x }); }
  }
  return { puestos, faltan };
}
/* reemplaza un equipo por otro en el mismo lugar y conserva sus cables: pasan al borne del mismo nombre o al de la misma posición */
export function cambiarEquipo(P, cat, it, ref, nid, o = {}) {
  const a = cat.get(it.ref), c = cat.get(ref), n = { ...it, ref, o: { ...(c.def || {}), ...o } }, val = c.opts?.In, In = o.In ?? it.o?.In; delete n.cod; delete n.rail; delete n.y; delete n.pts; soltarPuentes(P, new Set([it.id]));
  if (val && In) n.o.In = val.find(v => v >= +In) ?? val[val.length - 1];
  if (c.prefix !== a.prefix) n.tag = nuevoTag({ items: P.items.filter(i => i !== it) }, cat, c);
  const r = P.rails.find(r => r.id === it.rail), M = c.mount === 'din' ? 0 : 10;
  if (r && ['din', 'plate'].includes(c.mount)) { // se abre lugar corriendo lo que está a la derecha en el mismo riel
    const an = i => cat.get(i.ref)?.w || 0, ot = P.items.filter(i => i !== it && i.rail === r.id).sort((p, q) => p.x - q.x); let izq = ot.filter(i => i.x < it.x), der = ot.filter(i => i.x > it.x);
    if (M && izq.every(i => cat.get(i.ref)?.kind === 'tope')) { der = [...izq, ...der]; izq = []; }
    const x0 = izq.length ? izq.at(-1).x + an(izq.at(-1)) / 2 : r.x, X = izq.length || c.mount === 'din' ? Math.max(x0 + M + c.w / 2, it.x - a.w / 2 + c.w / 2) : x0 + c.w / 2, fin = r.x + r.len, xs = []; let p = X + c.w / 2 + M;
    for (const i of der) { const x = Math.max(p + an(i) / 2, i.x); xs.push(x); p = x + an(i) / 2; } p = fin; for (let k = der.length - 1; k >= 0; k--) { xs[k] = Math.min(xs[k], p - an(der[k]) / 2); p = xs[k] - an(der[k]) / 2; }
    if (p < X + c.w / 2 + M - .01 || X + c.w / 2 > fin + .01) return null; der.forEach((i, k) => { i.x = xs[k]; }); n.x = X; if (c.mount === 'din') n.rail = r.id; else n.y = r.y;
  } else if (a.mount === c.mount) n.y = it.y; else { let ok = false; for (const q of c.mount === 'din' ? P.rails : []) { const x = encajar(P, cat, q, c.w, it.x); if (x !== null) { n.x = x; n.rail = q.id; ok = true; break; } } if (!ok) return null; }
  const pasa = t => { if (c.top.includes(t) || c.bot.includes(t)) return t; for (const l of ['top', 'bot']) { const i = a[l].indexOf(t); if (i >= 0) return c[l][i]; } }, fuera = [];
  for (const w of P.wires) for (const [l, f] of [['a', 'fa'], ['b', 'fb']]) { const [i, t] = unK(w[l]); if (i !== it.id) continue; const q = pasa(t); if (!q) { fuera.push(w); continue; } w[l] = K(i, q); if (c.ojo && w[f] === 'puntera') w[f] = 'ojo'; else if (a.ojo && !c.ojo && w[f] === 'ojo') w[f] = 'puntera'; }
  P.wires = P.wires.filter(w => !fuera.includes(w)); P.items[P.items.indexOf(it)] = n; if (n.y !== undefined && c.mount === 'plate') hacerEspacio(P, cat, n.x, n.y, c, nid, M); return n;
}
/* distribución automática: canaletas perimetrales y un riel entre cada par de canaletas horizontales */
export function estructura(W, H, prof, altos) {
  const cw = W >= 600 ? 40 : 25, ch = prof >= 250 ? 80 : 60, m = 10, rails = [], ducts = []; let n = 0; const id = p => p + (++n);
  const alt = altos || (() => { const libre = H - 2 * m - cw, k = Math.max(1, Math.round(libre / 215)); return Array(k).fill((libre - k * cw) / k); })();
  ducts.push({ id: id('c'), o: 'v', x: m, y: m, len: H - 2 * m, w: cw, h: ch }, { id: id('c'), o: 'v', x: W - m - cw, y: m, len: H - 2 * m, w: cw, h: ch });
  let y = H - m - cw; ducts.push({ id: id('c'), o: 'h', x: m + cw, y, len: W - 2 * (m + cw), w: cw, h: ch });
  for (const a of alt) { rails.push({ id: id('r'), x: m + cw + 8, y: y - a / 2, len: W - 2 * (m + cw + 8) }); y -= a + cw; ducts.push({ id: id('c'), o: 'h', x: m + cw, y, len: W - 2 * (m + cw), w: cw, h: ch }); }
  return { rails, ducts };
}

/* ---------- sección automática ---------- */
export function seccionPara(In, temp = 40, min = 0) { if (!In) return null; return MM.find(m => m >= min && AMP[m] * FTEMP[temp] >= In) || MM[MM.length - 1]; }

/* ---------- revisión ---------- */
export function revisar(P, cat, A, R) {
  const out = [], e = (sev, msg, sel) => out.push({ sev, msg, sel }), nom = id => nomItem(A.byId.get(id) || { tag: '?' });
  const vis = new Set();
  const arriba = it => { const l = [], v = new Set([it.id]); let q = [it]; while (q.length) { const s = []; for (const x of q) for (const t of [...A.C(x).top, ...A.C(x).bot]) { const n = A.netOf(K(x.id, t)), d = n?.pot !== 'PE' && n?.from && A.byId.get(n.from); if (d && !v.has(d.id) && A.C(d)) { v.add(d.id); l.push(d); s.push(d); } } q = s; } return l; };
  const sube = new Map(); for (const i of A.items) if (A.C(i).power || ['vdf', 'psu'].includes(A.C(i).kind)) sube.set(i.id, arriba(i));
  const primeras = d => A.items.filter(i => A.C(i).prot && sube.get(i.id)?.includes(d) && !sube.get(i.id).some(x => A.C(x).prot && sube.get(x.id)?.includes(d))), sumaBajo = d => primeras(d).reduce((t, i) => t + (corriente(A.C(i), i.o) || 0), 0); // protecciones que siguen después de un equipo
  for (const c of A.conf) { const k = [c.a, c.b].sort() + c.net.id; if (vis.has(k)) continue; vis.add(k); e(2, `Cortocircuito: ${POTNOM[c.a]} y ${POTNOM[c.b]} quedan unidos en ${[...c.net.items].slice(0, 4).map(nom).join(', ')}.`, { t: 'item', id: [...c.net.items][0] }); }
  const f = FTEMP[P.temp] || 1, hilos = new Map();
  for (const w of P.wires) {
    for (const k of [w.a, w.b]) hilos.set(k, (hilos.get(k) || 0) + 1);
    const n = A.netOf(w.a); if (!n) continue; const de = `${nom(unK(w.a)[0])}:${unK(w.a)[1].trim()} → ${nom(unK(w.b)[0])}:${unK(w.b)[1].trim()}`;
    if (n.prot && n.pot !== 'PE' && AMP[w.mm] * f < n.prot) e(1, `Conductor ${n.label} (${de}) de ${String(w.mm).replace('.', ',')} mm² admite ${(AMP[w.mm] * f).toFixed(1).replace('.', ',')} A y su protección es de ${String(n.prot).replace('.', ',')} A.${n.prot > AMP[MM[MM.length - 1]] * f ? ' Para esa corriente usa barras o cables en paralelo.' : ''}`, { t: 'wire', id: w.id });
    if (!n.prot && n.pot !== 'PE') { // sin protección antes: al menos la corriente del equipo más chico de los que une
      const I = Math.min(...[w.a, w.b].map(k => { const i = A.byId.get(unK(k)[0]), c = i && A.C(i); return c?.power && Math.min(corriente(c, i.o) || Infinity, !c.prot && sumaBajo(i) || Infinity) || Infinity; })), cab = AMP[w.mm] * f;
      if (I < Infinity && cab < I) e(1, `Conductor ${n.label} (${de}) de ${String(w.mm).replace('.', ',')} mm² admite ${cab.toFixed(1).replace('.', ',')} A y el equipo es de ${String(I).replace('.', ',')} A.${I > AMP[MM[MM.length - 1]] * f ? ' Para esa corriente usa barras o cables en paralelo.' : ''}`, { t: 'wire', id: w.id });
    }
    if (n.pot === 'PE' && w.color !== 'verde-amarillo') e(1, `La tierra ${de} no es verde-amarillo.`, { t: 'wire', id: w.id });
    if (n.pot !== 'PE' && w.color === 'verde-amarillo') e(2, `${de} usa verde-amarillo y no es tierra.`, { t: 'wire', id: w.id });
    for (const k of [w.a, w.b]) { const i = A.byId.get(unK(k)[0]) || {}, c = A.C(i), mx = c?.mmIn?.[i.o?.In] ?? c?.maxmm; if (mx && w.mm > mx) e(1, `${nom(unK(k)[0])} admite hasta ${mx} mm² y recibe ${w.mm} mm².`, { t: 'wire', id: w.id }); }
    if (R.rutas.get(w.id)?.sinCanal) e(0, `${de} no pasa por canaleta.`, { t: 'wire', id: w.id });
  }
  for (const [k, n] of hilos) if (n > 2) e(1, `${nom(unK(k)[0])}:${unK(k)[1].trim()} tiene ${n} conductores en un mismo borne; agrega un borne o un distribuidor.`, { t: 'item', id: unK(k)[0] });
  const usadas = new Map(); for (const n of A.nets) if (n.wires.length && n.label && n.pot !== 'PE') usadas.set(n.label, [...(usadas.get(n.label) || []), n]);
  for (const [t, l] of usadas) if (l.length > 1 && l.some(n => n.wires.some(w => w.num))) e(1, `La marca ${t} se repite en ${l.length} puntos que no están unidos: ${l.slice(0, 3).map(n => { const [i, b] = unK(n.wires[0].a); return `${nom(i)}:${b.trim()}`; }).join(', ')}.`, { t: 'wire', id: l[1].wires[0].id });
  for (const { a, b, t } of puentes(P, cat)) if (!juntos(cat, a, b)) e(1, `El puente del borne ${t} une ${nomItem(b)} con ${nomItem(a)}, que ya no están pegados. Júntalos o quita el puente.`, { t: 'item', id: a.id });
  // diferenciales según los pliegos RIC de la SEC
  for (const d of A.items) if (A.C(d).pol === 'sec') { const p = primeras(d), I = +d.o?.In; if (p.length === 1 && corriente(A.C(p[0]), p[0].o) > I) e(1, `${nomItem(d)} es de ${I} A y ${nomItem(p[0])}, que lo sigue, es de ${corriente(A.C(p[0]), p[0].o)} A.`, { t: 'item', id: d.id }); }
  // motores y equipos de terreno que quedaron cableados pero sin llegar a ninguna fase ni a un variador
  for (const i of A.items) { const c = A.C(i); if (!['motor', 'eq3f'].includes(c.id)) continue; const fases = c.top.filter(t => !(c.pe || []).includes(t)).map(t => ({ t, n: A.netOf(K(i.id, t)) })), sin = fases.filter(({ n }) => n?.wires?.length && !['L1', 'L2', 'L3', 'N'].includes(n.pot) && ![...n.items].some(x => A.C(A.byId.get(x)).kind === 'vdf')); if (sin.length) e(1, `${nomItem(i)} no recibe alimentación en ${sin.map(q => q.t).join(', ')}: revisa el camino desde su automático.`, { t: 'item', id: i.id }); }
  // lo que va a terreno sale por bornera
  { const g = new Map(); for (const w of sinBornera(P, cat)) { const [d, c] = [w.a, w.b].map(k => A.byId.get(unK(k)[0])).sort((x, y) => (A.C(x).mount === 'field') - (A.C(y).mount === 'field')), k = d.id + '|' + c.id; if (!g.has(k)) g.set(k, { d, c, w, n: 0 }); g.get(k).n++; }
    for (const { d, c, w, n } of g.values()) e(1, `${n === 1 ? 'Un cable sale' : `${n} cables salen`} directo de ${nomItem(d)} a ${nomItem(c)} en terreno. Debe${n === 1 ? '' : 'n'} pasar por una bornera al final del tablero.`, { t: 'wire', id: w.id }); }
  // el polo N de un equipo tetrapolar es para el neutro
  for (const i of A.items) if (A.C(i).power && A.C(i).top.includes('N')) {
    const m = A.C(i).top.filter(t => { const p = A.netOf(K(i.id, t))?.pot; return t === 'N' ? /^L\d/.test(p || '') : p === 'N'; }); if (m.length) e(1, `${nomItem(i)} tiene cruzado el neutro: ${m.map(t => `por ${t} entra ${POTNOM[A.netOf(K(i.id, t)).pot].toLowerCase()}`).join(' y ')}. El neutro va en el polo N.`, { t: 'item', id: i.id });
  }
  // orden de entrada: automático de caja moldeada, diferencial general y repartidor
  for (const r of A.items) if (A.C(r).kind === 'rep' && /^L\d/.test(A.netOf(K(r.id, A.C(r).top[0]))?.pot || '')) {
    const l = arriba(r).filter(i => A.C(i).power || A.C(i).kind === 'rep'); if (l.some(i => A.C(i).kind === 'rep')) continue;
    const va = [['un diferencial general', i => A.C(i).kind === 'rcd'], ['un automático de caja moldeada', i => A.C(i).kind === 'cm' && !A.C(i).na]], k = va.findIndex(([, f], n) => !l[n] || !f(l[n]));
    if (k >= 0 && !(l[0] && A.C(l[0]).dif)) e(1, `Entrada de ${nomItem(r)}: ${k ? `antes de ${nomItem(l[k - 1])}` : `antes de ${nomItem(r)}`} va ${va[k][0]}. Orden: caja moldeada, diferencial general y repartidor.`, { t: 'item', id: k ? l[k - 1].id : r.id });
  }
  // enchufes: automático y diferencial de 30 mA propios, después del repartidor
  for (const t of A.items) if (A.C(t).kind === 'enchufe') {
    const l = arriba(t); if (!l.length) continue; const n = l.findIndex(i => ['rep', 'acom'].includes(A.C(i).kind)), u = n < 0 ? l : l.slice(0, n), fa = [];
    if (!u.some(i => A.C(i).kind === 'mcb' || A.C(i).kind === 'rcd' && A.C(i).prot)) fa.push('un automático'); if (!u.some(i => A.C(i).kind === 'rcd' && i.o?.sens === '30 mA')) fa.push('un diferencial de 30 mA');
    if (fa.length) e(1, `Al enchufe ${nomItem(t)} le falta ${fa.join(' y ')} en su circuito.`, { t: 'item', id: t.id });
  }
  const difs = A.items.filter(i => A.C(i).kind === 'rcd');
  for (const d of difs) {
    const s = { t: 'item', id: d.id }, red = A.netOf(K(d.id, A.C(d).top[0])), I = +d.o?.In; if (!red?.pot) continue;
    const suma = sumaBajo(d);
    if (!A.C(d).prot && !(red.prot && red.prot <= I) && !(suma && suma <= I)) e(1, `${nomItem(d)} es de ${I} A y ${red.prot ? `su protección es de ${red.prot} A` : 'no tiene un termomagnético antes'}; los de abajo suman ${suma} A. RIC N°02, 6.2.6.`, s);
    for (const u of sube.get(d.id) || []) if (A.C(u).kind === 'rcd' && !/S$/.test(u.o?.sens || '')) e(1, `${nomItem(u)} y ${nomItem(d)} están en serie y pueden saltar juntos; usa uno selectivo (S) en ${nomItem(u)}. RIC N°05, 8.7.7.7.`, { t: 'item', id: u.id });
  }
  for (const [id, l] of sube) { const it = A.byId.get(id), c = A.C(it), tri = c.kind === 'vdf' && /^L/.test(c.sup?.L3 || ''); if (!['vdf', 'psu'].includes(c.kind)) continue; for (const u of l) if (A.C(u).kind === 'rcd' && u.o?.tipo && (tri ? u.o.tipo !== 'B' : u.o.tipo === 'AC')) e(1, `${nomItem(it)} depende de ${nomItem(u)}, que es clase ${u.o.tipo}; ${tri ? 'un variador trifásico puede necesitar clase B' : 'una carga no lineal pide clase A'}. RIC N°05, 7.8.3.`, { t: 'item', id: u.id }); }
  const tags = new Map(), clase = (p, s) => s === 'L' ? /^L\d/.test(p) : s === 'NL' ? p === 'N' || /^L\d/.test(p) : p === s || p === 'S';
  for (const it of A.items) {
    const c = A.C(it), n = nomItem(it), s = { t: 'item', id: it.id };
    if (c.kind !== 'tope') { if (tags.has(n)) e(1, `La etiqueta ${n} está repetida.`, s); tags.set(n, 1); }
    let faltan = [];
    for (const [t, pot] of Object.entries(c.sup || {})) { const N = A.netOf(K(it.id, t)); if (!N.wires.length) faltan.push(t.trim()); else if (N.pot && !clase(N.pot, pot)) e(2, `${n}: el borne ${t.trim()} espera ${pot === 'L' ? 'fase' : pot === 'NL' ? 'neutro o fase' : POTNOM[pot]} y recibe ${POTNOM[N.pot]}.`, s); }
    if (faltan.length) e(1, `${n}: falta conectar ${faltan.join(', ')}.`, s);
    for (const t of c.pe || []) if (!A.netOf(K(it.id, t)).wires.length) e(1, `${n}: falta la tierra (${t.trim()}).`, s);
    if (c.links && !c.sup && c.kind !== 'pulsador' && c.links.every(([a, b]) => !A.netOf(K(it.id, a)).wires.length && !A.netOf(K(it.id, b)).wires.length)) e(0, `${n} todavía no tiene conexiones.`, s);
    if (c.mount === 'din') { const r = P.rails.find(r => r.id === it.rail); if (r && (it.x - c.w / 2 < r.x - .5 || it.x + c.w / 2 > r.x + r.len + .5)) e(1, `${n} sobresale del riel.`, s); if (r) for (const d of P.ducts) if (d.o === 'h' && it.x > d.x && it.x < d.x + d.len) { const top = r.y + c.h / 2, bot = r.y - c.h / 2; if (top > d.y + 1 && bot < d.y + d.w - 1) { e(1, `${n} choca con una canaleta; separa el riel.`, s); break; } } }
    if (c.mount !== 'field' && c.mount !== 'door' && c.d + (c.mount === 'din' ? tipoRiel(P.rails.find(r => r.id === it.rail)).d : 0) + 20 > P.enc.d) e(1, `${n} mide ${c.d} mm de fondo y casi toca la puerta (gabinete de ${P.enc.d} mm).`, s);
    if (c.mount === 'plate') for (const o of A.items) if (o.id < it.id && A.C(o).mount === 'plate') { const q = A.C(o); if (Math.abs(o.x - it.x) < (q.w + c.w) / 2 - .5 && Math.abs(o.y - it.y) < (q.h + c.h) / 2 - .5) e(1, `${n} se superpone con ${nomItem(o)}.`, s); }
    if (c.mount === 'plate') { const q = estorban(P, cat, it.x, it.y, c); if (q.length) e(1, `${n} queda encima de ${[...new Set(q.map(x => x.t))].join(' y ')}. Selecciónalo y usa «Hacerle espacio», o muévelo.`, s); }
  }
  for (const d of P.ducts) { const p = R.lleno.get(d.id); if (p > 60) e(1, `Canaleta ${d.w}x${d.h} ocupada al ${Math.round(p)} %; conviene no pasar de 60 %.`, { t: 'duct', id: d.id }); }
  return out.sort((a, b) => b.sev - a.sev);
}

/* color y número sugeridos para un cable nuevo */
export const colorDe = pot => POTCOL[pot] || 'gris';
export { rating };
