// Exporta el plano a un proyecto QElectroTech editable: símbolos, conductores numerados y referencias enlazadas entre folios.
import { Hoja, X0, Y0, PIT, ABR, simbolo } from './plano.js';
import { COL } from './catalogo.js';
import { unK } from './electrico.js';
import { valores } from './rotulo.js';

export const E = 3, x = s => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const n = v => +v.toFixed(1), sn = v => Math.round(v / 10) * 10, fx = v => 20 + (v - X0) * E, fy = v => 20 + (v - Y0) * E;
export const uid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return `{${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}}`; };
export const font = (pt, b) => `Arial,${pt},-1,5,${b ? 75 : 50},0,0,0,0,0,Normal`, PT = .75, ancho = (s, px) => String(s).length * px * .52;
const NOMC = { '#000': 'black', '#ffffff': 'white', '#fff': 'white' };
export const est = (p, w) => `line-style:${p.d ? 'dashed' : 'normal'};line-weight:${w >= .5 ? 'hight' : 'normal'};filling:${p.f ? (NOMC[p.f] || (p.t === 'p' ? 'black' : 'white')) : 'none'};color:black`;
export const lin = (a, b, c, d, s) => `<line x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(d)}" antialias="false" end1="none" end2="none" length1="1.5" length2="1.5" style="${s}"/>`;

export function definicion(nombre, prims, terms, bb, tipo = 'simple', extra = '') {
  const m = 4, w = Math.ceil((bb[2] - bb[0] + 2 * m) / 10) * 10, h = Math.ceil((bb[3] - bb[1] + 2 * m) / 10) * 10;
  return `<definition type="element" version="0.90" link_type="${tipo}" width="${w}" height="${h}" hotspot_x="${Math.ceil(-bb[0] + m)}" hotspot_y="${Math.ceil(-bb[1] + m)}" orientation="dyyy"><uuid uuid="${uid()}"/><names><name lang="es">${x(nombre)}</name></names><elementInformations/><informations>Generado por el diseñador de tableros</informations><description>${prims}${extra}${terms.map(t => `<terminal x="${n(t.x)}" y="${n(t.y)}" orientation="${t.o}" type="Generic" name="${x(t.n)}" uuid="${uid()}"/>`).join('')}</description></definition>`;
}
function primsQ(p, X, Y, ky) {
  const s = est(p, p.w || p.lw || 0);
  switch (p.t) {
    case 'l': return lin(X(p.x1), Y(p.y1), X(p.x2), Y(p.y2), s);
    case 'r': return `<rect x="${n(X(p.x))}" y="${n(Y(p.y))}" width="${n(p.w * E)}" height="${n(p.h * ky)}" antialias="false" rx="0" ry="0" style="${s}"/>`;
    case 'c': return `<circle x="${n(X(p.x) - p.r * E)}" y="${n(Y(p.y) - p.r * E)}" diameter="${n(p.r * 2 * E)}" antialias="true" style="${s}"/>`;
    case 'e': return `<ellipse x="${n(X(p.x) - p.rx * E)}" y="${n(Y(p.y) - p.ry * E)}" width="${n(p.rx * 2 * E)}" height="${n(p.ry * 2 * E)}" antialias="true" style="${s}"/>`;
    case 't': { const px = p.h * 1.25 * E, w = ancho(p.s, px); return `<text x="${n(X(p.x) - (p.a === 'm' ? w / 2 : p.a === 'f' ? w : 0))}" y="${n(Y(p.y))}" rotation="0" color="#000000" font="${font(Math.max(4, Math.round(px * PT)), p.b)}" text="${x(p.s)}"/>`; }
    default: return '';
  }
}
export function textoLibre(p) {
  const px = p.h * 1.25 * E, pt = Math.max(4, Math.round(px * PT)), w = ancho(p.s, px), k = p.a === 'm' ? .5 : p.a === 'f' ? 1 : 0, X = fx(p.x), Y = fy(p.y), as = px * .92;
  const [a, b, r] = p.rot ? [X - as - 4, Y + w * k + 4, 270] : [X - w * k - 4, Y - as - 4, 0];
  return `<input x="${n(a)}" y="${n(b)}" z="5" rotation="${r}" color="${p.c === '#000' ? '#000000' : p.c.length === 4 ? '#' + [...p.c.slice(1)].map(c => c + c).join('') : p.c}" font="${font(pt, p.b)}" text="${x(p.s)}"/>`;
}
export function formaLibre(p) {
  const f = (t, a, b, c, d, bg, col = '#000000', dash) => `<shape type="${t}" x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(d)}" z="0" closed="0" is_movable="1" rx="0" ry="0"><pen color="${col}" style="${dash ? 'DashLine' : 'SolidLine'}" widthF="${(p.w || p.lw || .2) >= .5 && p.t !== 'r' || p.lw >= .5 ? 2 : 1}"/><brush color="${bg || '#000000'}" style="${bg ? 'SolidPattern' : 'NoBrush'}"/></shape>`;
  const c = (p.c || '#000').length === 4 ? '#' + [...(p.c || '#000').slice(1)].map(c => c + c).join('') : p.c;
  if (p.t === 'l') return f('Line', fx(p.x1), fy(p.y1), fx(p.x2), fy(p.y2), null, c, p.d);
  if (p.t === 'r') return f('Rectangle', fx(p.x), fy(p.y), fx(p.x + p.w), fy(p.y + p.h), p.f, c);
  if (p.t === 'c') return f('Ellipse', fx(p.x - p.r), fy(p.y - p.r), fx(p.x + p.r), fy(p.y + p.r), p.f, c);
  return '';
}
const din = (s, X, Y, pt, o = {}) => `<dynamic_elmt_text x="${n(X)}" y="${n(Y)}" z="5" rotation="${o.rot || 0}" text_width="-1" font="${font(pt, o.b)}" Halignment="AlignLeft" Valignment="AlignTop" uuid="${uid()}" keep_visual_rotation="false" frame="false" text_from="${o.info ? 'ElementInfo' : 'UserText'}"><text>${x(s)}</text>${o.info ? `<info_name>${o.info}</info_name>` : ''}</dynamic_elmt_text>`;

