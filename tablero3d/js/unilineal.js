// Plano unilineal: el árbol de alimentación en 220/380 V, con la misma hoja y rótulo que el multifilar.
import { Hoja, marco, X0, X1, Y1 } from './plano.js';
import { rating, codigo } from './catalogo.js';
import { K, nomItem } from './electrico.js';

const FASE = n => /^L[123]?$/.test(n?.pot || '');
const n1 = v => String(v).replace('.', ',');
const COL = 34, NIVEL = 34, ARRIBA = 40, NIV_MAX = 5;

/* árbol: cada interruptor cuelga del que lo alimenta, según los cables; lo que consume queda al final */
export function arbol(P, cat, A) {
  const items = P.items.map(it => ({ it, c: cat.get(it.ref) })).filter(x => x.c);
  const red = (it, t) => A.netOf(K(it.id, t));
  const serie = [], cargas = [];
  for (const { it, c } of items) {
    if (['acom', 'borne', 'ptfix', 'barra', 'rep', 'tope'].includes(c.kind) || c.sym === 'nada' || c.sym === 'dist' || c.sym === 'origen') continue;
    const pares = c.sym === 'polos' && c.links?.length ? c.links : null;
    if (pares && c.kind !== 'rele') { serie.push({ it, c, pares, hijos: [] }); continue; }
    const ent = [...c.top, ...c.bot].filter(t => !(c.load || []).includes(t) && FASE(red(it, t)));
    if (!ent.length) continue;
    const n = { it, c, ent, hijos: [] };
    if (c.load) serie.push({ ...n, pares: null }); else cargas.push(n);
  }
  // energiza desde la acometida hacia abajo; así da lo mismo por qué lado se cableó cada equipo
  const vivas = new Map(); // red -> nodo que la alimenta (null: la llegada)
  for (const { it, c } of items) if (c.kind === 'acom' || c.sym === 'origen') for (const t of [...c.top, ...c.bot]) { const n = red(it, t); if (FASE(n)) vivas.set(n, null); }
  const raiz = { hijos: [] }, puesto = new Set();
  const colgar = (n, padre, ent, sal) => { puesto.add(n); n.padre = padre; n.ent = ent; (padre || raiz).hijos.push(n); for (const t of sal) { const r = red(n.it, t); if (r && !vivas.has(r)) vivas.set(r, n); } };
  const salidas = n => n.pares ? n.pares.map(p => p[1]) : n.c.load;
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const n of serie) {
      if (puesto.has(n)) continue;
      const lados = n.pares ? [[n.pares.map(p => p[0]), n.pares.map(p => p[1])], [n.pares.map(p => p[1]), n.pares.map(p => p[0])]] : [[n.ent, n.c.load]];
      for (const [ent, sal] of lados) { const t = ent.find(t => vivas.has(red(n.it, t))); if (t === undefined) continue; colgar(n, vivas.get(red(n.it, t)), ent, sal); cambio = true; break; }
    }
    if (!cambio) { // sin acometida a la vista: el primero que tenga fases y nadie lo alimente es el general
      const s = serie.find(n => !puesto.has(n) && n.pares && n.pares.some(([a]) => FASE(red(n.it, a))) && !serie.some(m => m !== n && !puesto.has(m) && salidas(m).some(t => n.pares.some(([a]) => red(n.it, a) && red(m.it, t) === red(n.it, a)))));
      if (s) { colgar(s, null, s.pares.map(p => p[0]), s.pares.map(p => p[1])); cambio = true; }
    }
  }
  for (const n of cargas) { const t = n.ent.find(t => vivas.has(red(n.it, t))); const p = t === undefined ? null : vivas.get(red(n.it, t)); n.padre = p; (p || raiz).hijos.push(n); }
  for (const n of serie) { // motores y equipos colgados de un variador por sus fases U, V, W
    if (!n.c.load) continue;
    for (const { it, c } of items) if (c.sym === 'motor' && [...c.top, ...c.bot].some(t => n.c.load.some(u => red(it, t) && red(it, t) === red(n.it, u))) && !n.hijos.some(h => h.it === it)) n.hijos.push({ it, c, ent: c.top.filter(t => !(c.pe || []).includes(t)), hijos: [], padre: n });
  }
  return raiz.hijos;
}

/* conductor que llega a un nodo: fases + neutro + tierra con su sección */
function conductor(P, A, n) {
  const c = n.c, ks = [...n.ent, ...c.top.filter(t => t === 'N'), ...(c.pe || [])].map(t => K(n.it.id, t));
  const mm = Math.max(0, ...P.wires.filter(w => ks.includes(w.a) || ks.includes(w.b)).map(w => +w.mm || 0));
  const fases = n.ent.filter(t => FASE(A.netOf(K(n.it.id, t)))).length || n.ent.length;
  const neutro = [...c.top, ...c.bot].some(t => A.netOf(K(n.it.id, t))?.pot === 'N');
  return { fases, neutro, pe: !!c.pe?.length, mm };
}
const texto = q => `${q.fases}F${q.neutro ? '+N' : ''}${q.pe ? '+PE' : ''}${q.mm ? ' · ' + n1(q.mm) + ' mm²' : ''}`;

