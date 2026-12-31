// Plano unilineal según el pliego técnico RIC N°18 de la SEC: diagrama desde el empalme (anexo 18.5),
// cuadros de cargas y resumen de alimentadores (anexo 18.4) y rótulo del anexo 18.2.
import { Hoja } from './plano.js';
import { rating, codigo } from './catalogo.js';
import { K, nomItem } from './electrico.js';

const FASE = n => /^L[123]?$/.test(n?.pot || '');
const n1 = v => String(v).replace('.', ',');
const COL = 34, NIVEL = 27.5, NIV_MAX = 5;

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

/* ---------- datos para el RIC ---------- */
export const claveDe = it => `${it.parte || 0}:${it.id}`;
const DISY = n => ['mcb', 'gmot', 'pfus', 'fusb'].includes(n.c.kind) || n.c.pol === 'fus' || n.c.kind === 'cm' && !n.c.na;
const DIF = n => n.c.kind === 'rcd';
const bajo = (n, f) => n.hijos.some(h => f(h) || bajo(h, f));
const todos = n => [n, ...n.hijos.flatMap(todos)];
const unicos = l => [...new Set(l)];
const kaDe = (n, d) => d.cto?.[claveDe(n.it)]?.kA || n.c.kA || /(\d+)\s*kA/.exec(`${n.c.name} ${n.c.desc}`)?.[1] || '';
const FAS = { L1: 'R', L2: 'S', L3: 'T' };
const fasesDe = (A, n) => unicos(n.ent.map(t => FAS[A.netOf(K(n.it.id, t))?.pot]).filter(Boolean)).sort((a, b) => 'RST'.indexOf(a) - 'RST'.indexOf(b)).join('');

/* un circuito es la última protección de cada rama, con lo que cuelga de ella */
export function circuitos(P, cat, A, raices = arbol(P, cat, A)) {
  const d = P.ric || {}, out = [];
  // la sección del circuito es la de lo que sale de la protección, no la de la barra que la alimenta
  const salida = n => { const l = todos(n).slice(1).map(x => conductor(P, A, x).mm).filter(Boolean); return l.length ? Math.min(...l) : conductor(P, A, n).mm; };
  const uno = (n, dif, dis, consumos, propio) => {
    const hojas = consumos.flatMap(todos).filter(x => !x.hijos.length), sub = consumos.flatMap(todos), motores = hojas.filter(x => x.c.sym === 'motor');
    const clave = claveDe((propio || dis || dif || n).it), q = d.cto?.[clave] || {}, nombres = unicos(hojas.filter(x => !DISY(x) && !DIF(x)).map(x => x.c.name));
    out.push({
      clave, nodo: n, dif, dis: dis && dis.c.kind !== 'gmot' ? dis : null, term: sub.find(x => x.c.kind === 'gmot') || null, compartida: !propio,
      equipos: unicos(hojas.map(x => nomItem(x.it))), motores: motores.map(x => nomItem(x.it)), partida: motores.length ? sub.some(x => x.c.kind === 'vdf' || x.c.kind === 'cont') ? 'indirecta' : 'directa' : '',
      mm: salida(n), fase: fasesDe(A, n), tipo: q.tipo || 'fuerza', desc: q.desc || nombres.join(', ') || 'Reserva', w: +q.w || 0,
      largo: q.largo || '', ducto: q.ducto || '', ubic: q.ubic || '', port: q.port || '', ench: q.ench || String(hojas.filter(x => x.c.kind === 'enchufe').length || ''), tablero: n.it.parte || 0,
    });
  };
  const ir = (n, dif) => {
    if (DIF(n)) dif = n;
    if (!bajo(n, DISY)) { // última protección (o un consumo directo)
      const abajo = todos(n), dr = DIF(n) ? n : abajo.find(DIF) || dif;
      uno(n, dr, DISY(n) ? n : null, [n], DISY(n) || DIF(n) ? n : null); return;
    }
    const sueltos = [];
    for (const h of n.hijos) if (DISY(h) || DIF(h) || bajo(h, DISY)) ir(h, dif); else sueltos.push(h);
    for (const h of sueltos) uno(h, dif, DISY(n) ? n : null, [h], null); // consumo sin protección propia
  };
  raices.forEach(r => ir(r, null));
  out.forEach((c, i) => { c.n = i + 1; });
  return out;
}
/* potencias y alimentadores de cada llegada */
export function resumen(P, cat, A, raices = arbol(P, cat, A), cs = circuitos(P, cat, A, raices)) {
  const d = P.ric || {}, cosfi = +d.cosfi || .93, mios = r => cs.filter(c => todos(r).some(x => x === c.nodo));
  const alim = raices.map((r, i) => {
    const q = d.cto?.[claveDe(r.it)] || {}, q0 = conductor(P, A, r), mm = +q.mm || q0.mm, kw = mios(r).reduce((s, c) => s + c.w, 0) / 1000, largo = +(q.alargo || (i ? '' : d.acomLargo)) || 0, tri = fasesDe(A, r).length > 1;
    const I = kw * 1000 / (tri ? Math.sqrt(3) * 380 * cosfi : 220 * cosfi), vp = largo && mm && kw ? (tri ? Math.sqrt(3) : 2) * .018 * largo * I * cosfi / mm : 0;
    return { clave: claveDe(r.it), nombre: q.nombre || (i ? `Alimentador ${i + 1}` : 'Alimentador general'), desde: q.desde || 'Empalme', hasta: q.hasta || d.tableros?.[r.it.parte || 0] || P.partes?.[r.it.parte || 0]?.maq?.tablero || P.maq?.tablero || P.name, mm, neutro: q0.neutro ? mm : 0, pe: +q.pemm || (mm <= 16 ? mm : mm <= 35 ? 16 : mm / 2), aisl: q.aisl || '', largo, kw, prot: DISY(r) || r.c.kind === 'sec' ? rating(r.c, r.it.o) : '', vp, ducto: q.aducto || '', I, tri };
  });
  const porFase = { R: 0, S: 0, T: 0 }; for (const c of cs) for (const f of c.fase) porFase[f] += c.w / c.fase.length;
  return { alim, kw: cs.reduce((s, c) => s + c.w, 0) / 1000, porFase, cosfi };
}
/* lo que la norma pide y todavía no está en el plano */
export function faltantes(P, cat, A) {
  const d = P.ric || {}, raices = arbol(P, cat, A), cs = circuitos(P, cat, A, raices), f = [];
  if (!d.comuna || !d.calle) f.push('comuna y calle'); if (!d.utm) f.push('coordenadas de ubicación'); if (!d.instalador) f.push('datos del instalador'); if (!d.tp) f.push('resistencia de puesta a tierra');
  if (cs.some(c => !c.w)) f.push(`potencia de ${cs.filter(c => !c.w).length} circuitos (se declaran en 0 W)`);
  if (cs.some(c => !c.dif)) f.push(`${cs.filter(c => !c.dif).length} circuitos sin diferencial aguas arriba`);
  if (cs.some(c => c.compartida)) f.push(`${cs.filter(c => c.compartida).length} consumos sin protección propia`);
  const sinKa = raices.flatMap(todos).filter(n => DISY(n) && !kaDe(n, d)); if (sinKa.length) f.push(`poder de corte de ${sinKa.map(n => nomItem(n.it)).join(', ')}`);
  return f;
}

