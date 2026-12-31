// Plano eléctrico QElectroTech con el orden de folios y los símbolos de un plano de referencia (privado/compact.xml, que no va en el repositorio).
import { rating } from './catalogo.js';
import { unK, K, nomItem, puentes, tiraPuente } from './electrico.js';
import { listaCables } from './bom.js';
import { valores } from './rotulo.js';
import { x, uid, definicion, lin, textoLibre, formaLibre } from './qet.js';

const X0 = 20, XF = 1301, mmT = m => String(m).replace('.', ','), sn = v => Math.round(v / 10) * 10, S0 = 'line-style:normal;line-weight:normal;filling:none;color:black', SD = S0.replace('normal', 'dashed'), SN = S0.replace('none', 'black');
const F = (pt, o = {}) => `${o.f ? 'Sans Serif' : 'Arial'},${pt},-1,5,${o.b ? 75 : o.f ? 0 : 50},${o.i ? 1 : 0},0,0,0,0,Normal`;
export function leerSimbolos(xml) {
  if (!/<compact>/.test(xml || '')) return null; const m = new Map();
  for (const q of xml.matchAll(/<simbolo id="(\w+)">([\s\S]*?)<\/simbolo>/g)) m.set(q[1], q[2]);
  const s = k => (new RegExp(`<${k}>([\\s\\S]*?)</${k}>`).exec(xml) || [])[1] || ''; const [img = '', dir = '', formas = ''] = s('portada').split('<!--sep-->');
  return { m, img, dir, formas, fabricante: s('fabricante') };
}
const bornesDe = def => [...def.matchAll(/<terminal\b([^>]*?)\/?>/g)].map(m => { const a = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(q => [q[1], q[2]])); return { x: +a.x, y: +a.y, o: a.orientation }; });
const giro = (p, r) => { let { x, y } = p, o = 'nesw'.indexOf(p.o); for (let i = 0; i < r; i++) [x, y] = [-y, x]; return { x, y, o: 'nesw'[(o + r) % 4] }; };

/* poder de corte del aparato, si se conoce */
const poder = c => c.icc || (/iC60N/.test(c.brand) ? 10 : 0) || (/mcb|cm|gmot/.test(c.kind) && +(/([\d,.]+) kA/.exec(c.desc) || [])[1]?.replace(',', '.')) || 0;
/* parte un texto en renglones */
const renglones = (s, n) => { const l = []; for (const p of s.split(' ')) { if (l.length && (l.at(-1) + ' ' + p).length <= n) l[l.length - 1] += ' ' + p; else l.push(p); } return l; };

