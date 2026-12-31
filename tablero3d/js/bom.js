// Listas de materiales, cables y punteras; lectura de BOM externos. Sin DOM.
import { H07VK, OLFLEX } from './otros.js';
import { BASE, FER, TERMINALES, POTNOM, codigo, rating } from './catalogo.js';
import { unK, nomItem, puentes, tiraPuente, tipoRiel } from './electrico.js';

const mmTxt = m => String(m).replace('.', ',');
// marcas de conductor que se pueden elegir en el proyecto; solo lleva código la que lo tiene verificado
export const MARCAS_CABLE = {
  '': { nombre: 'Sin marca', desc: 'Conductor flexible', marca: '' },
  lapp: { nombre: 'Lapp H07V-K y ÖLFLEX (terreno)', desc: 'Conductor flexible H07V-K', marca: 'Lapp', cod: (mm, color) => H07VK[color]?.[mm], multi: true },
  covisa: { nombre: 'Covisa Covifree H07Z1-K (libre de halógenos)', desc: 'Conductor flexible libre de halógenos H07Z1-K', marca: 'Covisa' },
  nexans: { nombre: 'Nexans H07Z1-K (libre de halógenos)', desc: 'Conductor flexible libre de halógenos H07Z1-K', marca: 'Nexans' }
};
export function materiales(P, cat, A, R) {
  const g = new Map(), put = (k, o, q) => { const x = g.get(k) || { ...o, cant: 0, tags: [] }; x.cant += q; if (o.tag) x.tags.push(o.tag); g.set(k, x); };
  for (const { enc: e } of P.partes || [P]) put(P.partes ? `gab${e.w}x${e.h}x${e.d}` : 'gab', { sec: 'Gabinete', desc: `Gabinete metálico ${e.w}x${e.h}x${e.d} mm con placa de montaje`, marca: e.marca || '', cod: e.cod || '', un: 'un' }, 1);
  for (const it of P.items) { const c = cat.get(it.ref); if (!c) continue; const r = rating(c, it.o), cod = it.cod || codigo(c, it.o); const color = it.o?.color ? ` ${it.o.color}` : ''; put(c.id + r + color + cod, { sec: c.cat, desc: `${c.desc}${r && !['psu'].includes(c.kind) ? ' ' + r : ''}${color}`, marca: c.brand, cod, un: 'un', tag: nomItem(it) }, 1); }
  for (const r of P.rails) put('riel' + (r.tipo || ''), { sec: 'Estructura', desc: `Riel ${tipoRiel(r).nombre} mm`.replace(' (TS35) mm', ' mm'), marca: '', cod: '', un: 'm' }, r.len / 1000);
  for (const d of P.ducts) put(`c${d.w}x${d.h}`, { sec: 'Estructura', desc: `Canaleta ranurada ${d.w}x${d.h} mm con tapa`, marca: '', cod: '', un: 'm' }, d.len / 1000);
  for (const it of P.items) if (it.pte) { const c = cat.get(it.ref); put('pte' + (c.puente || ''), { sec: 'Bornes y distribución', desc: 'Puente enchufable 2 polos', marca: c.brand, cod: c.puente || '', un: 'un' }, 1); }
  { const ya = new Set(), mm = new Map(); for (const { a, t } of puentes(P, cat)) { if (ya.has(a.id + t)) continue; const l = tiraPuente(P, cat, a, t), c = cat.get(a.ref); l.forEach(i => ya.add(i.id + t)); let n = l.length; if (c.puenteM) { mm.set(c, (mm.get(c) || 0) + n * c.w); continue; } while (n > 1) { const k = Math.min(10, n), cod = c.puenteN ? `${c.puenteN}${String(k).padStart(2, '0')}` : ''; put(`pt${c.id}${k}`, { sec: 'Bornes y distribución', desc: `Puente enchufable ${k} polos para ${c.name.toLowerCase()}`, marca: c.brand.split(' PLC')[0], cod, un: 'un' }, 1); n -= k - 1; } }
    for (const [c, l] of mm) put('ptm' + c.id, { sec: 'Bornes y distribución', desc: `Puente enchufable continuo FBST 500-PLC gris, 500 mm, se corta a medida (${Math.ceil(l)} mm en uso)`, marca: c.brand.split(' PLC')[0], cod: c.puenteM, un: 'un' }, Math.ceil(l / 500)); }
  { const M = MARCAS_CABLE[P.cables] || MARCAS_CABLE[''], multi = new Map(), campo = M.multi ? new Map(listaCables(P, cat, A, R).filter(x => x.cable).map(x => [x.id, x.cable])) : new Map();
    for (const w of P.wires) { const l = (R.rutas.get(w.id)?.largo || 0) / 1000, k = campo.get(w.id);
      if (k) { const x = multi.get(k) || { n: 0, mm: 0, l: 0 }; x.n++; x.mm = Math.max(x.mm, w.mm); x.l = Math.max(x.l, l); multi.set(k, x); continue; }
      put(`w${w.mm}${w.color}`, { sec: 'Conductores', desc: `${M.desc} ${mmTxt(w.mm)} mm² ${w.color}`, marca: M.marca, cod: M.cod?.(w.mm, w.color) || '', un: 'm' }, l); }
    for (const [k, x] of multi) { const t = OLFLEX[x.mm] || {}, n = Object.keys(t).map(Number).filter(v => v >= Math.max(3, x.n)).sort((a, b) => a - b)[0]; put(`m${x.mm}-${n || x.n}`, { sec: 'Conductores', desc: `Cable multiconductor ÖLFLEX CLASSIC 110 ${n || x.n}G${mmTxt(x.mm)} mm²`, marca: 'Lapp', cod: t[n] || '', un: 'm', tag: k }, x.l); } }
  for (const f of punteras(P)) put('f' + f.tipo + f.mm, { sec: 'Terminales', desc: f.desc, marca: '', cod: '', un: 'un' }, f.cant);
  const orden = ['Gabinete', 'Estructura']; return [...g.values()].map(x => ({ ...x, cant: x.un === 'm' ? Math.ceil(x.cant * 10) / 10 : x.cant })).sort((a, b) => (orden.indexOf(b.sec) - orden.indexOf(a.sec)) || (a.sec > b.sec ? 1 : a.sec < b.sec ? -1 : a.desc > b.desc ? 1 : -1));
}
export function punteras(P) {
  const g = new Map(), doble = new Set(); const add = (tipo, mm) => { const k = tipo + mm, f = FER[mm]; const x = g.get(k) || { tipo, mm, cant: 0, color: tipo === 'puntera' || tipo === 'doble' ? f[0] : '', largo: f[2], desc: tipo === 'puntera' ? `Puntera ${mmTxt(mm)} mm² ${f[0]}, ${f[2]} mm` : tipo === 'doble' ? `Puntera doble 2x${mmTxt(mm)} mm² ${f[0]}` : `${TERMINALES[tipo]} ${mmTxt(mm)} mm²` }; x.cant++; g.set(k, x); };
  for (const w of P.wires) for (const [t, k] of [[w.fa, w.a], [w.fb, w.b]]) { if (!t || t === 'nada') continue; if (t === 'doble') { if (doble.has(k)) continue; doble.add(k); } add(t, w.mm); }
  return [...g.values()].sort((a, b) => a.mm - b.mm || (a.tipo > b.tipo ? 1 : -1));
}
export function listaCables(P, cat, A, R) {
  const cab = new Map(), it = id => A.byId.get(id); let n = 0;
  return P.wires.map(w => {
    const [ia, ta] = unK(w.a), [ib, tb] = unK(w.b), net = A.netOf(w.a), ca = A.C(it(ia) || {}), cb = A.C(it(ib) || {});
    const f = ca?.mount === 'field' ? ia : cb?.mount === 'field' ? ib : null; if (f && !cab.has(f)) cab.set(f, `W-${String(++n).padStart(2, '0')}`);
    return { id: w.id, num: net?.label || '', pot: POTNOM[net?.pot] || '', de: nomItem(it(ia) || {}), bde: ta.trim(), a: nomItem(it(ib) || {}), ba: tb.trim(), mm: w.mm, color: w.color, largo: R.rutas.get(w.id)?.largo || 0, fa: TERMINALES[w.fa] || '', fb: TERMINALES[w.fb] || '', cable: f ? cab.get(f) : '' };
  });
}