/* ---------- lámina: anexo 18.1 (márgenes) y 18.2 (rótulo) ---------- */
const AN = 420, AL = 297, IZ = 30, DE = AN - 10, AR = 10, AB = AL - 10, BANDA = AB - 80;
function lamina(h, P, n, tot, fecha) {
  const d = P.ric || {}, R = P.rot || {};
  h.r(IZ, AR, DE - IZ, AB - AR, .6);
  for (let i = 0; i < 8; i++) { const w = (DE - IZ) / 8, x = IZ + w * i; h.t(x + w / 2, AR - 2.5, i + 1, 2.4, { a: 'm' }); h.t(x + w / 2, AB + 4.5, i + 1, 2.4, { a: 'm' }); if (i) { h.l(x, AR - 5, x, AR, .15); h.l(x, AB, x, AB + 5, .15); } }
  for (let i = 0; i < 6; i++) { const q = (AB - AR) / 6, y = AR + q * i; h.t(IZ - 4, y + q / 2, 'ABCDEF'[i], 2.4, { a: 'm' }); h.t(DE + 4, y + q / 2, 'ABCDEF'[i], 2.4, { a: 'm' }); if (i) { h.l(IZ - 8, y, IZ, y, .15); h.l(DE, y, DE + 8, y, .15); } }
  h.l(IZ, BANDA, DE, BANDA, .35, '#000', [3, 1.5]);
  // modificaciones
  h.r(DE - 60, AR, 60, 16, .25); h.t(DE - 30, AR + 4, 'MODIFICACIONES', 2.4, { a: 'm', b: true }); h.l(DE - 60, AR + 6, DE, AR + 6, .2); h.fit(DE - 58, AR + 12, `Rev. ${R.rev || '0'}  ${R.rev_desc || 'Emisión'}`, 2.2, 56);
  // croquis, timbre y rótulo
  const x0 = DE - 300;
  for (const [x, w, t] of [[x0, 80, 'CROQUIS DE UBICACIÓN'], [x0 + 80, 110, 'TIMBRE DE INSCRIPCIÓN']]) { h.r(x, BANDA, w, 80, .35); h.t(x + w / 2, BANDA + 5, t, 2.4, { a: 'm' }); }
  if (d.utm) h.fit(x0 + 40, AB - 4, d.utm, 2.2, 76, { a: 'm' });
  const x = DE - 110, y = BANDA; h.r(x, y, 110, 80, .5);
  const titulo = d.titulo || R.proyecto || P.name; const pal = titulo.split(' '), lin = ['']; for (const p of pal) { if ((lin.at(-1) + ' ' + p).trim().length > 34 && lin.length < 3) lin.push(p); else lin[lin.length - 1] = (lin.at(-1) + ' ' + p).trim(); }
  lin.forEach((s, i) => h.fit(x + 55, y + 13 - (lin.length - 1) * 3.2 + i * 6.4 + 1, s, 4, 106, { a: 'm', b: true }));
  h.l(x, y + 25, x + 110, y + 25, .3); h.l(x, y + 45, x + 110, y + 45, .3); h.l(x + 55, y + 25, x + 55, y + 80, .3);
  h.fit(x + 2, y + 30, `COMUNA: ${d.comuna || ''}`, 2.4, 51); h.fit(x + 2, y + 35, `CALLE: ${d.calle || ''}`, 2.4, 51); h.fit(x + 2, y + 41, `DESTINO: ${d.destino || 'Industrial'}`, 2.2, 51);
  for (const k of [1, 2]) h.l(x + 55, y + 25 + k * 6.6, x + 110, y + 25 + k * 6.6, .2);
  h.t(x + 57, y + 29.8, `LÁMINA ${n} DE ${tot}`, 2.4, { b: true }); h.t(x + 57, y + 36.4, 'ESCALA: S/E', 2.2); h.l(x + 80, y + 31.6, x + 80, y + 38.2, .2); h.t(x + 82, y + 36.4, `FECHA: ${fecha}`, 2.2);
  h.fit(x + 57, y + 43.2, [R.plano, h.titulo].filter(Boolean).join(' · '), 2, 51);
  h.t(x + 27.5, y + 50, 'ACEPTACIÓN PROPIETARIO', 2.4, { a: 'm' }); h.t(x + 82.5, y + 50, 'INSTALADOR', 2.4, { a: 'm' });
  h.fit(x + 27.5, y + 55, d.propietario || R.cliente || '', 2.4, 51, { a: 'm' }); h.fit(x + 82.5, y + 55, d.instalador || '', 2.4, 51, { a: 'm' });
  for (const c of [27.5, 82.5]) { h.l(x + c - 20, y + 64, x + c + 20, y + 64, .2); h.t(x + c, y + 67, 'FIRMA', 2.2, { a: 'm' }); }
  h.fit(x + 2, y + 74, `RUT: ${d.rut || ''}`, 2.2, 51);
  [`LICENCIA O TÍTULO: ${d.licencia || ''}`, `DOMICILIO: ${d.domicilio || ''}`, `TELÉFONO: ${d.telefono || ''}`].forEach((s, i) => h.fit(x + 57, y + 70.5 + i * 3.6, s, 2, 51));
}

