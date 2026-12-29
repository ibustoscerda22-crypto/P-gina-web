// Plano eléctrico QElectroTech con el orden de folios y los símbolos de un plano de referencia (privado/compact.xml, que no va en el repositorio).
import { rating } from './catalogo.js';
import { unK, K, nomItem } from './electrico.js';
import { listaCables } from './bom.js';
import { valores } from './rotulo.js';
import { x, uid, definicion, lin, textoLibre, formaLibre } from './qet.js';

const X0 = 20, XF = 1301, mmT = m => String(m).replace('.', ','), sn = v => Math.round(v / 10) * 10, S0 = 'line-style:normal;line-weight:normal;filling:none;color:black', SD = S0.replace('normal', 'dashed'), SN = S0.replace('none', 'black');
const F = (pt, o = {}) => `Arial,${pt},-1,5,${o.b ? 75 : 50},${o.i ? 1 : 0},0,0,0,0,Normal`;
export function leerSimbolos(xml) {
  if (!/<compact>/.test(xml || '')) return null; const m = new Map();
  for (const q of xml.matchAll(/<simbolo id="(\w+)">([\s\S]*?)<\/simbolo>/g)) m.set(q[1], q[2]);
  const s = k => (new RegExp(`<${k}>([\\s\\S]*?)</${k}>`).exec(xml) || [])[1] || ''; const [img = '', dir = '', formas = ''] = s('portada').split('<!--sep-->');
  return { m, img, dir, formas, fabricante: s('fabricante') };
}
const bornesDe = def => [...def.matchAll(/<terminal\b([^>]*?)\/?>/g)].map(m => { const a = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(q => [q[1], q[2]])); return { x: +a.x, y: +a.y, o: a.orientation }; });
const giro = (p, r) => { let { x, y } = p, o = 'nesw'.indexOf(p.o); for (let i = 0; i < r; i++) [x, y] = [-y, x]; return { x, y, o: 'nesw'[(o + r) % 4] }; };

