// Convierte el proyecto QElectroTech generado en las mismas primitivas de la vista, el PDF y el DXF,
// para que todas las salidas tengan los folios y las conexiones del .qet. Sin DOM.
import { Hoja, W, H } from './plano.js';
import { dibujarRotulo, valores } from './rotulo.js';

const des = s => String(s ?? '').replace(/&(lt|gt|quot|apos|amp|#x?[0-9a-fA-F]+);/g, (m, a) => a[0] === '#' ? String.fromCodePoint(a[1] === 'x' ? parseInt(a.slice(2), 16) : +a.slice(1)) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[a]);
export function arbol(xml) { // árbol mínimo: { n, a, h, t }
  const raiz = { n: '', a: {}, h: [], t: '' }, pila = [raiz];
  for (const m of xml.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<\/([\w:-]+)\s*>|<([\w:-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    if (m[1]) pila.length > 1 && pila.pop();
    else if (m[2]) { const e = { n: m[2], a: {}, h: [], t: '' }; for (const q of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) e.a[q[1]] = des(q[2] ?? q[3]); pila.at(-1).h.push(e); if (!m[4]) pila.push(e); }
    else if (m[5]) pila.at(-1).t += des(m[5]);
  }
  return raiz;
}
const hijo = (e, n) => e?.h.find(x => x.n === n), hijos = (e, n) => e?.h.filter(x => x.n === n) || [];
const todos = (e, n, l = []) => { for (const x of e.h) { if (x.n === n) l.push(x); todos(x, n, l); } return l; };
const num = v => +v || 0;
const giro = ([x, y], r) => { for (let i = 0; i < ((r % 4) + 4) % 4; i++) [x, y] = [-y, x]; return [x, y]; };
const FUERA = [[0, -4], [4, 0], [0, 4], [-4, 0]]; // el borne se guarda 4 px hacia dentro del punto de conexión según su orientación (n, e, s, o)
const color = c => c === 'black' ? '#000000' : c === 'white' ? '#ffffff' : c === 'red' ? '#c81e25' : c || '#000000';
const estilo = s => Object.fromEntries(String(s || '').split(';').map(q => q.split(':')));

export function qetAHojas(xml, P, { rotulo: T = null, fecha = '' } = {}) {
  const R = arbol(xml), prj = hijo(R, 'project'), defs = new Map(todos(prj, 'element').filter(e => e.a.name && hijo(e, 'definition')).map(e => [e.a.name, hijo(e, 'definition')]));
  const folios = hijos(prj, 'diagram'), tbH = T ? T.filas.reduce((a, b) => a + b, 0) : 100;
  const ANCHO = 1301, ALTO = 820 + tbH, k = Math.min((W - 10) / ANCHO, (H - 6) / ALTO), ox = (W - ANCHO * k) / 2, oy = (H - ALTO * k) / 2;
  const X = v => ox + v * k, Y = v => oy + v * k;
  // dónde está cada elemento, para las referencias cruzadas entre folios
  const sitio = new Map(); folios.forEach((f, i) => { for (const e of hijos(hijo(f, 'elements'), 'element')) {
    const t = hijos(hijo(e, 'terminals'), 'terminal')[0], o = num(t?.a.orientation), q = t ? giro([num(t.a.x) - FUERA[o][0], num(t.a.y) - FUERA[o][1]], num(e.a.orientation)) : [0, 0], en = (v, paso, n) => Math.max(0, Math.min(n - 1, Math.floor((v - 20.5) / paso)));
    sitio.set(e.a.uuid, `${i + 1}-${'ABCDEFGHIJ'[en(num(e.a.y) + q[1], 80, 10)]}${en(num(e.a.x) + q[0], 61, 21)}`); } });

  return folios.map((f, nf) => {
    const h = new Hoja(f.a.title);
    const lin = (a, b, o = {}) => h.p.push({ t: 'l', x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), w: (o.w || 1) * k * .8, c: o.c || '#000000', d: o.d, capa: o.capa });
    const camino = (l, o) => { for (let i = 1; i < l.length; i++) lin(l[i - 1], l[i], o); };
    const disco = (c, r, o = {}) => h.p.push({ t: 'c', x: X(c[0]), y: Y(c[1]), r: r * k, lw: k * .8, f: o.f || null, c: o.c || '#000000' });
    const elipse = (cx, cy, rx, ry, o = {}) => camino(Array.from({ length: 33 }, (_, i) => [cx + rx * Math.cos(i * Math.PI / 16), cy + ry * Math.sin(i * Math.PI / 16)]), o);
    // texto de QET: (x, y) es la esquina de la caja (libre = true) o la línea base
    const texto = (p, s, font, rot, o = {}) => {
      const [, pt = 9, , , peso = 50] = String(font || '').split(','), px = num(pt) * 1.333;
      rot = (((rot || 0) % 360) + 360) % 360; const an = Math.max(...String(s).split('\n').map(t => t.length)) * px * .52 + 8, al = px * 1.2 + 6;
      if (o.caja && rot === 180) { p = [p[0] - an, p[1] - al]; rot = 0; } else if (o.caja && rot === 90) { p = [p[0] - al, p[1] + an]; rot = 270; } // nunca cabeza abajo
      const a = rot * Math.PI / 180;
      String(s).split('\n').forEach((t, i) => {
        if (!t.trim()) return; const dx = o.caja ? 4 : 0, dy = (o.caja ? 4 + px * .9 : 0) + i * px * 1.2;
        h.t(X(p[0] + dx * Math.cos(a) - dy * Math.sin(a)), Y(p[1] + dx * Math.sin(a) + dy * Math.cos(a)), t, px * k / 1.25, { rot, b: num(peso) >= 63, c: o.c || '#000000' });
      });
    };
    const forma = (q, T_ = p => p, r = 0) => { // formas de un símbolo; T_ lleva coordenadas del símbolo al folio
      const a = q.a, s = estilo(a.style), st = { c: color(s.color), d: /dash/.test(s['line-style']) ? [1.4, 1] : /dot/.test(s['line-style']) ? [.4, .6] : undefined, w: s['line-weight'] === 'hight' ? 2.4 : s['line-weight'] === 'eleve' ? 4 : 1 };
      const lleno = s.filling && s.filling !== 'none' ? color(s.filling) : null;
      if (q.n === 'line') lin(T_([num(a.x1), num(a.y1)]), T_([num(a.x2), num(a.y2)]), st);
      else if (q.n === 'rect') { const x = num(a.x), y = num(a.y), w = num(a.width), hh = num(a.height), v = [[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]].map(T_); if (lleno) { h.p.push({ t: 'p', pts: [v[0], v[1], v[2]].map(p => [X(p[0]), Y(p[1])]), f: lleno }, { t: 'p', pts: [v[0], v[2], v[3]].map(p => [X(p[0]), Y(p[1])]), f: lleno }); } camino([...v, v[0]], st); }
      else if (q.n === 'ellipse' || q.n === 'circle') { const w = num(a.width ?? a.diameter), hh = num(a.height ?? a.diameter), c = T_([num(a.x) + w / 2, num(a.y) + hh / 2]); if (q.n === 'circle') disco(c, w / 2, { c: st.c, f: lleno }); else elipse(c[0], c[1], (r % 2 ? hh : w) / 2, (r % 2 ? w : hh) / 2, st); }
      else if (q.n === 'arc') { const w = num(a.width), hh = num(a.height), cx = num(a.x) + w / 2, cy = num(a.y) + hh / 2, a0 = num(a.start), da = num(a.angle), N = Math.max(4, Math.ceil(Math.abs(da) / 15)); camino(Array.from({ length: N + 1 }, (_, i) => { const g = (a0 + da * i / N) * Math.PI / 180; return T_([cx + w / 2 * Math.cos(g), cy - hh / 2 * Math.sin(g)]); }), st); }
      else if (q.n === 'polygon') { const v = []; for (let i = 1; a['x' + i] !== undefined; i++) v.push(T_([num(a['x' + i]), num(a['y' + i])])); if (a.closed !== 'false') v.push(v[0]); if (lleno) for (let i = 2; i < v.length - 1; i++) h.p.push({ t: 'p', pts: [v[0], v[i - 1], v[i]].map(p => [X(p[0]), Y(p[1])]), f: lleno }); camino(v, st); }
      // los <input> de los símbolos no se dibujan: QElectroTech usa solo los textos guardados en cada elemento
      else if (q.n === 'text') texto(T_([num(a.x), num(a.y)]), a.text ?? q.t, a.font || 'Arial,9', (num(a.rotation) + r * 90) % 360, { c: a.color });
    };

    /* formas y textos sueltos del folio */
    for (const s of hijos(hijo(f, 'shapes'), 'shape')) {
      const a = s.a, pen = hijo(s, 'pen')?.a || {}, br = hijo(s, 'brush')?.a || {}, o = { c: color(pen.color), w: num(pen.widthF) || 1, d: /Dash/.test(pen.style) ? [1.4, 1] : /Dot/.test(pen.style) ? [.4, .6] : undefined };
      if (pen.style === 'NoPen') o.c = color(br.color);
      const x1 = num(a.x1), y1 = num(a.y1), x2 = num(a.x2), y2 = num(a.y2), pts = todos(s, 'point').map(p => [num(p.a.x), num(p.a.y)]);
      if (a.type === 'Line') lin([x1, y1], [x2, y2], o);
      else if (a.type === 'Ellipse') elipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, o);
      else if (a.type === 'Polygon') camino(a.closed === '1' ? [...pts, pts[0]] : pts, o);
      else camino([[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]], o);
    }
    for (const i of hijos(hijo(f, 'inputs'), 'input')) {
      const x0 = num(i.a.x), y0 = num(i.a.y);
      if (!/^\s*<!DOCTYPE/i.test(i.a.text)) { texto([x0, y0], i.a.text, i.a.font, num(i.a.rotation), { caja: true, c: i.a.color }); continue; }
      let y = y0; // texto con formato: un renglón por párrafo, con su tamaño y peso
      for (const m of i.a.text.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) { const pt = +(/font-size:\s*([\d.]+)pt/.exec(m[1])?.[1] || 9), t = des(m[1].replace(/<br\s*\/?>/g, '').replace(/<[^>]+>/g, '')); texto([x0, y], t, `Arial,${pt},-1,5,${/font-weight:\s*[6-9]00/.test(m[1]) ? 75 : 50}`, 0, { caja: true }); y += pt * 1.333 * 1.2; }
    }
    for (const im of hijos(hijo(f, 'images'), 'image')) {
      const b64 = im.t.replace(/\s/g, ''); if (!b64.startsWith('iVBOR')) continue; const b = atob(b64.slice(0, 64)), c = i => b.charCodeAt(i), an = (c(16) << 24 | c(17) << 16 | c(18) << 8 | c(19)), al = (c(20) << 24 | c(21) << 16 | c(22) << 8 | c(23)), e = num(im.a.size) || 1;
      // QElectroTech escala la imagen alrededor de su centro
      h.p.push({ t: 'i', x: X(num(im.a.x) + an * (1 - e) / 2), y: Y(num(im.a.y) + al * (1 - e) / 2), w: an * e * k, h: al * e * k, tipo: 'png', b64 });
    }

    /* elementos */
    const borne = new Map();
    for (const e of hijos(hijo(f, 'elements'), 'element')) {
      const d = defs.get(e.a.type.split('/').pop()), p = [num(e.a.x), num(e.a.y)], r = num(e.a.orientation), T_ = q => { const g = giro(q, r); return [p[0] + g[0], p[1] + g[1]]; };
      for (const t of hijos(hijo(e, 'terminals'), 'terminal')) { const o = num(t.a.orientation); borne.set(t.a.id, { p: T_([num(t.a.x) + FUERA[o][0], num(t.a.y) + FUERA[o][1]]), o: (o + r) % 4 }); }
      for (const q of hijo(d, 'description')?.h || []) if (q.n !== 'terminal' && q.n !== 'dynamic_text') forma(q, T_, r);
      const info = Object.fromEntries(todos(hijo(e, 'elementInformations') || { h: [] }, 'elementInformation').map(i => [i.a.name, i.t]));
      const enlace = todos(hijo(e, 'links_uuids') || { h: [] }, 'link_uuid')[0]?.a.uuid, informe = /report/.test(d?.a.link_type || '');
      for (const t of hijos(hijo(e, 'dynamic_texts'), 'dynamic_elmt_text')) {
        let s = hijo(t, 'text')?.t || '';
        if (t.a.text_from === 'ElementInfo') s = info[hijo(t, 'info_name')?.t || 'label'] || (informe ? sitio.get(enlace) || '' : '');
        if (!s) continue; const q = T_([num(t.a.x), num(t.a.y)]), rot = num(t.a.rotation) + r * 90;
        texto(q, s, t.a.font, rot % 360, { caja: true });
        if (t.a.frame === 'true') { const px = num(t.a.font.split(',')[1]) * 1.333, w = s.length * px * .56 + 8, al = px * 1.2 + 6, g = rot * Math.PI / 180, v = [[1, 1], [w, 1], [w, al], [1, al], [1, 1]].map(([a, b]) => [q[0] + a * Math.cos(g) - b * Math.sin(g), q[1] + a * Math.sin(g) + b * Math.cos(g)]); camino(v, { w: .6 }); }
      }
    }

    /* conductores */
    const hilos = [];
    for (const c of hijos(hijo(f, 'conductors'), 'conductor')) {
      const a = borne.get(c.a.terminal1), b = borne.get(c.a.terminal2); if (!a || !b) continue; const l = [a.p.slice()];
      for (const s of hijos(c, 'segment')) { const u = l.at(-1).slice(); u[s.a.orientation === 'vertical' ? 1 : 0] += num(s.a.length); l.push(u); }
      const u = l.at(-1);
      if (Math.abs(u[0] - b.p[0]) > .5 || Math.abs(u[1] - b.p[1]) > .5) { // sin tramos guardados: recorrido en escuadra
        if (l.length === 1 && Math.abs(u[0] - b.p[0]) > .5 && Math.abs(u[1] - b.p[1]) > .5) { if (a.o % 2 === 0 && b.o % 2 === 0) { const m = (u[1] + b.p[1]) / 2; l.push([u[0], m], [b.p[0], m]); } else l.push(a.o % 2 === 0 ? [u[0], b.p[1]] : [b.p[0], u[1]]); } else if (Math.abs(u[0] - b.p[0]) > .5 && Math.abs(u[1] - b.p[1]) > .5) l.push([b.p[0], u[1]]);
        l.push(b.p);
      }
      camino(l, { capa: 'CONDUCTORES' }); hilos.push({ l, t1: c.a.terminal1, t2: c.a.terminal2 });
      if (c.a.displaytext === '1' && c.a.num) texto([num(c.a.userx), num(c.a.usery)], c.a.num, 'Arial,' + (c.a.numsize || 7), num(c.a.rotation), { caja: true, c: '#555555' });
    }
    /* punto de unión: donde dos conductores de un mismo borne se separan */
    const puntos = new Map(), desde = new Map();
    for (const w of hilos) for (const [t, l] of [[w.t1, w.l], [w.t2, [...w.l].reverse()]]) { if (!desde.has(t)) desde.set(t, []); desde.get(t).push(l); }
    for (const l of desde.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const q = comun(l[i], l[j]); if (q) puntos.set(q.map(Math.round).join(), q);
    }
    for (const q of puntos.values()) disco(q, 3, { f: '#000000' });

    /* marco con columnas y filas, y rótulo */
    const caja = (x, y, w, hh) => camino([[x, y], [x + w, y], [x + w, y + hh], [x, y + hh], [x, y]], { w: 1.2 });
    caja(0, 0, ANCHO, 820); caja(20, 20, 1281, 800);
    for (let i = 0; i < 21; i++) { lin([20 + i * 61, 0], [20 + i * 61, 20]); h.t(X(50.5 + i * 61), Y(14), i, 11 * k / 1.25 * 1.1, { a: 'm' }); }
    for (let i = 0; i < 10; i++) { lin([0, 20 + i * 80], [20, 20 + i * 80]); h.t(X(10), Y(64 + i * 80), 'ABCDEFGHIJ'[i], 11 * k / 1.25 * 1.1, { a: 'm' }); }
    if (T) dibujarRotulo(h, T, valores(P, h.titulo, fecha), X(0), Y(820), ANCHO * k, tbH * k, nf + 1, folios.length);
    else h.t(X(20), Y(850), `${h.titulo} · ${nf + 1}/${folios.length}`, 4);
    return h;
  });
}
// último punto que comparten dos recorridos en escuadra que salen del mismo borne
function comun(a, b) {
  let p = a[0], i = 1, j = 1, av = 0; const dir = (u, v) => [Math.sign(Math.round(v[0] - u[0])), Math.sign(Math.round(v[1] - u[1]))], lg = (u, v) => Math.abs(v[0] - u[0]) + Math.abs(v[1] - u[1]);
  while (i < a.length && j < b.length) {
    if (lg(p, a[i]) < .5) { i++; continue; } if (lg(p, b[j]) < .5) { j++; continue; }
    const u = dir(p, a[i]), v = dir(p, b[j]); if (u[0] !== v[0] || u[1] !== v[1]) break;
    const m = Math.min(lg(p, a[i]), lg(p, b[j])); p = [p[0] + u[0] * m, p[1] + u[1] * m]; av += m;
  }
  return av > .5 && (i < a.length || j < b.length) ? p : null;
}