/* ---------- símbolos (anexo 18.5), 16 mm de alto ---------- */
function simbolo(h, n, x, y) {
  const c = n.c, L = (a, b, d, e, w = .35) => h.l(a, b, d, e, w);
  const bornes = () => { L(x, y, x, y + 2.2); h.c(x, y + 3.2, 1, .3); h.c(x, y + 12.8, 1, .3); L(x, y + 13.8, x, y + 16); };
  const arco = () => { const P0 = a => [x + 1 + 2.6 * Math.cos(a), y + 8 + 4.4 * Math.sin(a)]; for (let i = 0; i < 8; i++) { const [a, b] = P0(-Math.PI / 2 + i * Math.PI / 8), [d, e] = P0(-Math.PI / 2 + (i + 1) * Math.PI / 8); L(a, b, d, e); } L(x + 3.6, y + 8, x + 5.2, y + 8); };
  if (c.kind === 'mcb' || c.kind === 'cm' && !c.na) { bornes(); arco(); }
  else if (c.kind === 'gmot') { bornes(); arco(); h.r(x - 5, y + 6, 3.6, 4, .25); h.t(x - 3.2, y + 9, 'I>', 1.7, { a: 'm' }); L(x - 1.4, y + 8, x + 1, y + 8, .2); }
  else if (c.kind === 'rcd') { L(x, y, x, y + 2); h.r(x - 4.5, y + 2, 9, 9.5, .35); L(x - 4.5, y + 11.5, x + 4.5, y + 2, .25); h.t(x - 2.6, y + 5.4, 'P', 2.4, { a: 'm' }); h.t(x + 2.4, y + 10.4, 'D', 2.4, { a: 'm' }); L(x, y + 11.5, x, y + 16); h.c(x, y + 14, 1.4, .25); }
  else if (c.kind === 'sec' || c.kind === 'cm') { bornes(); L(x, y + 12, x - 4, y + 4.6, .45); L(x - 1.6, y + 3.6, x + 1.6, y + 3.6, .45); }
  else if (c.kind === 'cont') { bornes(); L(x, y + 12, x - 4, y + 4.6, .45); }
  else if (c.pol === 'fus' || c.kind === 'pfus' || c.kind === 'fusb') { L(x, y, x, y + 16); h.r(x - 1.8, y + 4.5, 3.6, 7, .35); }
  else if (c.sym === 'motor') { L(x, y, x, y + 4); h.c(x, y + 10, 6, .4, '#fff'); h.t(x, y + 10.4, 'M', 3.6, { a: 'm', b: true }); h.t(x, y + 14.2, '3~', 2, { a: 'm' }); }
  else if (c.kind === 'enchufe') { L(x, y, x, y + 7); h.c(x, y + 11.5, 4.5, .4); L(x - 4.5, y + 11.5, x + 4.5, y + 11.5); L(x, y + 7, x, y + 11.5); }
  else if (c.kind === 'spd') { L(x, y, x, y + 3); h.r(x - 3, y + 3, 6, 8, .35); L(x - 1.5, y + 5, x + 1.5, y + 9); L(x, y + 11, x, y + 13); L(x - 3, y + 13, x + 3, y + 13, .5); L(x - 2, y + 14.3, x + 2, y + 14.3, .4); L(x - 1, y + 15.6, x + 1, y + 15.6, .4); }
  else { L(x, y, x, y + 4); h.r(x - 6, y + 4, 12, 12, .4, '#fff'); h.t(x, y + 11.2, c.kind === 'psu' ? '~/=' : c.kind === 'vdf' ? '~/~' : c.prefix || '', 2.8, { a: 'm', b: true }); }
}
const poderDeCorte = (n, d) => !DISY(n) ? '' : kaDe(n, d) ? `${kaDe(n, d)} kA` : '... kA';
function nodo(h, P, A, n, x, y, num) {
  const c = n.c, q = conductor(P, A, n), d = P.ric || {};
  h.l(x, y - 10, x, y, .35);
  for (let i = 0; i < q.fases + (q.neutro ? 1 : 0); i++) h.l(x - 1.4, y - 4 + i * 1.1, x + 1.4, y - 6 + i * 1.1, .2);
  h.fit(x + 2.4, y - 3.4, q.mm ? n1(q.mm) + ' mm²' : '', 1.9, COL / 2 - 3, { c: '#333' });
  simbolo(h, n, x, y);
  const tx = [nomItem(n.it), ...rating(c, n.it.o).split(/ (?=\d+ mA|clase)/), poderDeCorte(n, d), DISY(n) || DIF(n) ? String(c.brand || '').split(' ')[0] : ''].filter(Boolean);
  tx.forEach((s, i) => h.fit(x + 6.5, y + 2.6 + i * 3.1, s, i ? 1.9 : 2.5, COL / 2 - 4, { b: !i }));
  if (!n.hijos.length) {
    h.l(x, y + 16, x, y + 19, .35);
    if (num) { h.c(x, y + 22.6, 3.4, .35, '#fff'); h.t(x, y + 23.6, num, 2.8, { a: 'm', b: true }); }
    [c.name, [c.brand, n.it.cod || codigo(c, n.it.o)].filter(Boolean).join(' '), texto(q)].forEach((s, i) => h.fit(x, y + (num ? 29.5 : 23) + i * 3.2, s, i ? 1.7 : 2, COL - 2, { a: 'm' }));
  }
}
const hojasDe = n => n.hijos.length ? n.hijos.reduce((s, h) => s + hojasDe(h), 0) : 1;
const altoDe = n => 1 + Math.max(0, ...n.hijos.map(altoDe));
const tierra = (h, x, y, rot) => { h.l(x, y, x, y + 4, .35); for (let i = 0; i < 3; i++) h.l(x - 3 + i, y + 4 + i * 1.2, x + 3 - i, y + 4 + i * 1.2, .35); h.t(x, y + 11, rot, 2, { a: 'm', b: true }); };