export function aQET(P, hojas, A, { rotulo = '', fecha = '' } = {}) {
  const D = hojas.D, defs = new Map(), nomDef = new Map(); let nt = 0;
  const tbName = (/<titleblocktemplate[^>]*name="([^"]+)"/.exec(rotulo) || [])[1], tb = tbName ? `titleblocktemplate="${tbName}" titleblocktemplateCollection="embedded"` : '';
  /* flechas de referencia entre folios, que QElectroTech enlaza en ambos sentidos */
  for (const [k, tipo] of [['ida', 'next_report'], ['vuelta', 'previous_report']]) for (const up of [true, false]) { // up: la flecha apunta hacia arriba
    const s = up ? -1 : 1, a = k === 'ida' ? [0, 10 * s] : [0, 3 * s], b = k === 'ida' ? 3 * s : 10 * s;
    const pr = lin(0, 0, 0, b, est({}, 0)) + lin(-3, b, 3, b, est({}, 0)) + lin(-3, b, a[0], a[1], est({}, 0)) + lin(3, b, a[0], a[1], est({}, 0));
    defs.set(`${k}_${up ? 'arriba' : 'abajo'}`, definicion(k === 'ida' ? 'Sigue en otro folio' : 'Viene de otro folio', pr, [{ x: 0, y: 0, o: up ? 's' : 'n', n: '' }], up ? [-4, -11, 4, 1] : [-4, -1, 4, 11], tipo));
  }
  const alto = u => u.borne ? 40 : 70, defDe = u => {
    const h = new Hoja(''), ky = alto(u) / u.h, X = v => v * E - PIT * E / 2, Y = v => v * ky; simbolo(h, { ...u, x: 0, y: 0 }, true); const pr = h.p.map(p => primsQ(p, X, Y, ky)).join('');
    const te = []; u.cols.forEach((q, i) => { if (q.u) te.push({ x: i * PIT * E, y: 0, o: 'n', n: q.un, k: q.u }); if (q.d) te.push({ x: i * PIT * E, y: alto(u), o: 's', n: q.dn || q.un, k: q.d }); });
    const llave = pr + te.map(t => t.n + t.x + t.y); let nom = nomDef.get(llave);
    if (!nom) { nom = `${u.borne ? 'bornera' : u.c.id}_${nomDef.size + 1}`.replace(/[^a-z0-9_]/gi, '').toLowerCase(); nomDef.set(llave, nom); defs.set(nom, definicion(u.borne ? 'Bornera' : u.c.name, pr, te, [-PIT * E / 2, 0, (u.cols.length - .5) * PIT * E, alto(u)])); }
    return { nom, te };
  };
  const refs = new Map(); let fol = ''; // cable -> {uuid de cada extremo}
  hojas.forEach(h => { if (h.F) for (const u of h.F.us) { u.qx = sn(fx(u.x + PIT / 2)); u.qy = sn(fy(u.y)); } });
  // el paso de la cadena se recalcula en la grilla de 10 px, manteniendo los conductores rectos
  hojas.forEach((h, hi) => {
    let els = '', con = '', ins = '', sh = '';
    if (h.F) {
      const tid = new Map(), pos = new Map(), num = k => A.netOf(k)?.label || '';
      const elem = (nom, X, Y, te, extra) => { let t = ''; const ids = te.map(q => { const id = ++nt; t += `<terminal id="${id}" orientation="${q.o === 'n' ? 0 : 2}" x="${n(q.x)}" y="${n(q.y + (q.o === 'n' ? 4 : -4))}"/>`; return id; }); els += `<element type="embed://import/tablero/${nom}.elmt" uuid="${extra.uuid || uid()}" x="${X}" y="${Y}" z="10" orientation="0" prefix="" freezeLabel="false"><terminals>${t}</terminals><inputs/>${extra.link ? `<links_uuids><link_uuid uuid="${extra.link}"/></links_uuids>` : ''}${extra.info || ''}<dynamic_texts>${extra.txt || ''}</dynamic_texts><texts_groups/></element>`; return ids; };
      const cable = (a, b, w, k, segs, ver) => { con += `<conductor terminal1="${a}" terminal2="${b}" num="${x(num(k))}" formula="" type="multi" displaytext="${ver ? 1 : 0}" numsize="6" condsize="1" color="${w.color === 'blanco' ? '#8a8a84' : COL[w.color] || '#000000'}" conductor_color="${x(w.color)}" color2="#000000" bicolor="false" dash-size="2" text_color="#000000" horizontal-alignment="AlignBottom" vertical-alignment="AlignRight" horizrotatetext="0" vertirotatetext="270" onetextperfolio="0" function="" tension_protocol="" conductor_section="${x(String(w.mm).replace('.', ',') + ' mm²')}" cable="" bus="" freezeLabel="false" x="0" y="0">${segs.map(([o, l]) => `<segment orientation="${o}" length="${n(l)}"/>`).join('')}<sequentialNumbers/></conductor>`; };
      for (const u of h.F.us) {
        const { nom, te } = defDe(u), info = [['label', u.tag], ['description', u.c?.desc], ['manufacturer', u.c?.brand], ['manufacturer_reference', u.sub?.at(-1) !== u.sub?.[0] || u.c?.code ? u.it?.cod || u.c?.code || u.sub?.at(-1) : '']].filter(q => q[1]).map(([k, v]) => `<elementInformation name="${k}" show="1">${x(v)}</elementInformation>`).join('');
        let txt = din(u.tag, -PIT * E / 2 - ancho(u.tag, 12) - 12, -3, 9, { b: true, info: 'label' }); (u.sub || []).forEach((s, i) => { txt += din(s, -PIT * E / 2 - ancho(s, 7.5) - 9, 13 + i * 10, 5); });
        const ids = elem(nom, u.qx, u.qy, te, { info: `<elementInformations>${info}</elementInformations>`, txt }); te.forEach((t, i) => { tid.set(t.k, ids[i]); pos.set(t.k, [u.qx + t.x, u.qy + t.y, t.o]); });
      }
      for (const u of h.F.us) for (const q of u.cols) for (const k of [q.u, q.d]) {
        if (!k) continue; let r = 0; const [X, Y, o] = pos.get(k), s = o === 'n' ? -1 : 1;
        for (const { w, o: otro } of D.alBorne.get(k) || []) {
          if (D.dir.has(w.id)) { if (o === 's') { const p2 = pos.get(otro); cable(tid.get(k), tid.get(otro), w, k, [['vertical', p2[1] - Y]], true); } continue; }
          const t = D.donde.get(otro); if (!t) continue; const R = refs.get(w.id) || { a: uid(), b: uid() }; refs.set(w.id, R); const soyA = w.a === k, dx = r * 14, L = r ? 96 : 100, fy0 = Y + s * L; r++;
          const destino = `${t.u.tag}:${t.u.borne ? t.u.cols[t.i].un : unK(otro)[1].trim()}`, detalle = `${destino}  ${String(w.mm).replace('.', ',')} ${ABR[w.color] || ''}`;
          const [id] = elem(`${soyA ? 'ida' : 'vuelta'}_${s < 0 ? 'arriba' : 'abajo'}`, X + dx, fy0, [{ x: 0, y: 0, o: s < 0 ? 's' : 'n' }], { uuid: soyA ? R.a : R.b, link: soyA ? R.b : R.a, info: `<elementInformations><elementInformation name="label" show="1"></elementInformation></elementInformations>`, txt: din('', -8, s < 0 ? -26 : 9, 5, { info: 'label' }) + din(detalle, -15, s < 0 ? L - 4 : -2, 4, { rot: 270 }) });
          cable(tid.get(k), id, w, k, dx ? [['vertical', s * 10], ['horizontal', dx], ['vertical', s * (L - 10)]] : [['vertical', s * L]], !dx);
        }
      }
    } else for (const p of h.p.slice(0, h.sinMarco)) p.t === 't' ? ins += textoLibre(p) : sh += formaLibre(p);
    const r = P.rot, props = valores(P, h.titulo, fecha);
    fol += `<diagram title="${x(h.titulo)}" order="${hi + 1}" version="0.90" author="${x(r.autor)}" filename="${x(h.titulo)}" folio="%id/%total" date="${fecha.split('-').reverse().join('')}" cols="21" colsize="61" rows="10" rowsize="80" height="820" displaycols="true" displayrows="true" displayAt="bottom" ${tb} plant="" locmach="" indexrev="${x(r.rev)}" auto_page_num="" freezeNewElement="false" freezeNewConductor="false"><properties>${Object.entries(props).map(([k, v]) => `<property name="${k}" show="1">${x(v) || "\u00a0"}</property>`).join('')}</properties><defaultconductor type="multi" num="" numsize="6" condsize="1" displaytext="1"/><elements>${els}</elements><conductors>${con}</conductors><inputs>${ins}</inputs><shapes>${sh}</shapes></diagram>`;
  });
  const cat = `<collection><category name="import"><names><name lang="es">Elementos importados</name></names><category name="tablero"><names><name lang="es">Tablero</name></names>${[...defs].map(([k, d]) => `<element name="${k}.elmt">${d}</element>`).join('')}</category></category></collection>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<project version="0.90" title="${x(P.rot.proyecto || P.name)}" folioSheetQuantity="0">${tbName ? `<titleblocktemplates>${rotulo}</titleblocktemplates>` : ''}<properties/><newdiagrams><border cols="21" colsize="61" rows="10" rowsize="80" displaycols="true" displayrows="true"/><inset ${tb} folio="%id/%total" displayAt="bottom" author="" filename="" title=""/><conductors type="multi" num="" numsize="6" condsize="1" displaytext="1"/><report label="%f-%l%c"/><xrefs/><conductors_autonums freeze_new_conductors="false" current_autonum=""/><folio_autonums/><element_autonums freeze_new_elements="false" current_autonum=""/></newdiagrams>${fol}${cat}</project>`;
}