/* símbolos de 16 mm de alto, centrados en x, desde y */
function simbolo(h, n, x, y) {
  const c = n.c, L = (a, b, d, e, w = .35) => h.l(a, b, d, e, w);
  const contacto = () => { L(x, y, x, y + 4); L(x, y + 12, x, y + 16); L(x, y + 12, x - 4.5, y + 4.5, .5); };
  const cruz = () => { L(x - 1.2, y + 2.8, x + 1.2, y + 5.2); L(x - 1.2, y + 5.2, x + 1.2, y + 2.8); };
  if (c.kind === 'mcb' || c.kind === 'cm' && !c.na) { contacto(); cruz(); h.r(x + 1.5, y + 7, 3.2, 2.6, .25); h.t(x + 3.1, y + 9, 'I>', 1.7, { a: 'm' }); }
  else if (c.kind === 'gmot') { contacto(); cruz(); h.r(x + 1.5, y + 6.5, 4, 3.4, .25); h.t(x + 3.5, y + 9, 'I>>', 1.6, { a: 'm' }); }
  else if (c.kind === 'rcd') { contacto(); cruz(); h.c(x, y + 14, 1.8, .3); h.l(x + 1.8, y + 14, x + 5, y + 14, .2); h.l(x + 5, y + 14, x + 5, y + 8, .2); h.l(x + 5, y + 8, x - 2, y + 8, .2, '#000', 1); h.t(x + 5.6, y + 12, 'Δ', 2.6); }
  else if (c.kind === 'sec' || c.kind === 'cm') { contacto(); L(x - 1.6, y + 4, x + 1.6, y + 4, .5); }
  else if (c.kind === 'cont') { contacto(); h.c(x, y + 5, 1.1, .3, '#fff'); }
  else if (c.pol === 'fus' || c.kind === 'pfus' || c.kind === 'fusb') { L(x, y, x, y + 16); h.r(x - 1.8, y + 4.5, 3.6, 7, .35); }
  else if (c.sym === 'motor') { L(x, y, x, y + 4); h.c(x, y + 10, 6, .4, '#fff'); h.t(x, y + 10.4, 'M', 3.6, { a: 'm', b: true }); h.t(x, y + 14.2, '3~', 2, { a: 'm' }); }
  else if (c.kind === 'enchufe') { L(x, y, x, y + 7); h.c(x, y + 11.5, 4.5, .4); L(x - 4.5, y + 11.5, x + 4.5, y + 11.5); L(x, y + 7, x, y + 11.5); }
  else if (c.kind === 'spd') { L(x, y, x, y + 3); h.r(x - 3, y + 3, 6, 8, .35); L(x - 1.5, y + 5, x + 1.5, y + 9); L(x, y + 11, x, y + 13); L(x - 3, y + 13, x + 3, y + 13, .5); L(x - 2, y + 14.3, x + 2, y + 14.3, .4); L(x - 1, y + 15.6, x + 1, y + 15.6, .4); }
  else { L(x, y, x, y + 4); h.r(x - 6, y + 4, 12, 12, .4, '#fff'); h.t(x, y + 11.2, c.kind === 'psu' ? '~/=' : c.kind === 'vdf' ? '~/~' : c.prefix || '', 2.8, { a: 'm', b: true }); }
}
function nodo(h, P, A, n, x, y) {
  const c = n.c, q = conductor(P, A, n);
  h.l(x, y - 12, x, y, .35); // bajada, con las rayas que cuentan los conductores
  for (let i = 0; i < q.fases + (q.neutro ? 1 : 0); i++) h.l(x - 1.4, y - 6 + i * 1.1, x + 1.4, y - 8 + i * 1.1, .2);
  h.fit(x + 2.4, y - 5, q.mm ? n1(q.mm) + ' mm²' : '', 1.9, COL / 2 - 3, { c: '#333' });
  simbolo(h, n, x, y);
  h.fit(x + 6.5, y + 3, nomItem(n.it), 2.5, COL / 2 - 4, { b: true });
  const r = rating(c, n.it.o); h.fit(x + 6.5, y + 6.6, r, 1.9, COL / 2 - 3);
  if (!n.hijos.length) { // al final de cada circuito, qué alimenta y con qué
    [c.name, [c.brand, n.it.cod || codigo(c, n.it.o)].filter(Boolean).join(' '), texto(q)].forEach((s, i) => h.fit(x, y + 21 + i * 3.6, s, i ? 1.9 : 2.1, COL - 2, { a: 'm' }));
  }
}