/* ---------- diagrama ---------- */
function diagramas(P, cat, A, raices, cs) {
  const porFolio = Math.floor((DE - IZ - 70) / COL), d = P.ric || {};
  const grupos = [{ de: null, ramas: raices }], folios = [];
  for (let g = 0; g < grupos.length; g++) {
    const { de, ramas } = grupos[g]; let fila = [], ancho = 0;
    const cortar = (n, nivel) => {
      if (n.hijos.length && (nivel >= NIV_MAX - 1 || (nivel && hojasDe(n) > porFolio))) { grupos.push({ de: n, ramas: n.hijos }); return { ...n, origen: n, hijos: [], sigue: grupos.length - 1 }; }
      if (hojasDe(n) <= porFolio && nivel + altoDe(n) <= NIV_MAX) return n;
      const hs = n.hijos.map(h => cortar(h, nivel + 1));
      if (hs.reduce((s, h) => s + hojasDe(h), 0) > porFolio) { grupos.push({ de: n, ramas: n.hijos }); return { ...n, origen: n, hijos: [], sigue: grupos.length - 1 }; }
      return { ...n, origen: n, hijos: hs };
    };
    for (const r of ramas) { const x = cortar(r, 0), w = hojasDe(x); if (fila.length && ancho + w > porFolio) { folios.push({ g, de, fila }); fila = []; ancho = 0; } fila.push(x); ancho += w; }
    if (fila.length) folios.push({ g, de, fila });
  }
  const num = new Map(cs.flatMap(c => todos(c.nodo).map(n => [n.it, c.n])));
  const primero = g => folios.findIndex(f => f.g === g);
  return folios.map(f => {
    const h = new Hoja(f.de ? `Diagrama unilineal, salidas de ${nomItem(f.de.it)}` : 'Diagrama unilineal'), total = f.fila.reduce((s, n) => s + hojasDe(n), 0);
    const ini = IZ + 66 + (porFolio - total) * COL / 2, Y = 56;
    const rama = (n, x0, y) => {
      const w = hojasDe(n) * COL; let cx = x0 + w / 2; const mio = num.get(n.it);
      if (n.hijos.length) {
        let x = x0; const ys = y + NIVEL, xs = n.hijos.map(k => { const c = rama(k, x, ys); x += hojasDe(k) * COL; return c; });
        if (xs.length === 1) cx = xs[0]; else h.l(Math.min(...xs), ys - 10, Math.max(...xs), ys - 10, 1);
        h.l(cx, y + 16, cx, ys - 10, .35);
      }
      nodo(h, P, A, n, cx, y, n.hijos.length || n.sigue !== undefined ? 0 : mio);
      if (n.sigue !== undefined) { h.l(cx, y + 30, cx, y + 36, .35); h.p.push({ sigue: n.sigue, t: 't', x: cx, y: y + 40, s: '', h: 2.2, a: 'm', rot: 0, b: true, c: '#000' }); }
      return cx;
    };
    let x = ini; const xs = f.fila.map(n => { const c = rama(n, x, Y); x += hojasDe(n) * COL; return c; });
    const xa = Math.min(...xs), xb = Math.max(...xs), yb = Y - 10, medio = (xa + xb) / 2;
    if (xs.length > 1) { h.l(xa - 6, yb, xb + 6, yb, 1); h.t(xa - 6, yb - 2, 'Barra de distribución', 1.9); }
    h.l(medio, f.de ? yb - 8 : 14, medio, yb, .35);
    if (f.de) h.t(medio + 3, yb - 5, `Viene de ${nomItem(f.de.it)}`, 2.4, { b: true });
    else { // anexo 18.5: empresa distribuidora, límite de propiedad y empalme
      const q = resumen(P, cat, A, raices, cs).alim[0];
      h.l(medio - 55, 14, medio + 55, 14, 1.4); h.t(medio - 55, 12.6, 'EMPRESA DISTRIBUIDORA', 2.2, { b: true }); h.l(medio - 55, 20, medio + 55, 20, .3, '#000', [6, 3]); h.t(medio + 57, 20.8, 'Límite de propiedad', 2);
      h.r(medio - 8, 23, 16, 13, .35, '#fff'); h.t(medio, 27, 'EMPALME', 2, { a: 'm', b: true }); h.r(medio - 3, 29, 6, 5, .25); h.t(medio, 32.6, 'M', 2.6, { a: 'm' });
      [`${d.empalme || 'Empalme: ...'}${d.potEmp ? ' · ' + d.potEmp + ' kW' : ''} · ${q.tri ? '380/220 V' : '220 V'} 50 Hz`, `Acometida ${d.acomSec || (q.mm ? n1(q.mm) + ' mm²' : '... mm²')}${d.acomLargo ? ' · ' + d.acomLargo + ' m' : ''}`].forEach((s, i) => h.t(medio + 11, 28 + i * 3.8, s, 2.2));
      h.t(medio + 3, yb - 5, `${q.nombre}: ${q.mm ? n1(q.mm) + ' mm²' : '... mm²'}${q.vp ? ' · Vp ' + n1(q.vp.toFixed(1)) + ' V' : ''}${q.ducto ? ' · ' + q.ducto : ''}`, 2.2);
    }
    // tablero con sus barras de neutro y tierra, y puesta a tierra
    const bx = IZ + 4, by = yb - 3, bw = DE - IZ - 8, bh = BANDA - by - 3, dash = [4, 2];
    for (const [a, b, c, e] of [[bx, by, bx + bw, by], [bx + bw, by, bx + bw, by + bh], [bx, by + bh, bx + bw, by + bh], [bx, by, bx, by + bh]]) h.l(a, b, c, e, .3, '#000', dash);
    const nomT = f.fila[0].it.parte || 0, tab = P.partes?.[nomT]?.maq?.tablero || P.maq?.tablero || P.name, enc = P.partes?.[nomT]?.enc || P.enc;
    h.fit(bx + 2, by + 5, `T.D.F. ${tab}`, 2.6, 56, { b: true }); h.fit(bx + 2, by + 9, `${d.material || 'Tablero metálico'} · IP ${d.ip || '...'}`, 2, 56); h.t(bx + 2, by + 13, `${enc.w} x ${enc.h} x ${enc.d} mm`, 2);
    h.l(bx + 6, by + 24, bx + 22, by + 24, 1.6); h.t(bx + 24, by + 25, 'N', 2.4, { b: true }); h.l(bx + 6, by + 32, bx + 22, by + 32, 1.6); h.t(bx + 24, by + 33, 'T.P.', 2.4, { b: true });
    if (!f.de) { tierra(h, bx + 9, by + 32, 'T.P.'); tierra(h, bx + 26, by + 46, 'T.S.'); h.l(bx + 14, by + 24, bx + 14, by + 46, .25); h.l(bx + 14, by + 46, bx + 26, by + 46, .25);
      [`R T.P.: ${d.tp ? d.tp + ' Ω' : '... Ω'}`, `R T.S.: ${d.ts ? d.ts + ' Ω' : '... Ω'}`, d.metodo ? `Método: ${d.metodo}` : 'Método: ...', d.instrumento ? `Instr.: ${d.instrumento}` : 'Instrumento: ...'].forEach((s, i) => h.fit(bx + 2, by + 62 + i * 3.6, s, 2, 54)); }
    return { h, f, primero };
  });
}