export function aCompact(P, cat, A, hojas, { rotulo = '', simbolos: S, fecha = '' }) {
  const { U, alBorne } = hojas.D, defs = new Map(S.m), fol = [], casa = new Map(), hecho = new Set(), puesto = new Set(), flechas = []; let nt = 0;
  const LC = new Map(listaCables(P, cat, A, { rutas: new Map() }).map(c => [c.id, c])), byId = id => A.byId.get(id), marca = k => A.netOf(k)?.label || '';
  const nombre = k => { const [i, t] = unK(k), it = byId(i) || {}; return it.pos ? nomItem(it) : `${nomItem(it)}:${t.trim()}`; };
  const esBorne = k => cat.get(byId(unK(k)[0])?.ref)?.sym === 'borne', esPE = k => A.netOf(k)?.pot === 'PE', cp = k => cat.get(byId(unK(k)[0])?.ref);
  /* función de cada hilo, como se rotula en el plano: "24 VDC/ SENSOR SE-01", "LED VERDE TORRETA TS-01" */
  const LUZ = { VE: 'LED VERDE ', AM: 'LED AMARILLO ', RO: 'LED ROJO ', BZ: 'BUZZER ' }, cl = k => { const c = cp(k) || {}; return c.id === 'sens' || c.id === 'ev' || c.id === 'torre' || c.id === 'motor' || c.id === 'eq3f' ? c.id : c.kind; };
  const NOM = { sens: 'SENSOR', ev: 'ELECTROVÁLVULA', torre: 'TORRETA', motor: 'MOTOR', eq3f: 'EQUIPO', seta: 'PARADA EMERGENCIA', pulsador: 'PULSADOR', piloto: 'PILOTO', rele: 'RELÉ', cont: 'BOBINA', rseg: 'RELÉ SEGURIDAD', switch: 'SWITCH', hmi: 'PANEL', psu: 'FUENTE', enchufe: 'ENCHUFE' };
  const quien = k => { const t = unK(k)[1].trim(), c = cl(k); return (c === 'torre' ? LUZ[t] || '' : c === 'rele' && /^A/.test(t) ? 'BOBINA ' : '') + `${c === 'rele' && /^A/.test(t) ? '' : NOM[c] ? NOM[c] + ' ' : ''}${nomItem(byId(unK(k)[0]))}${['motor', 'eq3f'].includes(c) && t !== 'PE' ? ' ' + t : c === 'seta' ? ':' + t : ''}`.trim(); };
  const reparte = k => { const c = cp(k) || {}; return ['dist', 'borne'].includes(c.sym) || ['psu', 'fusb', 'pfus', 'acom', 'rep'].includes(c.kind); };
  const tras = o => { if (!esBorne(o)) return [o]; const [i, t] = unK(o); return (alBorne.get(K(i, t === 'a' ? 'b' : 'a')) || []).map(q => q.o); }; // atraviesa el borne de paso
  const deRed = new Map(); for (const w of P.wires) { const n = A.netOf(w.a); if (!deRed.has(n)) deRed.set(n, []); deRed.get(n).push(w); }
  const RANGO = { torre: 9, ev: 9, sens: 9, motor: 9, eq3f: 9, piloto: 8, pulsador: 8, seta: 8, rele: 6, cont: 6, hmi: 4, switch: 4, rseg: 3, modulo: 2 };
  /* potencial de la red; si todavía no llega alimentación, el que esperan sus equipos */
  const potRed = n => { if (!n || ['+24', '0V', 'PE', 'L1', 'L2', 'L3', 'N'].includes(n.pot)) return n?.pot; for (const w of deRed.get(n) || []) for (const z of [w.a, w.b]) { const t = unK(z)[1].trim(), c = cp(z) || {}, e = c.id === 'sens' ? { 1: '+24', 3: '0V' }[t] : c.id === 'torre' && t === '0V' || c.id === 'ev' && t === '2' ? '0V' : c.sup?.[unK(z)[1]]; if (e === '0V' || e === '+24' && c.kind !== 'rele') return e; } return n.pot; };
  const funcion = (k, o) => {
    const n = A.netOf(k), pot = potRed(n), dc = { '+24': '24 VDC/ ', '0V': '0 VDC/ ', PE: 'TIERRA ' }[pot];
    if (!dc && !['L1', 'L2', 'L3', 'N'].includes(pot)) { const q = (deRed.get(n) || []).flatMap(w => [w.a, w.b]).filter(z => !reparte(z)).sort((a, b) => (RANGO[cl(b)] || 0) - (RANGO[cl(a)] || 0))[0]; return q ? (cl(q) === 'sens' ? 'SEÑAL ' : '') + quien(q) : nombre(o); }
    const l = [...new Set((reparte(k) ? tras(o).filter(z => !reparte(z)) : [k]).map(quien))]; return (dc || '') + (!l.length ? nombre(o) : l.length < 3 ? l.join(' Y ') : l[0] + ' Y OTROS');
  };
  /* sentido de cada cable: qué extremo está más cerca del origen de la señal (el 0 V vuelve hacia la fuente) */
  const origen = k => { const t = unK(k)[1].trim(), c = cl(k); return c === 'psu' || c === 'acom' || c === 'sens' || c === 'pulsador' || c === 'fusb' || c === 'pfus' || c === 'modulo' && /^(DO|Q)/.test(t) || c === 'rele' && /^1[24]/.test(t) || c === 'seta' && /2$/.test(t) || c === 'rseg' && /^(S11|S21|\d4)$/.test(t); };
  const conPte = new Set(puentes(P, cat).flatMap(({ a, b, t }) => [K(a.id, t), K(b.id, t)]));
  const lejos = new Map(), sentido = w => {
    const n = A.netOf(w.a); if (!lejos.has(n)) {
      const ws = deRed.get(n) || [], ks = ws.flatMap(z => [z.a, z.b]), id = k => unK(k)[0], psu = ks.filter(k => cl(k) === 'psu'), fu = ks.filter(k => ['fusb', 'pfus'].includes(cl(k))), d = new Map((psu.length ? psu : fu.length ? fu : ks.filter(origen)).map(k => [id(k), 0])), bn = [...new Set(ks.filter(k => esBorne(k) || conPte.has(k)).map(id))]; let q = [...d.keys()];
      while (q.length) { const s = []; for (const i of q) { const v = ws.flatMap(z => id(z.a) === i ? [id(z.b)] : id(z.b) === i ? [id(z.a)] : []); if (bn.includes(i)) v.push(...bn); for (const j of v) if (!d.has(j)) { d.set(j, d.get(i) + 1); s.push(j); } } q = s; } lejos.set(n, d);
    }
    const d = lejos.get(n), a = d.get(unK(w.a)[0]), b = d.get(unK(w.b)[0]); return a === undefined || b === undefined || a === b ? 0 : (a < b ? 1 : -1) * (n?.pot === '0V' ? -1 : 1);
  };

  /* ---------- lápiz ---------- */
  const folio = titulo => { const f = { titulo, els: '', con: '', ins: '', sh: '', img: '', n: 0 }; fol.push(f); return f; };
  const txt = (f, X, Y, s, pt = 9, o = {}) => { f.ins += `<input x="${X}" y="${Y}" z="20" rotation="${o.r || 0}" color="${o.c || '#000000'}" font="${F(pt, o)}" text="${x(s)}"/>`; };
  const linea = (f, a, b, c, d, o = {}) => { f.sh += `<shape type="${o.t || 'Line'}" x1="${a}" y1="${b}" x2="${c}" y2="${d}" z="0" closed="0" is_movable="1" rx="${o.rx || 0}" ry="${o.rx || 0}"><pen color="${o.c || '#000000'}" style="${o.p ? 'DotLine' : o.d ? 'DashLine' : 'SolidLine'}" widthF="${o.w || 1}"/><brush color="${o.fc || '#000000'}" style="${o.br || 'NoBrush'}"/></shape>`; };
  const caja = (f, a, b, c, d, o) => linea(f, a, b, c, d, { t: 'Rectangle', ...o });
  const titulo = (f, s, X = 640, Y = 50) => txt(f, sn(X - s.length * 4.6), Y, s, 11, { b: true });
  const din = (s, X, Y, pt, o = {}) => `<dynamic_elmt_text x="${X}" y="${Y}" z="5" rotation="${o.r || 0}" text_width="-1" font="${F(pt, o)}" Halignment="AlignLeft" Valignment="AlignTop" uuid="${uid()}" keep_visual_rotation="true" frame="${o.m ? 'true' : 'false'}" text_from="${o.info ? 'ElementInfo' : 'UserText'}"><text>${x(s)}</text>${o.info ? '<info_name>label</info_name>' : ''}</dynamic_elmt_text>`;
  /* coloca un símbolo y devuelve sus bornes en coordenadas del folio, los de arriba y los de abajo de izquierda a derecha */
  const pon = (f, ref, X, Y, o = {}) => {
    const def = defs.get(ref), r = o.r || 0, id = o.uuid || uid(); let t = '', it = o.it, c = it && cat.get(it.ref);
    const bs = bornesDe(def).map(b => { const n = ++nt, i = 'nesw'.indexOf(b.o), dx = [0, -4, 0, 4][i], dy = [4, 0, -4, 0][i]; t += `<terminal id="${n}" orientation="${i}" x="${b.x + dx}" y="${b.y + dy}"/>`; const g = giro(b, r); return { f, id: n, x: X + g.x, y: Y + g.y, o: g.o }; }).sort((a, b) => a.x - b.x || a.y - b.y);
    const inf = [['label', o.tag || ''], ['description', c?.desc], ['manufacturer', c?.brand], ['manufacturer_reference', it?.cod || (c && (o.cod || c.code))]].filter((q, i) => !i || q[1]).map(([k, v]) => `<elementInformation name="${k}" show="1">${x(v)}</elementInformation>`).join('');
    f.els += `<element type="embed://import/compact/${ref}.elmt" uuid="${id}" x="${X}" y="${Y}" z="10" orientation="${r}" prefix="" freezeLabel="false"><terminals>${t}</terminals><inputs/>${o.link?.length ? `<links_uuids>${o.link.map(u => `<link_uuid uuid="${u}"/>`).join('')}</links_uuids>` : ''}<elementInformations>${inf}</elementInformations><dynamic_texts>${o.txt || ''}</dynamic_texts><texts_groups/></element>`;
    return { id, bs, n: bs.filter(b => b.o === 'n'), s: bs.filter(b => b.o === 's'), e: bs.filter(b => b.o === 'e'), w: bs.filter(b => b.o === 'w') };
  };
  /* conductor entre dos bornes; seg: tramos [h|v, largo]; tx: posición de la marca */
  const cond = (a, b, k, seg, tx, mm, color) => {
    const [px, py, ro] = tx || [0, 0, 0];
    a.f.con += `<conductor terminal1="${a.id}" terminal2="${b.id}" num="${x(marca(k))}" formula="" type="multi" displaytext="${tx ? 1 : 0}" numsize="7" condsize="1" color="#000000" color2="#000000" bicolor="false" dash-size="2" text_color="#000000" ${tx ? `userx="${px}" usery="${py}" rotation="${ro}"` : ''} horizontal-alignment="AlignBottom" vertical-alignment="AlignRight" horizrotatetext="0" vertirotatetext="270" onetextperfolio="0" function="" tension_protocol="" conductor_color="${x(color || '')}" conductor_section="${mm ? mmT(mm) + ' mm²' : ''}" cable="" bus="" freezeLabel="false" x="0" y="0">${seg.filter(s => s[1]).map(([o, l]) => `<segment orientation="${o === 'v' ? 'vertical' : 'horizontal'}" length="${l}"/>`).join('')}<sequentialNumbers/></conductor>`;
  };
  const vert = (a, b, k, w, conTx = true, quiebre) => { const dy = b.y - a.y, dx = b.x - a.x, q = quiebre ?? sn(dy / 2); cond(a, b, k, dx ? [['v', q], ['h', dx], ['v', dy - q]] : [['v', dy]], conTx && Math.abs(dy) > 40 ? [(dx ? a.x : b.x) + 1, a.y + 40, 270] : null, w?.mm, w?.color); };
  /* sección: raya sobre los conductores con marcas inclinadas, como en los planos de referencia */
  const seccion = (f, xs, y, mm) => { const a = Math.min(...xs) - 10, b = Math.max(...xs) + 10; linea(f, a, y, b, y); xs.forEach(X => linea(f, X - 4, y - 4, X + 4, y + 4)); linea(f, a - 34, y, a, y); txt(f, a - 38, y - 17, `${mmT(mm)} mm²`, 6, { b: true, i: true }); };
  const nota = (f, xs, y, s, w = 0) => { const a = Math.min(...xs), b = Math.max(...xs); linea(f, a - 16, y - 7, b + 16, y + 7, { t: 'Ellipse' }); if (w) { linea(f, a - 30, y, a - 16, y); txt(f, a - 36 - s.length * 5, y - 12, s, 7, { b: true, i: true }); } else { linea(f, b + 16, y, b + 30, y); txt(f, b + 28, y - 12, s, 7, { b: true, i: true }); } };
  const etiqueta = (u, X, Y, o = {}) => { const t = u.tag, r = u.c ? rating(u.c, u.it?.o) : ''; let s = din(t, X, Y, 9, { info: 1 }); if (r) s += din(r, X, Y + 20, 5, { m: 1 }); const ka = u.c && poder(u.c); if (ka) s += din(`Icc:${mmT(ka)}kA`, X, Y + 30, 7, { f: 1 }); else if (o.s) s += din(o.s, X, Y + 34, 5); return s; };

  /* ---------- flechas entre folios ---------- */
  const flecha = (t, o, clave, k, w, dest, L = 50, dx = 0) => { flechas.push({ t, sale: o, clave, k, w, dest, L, dx }); };
  const dibujarFlechas = () => {
    const par = new Map(); flechas.forEach(q => { if (!par.has(q.clave)) par.set(q.clave, []); par.get(q.clave).push(q); q.u = uid(); });
    for (const q of flechas) {
      const l = par.get(q.clave), o = l.find(z => z !== q), t = q.t, f = t.f, se = q.w ? sentido(q.w) : 0, ini = se ? (q.w.a === q.k) === (se > 0) : fol.indexOf(f) < fol.indexOf(o?.t.f ?? f) || (f === o?.t.f && l[0] === q), tipo = ini ? 'va' : 'viene';
      if (q.bus == null && !t.codo && (t.o === 'e' || t.o === 'w')) {
        const s = t.o === 'e' ? 1 : -1, r = ini === (s > 0) ? 0 : 2, lb = (s > 0 ? 25 : -58) * (r ? -1 : 1), X = (s > 0 ? f.der : f.izq) ?? t.x + s * (q.L + 13), Y = t.y + q.dx / 30 * 20, z = pon(f, tipo, X, Y, { r, uuid: q.u, link: o ? [o.u] : [], txt: din('', lb, r ? 10 : -10, 9, { m: 1, info: 1, r: r ? 180 : 0 }) }), D = z.bs[0].x - t.x;
        cond(t, z.bs[0], q.k, q.dx ? [['h', s * 20], ['v', Y - t.y], ['h', D - s * 20]] : [['h', D]], [sn(t.x + D / 2) - 15, Y - 18, 0], q.w?.mm, q.w?.color);
        if (q.dest) { const g = renglones(q.dest, 26); g.forEach((v, i) => txt(f, s > 0 ? X + 78 : X - 175, Y - (g.length > 1 ? 13 : 9) + i * 9, v, 6, { s: 1 })); } continue;
      }
      const s = t.o === 's' || q.bus != null ? 1 : -1, ab = t.abre, X = q.bus ?? t.x + (ab ? ab[0] : t.codo || 0) + q.dx, Y = (s > 0 ? t.ab ?? f.abajo : f.arriba) ?? t.y + s * (q.L + 13), r = (s > 0) === ini ? 1 : 3; // la punta sigue el sentido de la señal
      const lab = s > 0 ? (r === 1 ? [60, 10, 180] : [-60, -10, 0]) : (r === 3 ? [16, -10, 0] : [-16, 10, 180]);
      const z = pon(f, tipo, X, Y, { r, uuid: q.u, link: o ? [o.u] : [], txt: din('', lab[0], lab[1], 9, { m: 1, info: 1, r: lab[2] }) }), fin = z.bs[0];
      cond(t, fin, q.k, q.bus != null ? [['h', X - t.x], ['v', fin.y - t.y]] : t.codo ? [['h', X - t.x], ['v', fin.y - t.y]] : ab ? [['v', ab[1]], ['h', X - t.x], ['v', fin.y - t.y - ab[1]]] : q.dx ? [['v', s * 10], ['h', q.dx], ['v', fin.y - t.y - s * 10]] : [['v', fin.y - t.y]], [X + 1, q.bus || ab ? 620 : (t.y + fin.y) / 2 + 20, 270], q.w?.mm, q.w?.color);
      if (q.dest && !(s < 0 && f.mudo) && !(s > 0 && f.pie === 0)) { const g = renglones(q.dest, 24); g.forEach((v, i) => txt(f, X - (g.length > 1 ? 13 : 9) + i * 9, s > 0 ? t.pie || f.pie || Y + 78 + Math.max(...g.map(z => z.length)) * 4.6 : Y - 70, v, 6, { r: 270 })); }
    }
  };
  const fan = k => (alBorne.get(k) || []).filter(q => !hecho.has(q.w.id)).length;
  const ancho = k => 30 * Math.max(1, fan(k));
  /* registra un borne: al final, lo que no quedó dibujado directo sale como flecha */
  const fija = (k, t) => { if (k) casa.set(k, t); };

  /* ---------- símbolos propios para lo que el plano de referencia no trae ---------- */
  const tx = (s, X, Y, pt = 6, b) => `<text x="${X}" y="${Y}" rotation="0" color="#000000" font="${F(pt, { b })}" text="${x(s)}"/>`, rec = (X, Y, w, h, s = S0) => `<rect x="${X}" y="${Y}" width="${w}" height="${h}" antialias="false" rx="0" ry="0" style="${s}"/>`;
  const define = (id, pr, te, bb, tipo, extra) => { if (!defs.has(id)) { let d = definicion(id, pr, te.map(t => ({ n: '', ...t })), bb, tipo); if (extra) d = d.replace('<elementInformations/>', extra + '<elementInformations/>'); defs.set(id, d); } return id; };
  const contacto = (X, a, b, nc) => { const m = (a + b) / 2; return lin(X, a, X, m - 8, S0) + (nc ? lin(X, m - 8, X + 7, m - 8, S0) + lin(X, m + 8, X + 8, m - 10, S0) : lin(X, m + 8, X - 8, m - 8, S0)) + lin(X, m + 8, X, b, S0); };
  const nBox = new Map();
  const modulo = (u, xs, xi, H, W, dentro = '', C = 0) => { // caja con un casillero por borne
    const cas = (t, X, y) => C ? rec(X - 13, y, 26, 26) + tx(t.trim(), X - t.trim().length * 2.5, y + 16, 6) : rec(X - 11, y, 22, 14) + tx(t.trim(), X - Math.min(10, t.trim().length * 2.3), y + 10, 5), pr = rec(0, 0, W, H) + xs.map(q => cas(q.n, q.x, 0)).join('') + xi.map(q => cas(q.n, q.x, H - (C ? 26 : 14))).join('') + dentro, k = pr, id = nBox.get(k) || `modulo_${nBox.size + 1}`; nBox.set(k, id);
    return define(id, pr, [...xs.map(q => ({ x: q.x, y: -10, o: 'n' })), ...xi.map(q => ({ x: q.x, y: H + 10, o: 's' }))], [0, -10, W, H + 10]).toString();
  };
  // el casillero no llega al borde: una rayita lo une al borne
  const rabo = (xs, xi, H) => xs.map(q => lin(q.x, -10, q.x, 0, S0)).join('') + xi.map(q => lin(q.x, H, q.x, H + 10, S0)).join('');
  define('contacto3', [-20, 0, 20].map(X => contacto(X, -20, 20)).join('') + lin(-24, 0, 16, 0, SD), [-20, 0, 20].flatMap(X => [{ x: X, y: -20, o: 'n' }, { x: X, y: 20, o: 's' }]), [-28, -20, 20, 20], 'slave', '<kindInformations><kindInformation name="number" show="1">3</kindInformation><kindInformation name="state" show="1">NO</kindInformation><kindInformation name="type" show="1">power</kindInformation></kindInformations>');
  define('bobina', lin(0, -20, 0, -8, S0) + rec(-15, -8, 30, 16) + lin(0, 8, 0, 20, S0) + tx('A1', 3, -12, 5) + tx('A2', 3, 19, 5), [{ x: 0, y: -20, o: 'n' }, { x: 0, y: 20, o: 's' }], [-15, -20, 15, 20], 'master', '<kindInformations><kindInformation name="type" show="1">coil</kindInformation></kindInformations>');
  define('rele1', lin(0, -30, 0, -10, S0) + rec(-22, -10, 37, 20) + rec(-22, -10, 7, 20, SN) + rec(-20, -7, 3, 14, S0.replace('filling:none', 'filling:white').replace('color:black', 'color:white')) + lin(0, 10, 0, 30, S0) + `<ellipse x="6" y="13" width="3" height="3" antialias="true" style="${SN}"/><ellipse x="54" y="-16" width="3" height="3" antialias="true" style="${SN}"/>` + lin(15, 0, 35, 0, SD) + lin(30, -30, 30, -10, S0) + lin(30, -10, 39, 10, S0) + lin(36, 10, 40, 10, S0) + lin(40, 10, 40, 30, S0) + lin(50, -20, 50, -10, S0) + tx('A1', -10, -14, 4) + tx('A2', -10, 19, 4) + tx('11', 21, -14, 4) + tx('14', 28, 19, 4) + tx('12', 43, -14, 4), [{ x: 0, y: -30, o: 'n' }, { x: 0, y: 30, o: 's' }, { x: 30, y: -30, o: 'n' }, { x: 40, y: 30, o: 's' }], [-24, -30, 60, 30]);
  define('borne4', `<ellipse x="-2" y="-2" width="5" height="5" antialias="true" style="${S0}"/>` + lin(0, -10, 0, -2, S0) + lin(0, 3, 0, 10, S0) + lin(-10, 0, -2, 0, S0) + lin(3, 0, 10, 0, S0), [{ x: 0, y: -10, o: 'n' }, { x: 10, y: 0, o: 'e' }, { x: 0, y: 10, o: 's' }, { x: -10, y: 0, o: 'w' }], [-10, -10, 10, 10]);
  define('fuente3', rec(-30, -40, 80, 40) + lin(-30, 0, 50, -40, S0) + tx('~', -22, -24, 11) + [-10, 0, 10, 20].map((X, i) => lin(X - 2, -4, X + 2, -4, S0) + (i > 1 ? lin(X, -6, X, -2, S0) : '') + lin(X, 0, X, 5, S0)).join('') + lin(26, -11, 40, -11, S0) + lin(26, -8, 40, -8, SD) + [-20, 0, 20, 40].map(X => lin(X, -45, X, -40, S0)).join(''), [...[-20, 0, 20, 40].map(X => ({ x: X, y: -45, o: 'n' })), ...[-10, 0, 10, 20].map(X => ({ x: X, y: 5, o: 's' }))], [-30, -45, 50, 5]);
  define('emergencia2', [0, 40].map(X => contacto(X, -25, 25, true)).join('') + lin(-20, 0, 38, 0, SD) + lin(-20, -8, -20, 8, S0.replace('line-weight:normal', 'line-weight:hight')) + tx('11', 3, -18, 5) + tx('12', 3, 26, 5) + tx('21', 43, -18, 5) + tx('22', 43, 26, 5), [0, 40].flatMap(X => [{ x: X, y: -25, o: 'n' }, { x: X, y: 25, o: 's' }]), [-26, -25, 56, 25]);

  /* ========== portada, índice y datos técnicos ========== */
  const nomP = P.rot.proyecto || P.name || 'Tablero', port = folio('PORTADA'); port.img = S.img.replace(/<\/?images>/g, ''); port.ins += S.dir; port.sh += S.formas.replace(/<\/?shapes>/g, '');
  txt(port, sn(655 - nomP.length * 9.4), 370, nomP, 28, { b: true }); txt(port, 350, 590, 'DIAGRAMA DE CONTROL Y FUERZA', 26);
  const ind = folio('ÍNDICE');
  const dt = folio('DATOS TÉCNICOS DEL EQUIPO'), gen = U.find(u => u.c && ['cm', 'mcb', 'sec', 'secp'].includes(u.c.kind) && u.cols.some(q => (alBorne.get(q.u) || []).some(z => cp(z.o)?.kind === 'acom'))) || U.find(u => u.c?.kind === 'cm'), ac = U.find(u => u.c?.kind === 'acom'), tri = !ac || ac.cols.length >= 4, In = gen ? (gen.it.o.In || 0) * (gen.it.o.ir || 1) : 0, V = tri ? 380 : 220;
  const tabla = (y, tit, filas, uni) => { caja(dt, 370, y, 900, y + 30); txt(dt, 635 - tit.length * 4, y + 3, tit, 9, { b: true }); filas.forEach(([k, v, n], i) => { const Y = y + 30 + i * 40; caja(dt, 370, Y, 900, Y + 40); txt(dt, 374, Y + 9, k, 9, { b: true }); txt(dt, 550, Y + 9, v, 9, { f: 1 }); if (uni) txt(dt, 852, Y + 9, n, 9, { b: true }); }); const f = y + 30 + filas.length * 40; linea(dt, 540, y + 30, 540, f); if (uni) linea(dt, 840, y + 30, 840, f); };
  tabla(155, 'DATOS DE EQUIPOS', [['MÁQUINA -EQUIPO:', nomP.toUpperCase()], ['FABRICANTE:', S.fabricante || '-'], ['MODELO:', P.rot.modelo || '-'], ['AÑO:', (fecha.match(/\d{4}/) || [''])[0]]]);
  tabla(375, 'CARACTERÍSTICAS ELÉCTRICAS', [['POTENCIA:', In ? mmT(((tri ? Math.sqrt(3) : 1) * V * In / 1000).toFixed(1)) + ' (máxima)' : '-', 'kV-A'], ['TENSIÓN:', tri ? '380 / 3F+N+T / AC' : '220 / F+N+T / AC', 'Volt.'], ['CORRIENTE GENERAL:', In ? mmT(In) : '-', 'Amp.'], ['FRECUENCIA:', '50', 'Hz']], true);

  /* ========== cadenas de fuerza ========== */
  const donde = new Map(); for (const u of U) u.cols.forEach((q, i) => { if (q.u) donde.set(q.u, { u, q, i, up: true }); if (q.d) donde.set(q.d, { u, q, i, up: false }); });
  const pasa = k => { const d = donde.get(k); if (!d) return null; if (d.u.c?.sym === 'polos' || d.u.borne) return d.up ? d.q.d : d.q.u; return null; };
  const sig = (sal, filtro) => { const g = new Map(); sal.forEach((k, i) => k && (alBorne.get(k) || []).forEach(({ w, o }) => { const d = donde.get(o); if (!d || puesto.has(d.u.borne ? o : d.u) || esPE(k) || filtro && !filtro(d.u)) return; const id = d.u.borne ? 'b' : d.u; if (!g.has(id)) g.set(id, []); g.get(id).push({ i, w, o, d }); })); return g; };
  const marcarP = (id, e) => { if (id === 'b') e.forEach(q => { const [i] = unK(q.o); puesto.add(K(i, 'a')); puesto.add(K(i, 'b')); }); else puesto.add(id); };
  /* dibuja un aparato de fuerza; xs: posición de cada polo. Devuelve bornes de entrada y salida por clave */
  const aparato = (f, u, X, Y, der) => {
    const c = u.c, n = u.cols.length, k = c.kind, esN = q => /^(N|7)/.test((q.un || '').trim()), ps = c.sym === 'polos' && n === 4 ? [...u.cols.filter(esN), ...u.cols.filter(q => !esN(q))] : u.cols, sub = u.sub?.[1] && u.sub[1].length < 16 ? u.sub[1] : ''; let z, cx = X;
    if (c.sym === 'polos' && ['mcb', 'cm', 'gmot', 'sec', 'secp'].includes(k) && n <= 4) { const o = [0, 0, 10, 20, 30][n]; cx = X + o; z = pon(f, 'mcb' + n, cx, Y, { tag: u.tag, it: u.it, txt: etiqueta(u, der ? o + 30 : -o - 72, -20, { s: sub }) }); if (n === 1) z.s[0].x = X; }
    else if (k === 'rcd' && (n === 2 || n === 4)) { cx = X + (n === 4 ? 20 : 10); z = pon(f, 'rcd' + n, cx, Y, { tag: u.tag, it: u.it, txt: etiqueta(u, der ? (n === 4 ? 50 : 30) : (n === 4 ? -20 : -10) - 72 - (n === 4 ? 30 : 0), -20, { s: sub }) }); }
    else if (k === 'cont') { const a = u.contacto ||= uid(), b = u.bobina ||= uid(); z = pon(f, 'contacto3', X + 20, Y, { uuid: a, link: [b], it: u.it, tag: u.tag, txt: din(u.tag, -92, -18, 9) }); const fz = ps.filter(q => /^[1-6]$/.test((q.un || '').trim())); fz.forEach((q, i) => { fija(q.u, z.n[i]); fija(q.d, z.s[i]); }); u.enFuerza = true; return z; }
    else if (k === 'psu') {
      const en = ps.map(q => q.u).filter(Boolean), sa = ps.map(q => q.d).filter(q => q && /^[-+]/.test(unK(q)[1])), or = [...sa.filter(q => unK(q)[1][0] === '-'), ...sa.filter(q => unK(q)[1][0] === '+')], tri3 = en.length > 3, XR = X + (tri3 ? 70 : 50);
      z = pon(f, tri3 ? 'fuente3' : 'fuente', X + 20, Y + 20, { tag: u.tag, it: u.it, txt: etiqueta(u, -90, -30) }); en.forEach((q, i) => fija(q, z.n[i])); en.forEach((q, i) => txt(f, X + i * 20 - 6, Y - 25, unK(q)[1].trim(), 6));
      const ini = or.length === 2 ? 1 : 0; or.forEach((q, i) => { const t = z.s[i + ini]; if (!t) return; t.abre = [[-30, 120], [-20, 130], [0, 120], [20, 120]][i + ini]; fija(q, t); });
      if (c.top.includes('13') && c.top.includes('14')) { caja(f, XR, Y - 20, XR + 20, Y + 20); linea(f, XR + 10, Y - 20, XR + 10, Y - 7); linea(f, XR + 4, Y - 7, XR + 10, Y + 7); linea(f, XR + 10, Y + 7, XR + 10, Y + 20); [['13', -10], ['14', 10]].forEach(([n, d]) => { const g = pon(f, 'final', XR + 20, Y + d, { r: 1, it: u.it, tag: u.tag, txt: din(n, 0, -26, 6, { m: 1, r: 270 }) }); fija(K(u.it.id, n), g.bs[0]); }); }
      u.salidasDC = or; return z;
    }
    else if (k === 'enchufe') { z = pon(f, 'toma', X + 20, Y + 10, { tag: u.tag, it: u.it, txt: din(u.tag, -90, -22, 9, { info: 1 }) + din(c.brand, -34, 32, 6) + din(u.it.cod || c.code, -34, 42, 6) }); fija(K(u.it.id, 'L'), z.n[0]); fija(K(u.it.id, 'N'), z.n[2]); fija(K(u.it.id, 'PE'), z.n[1]); return z; }
    else if (c.sym === 'motor' && ps.length === 4) { z = pon(f, 'motor3', X + 20, Y + 10, { tag: u.tag, it: u.it, txt: din(u.tag, -78, -18, 9, { info: 1 }) }); ps.slice(0, 3).forEach((q, i) => fija(q.u, z.n[i])); fija(ps[3].u, z.e[0]); return z; }
    else { const en = ps.filter(q => q.u).map((q, i) => ({ n: q.un, x: 20 + i * 20 })), sa = ps.filter(q => q.d).map((q, i) => ({ n: q.dn, x: 20 + i * 20 })), W = 20 + 20 * Math.max(en.length, sa.length), ref = modulo(u, en, sa, 60, W, rabo(en, sa, 60)); z = pon(f, ref, X - 20, Y - 20, { tag: u.tag, it: u.it, txt: din(u.tag, -62, 4, 9, { info: 1 }) + din(c.name, 2, 24, 5) }); ps.filter(q => q.u).forEach((q, i) => fija(q.u, z.n[i])); ps.filter(q => q.d).forEach((q, i) => fija(q.d, z.s[i])); return z; }
    ps.forEach((q, i) => { fija(q.u, z.n[i]); fija(q.d, z.s[i]); }); return z;
  };
  const bornes = (f, ks, X, Y, paso = 20) => { // fila de bornes de paso dentro de un recuadro punteado
    const g = new Map(); ks.forEach((k, i) => { const it = byId(unK(k)[0]); if (!g.has(it.tag)) g.set(it.tag, []); g.get(it.tag).push(X + i * paso); const z = pon(f, 'borne', X + i * paso, Y, { it, tag: nomItem(it), txt: din(String(it.pos), 2, -1, 6, { m: 1 }) }); fija(K(it.id, 'a'), z.n[0]); fija(K(it.id, 'b'), z.s[0]); });
    for (const [t, xs] of g) { caja(f, xs[0] - 15, Y - 20, xs.at(-1) + 25, Y + 20, { p: 1 }); txt(f, xs[0] - 62, Y - 13, t, 8, { b: true, i: true }); }
  };
  const directo = (e, ...r) => { if (hecho.has(e.w.id)) return; const a = casa.get(e.w.a), b = casa.get(e.w.b); if (!a || !b || a.f !== b.f) return; const [s, d] = a.y < b.y ? [a, b] : [b, a]; vert(s, d, e.w.a, e.w, ...r); hecho.add(e.w.id); };

  /* ---------- folio: acometida ---------- */
  let barras = [], f4 = null; // {pot, marca, de:borne de salida, claves}
  if (ac) {
    const f = f4 = folio('ACOMETIDA ELÉCTRICA'), n = ac.cols.length, ord = ac.cols.map((q, i) => i), LN = tri ? ['L1', 'L2', 'L3', 'N', 'TP'] : ['L1', 'N', 'TP'], fila = tri ? [0, 1, 2, 3, 4] : [0, 3, 4];
    pon(f, 'peligro', 110, 80); const pi = pon(f, 'planta_i', 160, 90).bs, pd = pon(f, 'planta_d', 1000, 80).bs; pi.sort((a, b) => a.y - b.y); pd.sort((a, b) => a.y - b.y);
    const ks = ac.cols.map(q => q.d); ord.forEach(i => { const r = fila[i]; cond(pi[r], pd[r], ks[i], [['h', pd[r].x - pi[r].x]], [260, pi[r].y - 18, 0]); });
    txt(f, 1030, 66, 'LÍNEA ELÉCTRICA', 9); txt(f, 1050, 80, 'DE PLANTA', 9); linea(f, 150, 165, 980, 165); txt(f, 155, 147, 'PLANTA', 9); txt(f, 155, 168, 'TABLERO', 9); txt(f, 920, 147, 'PLANTA', 9); txt(f, 920, 168, 'TABLERO', 9);
    const X = 435, xs = ord.map(i => esPE(ks[i]) ? X - 50 : tri ? X + 20 * ((i + 1) % 4) : X + 20 * i), mm = Math.max(...P.wires.filter(w => ks.includes(w.a) || ks.includes(w.b)).map(w => w.mm)); puesto.add(ac);
    xs.forEach((q, i) => { const z = pon(f, 'borne', q, 250, { it: ac.it, tag: ac.tag, txt: din(ac.cols[i].dn, 2, -1, 6, { m: 1 }) }); fija(ks[i], z.s[0]); const a = pi[fila[i]]; cond(a, z.n[0], ks[i], [['h', q - a.x], ['v', z.n[0].y - a.y]], [q + 1, 236, 270]); });
    const x1 = Math.min(...xs), x2 = Math.max(...xs); caja(f, x1 - 15, 230, x2 + 25, 270, { p: 1 }); txt(f, x1 - 62, 237, ac.tag, 8, { b: true, i: true }); nota(f, [x1, x2], 190, `CBL_001   ${n}G${mmT(mm)}`);
    let sal = ks.map(k => esPE(k) ? null : k), y = 350, ult = ac, prev = null;
    for (; ;) {
      const g = sig(sal); if (g.size !== 1) break; const [[u, e]] = g; if (u === 'b' || e.length < 2 || u.c.kind === 'psu' || u.c.mount === 'field') break; marcarP(u, e); prev = ult; ult = u;
      if (u.c.kind === 'rep') { // una bajada por fase, con todas las salidas del repartidor en el mismo punto
        const YR = 685, z = pon(f, 'rep4', 695, YR + 60, { r: 3, it: u.it, tag: u.tag, txt: '' }), po = b => b.sort((a, c) => a.y - c.y), zw = po(z.w), ze = po(z.e), sals = P.wires.flatMap(w => [w.a, w.b]).filter(k => unK(k)[0] === u.it.id && !e.some(q => q.o === k)), sl = q => tri ? ord[q.i] : q.i;
        txt(f, 680, 640, u.tag, 9); txt(f, 680, 657, u.sub.at(-1) || '', 6); caja(f, 685, YR - 11, 705, YR + 71, { d: 1 });
        [...e].sort((a, b) => a.i - b.i).forEach(q => { const i = sl(q), a = casa.get(q.w.a === q.o ? q.w.b : q.w.a), b = zw[i]; fija(q.o, b); txt(f, 710, b.y - 15, LN[i], 6); barras.push({ pot: LN[ord[q.i]], k: q.o, t: ze[i], claves: sals.filter(k => marca(k) === marca(q.o)) }); cond(a, b, q.o, [['v', b.y - a.y], ['h', b.x - a.x]], [590, b.y - 18, 0], q.w.mm, q.w.color); hecho.add(q.w.id); linea(f, 531, b.y + 4, 539, b.y - 4); });
        linea(f, 535, 665, 535, 785); linea(f, 535, 665, 545, 655); txt(f, 528, 640, `${mmT(e[0].w.mm)} mm²`, 7, { b: true, i: true }); break;
      }
      aparato(f, u, X, y, true); e.forEach(q => directo(q)); { const rot = u === gen && u.c.kind !== 'secp' && u.c.kind !== 'sec' ? 'AUTOMÁTICO GENERAL' : u.c.kind === 'rcd' ? 'DIFERENCIAL GENERAL' : /^secp?$/.test(u.c.kind) ? 'SECCIONADOR PRINCIPAL' : ''; if (rot) txt(f, X + 195, y - 4, rot, 9, { b: true, i: true }); if (rot[0] === 'S') { caja(f, X + 140, y - 6, X + 180, y + 14, { c: '#ff0000', w: 2 }); txt(f, X + 143, y - 5, 'LOTO', 9, { b: true, c: '#ff0000' }); } }
      sal = sal.map((_, i) => { const q = e.find(q => q.i === i); return q ? pasa(q.o) : null; }); y += 120; if (y > 620) break;
    }
    if (!barras.length) barras = sal.map((k, i) => k && ({ pot: LN[i], k, t: casa.get(k), claves: [k] })).filter(Boolean);
    /* barra de tierra: los bornes PE del tablero */
    const pe = U.filter(u => u.borne).flatMap(u => u.cols.filter(q => q.pe)), kp = ks.find(esPE);
    if (kp) {
      const nodo = casa.get(kp), xT = nodo.x, yT = 775, z = pon(f, 'tierra', 695, yT + 26, {}); cond(nodo, z.bs[0], kp, [['v', yT - nodo.y], ['h', 695 - xT], ['v', z.bs[0].y - yT]], [xT + 1, 600, 270]); txt(f, 720, yT + 12, 'Barra a tierra' + (pe.length ? ` (bornes ${pe.map(q => nomItem(byId(unK(q.u)[0]))).join(', ')})` : ''), 8);
      pe.forEach(q => { puesto.add(q.u); puesto.add(q.d); }); const dentro = new Set([kp, ...pe.flatMap(q => [q.u, q.d])]); P.wires.forEach(w => { if (dentro.has(w.a) && dentro.has(w.b)) hecho.add(w.id); });
      barras.push({ pot: 'TP', k: kp, t: nodo, claves: [...dentro], pe: true });
      const we = P.wires.find(w => dentro.has(w.a) && dentro.has(w.b)); if (we) seccion(f, [xT], 330, we.mm);
    }
  }
  let buses = new Map();
  /* ---------- folios: alimentadores ---------- */
  if (barras.length) {
    const ramas = [], raiz = new Map(), bk = barras.filter(b => !b.pe).flatMap(b => b.claves);
    for (const [u, e] of sig(bk)) if (u !== 'b') raiz.set(u, e); // raíces en el orden del tablero
    const seguir = (u, e, r) => { marcarP(u, e); r.push({ u, e }); const sal = u === 'b' ? e.map(q => pasa(q.o)) : u.cols.map(q => u.c.sym === 'polos' ? q.d : null).filter((k, i) => /^[1-8N']+$/.test((u.cols[i].un || '').trim())); const g = [...sig(sal.filter(Boolean), v => !v.coil)].filter(([v, q]) => v === 'b' || q.some(z => z.d.up) && v.c.sym !== 'nada').sort((a, b) => b[1].length - a[1].length); const gb = g.find(([v]) => v === 'b'), [v, q] = g.find(([v]) => v !== 'b') || []; if (v && r.length < 6) { if (v.c.mount === 'field') { r.campo = v; r.sale = q; } else seguir(v, q, r); } else if (gb) { r.sale = gb[1]; r.campo = gb[1].flatMap(q => alBorne.get(pasa(q.o)) || []).map(z => donde.get(z.o)?.u).find(v => v?.c?.mount === 'field'); } return r; };
    for (const [u, e] of raiz) if (!puesto.has(u)) ramas.push(seguir(u, e, []));
    const busPE = new Map(), PASO = 250, porFolio = Math.floor((XF - 170) / PASO);
    for (let i = 0; i < ramas.length; i += porFolio) {
      const f = folio(ramas.length > porFolio ? `ALIMENTADORES ${i / porFolio + 1}` : 'ALIMENTADORES'), lote = ramas.slice(i, i + porFolio), ini = {}; f.abajo = 670; f.pie = 0;
      barras.forEach((b, j) => { const y = 80 + j * 20 + (b.pe ? 10 : 0), u = uid(), v = uid(); b.salidas = (b.salidas || []); const z = pon(f, 'viene', 90, y, { uuid: v, link: [u], txt: din('', -52, -10, 9, { m: 1, info: 1 }) }); b.salidas.push({ u, v, f }); ini[b.pot] = { t: z.bs[0], y, b }; const g = pon(f, 'final', 1230, y, { r: 3 }), L = { L1: 'R', L2: 'S', L3: 'T' }[b.pot] || b.pot; cond(z.bs[0], g.bs[0], b.k, [['h', g.bs[0].x - z.bs[0].x]], [650, y + 1, 0]); txt(f, 112, y - 19, L, 9); txt(f, 1245, y - 11, L, 9); });
      const baja = (k, w, yq) => { const b = barras.find(b => b.claves.includes(w.a) || b.claves.includes(w.b)), t = casa.get(k); if (!b || !t || t.f !== f || hecho.has(w.id)) return; const o = ini[b.pot]; if (yq) cond(o.t, t, k, [['h', yq - o.t.x], ['v', t.y - o.y], ['h', t.x - yq]], [yq + 1, 300, 270], w.mm, w.color); else cond(o.t, t, k, [['h', t.x - o.t.x], ['v', t.y - o.y]], [t.x + 1, 222, 270], w.mm, w.color); hecho.add(w.id); };
      lote.forEach((r, j) => {
        const X = sn((1301 - lote.length * PASO) / 2) + 80 + j * PASO; let y = 300; const mmDe = e => e[0].w.mm;
        /* la tierra baja pegada a las fases: XP es su columna, si el equipo final la lleva */
        const fin = r.at(-1).u, nf = Math.max(...r.map(q => Math.max(q.e.length, q.u.c?.power && q.u.c.poles || 0))), kp = r.campo?.cols.flatMap(q => [q.u, q.d]).find(k => k && esPE(k)), wp = kp && (alBorne.get(kp) || [])[0]?.w, XP = wp && ini.TP || fin.c.kind === 'psu' && fin.cols.some(q => q.u && esPE(q.u)) ? X + nf * 20 : null;
        if (wp && ini.TP) busPE.set(wp.id, { t: ini.TP.t, X: XP });
        r.forEach(({ u, e }, n) => {
          aparato(f, u, X, y);
          if (!n) e.forEach(q => baja(q.o, q.w)); else e.forEach(q => directo(q));
          const xs = e.map(q => casa.get(q.o)).filter(Boolean).map(p => p.x); if (xs.length) seccion(f, XP != null ? [...xs, XP] : xs, casa.get(e.find(q => casa.get(q.o)).o).y - (n ? 10 : 16), mmDe(e));
          for (const q of u.cols) { const k = q.u; if (k && esPE(k)) for (const { w } of alBorne.get(k) || []) { const t = casa.get(k); if (t) baja(k, w, t.o === 'e' ? t.x + 20 : t.x >= X + nf * 20 ? 0 : t.x + (u.c.kind === 'enchufe' ? 40 : 30)); } }
          if (n === r.length - 1) { // sección de lo que sale del último aparato
            const l = [...new Set(u.cols.map(q => q.d).filter(Boolean))].map(k => ({ t: casa.get(k), w: (alBorne.get(k) || []).find(z => !hecho.has(z.w.id))?.w })).filter(q => q.t?.o === 's' && q.w); if (l.length) seccion(f, l.map(q => q.t.x), u.c.kind === 'psu' ? l[0].t.y + 15 : Math.min(l[0].t.y + 80, Math.max(l[0].t.y + 14, 648)), l[0].w.mm);
          }
          y += r[n + 1] ? 110 : 0;
        });
        const u = r.campo || r.at(-1).u; (u.c.kind === 'psu' ? ['ALIMENTACIÓN FUERZA', `Y CONTROL 24VDC ${u.tag}`] : [...renglones(u.c.name.toUpperCase(), 24), u.tag]).forEach((v, i) => txt(f, X - 20, 732 + i * 14, v, 9));
      });
    }
    barras.forEach((b, j) => (b.salidas || []).forEach((s, i) => { // en la acometida, la flecha que sale hacia cada folio
      const t = b.t, dx = i * 100; if (b.pe) { const z = pon(f4, 'va', 875 + dx, 775, { uuid: s.u, link: [s.v], txt: din('', 25, -10, 9, { m: 1, info: 1 }) }); cond(t, z.bs[0], b.k, [['v', 775 - t.y], ['h', z.bs[0].x - t.x]], [820, 757, 0]); }
      else { const y = t.o === 'e' ? t.y : 685 + j * 20, z = pon(f4, 'va', 875 + dx, y, { uuid: s.u, link: [s.v], txt: din('', 25, -10, 9, { m: 1, info: 1 }) }); cond(t, z.bs[0], b.k, [['v', y - t.y], ['h', z.bs[0].x - t.x]], [820, y - 18, 0]); }
    }));
    buses = busPE; barras.filter(b => b.pe).forEach(b => b.claves.forEach(k => casa.set(k, { ...b.t, tierra: true })));
  }

  /* ========== control ========== */
  const resto = () => U.filter(u => !(u.borne ? u.cols.every(q => puesto.has(q.u)) : puesto.has(u)));
  /* folios de 24 VDC, como en la referencia: la fila de portafusibles unida por su puente y los PTFIX con todas sus vías */
  const nomPot = k => ({ '+24': '24VDC', '0V': '0VDC' }[A.netOf(k)?.pot] || marca(k)), esFus = u => u.c?.kind === 'fusb' || u.c?.kind === 'pfus' && u.cols.length === 1, bl24 = [];
  const fusible = (f, v, X, y, sale) => { puesto.add(v); const z = pon(f, 'fusible', X, y, { it: v.it, tag: v.tag, txt: din(v.tag, -30, 10, 9, { r: 270, m: 1, info: 1 }) + din(rating(v.c, v.it.o), -20, 40, 7, { r: 270, m: 1 }) }); z.s[0].ab = 560; z.s[0].pie = 770; if ((alBorne.get(sale) || []).length) { linea(f, X - 10, y + 50, X + 10, y + 50); linea(f, X - 4, y + 46, X + 4, y + 54); } return z; };
  const cuelga = new Set(), dis = resto().filter(u => u.c?.sym === 'dist').map(u => {
    const id = u.it.id, ent = u.cols.find(q => q.u)?.u, todas = u.c.bridge?.length === 1 && u.c.kind !== 'barra' ? [...u.c.top, ...u.c.bot].filter(t => t !== 'a').map(t => K(id, t)) : u.cols.flatMap(q => [q.u, q.d]).filter(k => k && k !== ent), vias = todas.length ? todas : [ent], fus = new Map();
    for (const k of vias) { const g = [...sig([k], v => esFus(v) && !cuelga.has(v))].find(q => q[0] !== 'b'); if (g) { cuelga.add(g[0]); fus.set(k, g); } }
    return { u, ent, vias, fus, w: vias.reduce((a, k) => a + ancho(k), 0) + 100 };
  });
  { const fu = resto().filter(u => esFus(u) && !cuelga.has(u)).sort((a, b) => a.it.rail === b.it.rail ? a.it.x - b.it.x : 0), id = v => t => K(v.it.id, t), lados = v => [unK(v.cols[0].u)[1], unK(v.cols[0].d)[1]];
    for (let i0 = 0; i0 < fu.length; i0 += 30) { const l = fu.slice(i0, i0 + 30), une = (a, b, t) => a && b && tiraPuente(P, cat, a.it, t).includes(b.it), n2 = l.filter((v, i) => une(l[i - 1], v, '2')).length, n1 = l.filter((v, i) => une(l[i - 1], v, '1')).length, inv = n2 > n1;
      bl24.push({ o: 0, w: l.length * 30 + 100, dib(f, X0) { const X = X0 + 60, y = 330, xe = X + (l.length - 1) * 30, tit = l.map(v => nomPot(v.cols[0].u)).find(t => t === '24VDC') || 'FUSIBLES'; caja(f, X - 60, 310, xe + 20, 350, { p: 1 }); titulo(f, tit, (X + xe) / 2, 78); let pre = null;
        l.forEach((v, i) => { const [a, b] = inv ? lados(v).reverse() : lados(v), k = id(v)(a), sale = id(v)(b), pz = une(l[i - 1], v, a), sg = une(v, l[i + 1], a), ali = (alBorne.get(k) || []).length, m = pz && ali ? ['borne4', 0] : pz || i === 0 && (sg || !ali) ? ['borne3', 1] : ['borne3', 0], z = pon(f, m[0], X + i * 30, y, { r: m[1], it: v.it, tag: v.tag, txt: m[1] ? din(String(i + 1), 0, 0, 7, { m: 1, r: 270 }) : din(String(i + 1), 0, 0, 7, { m: 1 }) });
          if (pz && pre) cond(pre.e[0], z.w[0], k, [['h', 10]], null); const F0 = fusible(f, v, X + i * 30, 410, sale); cond(z.s[0], F0.n[0], k, [['v', F0.n[0].y - z.s[0].y]], [X + i * 30 - 19, 376, 270]); const en = z.n[0] || z.w[0]; if (!z.n[0]) en.codo = -10; fija(k, en); fija(sale, F0.s[0]); pre = z;
          if (i && une(l[i - 1], v, b)) { const p = casa.get(id(l[i - 1])(b)); cond(p, F0.s[0], sale, [['v', 8], ['h', 30], ['v', -8]], null); } });
      } }); } }
  for (const { u, ent, vias, fus, w } of dis) { puesto.add(u); fus.forEach(([v]) => puesto.add(v)); const p0 = ent || vias[0], cero = potRed(A.netOf(p0)) === '0V';
    bl24.push({ o: fus.size ? 1 : cero ? 2 : 3, w, dib(f, X0) { let X = X0 + 70, pre = null, x0 = X; const y = 350, xs = vias.map(k => { const v = X; X += ancho(k); return v; }), xe = xs.at(-1);
      caja(f, x0 - 70, 310, xe + 20, y, { p: 1 }); txt(f, x0 - 68, 320, u.tag, 8, { b: true, i: true }); titulo(f, nomPot(p0), (x0 + xe) / 2, 78);
      vias.forEach((k, i) => { const n = unK(k)[1].trim(), z = pon(f, 'borne3', xs[i], y, { r: i ? 1 : 0, it: u.it, tag: u.tag, txt: i ? din(n, -20, 0, 7, { r: 270, m: 1 }) : din(n, 0, -20, 7, { m: 1 }) + (ent && ent !== k ? din(unK(ent)[1].trim(), -14, -32, 7, { m: 1 }) : '') }), s = z.s[0]; s.ab = 560; s.pie = 770; fija(k, s); if (!i && ent && ent !== k) fija(ent, z.n[0]);
        if (pre) cond(pre.z.e[0], z.w[0], k, [['h', xs[i] - pre.x - 20]], null); pre = { z, x: xs[i] };
        const g = fus.get(k); if (g) { const [v, e] = g, d = pasa(e[0].o), q = fusible(f, v, xs[i], 430, d); fija(e[0].o, q.n[0]); fija(d, q.s[0]); directo(e[0], false); }
        else if (u.c.sym === 'dist' && !(alBorne.get(k) || []).length && vias.length > 1) { const a = pon(f, cero ? 'viene' : 'va', xs[i], 560, { r: cero ? 3 : 1 }); cond(s, a.bs[0], k, [['v', a.bs[0].y - s.y]], [xs[i] + 1, 470, 270]); txt(f, xs[i] - 9, 770, `${cero ? '0 VDC/ ' : nomPot(p0) === '24VDC' ? '24 VDC/ ' : ''}DISPONIBLE`, 6, { r: 270, f: 1 }); } });
    } });
  }
  bl24.sort((a, b) => a.o - b.o); for (let i = 0; i < bl24.length;) { let j = i, t = 0; while (j < bl24.length && (j === i || t + bl24[j].w <= 1240)) t += bl24[j++].w; const f = Object.assign(folio('ALIMENTACIÓN 24 VDC'), { arriba: 235, abajo: 560, pie: 770, mudo: 1 }), hue = Math.min(120, (1240 - t) / (j - i + 1)); let X = Math.max(40, sn((1310 - t - hue * (j - i - 1)) / 2)); for (; i < j; i++) { bl24[i].dib(f, sn(X)); X += bl24[i].w + hue; } }
  /* empaquetador: cada ficha pide ancho y sabe dibujarse */
  const fichas = (tit, l, o = {}) => {
    const g = []; let an = 0; for (const q of l) { if (!g.length || an + q.w > 1200) { g.push([]); an = 0; } g.at(-1).push(q); an += q.w; }
    g.forEach(fila => { const f = Object.assign(folio(tit), o.f), w = fila.reduce((a, q) => a + q.w, 0), x0 = Math.max(o.x || 60, sn((1301 - w) / 2)); let X = x0; titulo(f, tit, 640, o.ty || 62); for (const q of fila) { q.dib(f, X, q.y || 400); X += q.w; } o.marco?.(f, x0, X); });
  };
  const pin = (X, y) => rec(X - 1, y, 2, 7, SN), hembra = (X, y, a) => `<arc x="${X - 3}" y="${y}" width="6" height="6" start="${a}" angle="180" antialias="true" style="${S0}"/>`, idDe = k => { const id = nBox.get(k) || `modulo_${nBox.size + 1}`; nBox.set(k, id); return id; };
  const libre = (t, sale) => { const s = t.o === 'e' ? 1 : -1, f = t.f, X = s > 0 ? f.der : f.izq, z = pon(f, sale ? 'va' : 'viene', X, t.y, { r: sale === (s > 0) ? 0 : 2 }); cond(t, z.bs[0], '', [['h', z.bs[0].x - t.x]], null); txt(f, s > 0 ? X + 78 : X - 175, t.y - 9, 'DISPONIBLE', 6, { f: 1 }); };
  /* módulo vertical: salidas en X1, entradas en X2, con las flechas a los dos lados */
  const bloque = u => {
    puesto.add(u); const f = Object.assign(folio(u.c.cat === 'Robot y control' ? `${u.c.name.toUpperCase()} ${u.tag}` : u.c.prefix === 'PLC' ? `CONTROLADOR ${u.tag}` : `MÓDULO E/S ${u.tag}`), { izq: 340, der: 960 }), W = 250, X = 525, Y = 95, id = u.it.id, ts = [...u.c.top, ...u.c.bot].map(n => ({ n, k: K(id, n), a: Math.max(1, fan(K(id, n))), tipo: /^(F?DO|Q|AO|RO)\d/.test(n) ? 's' : /^(F?DI|I|AI|RTD|TC)\d/.test(n) ? 'e' : 'p' }));
    const paso = ts.length > 56 ? 16 : 20, mitad = l => [l.slice(0, Math.ceil(l.length / 2)), l.slice(Math.ceil(l.length / 2))], de = t => ts.filter(q => q.tipo === t), sec = [], sa = de('s'), en = de('e'), po = de('p');
    if (sa.length) sec.push([po, sa]); else if (po.length) sec.push([po]); if (en.length) sec.push([en]);
    titulo(f, u.c.name, 650, 50); let y = 92, pr = rec(0, 0, W, 60) + tx(u.tag, W / 2 - u.tag.length * 4.2, 28, 12) + tx(`${u.c.brand || ''}  ${u.it.cod || u.c.code || ''}`.trim(), 60, 48, 6), T = []; y = 60;
    sec.forEach((gs, si) => {
      pr += rec(0, y, W, 24) + tx(`X${si + 1}`, W / 2 - 8, y + 16, 9); y += 24; const y0 = y; y += 16;
      for (const g of gs) { const [L, R] = mitad(g), n = Math.max(L.length, R.length); for (let i = 0; i < n; i++) { for (const [q, lado] of [[L[i], -1], [R[i], 1]]) { if (!q) continue; const bx = lado < 0 ? 0 : W, d = -lado, t = q.n.trim(), aw = Math.max(20, t.length * 6 + 4); pr += lin(bx - d * 10, y, bx, y, S0) + rec(lado < 0 ? 0 : W - 7, y - 1, 7, 2, SN) + lin(bx + d * 7, y, bx + d * 20, y, S0) + rec(lado < 0 ? 22 : W - 22 - aw, y - 7, aw, 14) + tx(t, lado < 0 ? 25 : W - 19 - aw, y + 4, 7); T.push({ ...q, lado, y }); } y += paso * Math.max(L[i]?.a || 1, R[i]?.a || 1); } }
      y += 2; pr += lin(80, y0, 80, y, SD) + lin(170, y0, 170, y, SD) + lin(0, y, 80, y, SD) + lin(170, y, W, y, SD); if (si < sec.length - 1) y += 22;
    });
    const fin = Math.max(y + 24, 420); pr += rec(0, 60, W, fin - 60) + tx(u.c.name.length > 26 ? '' : u.c.name, 12, fin - 8, 7);
    const z = pon(f, define(idDe(pr), pr, T.map(q => ({ x: q.lado < 0 ? -10 : W + 10, y: q.y, o: q.lado < 0 ? 'w' : 'e' })), [-10, 0, W + 10, fin]), X, Y, { it: u.it, tag: u.tag });
    for (const q of T) { const b = z.bs.find(b => b.o === (q.lado < 0 ? 'w' : 'e') && b.y === Y + q.y); fija(q.k, b); if (!fan(q.k) && q.tipo !== 'p') libre(b, q.tipo === 's'); }
  };
  /* equipos con caja propia y sus hilos a la derecha, apilados en el folio */
  const apilados = (tit, us) => {
    let f = null, y = 0; for (const u of us) {
      puesto.add(u); const ps = [...new Map(u.cols.flatMap(q => [[q.un, q.u], [q.dn, q.d]]).filter(q => q[1]).map(q => [q[1], { n: (q[0] || '').trim(), k: q[1], a: Math.max(1, fan(q[1])) }])).values()], alto = Math.max(90, 40 + ps.reduce((a, q) => a + q.a * 20, 0)), W = 260; if (alto > 700) ps.forEach(q => { q.a = 1; });
      if (!f || y + alto + 60 > 810) { f = Object.assign(folio(tit), { izq: 340, der: 960 }); titulo(f, tit, 640, 45); y = 110; } else { linea(f, 25, y - 14, 1296, y - 14, { d: 1 }); y += 6; }
      txt(f, 645 - u.tag.length * 4, y, u.tag, 11); y += 28; let yy = 30, pr = rec(0, 0, W, alto) + tx(u.c.name, 8, 14, 7) + tx(`${u.c.brand || ''}  ${u.it.cod || u.c.code || ''}`.trim(), 8, alto - 8, 6); const T = [];
      for (const q of ps) { pr += `<ellipse x="${W - 2}" y="${yy - 2}" width="4" height="4" antialias="true" style="${S0}"/>` + lin(W + 2, yy, W + 10, yy, S0) + tx(q.n, W - 12 - q.n.length * 5.5, yy + 4, 8); T.push({ x: W + 10, y: yy, o: 'e' }); yy += q.a * 20; }
      if (u.c.id === 'motor') pr += `<ellipse x="60" y="${alto / 2 - 18}" width="40" height="40" antialias="true" style="${S0}"/>` + tx('M', 72, alto / 2 + 5, 12) + tx('3~', 74, alto / 2 + 16, 6);
      const z = pon(f, define(idDe(pr), pr, T, [0, 0, W + 10, alto]), 520, y, { it: u.it, tag: u.tag }), e = z.e.sort((a, b) => a.y - b.y); ps.forEach((q, i) => fija(q.k, e[i])); y += alto + 34;
    }
  };
  const es = (...k) => resto().filter(u => !u.borne && k.includes(u.c.kind));
  es('modulo').filter(u => !u.c.red).forEach(bloque);
  /* relés de seguridad, con los contactores que gobiernan colgados de sus salidas */
  const conts = U.filter(u => u.c?.kind === 'cont'), bob = (f, u, X, Y) => { u.dibBob = true; const a = u.contacto ||= uid(), b = u.bobina ||= uid(), k = u.cols[0]; const z = pon(f, 'bobina', X, Y, { uuid: b, link: u.enFuerza ? [a] : [], it: u.it, tag: u.tag, txt: din(u.tag, -40, -38, 9, { info: 1 }) }); fija(k.u, z.n[0]); fija(k.d, z.s[0]); };
  fichas('RELÉS DE SEGURIDAD', es('rseg').map(u => {
    puesto.add(u); const con0 = u.c.top.findIndex(t => (u.c.links || []).some(l => l[0] === t)), id = u.it.id, top = u.c.top, bot = u.c.bot, bobs = bot.filter(n => (alBorne.get(K(id, n)) || []).some(q => donde.get(q.o)?.u.c?.kind === 'cont')).length, c0 = con0 < 0 ? 99 : con0, px = i => 22 + Math.min(i, c0) * 40 + (i >= c0 ? 14 + (i - c0) * (bobs > 1 ? 120 : 40) : 0), xs = top.map((n, i) => ({ n, x: px(i), k: K(id, n) })), xi = bot.map((n, i) => ({ n, x: px(i), k: K(id, n) })), W = 22 + px(Math.max(top.length, bot.length) - 1), H = 105;
    const con = (u.c.links || []).map(([a]) => xs.find(q => q.n === a)?.x).filter(Boolean), dentro = con.map(X => lin(X, 26, X, 34, S0) + lin(X, 46, X - 7, 34, S0) + lin(X, 46, X, 52, S0) + lin(X, 64, X - 7, 52, S0) + lin(X, 64, X, H - 26, S0)).join('') + (con.length ? lin(con[0] - 10, 40, con.at(-1) - 3, 40, SD) + lin(con[0] - 10, 58, con.at(-1) - 3, 58, SD) : '') + tx(u.tag, 8, 46, 9) + tx(u.it.cod || u.c.code || '', 8, 62, 6);
    return { w: W + 60, y: 445, dib(f, X, Y) {
      const z = pon(f, modulo(u, xs, xi, H, W, rabo(xs, xi, H) + dentro, 26), X, Y - 52, { it: u.it, tag: u.tag }); xs.forEach((q, i) => fija(q.k, z.n[i])); xi.forEach((q, i) => fija(q.k, z.s[i]));
      for (const q of xi) for (const { w, o } of alBorne.get(q.k) || []) { const v = donde.get(o)?.u; if (v?.c?.kind === 'cont' && !v.dibBob && o === v.cols[0].u) { bob(f, v, X + q.x, Y + 53 + 65); directo({ w }); } }
    } };
  }), { f: { arriba: 280, abajo: 610, pie: 810 }, ty: 42 });
  const dibR = new Map(), rel = es('rele'); fichas('RELES CONTROL', [...rel.map(u => { puesto.add(u); const [b, c] = u.cols; return { w: 170, dib(f, X, Y) { const z = pon(f, 'rele1', X, Y, { it: u.it, tag: u.tag, txt: din(u.tag, -46, -40, 9, { info: 1 }) }); fija(b.u, z.n[0]); fija(b.d, z.s[0]); fija(c.u, z.n[1]); fija(c.d, z.s[1]); dibR.set(u.it.id, { f, k: { [unK(b.u)[1]]: [z.n[0], -10], [unK(b.d)[1]]: [z.s[0], 10], [unK(c.u)[1]]: [z.n[1], -20], [unK(c.d)[1]]: [z.s[1], 20] } }); } }; }), ...conts.filter(u => !u.dibBob).map(u => ({ w: 130, dib: (f, X, Y) => bob(f, u, X, Y) }))], { f: { arriba: 290, abajo: 560, pie: 760 }, x: 110, marco: (f, a, b) => caja(f, Math.max(30, a - 80), 90, Math.min(1290, b), 810, { d: 1 }) });
  for (const { a, b, t } of puentes(P, cat)) { const [i, j] = [a, b].sort((p, q) => p.x - q.x), p = dibR.get(i.id), q = dibR.get(j.id); if (!p || !q) continue; const [u, dy] = p.k[t], [v] = q.k[t]; // puente entre relés vecinos
    if (p.f === q.f && u.y === v.y && v.x > u.x) cond(u, v, K(a.id, t), [['v', dy], ['h', v.x - u.x], ['v', -dy]], null); else for (const [z, o] of [[u, j], [v, i]]) txt(z.f, z.x + 4, z.y + (dy > 0 ? 2 : -12), `PUENTE ${nomItem(o)}`, 5, { i: true }); }
  /* borneras de paso: un recuadro por función, un hilo recto por borne y su descripción abajo */
  const grupoDe = q => { const n = A.netOf(q.u) || A.netOf(q.d), h = (alBorne.get(q.u) || []).length + (alBorne.get(q.d) || []).length; if (!h) return 'DISPONIBLES'; const pt = potRed(n); if (pt === '+24') return '24 VDC'; if (pt === '0V') return '0 VDC'; const c = (deRed.get(n) || []).flatMap(w => [w.a, w.b]).map(cl); return c.includes('sens') ? 'ENTRADAS' : c.some(z => ['motor', 'eq3f'].includes(z)) ? 'FUERZA' : 'SALIDAS'; };
  const gr = []; for (const u of resto().filter(u => u.borne)) { let ult = null; for (const q of u.cols) { if (puesto.has(q.u)) continue; puesto.add(q.u); puesto.add(q.d); const g = grupoDe(q); if (!ult || ult.g !== g) gr.push(ult = { g, tag: u.tag, l: [], w: 0 }); const a = Math.max(ancho(q.u), ancho(q.d)); ult.l.push({ q, x: ult.w }); ult.w += a; } }
  { let f = null, X = 0, ant = '', band = null; const cierra = () => { if (band) { caja(f, band.x, 345, band.f, 410, { p: 1 }); txt(f, band.x + 16, 352, band.tag, 8, { b: true, i: true, r: 90 }); } band = null; };
    for (const g of gr) {
      const w = Math.max(g.w + 20, g.g.length * 8 + 26), extra = g.tag !== ant ? 40 : 14; if (!f || X + extra + w > 1290) { cierra(); f = Object.assign(folio('BORNERAS DE PASO'), { arriba: 285, abajo: 600, pie: 790, mudo: 1 }); titulo(f, 'BORNERAS DE PASO', 640, 62); let t = 0, a = ''; for (const z of gr.slice(gr.indexOf(g))) { const e = Math.max(z.w + 20, z.g.length * 8 + 26) + (z.tag !== a ? 40 : 14); if (t + e > 1240) break; t += e; a = z.tag; } X = Math.max(30, sn((1301 - t) / 2)); ant = ''; }
      if (g.tag !== ant) { cierra(); band = { x: X + 14, tag: g.tag }; X += 40; } else X += 14; ant = g.tag; caja(f, X, 145, X + w, 805, { d: 1 }); txt(f, X + w / 2 - g.g.length * 4.2, 155, g.g, 9, { f: 1 }); band.f = X + w; let pre = null;
      for (const { q, x: dx } of g.l) { const it = byId(unK(q.u)[0]), XX = X + 20 + dx, z = pon(f, 'borne', XX, 385, { it, tag: nomItem(it), txt: din(String(it.pos), 2, 2, 7, { m: 1, f: 1 }) }); fija(q.u, z.n[0]); fija(q.d, z.s[0]); if (q.pte && pre) linea(f, pre, 385, XX, 385, { w: 2 }); pre = XX; if (!(alBorne.get(q.d) || []).some(z => !hecho.has(z.w.id))) txt(f, XX - 9, 790, g.g === 'DISPONIBLES' || !(alBorne.get(q.u) || []).length ? 'DISPONIBLE' : 'SIN SALIDA A TERRENO', 6, { f: 1, r: 270 }); }
      X += w;
    } cierra(); }
  /* campo y puerta: ficha con el símbolo, el conector y el cable */
  const campo = resto().filter(u => !u.borne && u.c.mount === 'field'), cab = u => LC.get((alBorne.get(u.cols.find(q => q.u && alBorne.get(q.u))?.u) || [])[0]?.w.id)?.cable || '';
  const ficha = (u, ref, orden, o = {}) => {
    puesto.add(u); const ks = u.cols.flatMap(q => [[q.un, q.u], [q.dn, q.d]]).filter(q => q[1]).map(q => [(q[0] || '').trim(), q[1]]), ps = orden ? orden.map(n => ks.find(q => q[0] === n)).filter(Boolean) : ks, W = Math.max(120, ps.length * 30 + 30);
    return { w: W + 40, dib(f, X) {
      const cx = X + W / 2, xs = ps.map((_, i) => W / 2 + (i - (ps.length - 1) / 2) * 30), ce = o.cable !== false; caja(f, X, 205, X + W, 335); caja(f, X, 335, X + W, 365, { d: 1 }); txt(f, cx - u.tag.length * 3.8, 186, u.tag, 9); txt(f, cx - (o.con || 'CN-M12').length * 3.6, 340, o.con || 'CN-M12', 9, { f: 1 }); pon(f, ref, cx + (o.dx || 0), 270, { it: u.it, tag: u.tag });
      const pr = xs.map((x0, i) => pin(x0, 0) + (ce ? lin(x0, 7, x0, 104, S0) + hembra(x0, 104, 0) + pin(x0, 107) + lin(x0, 114, x0, 120, S0) : lin(x0, 7, x0, 120, S0)) + tx(ps[i][0], x0 + 4, ce ? 96 : 20, 7)).join(''), z = pon(f, define(idDe(pr), pr, xs.map(x0 => ({ x: x0, y: 120, o: 's' })), [0, 0, W, 120]), X, 368, { it: u.it, tag: u.tag }), s = z.s.sort((a, b) => a.x - b.x); ps.forEach((q, i) => fija(q[1], s[i]));
      if (ce) { const a = X + xs[0] - 20, b = X + xs.at(-1) + 20; linea(f, a, 426, b, 436, { t: 'Ellipse' }); linea(f, b, 431, b + 10, 441); txt(f, b + 8, 466, cab(u) || u.tag, 9, { r: 270 }); }
    } };
  };
  const PT = { f: { abajo: 535, pie: 760 } }, sens = campo.filter(u => u.c.id === 'sens' || /^(1|3|4)+$/.test(u.cols.map(q => q.un).join(''))), val = campo.filter(u => u.c.id === 'ev'), tor = campo.filter(u => u.c.id === 'torre');
  fichas('SENSORES', sens.map(u => ficha(u, 'sensor', ['4', '3', '1'])), PT);
  fichas('ACTUADORES', val.map(u => ficha(u, 'valvula', ['1', '2'], { con: 'CONECTOR', dx: -8 })), { f: PT.f, marco: (f, a, b) => { caja(f, Math.max(30, a - 60), 135, Math.min(1290, b + 20), 795, { d: 1 }); titulo(f, 'CELDA', (a + b) / 2 - 20, 150); } });
  for (const u of tor) { // columna de luces a la izquierda y regleta con sus hilos a la derecha
    puesto.add(u); const f = Object.assign(folio('TORRETA SEÑALIZADORA'), { der: 885 }), l = u.cols.flatMap(q => [q.un, q.dn]).filter(Boolean).map(t => t.trim()), luces = ['VE', 'AM', 'RO'].filter(t => l.includes(t)), H = 105, n = luces.length + 1, bar = (a, b, c, d, st) => caja(f, a, b, c, d, { br: st }); titulo(f, 'TORRETA INDICADORA DE ESTADO', 660, 62);
    txt(f, 350 - u.tag.length * 4, 135, u.tag, 9, { b: true }); bar(305, 165, 395, 175, 'Dense3Pattern'); bar(285, 175, 415, 185, 'Dense5Pattern');
    luces.forEach((t, i) => { caja(f, 285, 185 + i * H, 415, 185 + (i + 1) * H); const nm = LUZ[t].trim(); txt(f, 350 - nm.length * 3.8, 212 + i * H, nm, 9); pon(f, 'led', 350, 245 + i * H, { r: 3, it: u.it, tag: u.tag }); }); const yb = 185 + luces.length * H; caja(f, 285, yb, 415, yb + 90); txt(f, 326, yb + 12, 'BUZZER', 9, { f: 1 }); pon(f, 'bocina', 345, yb + 50, { it: u.it, tag: u.tag });
    bar(285, yb + 90, 415, yb + 100, 'Dense5Pattern'); linea(f, 335, yb + 100, 335, yb + 140); linea(f, 365, yb + 100, 365, yb + 140); bar(305, yb + 140, 395, yb + 150, 'SolidPattern'); caja(f, 305, yb + 150, 395, yb + 170); txt(f, 309, yb + 150, 'BORN. CONEX.', 9, { f: 1 });
    const fil = [['0V', '0V DC'], ['VE', 'VERDE'], ['AM', 'AMARILLO'], ['RO', 'ROJO'], ['BZ', 'BUZZER']].filter(q => l.includes(q[0])), pr = fil.map(([, t], i) => rec(0, i * 20, 30, 20) + rec(30, i * 20, 140, 20) + tx(String(i + 1), 11, i * 20 + 14, 8) + tx(t, 34, i * 20 + 14, 9) + `<ellipse x="168" y="${i * 20 + 8}" width="4" height="4" antialias="true" style="${S0}"/>` + lin(172, i * 20 + 10, 180, i * 20 + 10, S0)).join('');
    const z = pon(f, define(idDe(pr), pr, fil.map((_, i) => ({ x: 180, y: i * 20 + 10, o: 'e' })), [0, 0, 180, fil.length * 20]), 545, 345, { it: u.it, tag: u.tag }), e = z.e.sort((a, b) => a.y - b.y); fil.forEach(([t], i) => { const k = K(u.it.id, t); fija(k, e[i]); if (!fan(k)) libre(e[i], false); });
    const w = P.wires.find(w => [w.a, w.b].some(k => unK(k)[0] === u.it.id)); linea(f, 745, 347, 765, 343 + fil.length * 20, { t: 'Ellipse' }); linea(f, 755, 347, 755, 285); linea(f, 755, 285, 795, 285); linea(f, 795, 285, 785, 275); if (w) { txt(f, 799, 268, cab(u) || u.tag, 9, { b: true }); txt(f, 762, 288, `${fil.length}x${mmT(w.mm)} mm²`, 7, { b: true, i: true }); }
  }
  const PU = { con: 'PUERTA', cable: false }; fichas('MANDO EN PUERTA', es('seta', 'pulsador', 'piloto').map(u => u.c.kind === 'seta' && u.cols.length === 2 ? ficha(u, 'emergencia2', null, { ...PU, dx: -15 }) : ficha(u, u.c.kind === 'piloto' ? 'lampara' : u.c.kind === 'seta' ? 'seta' : 'pulsador', null, PU)), PT);
  apilados('COMUNICACIÓN Y PANEL', [...es('switch', 'hmi'), ...es('modulo').filter(u => u.c.red)]);
  apilados('EQUIPOS EN TERRENO', resto().filter(u => !u.borne && u.c.mount === 'field' && u.cols.some(q => alBorne.has(q.u) || alBorne.has(q.d))));
  apilados('OTROS EQUIPOS', resto().filter(u => !u.borne && u.cols.some(q => alBorne.has(q.u) || alBorne.has(q.d))));

  /* ---------- lo que no se dibujó directo sale con flecha a su otro extremo ---------- */
  const nk = new Map(), sin = [];
  for (const w of P.wires) {
    if (hecho.has(w.id)) continue; const a = casa.get(w.a), b = casa.get(w.b); if (!a || !b) { sin.push(w); continue; }
    for (const [k, t, o] of [[w.a, a, w.b], [w.b, b, w.a]]) { if (t.tierra && buses.has(w.id)) { const b = buses.get(w.id); flechas.push({ t: b.t, clave: w.id, k, w, dest: '', L: 50, dx: 0, bus: b.X }); continue; } if (t.tierra) { const n = nk.get('tp') || 0; nk.set('tp', n + 1); const z = { f: t.f, n }; const u = uid(); flechas.push({ clave: w.id, tierra: z, t, k, w, dest: funcion(k, o) }); continue; } const id = t.id, n = nk.get(id) || 0; nk.set(id, n + 1); flecha(t, true, w.id, k, w, funcion(k, o), 50, n * 30); }
  }
  /* las tierras que van a otros folios salen de la barra a tierra */
  const tp = flechas.filter(q => q.tierra); tp.forEach(q => { flechas.splice(flechas.indexOf(q), 1); });
  const pares = new Map(flechas.map(q => [q.clave, q])); dibujarFlechas();
  tp.forEach((q, i) => { const o = pares.get(q.clave); if (!o) return; const X = 330 - i * 30, id = uid(), z = pon(q.t.f, 'va', X, 640, { r: 3, uuid: id, link: [o.u], txt: din('', 16, -10, 9, { m: 1, info: 1 }) }); cond(q.t, z.bs[0], q.k, [['v', 775 - q.t.y], ['h', X - q.t.x], ['v', z.bs[0].y - 775]], [X + 1, 740, 270], q.w.mm, q.w.color); renglones(q.dest, 24).forEach((v, i) => txt(q.t.f, X - 11 + i * 9, 570, v, 6, { r: 270 })); const s = `uuid="${o.u}"`, g = o.t.f; const p = g.els.indexOf(s), fin = g.els.indexOf('<elementInformations>', p); g.els = g.els.slice(0, fin) + `<links_uuids><link_uuid uuid="${id}"/></links_uuids>` + g.els.slice(fin); });

  /* folios con el mismo título se numeran; índice con el formato de referencia */
  const cN = [240, 280, 435, 230], corta = fol.length > 27, filaI = (X, Y, t, b) => { let a = X; t.forEach((v, i) => { const w = cN[i] / (corta ? 2 : 1); caja(ind, a, Y, a + w, Y + 25, b ? { br: 'SolidPattern', fc: '#c0c0c0' } : {}); txt(ind, a + 4, Y + 2, corta ? v.slice(0, 34) : v, corta ? 7 : 9); a += w; }); };
  fol.forEach((g, i) => { const X = 47 + Math.floor(i / 27) * 600, Y = 67 + (i % 27) * 25; if (!(i % 27)) filaI(X, 42, ['Posición', 'Número de folio', 'Título', 'Fecha'], true); filaI(X, Y, [String(i + 1), `${i + 1}/${fol.length}`, g.titulo, fecha]); });

  const tbName = (/<titleblocktemplate[^>]*name="([^"]+)"/.exec(rotulo) || [])[1], tb = tbName ? `titleblocktemplate="${tbName}" titleblocktemplateCollection="embedded"` : '';
  const D = fol.map((f, i) => `<diagram title="${x(f.titulo)}" order="${i + 1}" version="0.90" author="${x(P.rot.autor)}" filename="${x(f.titulo)}" folio="%id/%total" date="${fecha.split('-').reverse().join('')}" cols="21" colsize="61" rows="10" rowsize="80" height="820" displaycols="true" displayrows="true" displayAt="bottom" ${tb} plant="" locmach="" indexrev="${x(P.rot.rev)}" auto_page_num="" freezeNewElement="false" freezeNewConductor="false"><properties>${Object.entries(valores(P, f.titulo, fecha)).map(([k, v]) => `<property name="${k}" show="1">${x(v) || '\u00a0'}</property>`).join('')}</properties><defaultconductor type="multi" num="" numsize="7" condsize="1" displaytext="1"/><elements>${f.els}</elements><conductors>${f.con}</conductors><inputs>${f.ins}</inputs>${f.img ? `<images>${f.img}</images>` : ''}<shapes>${f.sh}</shapes></diagram>`).join('');
  const col = `<collection><category name="import"><names><name lang="es">Elementos importados</name></names><category name="compact"><names><name lang="es">Símbolos</name></names>${[...defs].map(([k, d]) => `<element name="${k}.elmt">${d}</element>`).join('')}</category></category></collection>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<project version="0.90" title="${x(nomP)}" folioSheetQuantity="0">${tbName ? `<titleblocktemplates>${rotulo}</titleblocktemplates>` : ''}<properties/><newdiagrams><border cols="21" colsize="61" rows="10" rowsize="80" displaycols="true" displayrows="true"/><inset ${tb} folio="%id/%total" displayAt="bottom" author="" filename="" title=""/><conductors type="multi" num="" numsize="7" condsize="1" displaytext="1"/><report label="%f-%l%c"/><xrefs/><conductors_autonums freeze_new_conductors="false" current_autonum=""/><folio_autonums/><element_autonums freeze_new_elements="false" current_autonum=""/></newdiagrams>${D}${col}</project>`;
  return { xml, folios: fol.map(f => f.titulo), sin, equipos: U.filter(u => !u.borne && !puesto.has(u)).map(u => u.tag) };
}