const hojasDe = n => n.hijos.length ? n.hijos.reduce((s, h) => s + hojasDe(h), 0) : 1;
const altoDe = n => 1 + Math.max(0, ...n.hijos.map(altoDe));

export function unilineal(P, cat, A, fecha, T) {
  const porFolio = Math.floor((X1 - X0 - 8) / COL), raices = arbol(P, cat, A);
  if (!raices.length) { const h = new Hoja('Diagrama unilineal'); h.t((X0 + X1) / 2, 120, 'No hay circuitos de 220/380 V cableados desde la acometida o desde un automático.', 3.5, { a: 'm' }); marco(h, P, 1, 1, fecha, T); return [h]; }
  // cada grupo es una barra con las ramas que cuelgan de ella; lo que no cabe a lo ancho o a lo alto pasa a otro folio
  const grupos = [{ de: null, ramas: raices }], folios = [];
  for (let g = 0; g < grupos.length; g++) {
    const { de, ramas } = grupos[g]; let fila = [], ancho = 0;
    const cortar = (n, nivel) => { // devuelve la rama como se dibuja en este folio
      if (n.hijos.length && (nivel >= NIV_MAX - 1 || (nivel && hojasDe(n) > porFolio))) { grupos.push({ de: n, ramas: n.hijos }); return { ...n, hijos: [], sigue: grupos.length - 1 }; }
      if (hojasDe(n) <= porFolio && nivel + altoDe(n) <= NIV_MAX) return n;
      const hs = n.hijos.map(h => cortar(h, nivel + 1));
      if (hs.reduce((s, h) => s + hojasDe(h), 0) > porFolio) { grupos.push({ de: n, ramas: n.hijos }); return { ...n, hijos: [], sigue: grupos.length - 1 }; }
      return { ...n, hijos: hs };
    };
    for (const r of ramas) { const x = cortar(r, 0), w = hojasDe(x); if (fila.length && ancho + w > porFolio) { folios.push({ g, de, fila }); fila = []; ancho = 0; } fila.push(x); ancho += w; }
    if (fila.length) folios.push({ g, de, fila });
  }
  const primero = g => folios.findIndex(f => f.g === g) + 1;
  return folios.map((f, i) => {
    const h = new Hoja(f.de ? `Diagrama unilineal, salidas de ${nomItem(f.de.it)}` : 'Diagrama unilineal'), total = f.fila.reduce((s, n) => s + hojasDe(n), 0);
    const ini = X0 + (X1 - X0 - total * COL) / 2;
    // dibuja una rama desde la columna x0 y devuelve su centro
    const rama = (n, x0, y) => {
      const w = hojasDe(n) * COL; let cx = x0 + w / 2;
      if (n.hijos.length) {
        let x = x0; const ys = y + NIVEL, xs = n.hijos.map(k => { const c = rama(k, x, ys); x += hojasDe(k) * COL; return c; });
        cx = xs.length === 1 ? xs[0] : x0 + w / 2;
        if (xs.length > 1) { h.l(Math.min(...xs), ys - 12, Math.max(...xs), ys - 12, 1); h.l(cx, y + 16, cx, ys - 12, .35); } else h.l(cx, y + 16, cx, ys - 12, .35);
      }
      nodo(h, P, A, n, cx, y);
      if (n.sigue !== undefined) { h.l(cx, y + 30, cx, y + 36, .35); h.p.push({ t: 't', x: cx, y: y + 40, s: `Sigue en folio ${primero(n.sigue)}`, h: 2.2, a: 'm', rot: 0, b: true, c: '#000' }); }
      return cx;
    };
    let x = ini; const y = Y1 > ARRIBA ? ARRIBA + 14 : ARRIBA, xs = f.fila.map(n => { const c = rama(n, x, y); x += hojasDe(n) * COL; return c; });
    const xa = Math.min(...xs), xb = Math.max(...xs), yb = y - 12, medio = (xa + xb) / 2;
    if (xs.length > 1) h.l(xa - 6, yb, xb + 6, yb, 1);
    h.l(medio, yb - 14, medio, yb, .35);
    if (f.de) h.t(medio + 3, yb - 9, `Viene de ${nomItem(f.de.it)}, folio ${folios.findIndex(o => o.fila.some(function busca(n) { return n.sigue === f.g || n.hijos.some(busca); })) + 1}`, 2.4, { b: true });
    else { h.t(medio + 3, yb - 9, 'Alimentación ' + (conductor(P, A, f.fila[0]).fases > 1 ? '380/220 V 50 Hz' : '220 V 50 Hz'), 2.4, { b: true }); h.p.push({ t: 'c', x: medio, y: yb - 15.5, r: 1.5, lw: .35, f: null, c: '#000' }); }
    marco(h, P, i + 1, folios.length, fecha, T); return h;
  });
}