/* ---------- tablas (anexo 18.4) ---------- */
// cols: [título, ancho, grupo]; las columnas seguidas con el mismo grupo comparten un encabezado
function tabla(h, x, y, titulo, cols, filas, alto = 5.6) {
  const W = cols.reduce((s, c) => s + c[1], 0); h.r(x, y, W, 7 + 11 + filas.length * alto, .4); h.t(x + W / 2, y + 5, titulo, 3, { a: 'm', b: true }); h.l(x, y + 7, x + W, y + 7, .3);
  let cx = x; const yb = y + 18;
  for (let i = 0; i < cols.length; i++) {
    const [t, w, g] = cols[i];
    if (i) h.l(cx, g && cols[i - 1][2] === g ? y + 12.5 : y + 7, cx, yb + filas.length * alto, .2);
    if (g) { if (cols[i - 1]?.[2] !== g) { let gw = 0; for (let j = i; j < cols.length && cols[j][2] === g; j++) gw += cols[j][1]; h.fit(cx + gw / 2, y + 11, g, 1.9, gw - 1, { a: 'm', b: true }); h.l(cx, y + 12.5, cx + gw, y + 12.5, .2); } h.fit(cx + w / 2, y + 16.3, t, 1.8, w - .6, { a: 'm' }); }
    else h.fit(cx + w / 2, y + 14, t, 1.9, w - .6, { a: 'm', b: true });
    cx += w;
  }
  h.l(x, yb, x + W, yb, .3);
  filas.forEach((f, k) => { const fy = yb + k * alto; if (k) h.l(x, fy, x + W, fy, .15); let q = x; f.forEach((v, i) => { h.fit(q + cols[i][1] / 2, fy + alto / 2 + .9, v, 2, cols[i][1] - .8, { a: 'm', b: f[0] === 'TOTAL' }); q += cols[i][1]; }); });
  return y + 18 + filas.length * alto;
}
const kW = w => w ? n1((w / 1000).toFixed(2)) : '0';
const prot = (n, d) => n ? [rating(n.c, n.it.o).replace(/ clase /, ' '), DISY(n) && kaDe(n, d) ? kaDe(n, d) + 'kA' : ''].filter(Boolean).join(' ') : '';
function cuadros(P, cs, res) {
  const d = P.ric || {}, hojas = [], POR = 24, tot = l => l.reduce((s, c) => s + c.w, 0);
  const DEF = {
    fuerza: ['CUADRO DE CARGAS DE FUERZA', [['TDF', 12], ['CTO N°', 9], ['DESCRIPCIÓN', 62], ['Cond. mm²', 12, 'CANALIZACIÓN'], ['Ducto Ø', 13, 'CANALIZACIÓN'], ['DIF.', 30, 'PROTECCIONES'], ['DISY.', 23, 'PROTECCIONES'], ['TERM.', 15, 'PROTECCIONES'], ['MOTOR N°', 16], ['In A', 10], ['FASE', 10], ['H.P.', 10, 'POTENCIA'], ['kW', 12, 'POTENCIA'], ['Directa', 11, 'PARTIDA'], ['Indirecta', 11, 'PARTIDA'], ['TOTAL kW', 14], ['UBICACIÓN', 58]],
      c => ['', c.n, c.desc, c.mm ? n1(c.mm) : '', c.ducto, prot(c.dif, d), prot(c.dis, d), c.term ? rating(c.term.c, c.term.it.o) : '', c.motores.join(' '), c.w ? n1((c.w / (c.fase.length > 1 ? Math.sqrt(3) * 380 * res.cosfi : 220 * res.cosfi)).toFixed(1)) : '0', c.fase, c.motores.length && c.w ? n1((c.w / 746).toFixed(2)) : '', kW(c.w), c.partida === 'directa' ? 'X' : '', c.partida === 'indirecta' ? 'X' : '', kW(c.w), c.ubic || c.equipos.join(' ')],
      l => ['TOTAL', l.length, '', '', '', '', '', '', '', '', '', '', kW(tot(l)), '', '', kW(tot(l)), '']],
    alumbrado: ['CUADRO DE CARGAS DE ALUMBRADO', [['TDA', 14], ['CTO N°', 11], ['DESCRIPCIÓN', 70], ['PORT.', 13], ['ENCH.', 13], ['OTROS', 13], ['TOTAL CENTROS', 20], ['POTENCIA W', 20], ['FASE', 12], ['DIF.', 36, 'PROTECCIONES'], ['DISY.', 30, 'PROTECCIONES'], ['Cond. mm²', 16, 'CANALIZACIÓN'], ['Ducto Ø', 18, 'CANALIZACIÓN'], ['UBICACIÓN', 62]],
      c => ['', c.n, c.desc, c.port, c.ench, '', (+c.port || 0) + (+c.ench || 0) || '', c.w, c.fase, prot(c.dif, d), prot(c.dis, d), c.mm ? n1(c.mm) : '', c.ducto, c.ubic || c.equipos.join(' ')],
      l => ['TOTAL', l.length, '', l.reduce((s, c) => s + (+c.port || 0), 0) || '', l.reduce((s, c) => s + (+c.ench || 0), 0) || '', '', l.reduce((s, c) => s + (+c.port || 0) + (+c.ench || 0), 0) || '', tot(l), '', '', '', '', '', '']],
  };
  DEF.clima = ['CUADRO DE CARGAS DE CALEFACCIÓN / CLIMATIZACIÓN', DEF.alumbrado[1].map(c => c[0] === 'PORT.' ? ['ARTEF.', c[1]] : c), DEF.alumbrado[2], DEF.alumbrado[3]];
  let h = null, y = 0;
  const nueva = () => { h = new Hoja('Cuadros de cargas'); hojas.push(h); y = 30; };
  for (const [k, [t, cols, fila, total]] of Object.entries(DEF)) {
    const l = cs.filter(c => c.tipo === k); if (!l.length) continue;
    for (let i = 0; i < l.length; i += POR) {
      const s = l.slice(i, i + POR), fin = i + POR >= l.length, alto = 18 + (s.length + (fin ? 1 : 0)) * 5.6;
      if (!h || y + alto > BANDA - 3) nueva();
      const nombreT = c => P.partes?.[c.tablero]?.maq?.tablero || P.maq?.tablero || 'TG';
      y = tabla(h, IZ + (DE - IZ - cols.reduce((a, c) => a + c[1], 0)) / 2, y, t + (i ? ' (continuación)' : ''), cols, [...s.map((c, j) => { const f = fila(c); f[0] = !j || nombreT(c) !== nombreT(s[j - 1]) ? nombreT(c) : ''; return f; }), ...(fin ? [total(l)] : [])]) + 8;
    }
  }
  // resumen de cargas y de alimentadores
  h = new Hoja('Resumen de cargas y alimentadores'); hojas.push(h);
  const tableros = unicos(cs.map(c => c.tablero)), de = (t, k) => cs.filter(c => c.tablero === t && c.tipo === k);
  const filasR = tableros.map(t => { const nom = P.partes?.[t]?.maq?.tablero || P.maq?.tablero || P.name; return ['alumbrado', 'fuerza', 'clima'].flatMap(k => { const l = de(t, k); return l.length ? [nom, l.length, kW(tot(l))] : ['', '', '']; }); });
  const T = k => cs.filter(c => c.tipo === k);
  filasR.push(['alumbrado', 'fuerza', 'clima'].flatMap((k, i) => [i ? '' : 'TOTAL', T(k).length, kW(tot(T(k)))]));
  const colsR = [['T.D.A.', 'Alum.'], ['T.D.F.', 'Fuerza'], ['T.D.C.', 'Clima']].flatMap(([g]) => [['DESIGNACIÓN', 46, g], [g === 'T.D.F.' ? 'MOTORES U OTROS' : 'CANT. CTOS.', 30, g], ['POTENCIA kW', 24, g]]);
  let yr = tabla(h, IZ + 40, 30, 'CUADRO RESUMEN DE CARGAS', colsR, filasR);
  h.t(IZ + 40, yr + 6, `POTENCIA TOTAL INSTALADA: ${n1(res.kw.toFixed(2))} kW   ·   por fase: R ${kW(res.porFase.R)}  S ${kW(res.porFase.S)}  T ${kW(res.porFase.T)} kW`, 2.6, { b: true });
  tabla(h, IZ + 9, yr + 14, 'CUADRO RESUMEN DE ALIMENTADORES', [['NOMBRE', 40, 'ALIMENTADOR O SUBALIMENTADOR'], ['DESDE', 30, 'ALIMENTADOR O SUBALIMENTADOR'], ['HASTA', 50, 'ALIMENTADOR O SUBALIMENTADOR'], ['FASE mm²', 18, 'CONDUCTORES'], ['NEUTRO mm²', 20, 'CONDUCTORES'], ['T.P. mm²', 18, 'CONDUCTORES'], ['TIPO AISLACIÓN', 32], ['LONG. m', 18], ['POTENCIA kW', 22], ['PROTECCIÓN (A)', 36], ['Vp (V)', 16], ['DUCTO', 30, 'CANALIZACIÓN'], ['E.P.C.', 30, 'CANALIZACIÓN']],
    res.alim.map(a => [a.nombre, a.desde, a.hasta, a.mm ? n1(a.mm) : '', a.neutro ? n1(a.neutro) : '-', a.pe ? n1(a.pe) : '', a.aisl, a.largo || '', n1(a.kw.toFixed(2)), a.prot, a.vp ? n1(a.vp.toFixed(1)) : '', a.ducto, '']));
  h.t(IZ + 9, BANDA - 5, `In calculada con cos φ ${n1(res.cosfi)}. Vp calculada para cobre (ρ 0,018 Ω·mm²/m) cuando hay longitud, sección y potencia. Los circuitos sin carga definida se declaran en 0 W (RIC N°18, 5.6).`, 2);
  return hojas;
}