/* manguitos para imprimir: uno en cada extremo del conductor */
export function listaMarcas(P, A) {
  const g = new Map(); for (const w of P.wires) { const n = A.netOf(w.a), k = `${n?.label}|${w.mm}`, x = g.get(k) || { marca: n?.label || '', mm: w.mm, pot: POTNOM[n?.pot] || '', cant: 0, en: new Set() }; x.cant += 2; for (const q of [w.a, w.b]) { const [i, t] = unK(q); x.en.add(`${nomItem(A.byId.get(i) || {})}:${t.trim()}`); } g.set(k, x); }
  return [...g.values()].map(x => ({ ...x, en: [...x.en].join(', ') })).sort((a, b) => a.marca.localeCompare(b.marca, 'es', { numeric: true }) || a.mm - b.mm);
}

/* ---------- lectura de BOM externos ---------- */
const sinT = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COLS = { cant: /^(qty|cant|cantidad|ctd|q\b|unid|total)/, desc: /(descrip|detalle|nombre|item|componente|producto)/, cod: /(codigo|part ?n|p\/n|referencia|modelo|mlfb|n.? parte|sku)/, marca: /(fabricante|marca|manufact|proveedor)/ };
export function leerBOM(hojas) { // hojas: [{name, rows:[[...]]}]
  const out = [];
  for (const h of hojas) {
    let hdr = -1, map = null, best = 0;
    h.rows.slice(0, 25).forEach((r, i) => { const m = {}; r.forEach((c, j) => { const t = sinT(c).trim(); if (!t || t.length > 40) return; for (const k in COLS) if (COLS[k].test(t)) (m[k] ||= []).push(j); }); const s = Object.keys(m).length; if (s > best && m.desc) { best = s; hdr = i; map = m; } });
    if (best < 2) continue;
    // el código de fabricante manda sobre "modelo"
    const cab = h.rows[hdr].map(sinT), pick = (js, re) => js?.find(j => re.test(cab[j])) ?? js?.[0];
    const jc = pick(map.cod, /fabric|part|mlfb/), jd = pick(map.desc, /descrip/), jm = pick(map.marca, /fabric|marca/), jq = map.cant?.[0];
    for (const r of h.rows.slice(hdr + 1)) {
      const desc = String(r[jd] ?? '').trim(), cods = (map.cod || []).map(j => String(r[j] ?? '').trim()).filter(Boolean); if (!desc && !cods.length) continue;
      const cant = parseFloat(String(r[jq] ?? '1').replace(',', '.')), cl = clasificar(`${desc} ${cods.join(' ')} ${r[jm] ?? ''}`);
      out.push({ hoja: h.name, desc: desc || cods[0], cod: String(r[jc] ?? cods[0] ?? '').trim(), marca: String(r[jm] ?? '').trim(), cant: isFinite(cant) && cant > 0 ? cant : 1, ...cl });
    }
  }
  return out;
}
const num = (t, re) => { const m = t.match(re); return m ? parseFloat(m[1].replace(',', '.')) : null; };
// códigos de los equipos de equipos.js; van antes que los genéricos
const NUEVOS = [[/ez9r3?6?225/, 'ez9r2'], [/140mt?-d/, 'gm140'], [/gw\s?96\s?206/, 'pfus85'], [/2908261/, 'ptcb'], [/2905340/, 'spdval'], [/952\s?310/, 'spddehn'], [/\bga0(40|63)c/, 'secga'], [/\bp[13]-(32|63)\/ea/, 'secpe'], [/3ld25/, 'sec3ld'],
  [/2204-?1201/, 'b4p'], [/2204-?1204/, 'b4np'], [/2204-?1207/, 'b4pep'], [/2206-?1201/, 'b6p'], [/2210-?1201/, 'b10p'], [/2210-?1204/, 'b10np'], [/2210-?1207/, 'b10pep'], [/2[02]02-?1301/, 'b25x3'], [/2[02]02-?1401/, 'b25x4'], [/281-?611/, 'fus281'], [/2002-?1611/, 'fusb'], [/2002-?2611/, 'fus2p'], [/2[02]06-?8031/, 'dis6'], [/lgy41[06]0/, 'rep100'], [/lgy41256/, 'rep125'], [/400405/, 'rep100l'], [/bmqm41/, 'rep100b'], [/441821|\b01926\b/, 'barra6'], [/441822|\b01927\b/, 'barraPE'], [/441823/, 'barra18'], [/249-?116/, 'tope6'],
  [/1159037/, 'ps3_5'], [/1159045/, 'ps3_40t'], [/2902992/, 'psuno'], [/ndr-240-24/, 'psndr'], [/mdr-60-48/, 'ps48'], [/6ep3437/, 'pssitop'], [/6ep1332/, 'pm1207'], [/2907160/, 'psups5'], [/2907161/, 'psups10'], [/2320296/, 'bat13'], [/2320306/, 'bat34'], [/dcdc48/, 'dcdc'],
  [/857-?304/, 'rele857'], [/788-?312/, 'rele788'], [/858-?304/, 'rele858'], [/857-?7[23]4/, 'ssr'], [/100s-c23/, 'contS23'], [/2903918/, 'elr'], [/2963912/, 'psresam'], [/1487649/, 'psruni'], [/2702901|2702973/, 'psrct'], [/1085351|flx3-cpuc/, 'flxcpu'], [/1085354|flx3-xtdo/, 'flxio'],
  [/6es7\s?214-1af40/, 'plcf'], [/6es7\s?226-6ba/, 'smfdi'], [/6es7\s?226-6da/, 'smfdq'], [/6es7\s?241-1ch/, 'cm1241'], [/5069-l320/, 'cl320'], [/5069-l330/, 'cl330'], [/5069-ib16/, 'ib16'], [/5069-ob16/, 'ob16'], [/1769-l30/, 'l30er'], [/1769-iq16/, 'iq16'], [/1769-ob16/, 'oq16'], [/2080-l50e/, 'mic850'], [/2085-iq16/, 'miciq'], [/2085-ob16/, 'micob'], [/2080-ps120/, 'micps'], [/2688394/, 'axlbk'], [/1088127/, 'axldi'], [/1088129/, 'axldo'], [/dsqc\s?1030/, 'dsqc1030'], [/dsqc\s?1031/, 'dsqc1031'], [/dsqc\s?2000|3hna027579/, 'dsqc2000'], [/bwu3884/, 'asi16'], [/bwu2490/, 'asi88'], [/bwu3427/, 'asiseg'], [/1085039/, 'sw5'], [/1085256|1085165/, 'sw8n'], [/6gk5008/, 'swxb'], [/1783-usp2sg8/, 'swstx'], [/1783-etap/, 'etap'], [/sitemanager/, 'secomea'],
  ...['a2p5', 'a4p8', 'a8p0', 'a011', 'd2p3', 'd010', 'd024'].map(x => [RegExp('25b-?' + x), 'pf' + x]), [/atv320u0[4-7]m2/, 'atv320m'], [/6sl3244-0bb1|\bcu240e/, 'g120'], [/1321-3r/, 'react'],
  [/2711r-t7t/, 'pv800'], [/6av2128-3mb/, 'mtp12'], [/1190421/, 'tp156'], [/idp5915/, 'nod15'], [/icp69215/, 'nod21'], [/uno-2484/, 'pcbox'], [/3240\.?100/, 'vent255'], [/19-13-5522/, 'vent120'], [/3240\.?200/, 'celosia'], [/51061060|termostato/, 'termo'], [/4127\.?010/, 'finpta'], [/t5led/, 'luzt'],
  [/ctm-l2/, 'tranca'], [/\bc4p-s/, 'barrE'], [/\bc4p-e/, 'barrR'], [/er1032|pull ?cord/, 'pull'], [/drivecontrol/, 'dctrl'], [/bwu4977/, 'asi67'], [/bw2773/, 'peasi']];