export function aCompact(P, cat, A, hojas, { rotulo = '', simbolos: S, fecha = '' }) {
  const { U, alBorne } = hojas.D, defs = new Map(S.m), fol = [], casa = new Map(), hecho = new Set(), puesto = new Set(), flechas = []; let nt = 0;
  const LC = new Map(listaCables(P, cat, A, { rutas: new Map() }).map(c => [c.id, c])), byId = id => A.byId.get(id), marca = k => A.netOf(k)?.label || '';
  const nombre = k => { const [i, t] = unK(k), it = byId(i) || {}; return it.pos ? nomItem(it) : `${nomItem(it)}:${t.trim()}`; };
  const esBorne = k => cat.get(byId(unK(k)[0])?.ref)?.sym === 'borne', esPE = k => A.netOf(k)?.pot === 'PE', cp = k => cat.get(byId(unK(k)[0])?.ref);
  /* a dónde llega un cable; si es una bornera, también lo que hay al otro lado */
  const destino = o => { let s = nombre(o); if (esBorne(o) && !esPE(o)) { const [i, t] = unK(o), l = (alBorne.get(K(i, t === 'a' ? 'b' : 'a')) || []).map(q => nombre(q.o)); if (l.length && l.length < 3) s += ' / ' + l.join(' / '); } return s; };

  /* ---------- lápiz ---------- */
  const folio = titulo => { const f = { titulo, els: '', con: '', ins: '', sh: '', img: '', n: 0 }; fol.push(f); return f; };
  const txt = (f, X, Y, s, pt = 9, o = {}) => { f.ins += `<input x="${X}" y="${Y}" z="20" rotation="${o.r || 0}" color="${o.c || '#000000'}" font="${F(pt, o)}" text="${x(s)}"/>`; };
  const linea = (f, a, b, c, d, o = {}) => { f.sh += `<shape type="${o.t || 'Line'}" x1="${a}" y1="${b}" x2="${c}" y2="${d}" z="0" closed="0" is_movable="1" rx="${o.rx || 0}" ry="${o.rx || 0}"><pen color="${o.c || '#000000'}" style="${o.d ? 'DashLine' : 'SolidLine'}" widthF="${o.w || 1}"/><brush color="#000000" style="NoBrush"/></shape>`; };
  const caja = (f, a, b, c, d, o) => linea(f, a, b, c, d, { t: 'Rectangle', ...o });
  const titulo = (f, s, X = 640, Y = 50) => txt(f, sn(X - s.length * 5), Y, s, 12, { b: true });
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
  const etiqueta = (u, X, Y, o = {}) => { const t = u.tag, r = u.c ? rating(u.c, u.it?.o) : ''; let s = din(t, X, Y, 9, { info: 1 }); if (r) s += din(r, X, Y + 20, 5, { m: 1 }); if (o.s) s += din(o.s, X, Y + 34, 5); return s; };

  /* ---------- flechas entre folios ---------- */
  const flecha = (t, o, clave, k, w, dest, L = 50, dx = 0) => { flechas.push({ t, sale: o, clave, k, w, dest, L, dx }); };
  const dibujarFlechas = () => {
    const par = new Map(); flechas.forEach(q => { if (!par.has(q.clave)) par.set(q.clave, []); par.get(q.clave).push(q); q.u = uid(); });
    for (const q of flechas) {
      const o = par.get(q.clave).find(z => z !== q), t = q.t, f = t.f, ini = fol.indexOf(f) < fol.indexOf(o?.t.f ?? f) || (f === o?.t.f && par.get(q.clave)[0] === q), tipo = ini ? 'va' : 'viene';
      if (t.o === 'e' || t.o === 'w') { const s = t.o === 'e' ? 1 : -1, r = ini === (s > 0) ? 0 : 2, lb = (s > 0 ? 15 : -52) * (r ? -1 : 1), X = t.x + s * (q.L + 13), z = pon(f, tipo, X, t.y, { r, uuid: q.u, link: o ? [o.u] : [], txt: din('', lb, r ? 10 : -10, 9, { m: 1, info: 1, r: r ? 180 : 0 }) }); cond(t, z.bs[0], q.k, [['h', z.bs[0].x - t.x]], [sn(t.x + s * q.L / 2) - 15, t.y - 18, 0], q.w?.mm, q.w?.color); if (q.dest) txt(f, s > 0 ? X - 20 : X - 60, t.y + 10, q.dest, 6); continue; }
      const s = t.o === 's' ? 1 : -1, X = t.x + q.dx, Y = t.y + s * (q.L + 13), r = (s > 0) === ini ? 1 : 3; // la punta sigue el sentido de la corriente de folio
      const lab = s > 0 ? (r === 1 ? [60, 10, 180] : [-60, -10, 0]) : (r === 3 ? [16, -10, 0] : [-16, 10, 180]);
      const z = pon(f, tipo, X, Y, { r, uuid: q.u, link: o ? [o.u] : [], txt: din('', lab[0], lab[1], 9, { m: 1, info: 1, r: lab[2] }) });
      cond(t, z.bs[0], q.k, q.dx ? [['v', s * 10], ['h', q.dx], ['v', z.bs[0].y - t.y - s * 10]] : [['v', z.bs[0].y - t.y]], [X + 1, t.y + s * (q.L / 2 + (s > 0 ? 25 : -15)), 270], q.w?.mm, q.w?.color);
      if (q.dest) { const l = q.dest.length * 4.1; txt(f, X - 9, s > 0 ? Y + 72 + l : Y - 72, q.dest, 6, { r: 270 }); }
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
  const modulo = (u, xs, xi, H, W, dentro = '') => { // caja con un casillero por borne
    const cas = (t, X, y) => rec(X - 11, y, 22, 14) + tx(t.trim(), X - Math.min(10, t.trim().length * 2.3), y + 10, 5), pr = rec(0, 0, W, H) + xs.map(q => cas(q.n, q.x, 0)).join('') + xi.map(q => cas(q.n, q.x, H - 14)).join('') + dentro, k = pr, id = nBox.get(k) || `modulo_${nBox.size + 1}`; nBox.set(k, id);
    return define(id, pr, [...xs.map(q => ({ x: q.x, y: -10, o: 'n' })), ...xi.map(q => ({ x: q.x, y: H + 10, o: 's' }))], [0, -10, W, H + 10]).toString();
  };
  // el casillero no llega al borde: una rayita lo une al borne
  const rabo = (xs, xi, H) => xs.map(q => lin(q.x, -10, q.x, 0, S0)).join('') + xi.map(q => lin(q.x, H, q.x, H + 10, S0)).join('');
  define('contacto3', [-20, 0, 20].map(X => contacto(X, -20, 20)).join('') + lin(-24, 0, 16, 0, SD), [-20, 0, 20].flatMap(X => [{ x: X, y: -20, o: 'n' }, { x: X, y: 20, o: 's' }]), [-28, -20, 20, 20], 'slave', '<kindInformations><kindInformation name="number" show="1">3</kindInformation><kindInformation name="state" show="1">NO</kindInformation><kindInformation name="type" show="1">power</kindInformation></kindInformations>');
  define('bobina', lin(0, -20, 0, -8, S0) + rec(-15, -8, 30, 16) + lin(0, 8, 0, 20, S0) + tx('A1', 3, -12, 5) + tx('A2', 3, 19, 5), [{ x: 0, y: -20, o: 'n' }, { x: 0, y: 20, o: 's' }], [-15, -20, 15, 20], 'master', '<kindInformations><kindInformation name="type" show="1">coil</kindInformation></kindInformations>');
  define('rele1', lin(0, -30, 0, -8, S0) + rec(-14, -8, 28, 16) + lin(0, 8, 0, 30, S0) + lin(14, 0, 38, 0, SD) + lin(40, -30, 40, -8, S0) + lin(40, -8, 33, 8, S0) + lin(30, 8, 34, 8, S0) + lin(30, 8, 30, 30, S0) + lin(48, 8, 52, 8, S0) + lin(48, 8, 48, 14, S0) + tx('A1', 3, -18, 5) + tx('A2', 3, 26, 5) + tx('11', 43, -18, 5) + tx('14', 19, 26, 5) + tx('12', 52, 20, 5), [{ x: 0, y: -30, o: 'n' }, { x: 0, y: 30, o: 's' }, { x: 40, y: -30, o: 'n' }, { x: 30, y: 30, o: 's' }], [-14, -30, 60, 30]);
  define('emergencia2', [0, 40].map(X => contacto(X, -25, 25, true)).join('') + lin(-20, 0, 38, 0, SD) + lin(-20, -8, -20, 8, S0.replace('line-weight:normal', 'line-weight:hight')) + tx('11', 3, -18, 5) + tx('12', 3, 26, 5) + tx('21', 43, -18, 5) + tx('22', 43, 26, 5), [0, 40].flatMap(X => [{ x: X, y: -25, o: 'n' }, { x: X, y: 25, o: 's' }]), [-26, -25, 56, 25]);

  /* ========== portada, índice y datos técnicos ========== */
  const nomP = P.rot.proyecto || P.name || 'Tablero', port = folio('PORTADA'); port.img = S.img.replace(/<\/?images>/g, ''); port.ins += S.dir; port.sh += S.formas.replace(/<\/?shapes>/g, '');
  txt(port, sn(660 - nomP.length * 14), 370, nomP, 36, { b: true }); txt(port, 350, 590, 'DIAGRAMA DE CONTROL Y FUERZA', 26);
  const ind = folio('ÍNDICE');
  const dt = folio('DATOS TÉCNICOS DEL EQUIPO'), gen = U.find(u => u.c && ['cm', 'mcb', 'sec', 'secp'].includes(u.c.kind) && u.cols.some(q => (alBorne.get(q.u) || []).some(z => cp(z.o)?.kind === 'acom'))) || U.find(u => u.c?.kind === 'cm'), ac = U.find(u => u.c?.kind === 'acom'), tri = !ac || ac.cols.length >= 4, In = gen ? (gen.it.o.In || 0) * (gen.it.o.ir || 1) : 0, V = tri ? 380 : 220;
  const tabla = (y, tit, filas, uni) => { caja(dt, 370, y, 900, y + 30); txt(dt, 635 - tit.length * 4, y + 3, tit, 9, { b: true }); filas.forEach(([k, v, n], i) => { const Y = y + 30 + i * 40; caja(dt, 370, Y, 900, Y + 40); txt(dt, 374, Y + 9, k, 9, { b: true }); txt(dt, 550, Y + 9, v, 9); if (uni) txt(dt, 852, Y + 9, n, 9, { b: true }); }); const f = y + 30 + filas.length * 40; linea(dt, 540, y + 30, 540, f); if (uni) linea(dt, 840, y + 30, 840, f); };
  tabla(120, 'DATOS DE EQUIPOS', [['MÁQUINA - EQUIPO:', nomP], ['FABRICANTE:', S.fabricante || '-'], ['PLANO N°:', P.rot.plano || '-'], ['AÑO:', (fecha.match(/\d{4}/) || [''])[0]]]);
  tabla(340, 'CARACTERÍSTICAS ELÉCTRICAS', [['POTENCIA MÁXIMA:', In ? mmT(((tri ? Math.sqrt(3) : 1) * V * In / 1000).toFixed(1)) : '-', 'kVA'], ['TENSIÓN:', tri ? '380 / 3F+N+T / AC' : '220 / F+N+T / AC', 'Volt.'], ['CORRIENTE GENERAL:', In ? mmT(In) : '-', 'Amp.'], ['FRECUENCIA:', '50', 'Hz'], ['TENSIÓN DE CONTROL:', '24 DC', 'Volt.']], true);
  if (In) txt(dt, 370, 585, `Potencia y corriente según la regulación del automático general ${gen.tag} (${rating(gen.c, gen.it.o)}).`, 7);

  /* ========== cadenas de fuerza ========== */
  const donde = new Map(); for (const u of U) u.cols.forEach((q, i) => { if (q.u) donde.set(q.u, { u, q, i, up: true }); if (q.d) donde.set(q.d, { u, q, i, up: false }); });
  const pasa = k => { const d = donde.get(k); if (!d) return null; if (d.u.c?.sym === 'polos' || d.u.borne) return d.up ? d.q.d : d.q.u; return null; };
  const sig = (sal, filtro) => { const g = new Map(); sal.forEach((k, i) => k && (alBorne.get(k) || []).forEach(({ w, o }) => { const d = donde.get(o); if (!d || puesto.has(d.u.borne ? o : d.u) || esPE(k) || filtro && !filtro(d.u)) return; const id = d.u.borne ? 'b' : d.u; if (!g.has(id)) g.set(id, []); g.get(id).push({ i, w, o, d }); })); return g; };
  const marcarP = (id, e) => { if (id === 'b') e.forEach(q => { const [i] = unK(q.o); puesto.add(K(i, 'a')); puesto.add(K(i, 'b')); }); else puesto.add(id); };
  /* dibuja un aparato de fuerza; xs: posición de cada polo. Devuelve bornes de entrada y salida por clave */
  const aparato = (f, u, X, Y) => {
    const c = u.c, n = u.cols.length, k = c.kind, esN = q => /^(N|7)/.test((q.un || '').trim()), ps = c.sym === 'polos' && n === 4 ? [...u.cols.filter(esN), ...u.cols.filter(q => !esN(q))] : u.cols, sub = u.sub?.[1] && u.sub[1].length < 16 ? u.sub[1] : ''; let z, cx = X;
    if (c.sym === 'polos' && ['mcb', 'cm', 'gmot', 'sec', 'secp'].includes(k) && n <= 4) { const o = [0, 0, 10, 20, 30][n]; cx = X + o; z = pon(f, 'mcb' + n, cx, Y, { tag: u.tag, it: u.it, txt: etiqueta(u, -o - 72, -20, { s: sub }) }); if (n === 1) z.s[0].x = X; }
    else if (k === 'rcd' && (n === 2 || n === 4)) { cx = X + (n === 4 ? 20 : 10); z = pon(f, 'rcd' + n, cx, Y, { tag: u.tag, it: u.it, txt: etiqueta(u, (n === 4 ? -20 : -10) - 72 - (n === 4 ? 30 : 0), -20, { s: sub }) }); }
    else if (k === 'cont') { const a = u.contacto ||= uid(), b = u.bobina ||= uid(); z = pon(f, 'contacto3', X + 20, Y, { uuid: a, link: [b], it: u.it, tag: u.tag, txt: din(u.tag, -92, -18, 9) }); const fz = ps.filter(q => /^[1-6]$/.test((q.un || '').trim())); fz.forEach((q, i) => { fija(q.u, z.n[i]); fija(q.d, z.s[i]); }); u.enFuerza = true; return z; }
    else if (k === 'psu') { z = pon(f, 'fuente', X + 20, Y + 20, { tag: u.tag, it: u.it, txt: etiqueta(u, -105, -34, { s: sub }) }); const en = ps.map(q => q.u).filter(Boolean), sa = ps.map(q => q.d).filter(q => q && /^[-+]/.test(unK(q)[1])), or = [...sa.filter(q => unK(q)[1][0] === '-'), ...sa.filter(q => unK(q)[1][0] === '+')]; en.forEach((q, i) => fija(q, z.n[i])); or.forEach((q, i) => fija(q, z.s[i])); u.salidasDC = or; return z; }
    else if (k === 'enchufe') { z = pon(f, 'toma', X + 20, Y + 10, { tag: u.tag, it: u.it, txt: din(u.tag, -90, -22, 9, { info: 1 }) + din(c.brand, -34, 32, 6) + din(u.it.cod || c.code, -34, 42, 6) }); fija(K(u.it.id, 'L'), z.n[0]); fija(K(u.it.id, 'N'), z.n[2]); fija(K(u.it.id, 'PE'), z.n[1]); return z; }
    else if (c.sym === 'motor' && ps.length === 4) { z = pon(f, 'motor3', X + 20, Y + 10, { tag: u.tag, it: u.it, txt: din(u.tag, -78, -18, 9, { info: 1 }) }); ps.slice(0, 3).forEach((q, i) => fija(q.u, z.n[i])); fija(ps[3].u, z.e[0]); return z; }
    else { const en = ps.filter(q => q.u).map((q, i) => ({ n: q.un, x: 20 + i * 20 })), sa = ps.filter(q => q.d).map((q, i) => ({ n: q.dn, x: 20 + i * 20 })), W = 20 + 20 * Math.max(en.length, sa.length), ref = modulo(u, en, sa, 60, W, rabo(en, sa, 60)); z = pon(f, ref, X - 20, Y - 20, { tag: u.tag, it: u.it, txt: din(u.tag, -62, 4, 9, { info: 1 }) + din(c.name, 2, 24, 5) }); ps.filter(q => q.u).forEach((q, i) => fija(q.u, z.n[i])); ps.filter(q => q.d).forEach((q, i) => fija(q.d, z.s[i])); return z; }
    ps.forEach((q, i) => { fija(q.u, z.n[i]); fija(q.d, z.s[i]); }); return z;
  };
  const bornes = (f, ks, X, Y, paso = 20) => { // fila de bornes de paso dentro de un recuadro punteado
    const g = new Map(); ks.forEach((k, i) => { const it = byId(unK(k)[0]); if (!g.has(it.tag)) g.set(it.tag, []); g.get(it.tag).push(X + i * paso); const z = pon(f, 'borne', X + i * paso, Y, { it, tag: nomItem(it), txt: din(String(it.pos), 2, -1, 6, { m: 1 }) }); fija(K(it.id, 'a'), z.n[0]); fija(K(it.id, 'b'), z.s[0]); });
    for (const [t, xs] of g) { caja(f, xs[0] - 15, Y - 20, xs.at(-1) + 25, Y + 20, { d: 1 }); txt(f, xs[0] - 62, Y - 13, t, 8, { b: true, i: true }); }
  };
  const directo = (e, ...r) => { if (hecho.has(e.w.id)) return; const a = casa.get(e.w.a), b = casa.get(e.w.b); if (!a || !b || a.f !== b.f) return; const [s, d] = a.y < b.y ? [a, b] : [b, a]; vert(s, d, e.w.a, e.w, ...r); hecho.add(e.w.id); };

  /* ---------- folio: acometida ---------- */
  let barras = [], f4 = null; // {pot, marca, de:borne de salida, claves}
  if (ac) {
    const f = f4 = folio('ACOMETIDA ELÉCTRICA'), n = ac.cols.length, ord = ac.cols.map((q, i) => i), LN = tri ? ['L1', 'L2', 'L3', 'N', 'TP'] : ['L1', 'N', 'TP'], fila = tri ? [0, 1, 2, 3, 4] : [0, 3, 4];
    pon(f, 'peligro', 110, 80); const pi = pon(f, 'planta_i', 160, 90).bs, pd = pon(f, 'planta_d', 1000, 80).bs; pi.sort((a, b) => a.y - b.y); pd.sort((a, b) => a.y - b.y);
    const ks = ac.cols.map(q => q.d); ord.forEach(i => { const r = fila[i]; cond(pi[r], pd[r], ks[i], [['h', pd[r].x - pi[r].x]], [260, pi[r].y - 18, 0]); });
    txt(f, 1022, 72, 'LÍNEA ELÉCTRICA DE PLANTA', 9); linea(f, 150, 165, 980, 165); txt(f, 155, 147, 'PLANTA', 9); txt(f, 155, 168, 'TABLERO', 9); txt(f, 920, 147, 'PLANTA', 9); txt(f, 920, 168, 'TABLERO', 9);
    const X = 480, xs = ord.map(i => esPE(ks[i]) ? X - 170 : tri ? X + 20 * ((i + 1) % 4) : X + 20 * i), mm = Math.max(...P.wires.filter(w => ks.includes(w.a) || ks.includes(w.b)).map(w => w.mm)); puesto.add(ac);
    xs.forEach((q, i) => { const z = pon(f, 'borne', q, 250, { it: ac.it, tag: ac.tag, txt: din(ac.cols[i].dn, 2, -1, 6, { m: 1 }) }); fija(ks[i], z.s[0]); const a = pi[fila[i]]; cond(a, z.n[0], ks[i], [['h', q - a.x], ['v', z.n[0].y - a.y]], [q + 1, 236, 270]); });
    const x1 = Math.min(...xs), x2 = Math.max(...xs); caja(f, x1 - 15, 230, x2 + 25, 270, { d: 1 }); txt(f, x1 - 62, 237, ac.tag, 8, { b: true, i: true }); nota(f, [x1, x2], 190, `CBL_001   ${n}G${mmT(mm)}`);
    let sal = ks.map(k => esPE(k) ? null : k), y = 350, ult = ac, prev = null;
    for (; ;) {
      const g = sig(sal); if (g.size !== 1) break; const [[u, e]] = g; if (u === 'b' || e.length < 2 || u.c.kind === 'psu' || u.c.mount === 'field') break; marcarP(u, e); prev = ult; ult = u;
      if (u.c.kind === 'rep') { // una bajada por fase, con todas las salidas del repartidor en el mismo punto
        const z = pon(f, 'rep4', X, y + 20, { it: u.it, tag: u.tag, txt: etiqueta(u, -72, -14, { s: u.sub.at(-1) }) }), sals = P.wires.flatMap(w => [w.a, w.b]).filter(k => unK(k)[0] === u.it.id && !e.some(q => q.o === k)); const sl = q => tri ? (ord[q.i] + 1) % 4 : q.i; caja(f, X - 15, y + 5, X + 75, y + 35, { d: 1 }); [...e].sort((a, b) => a.i - b.i).forEach(q => { const i = sl(q); fija(q.o, z.n[i]); barras.push({ pot: LN[ord[q.i]], k: q.o, t: z.s[i], claves: sals.filter(k => marca(k) === marca(q.o)) }); directo(q); }); seccion(f, z.n.map(b => b.x), z.n[0].y - 25, e[0].w.mm); break;
      }
      aparato(f, u, X, y); e.forEach(q => directo(q)); seccion(f, e.map(q => casa.get(q.o).x), y - 45, e[0].w.mm); if (u === gen) txt(f, X + 110, y - 6, 'AUTOMÁTICO GENERAL', 9, { b: true, i: true }); if (u.c.kind === 'rcd') txt(f, X + 110, y - 6, 'DIFERENCIAL GENERAL', 9, { b: true, i: true });
      sal = sal.map((_, i) => { const q = e.find(q => q.i === i); return q ? pasa(q.o) : null; }); y += 130; if (y > 640) break;
    }
    if (!barras.length) barras = sal.map((k, i) => k && ({ pot: LN[i], k, t: casa.get(k), claves: [k] })).filter(Boolean);
    /* barra de tierra: los bornes PE del tablero */
    const pe = U.filter(u => u.borne).flatMap(u => u.cols.filter(q => q.pe)), kp = ks.find(esPE);
    if (kp) {
      const nodo = casa.get(kp), xT = nodo.x, yT = 680, z = pon(f, 'tierra', xT, yT + 11, {}); cond(nodo, z.bs[0], kp, [['v', z.bs[0].y - nodo.y]], [xT + 1, 480, 270]); txt(f, xT + 16, yT + 8, 'Barra a tierra', 9); if (pe.length) txt(f, xT + 16, yT + 26, `Bornes ${pe.map(q => nomItem(byId(unK(q.u)[0]))).join(', ')}`, 7);
      pe.forEach(q => { puesto.add(q.u); puesto.add(q.d); }); const dentro = new Set([kp, ...pe.flatMap(q => [q.u, q.d])]); P.wires.forEach(w => { if (dentro.has(w.a) && dentro.has(w.b)) hecho.add(w.id); });
      barras.push({ pot: 'TP', k: kp, t: nodo, claves: [...dentro], pe: true });
      const we = P.wires.find(w => dentro.has(w.a) && dentro.has(w.b)); if (we) seccion(f, [xT], 560, we.mm);
    }
  }
  /* ---------- folios: alimentadores ---------- */
  if (barras.length) {
    const ramas = [], raiz = new Map(), bk = barras.filter(b => !b.pe).flatMap(b => b.claves);
    for (const [u, e] of sig(bk)) if (u !== 'b') raiz.set(u, e); // raíces en el orden del tablero
    const seguir = (u, e, r) => { marcarP(u, e); r.push({ u, e }); const sal = u === 'b' ? e.map(q => pasa(q.o)) : u.cols.map(q => u.c.sym === 'polos' ? q.d : null).filter((k, i) => /^[1-8N']+$/.test((u.cols[i].un || '').trim())); const g = [...sig(sal.filter(Boolean), v => !v.coil)].filter(([v, q]) => v === 'b' || q.some(z => z.d.up) && v.c.sym !== 'nada').sort((a, b) => b[1].length - a[1].length); if (g.length && r.length < 6) { const [v, q] = g[0]; if (v !== 'b' || u !== 'b') seguir(v, q, r); } return r; };
    for (const [u, e] of raiz) if (!puesto.has(u)) ramas.push(seguir(u, e, []));
    const PASO = 250, porFolio = Math.floor((XF - 170) / PASO);
    for (let i = 0; i < ramas.length; i += porFolio) {
      const f = folio(ramas.length > porFolio ? `ALIMENTADORES ${i / porFolio + 1}` : 'ALIMENTADORES'), lote = ramas.slice(i, i + porFolio), ini = {};
      barras.forEach((b, j) => { const y = 80 + j * 20 + (b.pe ? 10 : 0), u = uid(), v = uid(); b.salidas = (b.salidas || []); const z = pon(f, 'viene', 90, y, { uuid: v, link: [u], txt: din('', -52, -10, 9, { m: 1, info: 1 }) }); b.salidas.push({ u, v, f }); ini[b.pot] = { t: z.bs[0], y, b }; const g = pon(f, 'final', 1200, y, { r: 3 }), L = { L1: 'R', L2: 'S', L3: 'T' }[b.pot] || b.pot; cond(z.bs[0], g.bs[0], b.k, [['h', g.bs[0].x - z.bs[0].x]], [640, y - 18, 0]); txt(f, 118, y - 19, L, 8); txt(f, 1212, y - 11, L, 9); });
      const baja = (k, w, yq) => { const b = barras.find(b => b.claves.includes(w.a) || b.claves.includes(w.b)), t = casa.get(k); if (!b || !t || t.f !== f || hecho.has(w.id)) return; const o = ini[b.pot]; if (yq) cond(o.t, t, k, [['h', yq - o.t.x], ['v', t.y - o.y], ['h', t.x - yq]], [yq + 1, 300, 270], w.mm, w.color); else cond(o.t, t, k, [['h', t.x - o.t.x], ['v', t.y - o.y]], [t.x + 1, 222, 270], w.mm, w.color); hecho.add(w.id); };
      lote.forEach((r, j) => {
        const X = 200 + j * PASO; let y = 280; const mmDe = e => e[0].w.mm; let fin = '';
        r.forEach(({ u, e }, n) => {
          const campo = u !== 'b' && u.c.mount === 'field'; if (u === 'b') { bornes(f, e.map(q => q.o), X, y); } else aparato(f, u, X, y);
          if (!n) e.forEach(q => baja(q.o, q.w)); else e.forEach(q => directo(q)); const pts = e.map(q => casa.get(q.o)).filter(Boolean); if (pts.length) { if (campo) nota(f, pts.map(p => p.x), pts[0].y - 28, [LC.get(e[0].w.id)?.cable, `${e.length + 1}G${mmT(mmDe(e))}`].filter(Boolean).join('  '), 1); else seccion(f, pts.map(p => p.x), pts[0].y - 16, mmDe(e)); }
          if (u !== 'b') for (const q of u.cols) { const k = q.u; if (k && esPE(k)) for (const { w } of alBorne.get(k) || []) { const t = casa.get(k); if (t) baja(k, w, t.o === 'e' ? t.x + 20 : t.x === X + 20 || t.x > X + 30 && u.c.kind === 'psu' ? (n ? t.x + 40 : 0) : t.x + 30); } }
          fin = u === 'b' ? fin : u.c.desc || u.c.name; y += r[n + 1] ? (r[n + 1].u !== 'b' && r[n + 1].u.c.mount === 'field' ? 120 : 100) : 0;
        });
        const u = r.at(-1).u; if (u !== 'b') { const s = u.c.kind === 'psu' ? 'ALIMENTACIÓN FUERZA Y CONTROL 24 VDC' : u.c.name.toUpperCase(); txt(f, X - 60, 772, u.c.kind === 'psu' ? s : `${s}  ${u.tag}`, 7); }
      });
    }
    barras.forEach((b, j) => (b.salidas || []).forEach((s, i) => { // en la acometida, la flecha que sale hacia cada folio
      const t = b.t, dx = i * 100; if (b.pe) { const z = pon(f4, 'va', 720 + dx, 730, { uuid: s.u, link: [s.v], txt: din('', 15, -10, 9, { m: 1, info: 1 }) }); cond(t, z.bs[0], b.k, [['v', 730 - t.y], ['h', z.bs[0].x - t.x]], [600, 712, 0]); }
      else { const y = 640 + j * 20, z = pon(f4, 'va', 720 + dx, y, { uuid: s.u, link: [s.v], txt: din('', 15, -10, 9, { m: 1, info: 1 }) }); cond(t, z.bs[0], b.k, [['v', y - t.y], ['h', z.bs[0].x - t.x]], [620, y - 18, 0]); }
    }));
    barras.filter(b => b.pe).forEach(b => b.claves.forEach(k => casa.set(k, { ...b.t, tierra: true })));
  }

  /* ========== control ========== */
  const resto = () => U.filter(u => !(u.borne ? u.cols.every(q => puesto.has(q.u)) : puesto.has(u)));
  /* folio de 24 VDC: distribuidores en recuadro punteado, con sus fusibles debajo */
  const dis = resto().filter(u => u.c?.sym === 'dist'); let nd = 0, fd = null; const LIM = 1290;
  const nomPot = k => ({ '+24': '24VDC', '0V': '0VDC' }[A.netOf(k)?.pot] || marca(k)); let cur = 0; const f24 = dis.map(u => { const vias = u.cols.flatMap(q => [q.u, q.d]).filter(k => k && k !== u.cols.find(z => z.u)?.u); return { u, vias, w: Math.max(1, vias.length) * 30 + 70 }; });
  for (const { u, vias, w } of f24) {
    if (!fd || cur + w > LIM) { fd = folio(++nd > 1 ? `ALIMENTACIÓN 24 VDC ${nd}` : 'ALIMENTACIÓN 24 VDC'); cur = 100; } const f = fd, X = cur + 20, y = 300, ent = u.cols.find(q => q.u)?.u; puesto.add(u);
    const pts = vias.map((k, i) => { const z = pon(f, 'borne', X + i * 30, y, { it: u.it, tag: u.tag, txt: din(unK(k)[1].trim(), 2, 0, 6, { m: 1 }) }); fija(k, z.s[0]); return z; }); const xe = X + (vias.length - 1) * 30;
    caja(f, X - 80, y - 30, xe + 25, y + 20, { d: 1 }); txt(f, X - 78, y - 20, u.tag, 8, { b: true, i: true }); txt(f, X - 78, y - 6, 'Entrada: ' + unK(ent || 'x|a')[1], 5); titulo(f, nomPot(ent || vias[0]), (X + xe) / 2, 60);
    pts.slice(1).forEach((z, i) => cond(pts[i].n[0], z.n[0], vias[0], [['h', 30]], null)); if (ent && pts.length) fija(ent, pts[0].n[0]);
    let hayF = false; vias.forEach((k, i) => { const g = [...sig([k], v => v.c?.kind === 'fusb' || v.c?.kind === 'pfus' && v.cols.length === 1)][0]; if (!g || g[0] === 'b') return; const [v, e] = g; puesto.add(v); hayF = true; const z = pon(f, 'fusible', X + i * 30, y + 80, { it: v.it, tag: v.tag, txt: din(v.tag, -20, 16, 7, { r: 270, m: 1, info: 1 }) + din(rating(v.c, v.it.o), -20, 46, 6, { r: 270, m: 1 }) }); const [a, b] = e[0].d.up ? [z.n[0], z.s[0]] : [z.s[0], z.n[0]]; fija(e[0].o, z.n[0]); fija(pasa(e[0].o), z.s[0]); directo(e[0]); });
    f.largo = true; cur = xe + 130;
  }
  /* empaquetador: cada ficha pide ancho y sabe dibujarse */
  const fichas = (tit, l) => {
    const g = []; let an = 0; for (const q of l) { if (!g.length || an + q.w > 1200) { g.push([]); an = 0; } g.at(-1).push(q); an += q.w; }
    g.forEach((fila, i) => { const f = folio(g.length > 1 ? `${tit} ${i + 1}` : tit), w = fila.reduce((a, q) => a + q.w, 0); let X = Math.max(120, sn(100 + (1200 - w) / 2)); titulo(f, tit); for (const q of fila) { q.dib(f, X, q.y || 400); X += q.w; } });
  };
  const fModulo = (u, H = 90, paso = 30) => {
    puesto.add(u); const en = u.cols.filter(q => q.u), sa = u.cols.filter(q => q.d), pos = (l, k) => { let X = 30; return l.map(q => { const r = { n: q[k === 'u' ? 'un' : 'dn'] || '', x: X + (0), k: q[k] }; X += Math.max(paso, ancho(q[k])); return r; }); }, xs = pos(en, 'u'), xi = pos(sa, 'd'), W = Math.max(xs.at(-1)?.x || 0, xi.at(-1)?.x || 0, 190) + 30;
    return { w: W + 90, dib(f, X, Y) { const ref = modulo(u, xs, xi, H, W, rabo(xs, xi, H) + (u.dentro?.(xs, xi, H) || '')), z = pon(f, ref, X, Y - H / 2, { it: u.it, tag: u.tag, txt: din(u.tag, -72, H / 2 - 22, 9, { info: 1 }) + din(u.c.name, 20, H / 2 - 12, 8) + din(`${u.c.brand || ''}  ${u.it.cod || u.c.code || ''}`, 20, H / 2 + 2, 6) }); xs.forEach((q, i) => fija(q.k, z.n[i])); xi.forEach((q, i) => fija(q.k, z.s[i])); return z; } };
  };
  const es = (...k) => resto().filter(u => !u.borne && k.includes(u.c.kind));
  for (const u of es('modulo')) fichas(u.c.prefix === 'PLC' ? `CONTROLADOR ${u.tag}` : `MÓDULO E/S ${u.tag}`, [fModulo(u, 110, Math.max(30, Math.min(60, Math.floor(1060 / Math.max(u.c.top.length, u.c.bot.length) / 10) * 10)))]);
  /* relés de seguridad, con los contactores que gobiernan colgados de sus salidas */
  const conts = U.filter(u => u.c?.kind === 'cont'), bob = (f, u, X, Y) => { u.dibBob = true; const a = u.contacto ||= uid(), b = u.bobina ||= uid(), k = u.cols[0]; const z = pon(f, 'bobina', X, Y, { uuid: b, link: u.enFuerza ? [a] : [], it: u.it, tag: u.tag, txt: din(u.tag, 20, -12, 8, { info: 1 }) }); fija(k.u, z.n[0]); fija(k.d, z.s[0]); };
  fichas('RELÉS DE SEGURIDAD', es('rseg').map(u => {
    puesto.add(u); const con0 = u.c.top.findIndex(t => (u.c.links || []).some(l => l[0] === t)), px = i => 30 + Math.min(i, con0 < 0 ? i : con0) * 60 + (con0 >= 0 && i > con0 ? (i - con0) * 110 : 0), id = u.it.id, top = u.c.top, bot = u.c.bot, xs = top.map((n, i) => ({ n, x: px(i), k: K(id, n) })), xi = bot.map((n, i) => ({ n, x: px(i), k: K(id, n) })), W = 30 + px(Math.max(top.length, bot.length) - 1), H = 110;
    const con = (u.c.links || []).map(([a]) => xs.find(q => q.n === a)?.x).filter(Boolean), dentro = con.map(X => lin(X, 14, X, 40, S0) + lin(X, 56, X - 8, 40, S0) + lin(X, 56, X, 62, S0) + lin(X, 78, X - 8, 62, S0) + lin(X, 78, X, H - 14, S0)).join('') + (con.length ? lin(con[0] - 4, 48, con.at(-1) - 4, 48, SD) + lin(con[0] - 4, 70, con.at(-1) - 4, 70, SD) : '');
    return { w: W + 120, y: 340, dib(f, X, Y) {
      const z = pon(f, modulo(u, xs, xi, H, W, rabo(xs, xi, H) + dentro), X, Y - H / 2, { it: u.it, tag: u.tag, txt: din(u.tag, -72, 40, 9, { info: 1 }) + din(u.it.cod || u.c.code, 20, 40, 7) }); xs.forEach((q, i) => fija(q.k, z.n[i])); xi.forEach((q, i) => fija(q.k, z.s[i]));
      for (const q of xi) for (const { w, o } of alBorne.get(q.k) || []) { const v = donde.get(o)?.u; if (v?.c?.kind === 'cont' && !v.dibBob && o === v.cols[0].u) { bob(f, v, X + q.x, Y + H / 2 + 80); directo({ w }); } }
    } };
  }));
  const rel = es('rele'); fichas('RELÉS DE INTERFAZ', [...rel.map(u => { puesto.add(u); const [b, c] = u.cols; return { w: 170, dib(f, X, Y) { const z = pon(f, 'rele1', X, Y, { it: u.it, tag: u.tag, txt: din(u.tag, -58, -12, 9, { info: 1 }) }); fija(b.u, z.n[0]); fija(b.d, z.s[0]); fija(c.u, z.n[1]); fija(c.d, z.s[1]); } }; }), ...conts.filter(u => !u.dibBob).map(u => ({ w: 130, dib: (f, X, Y) => bob(f, u, X, Y) }))]);
  /* borneras de paso */
  const bt = resto().filter(u => u.borne).map(u => ({ ...u, cols: u.cols.filter(q => !puesto.has(q.u)) }));
  fichas('BORNERAS DE PASO', bt.map(u => { let w = 0; const xs = u.cols.map(q => { const r = w; w += Math.max(ancho(q.u), ancho(q.d)) + 10; return r; }); u.cols.forEach(q => { puesto.add(q.u); puesto.add(q.d); }); return { w: w + 100, dib(f, X, Y) { let ant = null; u.cols.forEach((q, i) => { const it = byId(unK(q.u)[0]), z = pon(f, 'borne', X + xs[i], Y + 40, { it, tag: nomItem(it), txt: din(String(it.pos), 2, -1, 7, { m: 1 }) }); fija(q.u, z.n[0]); fija(q.d, z.s[0]); if (q.pte && ant) { linea(f, ant.x, Y + 40, X + xs[i], Y + 40, { w: 2 }); } ant = { x: X + xs[i] }; }); const xf = X + xs.at(-1) + 30; caja(f, X - 60, Y + 10, xf, Y + 70, { d: 1 }); txt(f, X - 56, Y + 15, u.tag, 8, { b: true, i: true }); caja(f, X - 68, 85, xf + 8, 770, { d: 1 }); txt(f, X - 60, 88, 'TABLERO', 8); txt(f, X - 60, 750, 'TERRENO', 8); } }; }));
  /* campo y puerta */
  const campo = resto().filter(u => !u.borne && u.c.mount === 'field'), cab = u => LC.get((alBorne.get(u.cols.find(q => q.u && alBorne.get(q.u))?.u) || [])[0]?.w.id)?.cable || '';
  const simple = (u, ref, w, mapa, dx = -70) => { puesto.add(u); return { w, dib(f, X, Y) { const z = pon(f, ref, X, Y, { it: u.it, tag: u.tag, txt: din(u.tag, dx, -14, 9, { info: 1 }) + (u.c.mount === 'field' ? din(cab(u), dx, 4, 6, { i: 1, b: 1 }) : '') }); mapa(z, k => u.cols.flatMap(q => [[q.un, q.u], [q.dn, q.d]]).find(q => q[0]?.trim() === k)?.[1]); } }; };
  const sens = campo.filter(u => u.c.id === 'sens' || /^(1|3|4)+$/.test(u.cols.map(q => q.un).join(''))), val = campo.filter(u => u.c.id === 'ev'), tor = campo.filter(u => u.c.id === 'torre');
  fichas('SENSORES', sens.map(u => simple(u, 'sensor', 310, (z, k) => { fija(k('1'), z.n[0]); fija(k('3'), z.s[0]); fija(k('4'), z.e[0]); }, -90)));
  fichas('ACTUADORES', val.map(u => simple(u, 'valvula', 200, (z, k) => { fija(k('1'), z.n[0]); fija(k('2'), z.s[0]); }, -90)));
  fichas('TORRETA SEÑALIZADORA', tor.map(u => { puesto.add(u); const l = [['VE', 'LED VERDE'], ['AM', 'LED AMARILLO'], ['RO', 'LED ROJO'], ['BZ', 'BOCINA']], kc = K(u.it.id, '0V'); return { w: 480, dib(f, X, Y) { txt(f, X - 72, Y - 12, u.tag, 9); txt(f, X - 72, Y + 6, cab(u), 6, { b: true, i: true }); caja(f, X - 25, Y - 27, X + 335, Y + 70, { d: 1 }); let a = null; l.forEach(([t, n], i) => { const z = pon(f, t === 'BZ' ? 'bocina' : 'led', X + i * 90 + (t === 'BZ' ? 10 : 0), t === 'BZ' ? Y + 7 : Y, { it: u.it, tag: u.tag, txt: din(n, 8, t === 'BZ' ? 16 : 14, 5) }); fija(K(u.it.id, t), z.n[0]); if (a) cond(a, z.s[0], kc, [['v', 20], ['h', z.s[0].x - a.x], ['v', z.s[0].y - a.y - 20]], null); else fija(kc, z.s[0]); a = z.s[0]; }); } }; }));
  fichas('MANDO EN PUERTA', es('seta', 'pulsador', 'piloto').map(u => u.c.kind === 'seta' && u.cols.length === 2 ? simple(u, 'emergencia2', 200, z => u.cols.forEach((q, i) => { fija(q.u, z.n[i]); fija(q.d, z.s[i]); }), -80) : u.cols.length === 1 ? simple(u, u.c.kind === 'piloto' ? 'lampara' : u.c.kind === 'seta' ? 'seta' : 'pulsador', 150, z => { fija(u.cols[0].u, z.n[0]); fija(u.cols[0].d, z.s[0]); }, -75) : fModulo(u, 70, 50)));
  fichas('COMUNICACIÓN Y PANEL', es('switch', 'hmi').map(u => fModulo(u, 70, 50)));
  fichas('OTROS EQUIPOS', resto().filter(u => !u.borne && u.cols.some(q => alBorne.has(q.u) || alBorne.has(q.d))).map(u => fModulo(u, 70, 50)));

  /* ---------- lo que no se dibujó directo sale con flecha a su otro extremo ---------- */
  const nk = new Map(), sin = [];
  for (const w of P.wires) {
    if (hecho.has(w.id)) continue; const a = casa.get(w.a), b = casa.get(w.b); if (!a || !b) { sin.push(w); continue; }
    for (const [k, t, o] of [[w.a, a, w.b], [w.b, b, w.a]]) { if (t.tierra) { const n = nk.get('tp') || 0; nk.set('tp', n + 1); const z = { f: t.f, n }; const u = uid(); flechas.push({ clave: w.id, tierra: z, t, k, w, dest: destino(o) }); continue; } const id = t.id, n = nk.get(id) || 0; nk.set(id, n + 1); flecha(t, true, w.id, k, w, destino(o), t.f.largo && t.o === 's' && t.y > 380 ? 90 : t.f.largo ? t.o === 's' ? 170 : 90 : 50, n * (t.f.largo ? 0 : 30)); }
  }
  /* las tierras que van a otros folios salen de la barra a tierra */
  const tp = flechas.filter(q => q.tierra); tp.forEach(q => { flechas.splice(flechas.indexOf(q), 1); });
  tp.forEach((q, i) => { const X = 700 + i * 30, bar = q.t; q.fijo = { X, bar }; });
  const pares = new Map(flechas.map(q => [q.clave, q])); dibujarFlechas();
  tp.forEach((q, i) => { const o = pares.get(q.clave); if (!o) return; const X = 860 + i * 30; const id = uid(), z = pon(q.t.f, 'va', X, 640, { r: 3, uuid: id, link: [o.u], txt: din('', 16, -10, 9, { m: 1, info: 1 }) }); cond(q.t, z.bs[0], q.k, [['v', 770 - q.t.y], ['h', X - q.t.x], ['v', z.bs[0].y - 770]], [X + 1, 720, 270], q.w.mm, q.w.color); txt(q.t.f, X - 9, 568, q.dest, 6, { r: 270 }); const s = `uuid="${o.u}"`, g = o.t.f; const p = g.els.indexOf(s), fin = g.els.indexOf('<elementInformations>', p); g.els = g.els.slice(0, fin) + `<links_uuids><link_uuid uuid="${id}"/></links_uuids>` + g.els.slice(fin); });

  /* ---------- distribución, borneras y listas del mismo modelo ---------- */
  for (const h of hojas) if (!h.F && !/^(Portada|Índice)/.test(h.titulo)) { const f = folio(h.titulo.toUpperCase()); for (const p of h.p.slice(0, h.sinMarco)) p.t === 't' ? f.ins += textoLibre(p) : f.sh += formaLibre(p); }

  /* índice, con todos los folios ya puestos */
  const cN = [60, 110, 600], filaI = (X, Y, t, b) => t.forEach((v, i) => { const a = X + cN.slice(0, i).reduce((p, q) => p + q, 0); caja(ind, a, Y, a + cN[i], Y + 24); txt(ind, a + 4, Y + 1, v, 9, { b }); }), corta = fol.length > 29; if (corta) cN[2] = 400;
  fol.forEach((g, i) => { const X = (corta ? 60 : 275) + Math.floor(i / 29) * 590, Y = 74 + (i % 29) * 24; if (!(i % 29)) filaI(X, 50, ['Folio', 'Fecha', 'Título'], true); filaI(X, Y, [String(i + 1), fecha, g.titulo]); });

  const tbName = (/<titleblocktemplate[^>]*name="([^"]+)"/.exec(rotulo) || [])[1], tb = tbName ? `titleblocktemplate="${tbName}" titleblocktemplateCollection="embedded"` : '';
  const D = fol.map((f, i) => `<diagram title="${x(f.titulo)}" order="${i + 1}" version="0.90" author="${x(P.rot.autor)}" filename="${x(f.titulo)}" folio="%id/%total" date="${fecha.split('-').reverse().join('')}" cols="21" colsize="61" rows="10" rowsize="80" height="820" displaycols="true" displayrows="true" displayAt="bottom" ${tb} plant="" locmach="" indexrev="${x(P.rot.rev)}" auto_page_num="" freezeNewElement="false" freezeNewConductor="false"><properties>${Object.entries(valores(P, f.titulo, fecha)).map(([k, v]) => `<property name="${k}" show="1">${x(v) || '\u00a0'}</property>`).join('')}</properties><defaultconductor type="multi" num="" numsize="7" condsize="1" displaytext="1"/><elements>${f.els}</elements><conductors>${f.con}</conductors><inputs>${f.ins}</inputs>${f.img ? `<images>${f.img}</images>` : ''}<shapes>${f.sh}</shapes></diagram>`).join('');
  const col = `<collection><category name="import"><names><name lang="es">Elementos importados</name></names><category name="compact"><names><name lang="es">Símbolos</name></names>${[...defs].map(([k, d]) => `<element name="${k}.elmt">${d}</element>`).join('')}</category></category></collection>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<project version="0.90" title="${x(nomP)}" folioSheetQuantity="0">${tbName ? `<titleblocktemplates>${rotulo}</titleblocktemplates>` : ''}<properties/><newdiagrams><border cols="21" colsize="61" rows="10" rowsize="80" displaycols="true" displayrows="true"/><inset ${tb} folio="%id/%total" displayAt="bottom" author="" filename="" title=""/><conductors type="multi" num="" numsize="7" condsize="1" displaytext="1"/><report label="%f-%l%c"/><xrefs/><conductors_autonums freeze_new_conductors="false" current_autonum=""/><folio_autonums/><element_autonums freeze_new_elements="false" current_autonum=""/></newdiagrams>${D}${col}</project>`;
  return { xml, folios: fol.map(f => f.titulo), sin, equipos: U.filter(u => !u.borne && !puesto.has(u)).map(u => u.tag) };
}