/* ---------- portada: lista de láminas y simbología ---------- */
function portada(h, P, titulos, raices) {
  const d = P.ric || {};
  h.t(IZ + 6, 22, 'LISTA DE LÁMINAS', 3.2, { b: true }); titulos.forEach((t, i) => h.fit(IZ + 6, 30 + i * 5, `${i + 1}.  ${t}`, 2.4, 110));
  h.t(IZ + 130, 22, 'CUADRO DE SIMBOLOGÍA', 3.2, { b: true });
  const vistos = new Map();
  for (const n of raices.flatMap(todos)) { const k = DISY(n) ? n.c.kind === 'gmot' ? 'gmot' : n.c.pol === 'fus' || ['pfus', 'fusb'].includes(n.c.kind) ? 'fus' : 'disy' : n.c.kind === 'cm' ? 'sec' : n.c.sym === 'motor' ? 'motor' : n.c.kind; if (!vistos.has(k)) vistos.set(k, []); vistos.get(k).push(n); }
  const NOM = { disy: ['Disyuntor termomagnético', 'Protege contra sobrecarga y cortocircuito'], rcd: ['Protector diferencial', 'Protege a las personas contra contactos'], gmot: ['Guardamotor', 'Protege el motor, térmico regulable'], fus: ['Fusible', 'Protege contra cortocircuito'], sec: ['Interruptor seccionador', 'Corte y aislación'], cont: ['Contactor', 'Maniobra'], motor: ['Motor', 'Consumo de fuerza'], psu: ['Fuente de alimentación', 'Convierte 220/380 V a 24 VDC'], vdf: ['Variador de frecuencia', 'Control de velocidad de motor'], enchufe: ['Enchufe', 'Toma de corriente'], spd: ['Descargador de sobretensiones', 'Protege contra sobretensiones'], vent: ['Ventilador', 'Ventilación del tablero'] };
  let i = 0;
  for (const [k, l] of vistos) { if (i > 15) break; const x = IZ + 130 + Math.floor(i / 8) * 125, y = 27 + (i % 8) * 20.5; h.r(x, y, 122, 19.5, .2); simbolo(h, l[0], x + 10, y + 1.8);
    const [n, f] = NOM[k] || [l[0].c.name, l[0].c.desc]; h.fit(x + 22, y + 6, n, 2.6, 98, { b: true }); h.fit(x + 22, y + 10.5, f, 2.1, 98); h.fit(x + 22, y + 15, unicos(l.map(n => [rating(n.c, n.it.o), poderDeCorte(n, d)].filter(Boolean).join(' '))).filter(Boolean).join(' · '), 2, 98); i++; }
}

export function unilineal(P, cat, A, fecha) {
  const raices = arbol(P, cat, A);
  if (!raices.length) { const h = new Hoja('Diagrama unilineal'); h.t((IZ + DE) / 2, 100, 'No hay circuitos de 220/380 V cableados desde la acometida o desde un automático.', 3.5, { a: 'm' }); lamina(h, P, 1, 1, fecha); return [h]; }
  const cs = circuitos(P, cat, A, raices), res = resumen(P, cat, A, raices, cs), D = diagramas(P, cat, A, raices, cs), C = cuadros(P, cs, res), port = new Hoja('Lista de láminas y simbología');
  for (const { h, primero } of D) for (const p of h.p) if (p.sigue !== undefined) { p.s = `Sigue en lámina ${primero(p.sigue) + 2}`; delete p.sigue; }
  const hojas = [port, ...D.map(x => x.h), ...C];
  portada(port, P, hojas.map(h => h.titulo), raices);
  hojas.forEach((h, i) => lamina(h, P, i + 1, hojas.length, fecha));
  return hojas;
}