// familias.js: se reconocen por su código exacto (sin guiones ni espacios)
const pega = s => s.toLowerCase().replace(/[\s.\-\/]/g, ''), COD = new Map();
export const opcionesDe = (c, k) => Object.fromEntries((c.por || ['In']).map((n, i) => { const v = k.split('|')[i]; return [n, n === 'In' ? +v : v]; })); // 'In|curva|...' → opciones
for (const c of BASE) if (c.auto || c.por || c.cat === 'Prensas y tierra') { if (c.code) COD.set(pega(c.code), { ref: c.id, o: null }); for (const [I, k] of Object.entries(c.cods || {})) COD.set(pega(k), { ref: c.id, o: opcionesDe(c, I) }); }
for (const [p, I] of [[2, 25], [4, 25], [4, 40], [4, 63]]) COD.set(`a9r51${p}${I}`, { ref: 'rcd' + p, o: { In: I, sens: '30 mA', tipo: 'A' } }); // otra referencia del mismo iID
function porCodigo(txt) {
  const p = String(txt).toLowerCase().split(/[\s,;()|]+/).filter(Boolean); let m = null;
  for (let i = 0; i < p.length; i++) for (let n = 1; n <= 3 && i + n <= p.length; n++) { const k = pega(p.slice(i, i + n).join('')), r = COD.get(k) || COD.get(k.replace(/r1$/, '') + 'r1'); if (r && k.length >= 6 && (!m || k.length > m.k)) m = { r, k: k.length }; }
  return m && { ref: m.r.ref, o: m.r.o && { ...m.r.o } };
}
export function clasificar(txt) {
  const t = ' ' + sinT(txt) + ' ', no = { ref: null, o: null }, r = (ref, o = null) => ({ ref, o });
  const fam = porCodigo(txt); if (fam) return fam;
  const cod = [...NUEVOS, [/2903148/, 'ps5'], [/2903149/, 'ps10'], [/2903151/, 'ps20'], [/2903155/, 'ps20t'], [/bw4219/, 'psasi'], [/bwu2539|bwu2548/, 'bwu2539'], [/bwu3866|bwu3849|bwu2700/, 'gwasi'], [/psr-mc40|2700570/, 'psr'], [/xpsuaf/, 'xpsuaf'], [/100s-c09/, 'contS'], [/2202-1611/, 'fusb'], [/2202-1201/, 'borne25'], [/2202-1204/, 'borneN'], [/2202-1207/, 'bornePE'], [/857-724/, 'ssr'], [/25b-/, 'pf525'], [/ptfix/, 'ptfix'], [/2702324/, 'sw8'], [/1085255/, 'sw16'], [/e80am/, 'ench'], [/804126|804132|\beo-l\//, 'enchph'], [/lc1d09/, 'cont9'], [/atv320u(04|06|07|11)/, 'vdf1'], [/atv320u(15|22|30|40)/, 'vdf2']].find(([re]) => re.test(t));
  const P = num(t, /(\d)\s*(?:p\b|x\s*[bcd]?\s*\d)/) || (/tetrapol/.test(t) ? 4 : /tripol|trifas/.test(t) ? 3 : /bipol/.test(t) ? 2 : /unipol|monopol/.test(t) ? 1 : null);
  const In = num(t, /(?:x|\b)[bcd]?\s*(\d+(?:[.,]\d+)?)\s*a\b/), cv = (t.match(/\b(?:\dx)?([bcd])\s?\d{1,2}\s*a?\b/) || t.match(/curva\s*([bcd])/) || [])[1];
  if (cod) { const c = BASE.find(x => x.id === cod[1]), I = c.opts?.In, n = I && ({ secga: num(t, /ga0(\d\d)c/), secpe: num(t, /p[13]-(\d\d)/) }[c.id] || In); return r(c.id, n && I.includes(n) ? { In: n } : null); }
  const lv = t.match(/lv4(29|30|31|32)(\d{3})/), cm = (na, I, p) => { const g = I > 250; return r(`nsx${na ? 'na' : ''}${g ? 630 : 250}_${p === 4 ? 4 : 3}`, { In: (g ? [400, 630] : na ? [100, 160, 250] : [16, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250]).find(x => x >= I) || 630 }); };
  if (lv) for (const c of BASE) if (c.kind === 'cm') for (const I of c.opts.In) if (codigo(c, { In: I }).toLowerCase() === lv[0]) return r(c.id, { In: I });
  if (/caja moldeada|molded case|moulded case|\bmccb\b|\bnsx\s?\d/.test(t) && !/accesorio|cubre|manilla|mando|bobina/.test(t)) { const x = num(t, /nsx\s?(\d+)/); return cm(/seccionador|switch.disconnector|nsx\s?\d+\s?na\b/.test(t), In || x || 100, P); }
  const a9 = t.match(/a9f7([345679])([1-4])(\d\d)/); if (a9) return r('mcb' + a9[2], { In: +a9[3], curva: { 3: 'B', 6: 'B', 5: 'D' }[a9[1]] || 'C' });
  const ez = t.match(/ez9f56([1-4])(\d\d)/); if (ez) return r('ez9_' + ez[1], { In: +ez[2], curva: 'C' });
  if (/cable|conductor|manguera|conector|cordset|prensa|gland|patch|robot(?!.*tm)|tornill|perno|soporte|bracket/.test(t)) return no;
  if (/diferencial|rccb|residual/.test(t)) return r(P === 2 ? 'rcd2' : 'rcd4', { In: In || 40, sens: /300\s*ma/.test(t) ? /selectiv|tipo s\b|300\s*ma[- ]?s\b/.test(t) ? '300 mA S' : '300 mA' : '30 mA' });
  if (/guardamotor|motor circuit/.test(t)) return r('gmot', { In: In || 4 });
  if (/\bvcf[2-4]\b/.test(t) || /seccionador|switch disconnector/.test(t) && /puerta|on door/.test(t) && !(In > 80)) return r(P === 4 || /\bvz1[12]\b/.test(t) ? 'secp4' : 'secp3', { In: { 2: 40, 3: 63, 4: 80 }[t.match(/\bvcf([2-4])\b/)?.[1]] || (In <= 40 && In ? 40 : In > 63 ? 80 : 63) });
  if (/seccionador|interruptor general|switch disconnector/.test(t)) return In > 80 ? cm(true, In, P) : r(P === 3 ? 'sec3' : 'sec4', { In: In || 40 });
  if (/portafusible|fuse (holder|terminal)|porta fusible/.test(t)) return r(/borne|terminal|5x20/.test(t) ? 'fusb' : 'pfus1', In ? { In } : null);
  if (/automatico|disyuntor|termomag|circuit breaker|\bmcb\b/.test(t)) return In > 63 ? cm(false, In, P) : r('mcb' + (P || 1), { In: In || 10, curva: (cv || 'c').toUpperCase() });
  if (/repartidor/.test(t)) return r(In === 100 ? 'rep100' : 'rep4');
  if (/sobretension|surge|\bdps\b/.test(t)) return r('spd4');
  if (/(enchufe|toma ?corriente).*phoenix|phoenix.*(enchufe|toma ?corriente)/.test(t)) return r('enchph');
  if (/enchufe.*(din|riel)|magic|toma.*riel/.test(t)) return r('ench');
  if (/seguridad.*rele|rele.*seguridad|safety relay/.test(t)) return r('psr');
  if (/estado solido|\bssr\b/.test(t)) return r('ssr');
  if (/contactor/.test(t)) return r(/segur|safety/.test(t) ? 'contS' : 'cont9');
  if (/\brele\b|\brelay\b/.test(t)) return r('rele6');
  if (/fuente|power supply/.test(t)) return r(In >= 15 ? 'ps20' : In >= 8 ? 'ps10' : 'ps5');
  if (/variador|vfd|inverter|variable frequency/.test(t)) return r('vdf1');
  if (/\bswitch\b.*(eth|port|puert|rj45|indus)|ethernet switch/.test(t)) return r(/16/.test(t) ? 'sw16' : 'sw8');
  if (/ventilador/.test(t)) return r('vent');
  if (/parada de emergencia|emergency stop|seta/.test(t)) return r('pe22');
  if (/piloto/.test(t)) return r('pil');
  if (/pulsador/.test(t)) return r('pul');
  if (/borne|bornera|terminal block/.test(t) && !/tope|tapa|puente/.test(t)) return r(/tierra|\bpe\b/.test(t) ? 'bornePE' : /azul|neutro/.test(t) ? 'borneN' : /10\s*mm/.test(t) ? 'borne10' : 'borne25');
  if (/tope/.test(t)) return r('tope');
  if (/\bplc\b|s7-1200|compactlogix|micro850/.test(t)) return r('plc');
  if (/panel ?view|\bhmi\b|\bmtp/.test(t)) return r('hmi7');
  return no;
}
export const csv = filas => '\ufeff' + filas.map(f => f.map(v => { v = String(v ?? ''); if (/^[=+@\-]/.test(v) && isNaN(Number(v.replace(',', '.')))) v = "'" + v; return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(';')).join('\r\n');
