import assert from 'node:assert/strict';
import { BASE, Catalogo, conGiro, codigo, corriente, enPuerta, rating } from '../js/catalogo.js';
import { analizar, rutear, revisar, K, encajar, marcar, marcasSerie, localTerms, seccionPara, estorban, hacerEspacio, cambiarEquipo, filaDePuente, ponerPuente, soltarPuentes } from '../js/electrico.js';
import { ejemplo, vacio } from '../js/ejemplo.js';
import { materiales, listaCables, punteras, clasificar, opcionesDe, leerBOM, listaMarcas } from '../js/bom.js';
const cat = new Catalogo(BASE.map(c => [c.id, c]));
assert.equal(cat.size, BASE.length, 'ids repetidos');
for (const c of BASE) { const t = [...c.top, ...c.bot]; assert.equal(new Set(t).size, t.length, c.id + ' bornes repetidos'); for (const k of [...(c.links || []).flat(), ...(c.bridge || []).flat(), ...Object.keys(c.sup || {}), ...Object.keys(c.emit || {}), ...(c.pe || []), ...(c.coil || [])]) assert(t.includes(k), `${c.id}: ${k}`); }
const P = ejemplo(cat); for (const i of P.items) assert(Number.isFinite(i.x), i.tag + ' sin lugar');
const A = analizar(P, cat), R = rutear(P, cat), V = revisar(P, cat, A, R);
const lab = (tag, t) => A.netOf(K(P.items.find(i => i.tag === tag).id, t)).label;
console.log(lab('TM-00', '1'), lab('TM-00', '2'), lab('TM-01', '2'), lab('PS-01', '+'), lab('F-01', '2'), lab('PS-01', '-'), lab('SK-01', 'A1'), lab('PLC-01', 'DI0'));
assert.equal(lab('TM-00', '1'), 'R-000'); assert.equal(lab('TM-00', '2'), 'R-001'); assert.equal(lab('PS-01', '-'), 'F-100'); assert.equal(lab('PS-01', '+'), 'F-101'); assert.equal(A.conf.length, 0);
console.log('revisión:', V.length); V.forEach(v => console.log(' ', v.sev, v.msg));
assert.equal(R.rutas.size, P.wires.length); assert(![...R.rutas.values()].some(r => r.pts.flat().some(v => !Number.isFinite(v))));
// un corto entre fases debe detectarse
const Q = structuredClone(P), id = t => Q.items.find(i => i.tag === t).id; Q.wires.push({ id: 'zz', a: K(id('TM-01'), '2'), b: K(id('TM-01'), '4'), mm: 4, color: 'azul' });
assert(revisar(Q, cat, analizar(Q, cat), rutear(Q, cat)).some(v => v.sev === 2 && /Cortocircuito/.test(v.msg)));
// conductor delgado tras un automático de 20 A
const Z = structuredClone(P); Z.wires.find(w => w.b.endsWith('|L1') && w.mm === 4).mm = 1.5; assert(revisar(Z, cat, analizar(Z, cat), rutear(Z, cat)).some(v => /admite 13,5 A/.test(v.msg)));
// sin espacio en el riel
const S = vacio(); S.rails[0].len = 60; S.items.push({ id: 'a', ref: 'mcb3', rail: S.rails[0].id, x: S.rails[0].x + 27, tag: 'a' }); assert.equal(encajar(S, cat, S.rails[0], 18, 100), null);
const c = (t, ref, In) => { const r = clasificar(t); assert.equal(r.ref, ref, t); if (In) assert.equal(r.o.In, In, t); };
c('Automático 3P 32A A9F79332', 'mcb3', 32); c('Disyuntor bipolar 2xC10A', 'mcb2', 10); c('Diferencial 4x40A 300mA', 'rcd4', 40); c('RELÉ DE SEGURIDAD PSR-MC40-3NO', 'psr'); c('Cable Ölflex 4G2.5', null); c('Borne portafusible 2202-1611/1000-541', 'fusb');
const b = leerBOM([{ name: 'x', rows: [['Proyecto'], [], ['QTY', 'Descripción', 'Modelo', 'Código fabricante', 'Fabricante'], ['2', 'Fuente 24V', 'TRIO', '2903149', 'Phoenix'], ['', '', '', '', '']] }]); assert.deepEqual([b.length, b[0].ref, b[0].cant, b[0].cod], [1, 'ps10', 2, '2903149']);
const M = materiales(P, cat, A, R), L = listaCables(P, cat, A, R); assert.equal(L.length, P.wires.length); assert(punteras(P).every(f => f.cant > 0));
console.log('materiales', M.length, 'cables', L.length, 'lleno', [...R.lleno.values()].map(v => v.toFixed(0)).join(' ')); // proyecto QElectroTech: terminales únicos, conductores válidos, flechas en pareja y todos los cables presentes
{
  const { aQET } = await import('../js/qet.js'), { plano } = await import('../js/plano.js'), { leerRotulo } = await import('../js/rotulo.js');
  const P = ejemplo(cat), A = analizar(P, cat), R = rutear(P, cat), mini = '<titleblocktemplate name="T"><logos/><grid rows="10;10;" cols="100px;50px;"><field row="0" col="0" displaylabel="true" align="left"><value><translation lang="en">%{cliente}</translation></value><label><translation lang="es">Cliente</translation></label></field></grid></titleblocktemplate>';
  const T = leerRotulo(mini); assert.equal(T.celdas[0].etiqueta, 'Cliente'); const h = plano(P, cat, A, R, '01-01-2026', T), q = aQET(P, h, A, { rotulo: mini, fecha: '01-01-2026' });
  const ids = [...q.matchAll(/<terminal id="(\d+)"/g)].map(m => m[1]), S = new Set(ids); assert.equal(S.size, ids.length); const con = [...q.matchAll(/<conductor terminal1="(\w+)" terminal2="(\w+)"/g)]; for (const c of con) assert(S.has(c[1]) && S.has(c[2]), 'conductor sin terminal');
  const link = [...q.matchAll(/<link_uuid uuid="([^"]+)"/g)].map(m => m[1]), uu = new Set([...q.matchAll(/<element type[^>]*uuid="([^"]+)"/g)].map(m => m[1])); for (const l of link) assert(uu.has(l), 'flecha sin pareja');
  assert.equal(con.length - link.length / 2, P.wires.length); const defs = new Set([...q.matchAll(/<element name="([^"]+)"/g)].map(m => m[1])); for (const m of q.matchAll(/import\/tablero\/([^"]+)"/g)) assert(defs.has(m[1]), m[1]);
}
// marcas: iguales en todo lo que sale de un PTFIX, distintas antes y después de un equipo
{
  const P = ejemplo(cat), id = t => P.items.find(i => i.tag === t).id, w = (a, t) => P.wires.find(w => w.a === K(id(a), t) || w.b === K(id(a), t)), L = x => analizar(P, cat).netOf(x.a).label;
  const sal = P.wires.filter(w => w.a.startsWith(id('PTFX-001') + '|')); assert.equal(sal.length, 6); assert.equal(marcar(P, analizar(P, cat), sal[0], 'V24-1'), 7);
  assert.deepEqual([...new Set(sal.map(L))], ['V24-1']); assert.equal(L(w('PS-01', '+')), 'V24-1'); assert.notEqual(L(w('F-01', '2')), 'V24-1');
  assert.notEqual(L(w('TM-01', '1')), L(w('TM-01', '2'))); const A = analizar(P, cat), R = rutear(P, cat); assert(P.wires.every(w => A.netOf(w.a).label)); assert.equal(listaMarcas(P, A).reduce((s, m) => s + m.cant, 0), P.wires.length * 2); assert(!revisar(P, cat, A, R).some(v => /La marca/.test(v.msg)));
  marcar(P, A, w('TM-01', '2'), 'V24-1'); assert(revisar(P, cat, analizar(P, cat), R).some(v => /La marca V24-1 se repite/.test(v.msg)));
  marcar(P, analizar(P, cat), sal[0], ''); assert(sal.every(w => !w.num));
  assert.deepEqual(marcasSerie('R-009', 3), ['R-009', 'R-010', 'R-011']); assert.deepEqual(marcasSerie('R1, S1, T1', 3), ['R1', 'S1', 'T1']); assert.deepEqual(marcasSerie('', 2), ['', '']);
}
// caja moldeada: códigos, lectura de BOM, bornes sin repetir, despeje de la placa y cable grande
{
  for (const x of cat.values()) { // familias: cada código vuelve a su equipo y a su corriente
    assert(!x.m3d || /^[a-z0-9]+$/.test(x.m3d), x.id); const T = [...(x.top || []), ...(x.bot || [])]; assert.equal(new Set(T).size, T.length, x.id);
    for (const k of [...(x.links || []).flat(), ...(x.bridge || []).flat(), ...Object.keys(x.sup || {}), ...Object.keys(x.emit || {}), ...(x.pe || [])]) assert(T.includes(k), x.id + ' ' + k);
    if (x.auto && x.code) assert.equal(clasificar('Suministro ' + x.code + ' ' + x.name).ref, x.id);
    for (const [I, k] of Object.entries(x.cods || {})) { const r = clasificar('Interruptor ' + k); const op = opcionesDe(x, I); assert.equal(r.ref, x.id, k); assert.deepEqual(r.o, op); assert.equal(codigo(x, { ...x.def, ...op }), k); for (const [n, v] of Object.entries(op)) assert(x.opts[n].includes(v), x.id + ' ' + n + ' ' + v); }
    if (x.por && x.def) assert(codigo(x, x.def), x.id); // la opción inicial existe en el catálogo
    if (x.kA) assert.equal(new Set(localTerms(x).map(t => t.x + '|' + t.y)).size, x.poles * 2, x.id);
  }
  { const { FICHA } = await import('../js/familias.js'), l = FICHA.flatMap(q => q.slice(3).map(k => [k, q])); assert.equal(new Set(l.map(q => q[0])).size, l.length); // cada ficha manda sobre un equipo del catálogo
    for (const [k, q] of l) { const c = [...cat.values()].find(c => c.code === k); assert(c?.conf, k); assert.deepEqual([c.w, c.h, c.d], q.slice(0, 3), k); } }
  for (const [k, id, In] of [['LV510332', 'cvs100f_3', 32], ['LV510322', 'cvs100b_4', 32], ['LV516303', 'cvs160b_3', 160], ['LV540306', 'cvs400f_3', 400], ['LV426104', 'nsxme_3', 50], ['1SDA066807R1', 'xt1b_3', 100], ['1SDA068057R1', 'xt3n_3', 160]]) { const r = clasificar('Automatico caja moldeada ' + k); assert.deepEqual([r.ref, r.o.In], [id, In], k); }
  for (const [k, id] of [['Switch 1783-CMS10DP', 'k1783cms10dp'], ['NDR-120-24 fuente', 'kndr12024'], ['Modulo AXL F DI16/1 2688310', 'k2688310'], ['6ES7 215-1AG40-0XB0 CPU 1215C', 'k6es72151ag400xb0'], ['WAGO 750-1405', 'k7501405'], ['2702327 FL SWITCH 2208', 'k2702327']]) assert.equal(clasificar(k).ref, id, k);
  for (const x of cat.values()) if (x.kind === 'cm' && !x.kA) { assert.equal(new Set(localTerms(x).map(t => t.x + '|' + t.y)).size, x.poles * 2); for (const I of x.opts.In) { const k = codigo(x, { In: I }), r = clasificar('Interruptor ' + k); assert(/^LV4\d{5}$/.test(k), x.id + I); assert.deepEqual([r.ref, r.o.In], [x.id, I]); } }
  assert.equal(codigo(cat.get('nsxna630_3'), { In: 630 }), 'LV432956'); assert.equal(codigo(cat.get('nsx250_4'), { In: 160 }), 'LV430650');
  c('Automático caja moldeada 3P 250A', 'nsx250_3', 250); c('Compact NSX400F 4P 400A', 'nsx630_4', 400); c('Interruptor seccionador NSX 160 NA 3P', 'nsxna250_3', 160); c('Seccionador 4x40A', 'sec4', 40); c('Seccionador 3P 400A', 'nsxna630_3', 400);
  { const P = ejemplo(cat), s = P.items.find(i => i.tag === 'TM-00'); s.o.In = 100; const f = () => revisar(P, cat, analizar(P, cat), rutear(P, cat)).filter(v => /el equipo es de 100 A/.test(v.msg)).length; assert(f() > 0); for (const w of P.wires) w.mm = 50; assert.equal(f(), 0); }
  assert.equal(seccionPara(100, 40), 50); assert.equal(seccionPara(250, 40), 120);
  const P = ejemplo(cat), x = cat.get('nsxna630_3'), y = P.enc.h / 2; let n = 0; const id = p => p + 'n' + ++n; assert(estorban(P, cat, 700, y, x).length); P.items = P.items.filter(i => i.x < 560 || !i.rail);
  const it = { id: 'nn', ref: x.id, tag: 'SP-09', x: 655, y, o: { In: 630 } }; P.items.push(it); const v = () => revisar(P, cat, analizar(P, cat), rutear(P, cat)).filter(v => /queda encima/.test(v.msg)); assert.equal(v().length, 1);
  assert.deepEqual(hacerEspacio(P, cat, it.x, y, x, id), []); assert.equal(v().length, 0); assert(P.items.every(i => !i.rail || P.rails.some(r => r.id === i.rail)));
}
// el repartidor lleva tapa: todos sus cables entran y salen por abajo
{
  const P = ejemplo(cat), R = rutear(P, cat), r = P.items.find(i => i.tag === 'RP-01'), y = P.rails.find(x => x.id === r.rail).y, c = cat.get(r.ref), T = localTerms(c); assert(T.every(t => t.s === -1 && t.v[1] < 0 && Math.abs(t.x) < c.w / 2 - 6)); assert.equal(new Set(T.map(t => t.x + '|' + t.y)).size, T.length); let n = 0;
  for (const w of P.wires) for (const [k, q] of [[w.a, 0], [w.b, 1]]) if (k.startsWith(r.id + '|')) { const p = R.rutas.get(w.id).pts, l = q ? [...p].reverse() : p, y0 = l[0][1]; n++; assert(l.slice(0, 3).every((a, i) => !i || a[1] < l[i - 1][1]), k); assert(l[2][1] < y - c.h / 2, k + ' no sale por abajo ' + y0); }
  assert.equal(n, 14);
}
// lo que va a terreno pasa por bornera, sin cambiar redes ni marcas
{
  const { sinBornera, porBornera } = await import('../js/electrico.js'), P = ejemplo(cat); assert.equal(sinBornera(P, cat).length, 0);
  const t = P.items.filter(i => i.tag === 'X-003'); assert.equal(t.length, 6); assert.deepEqual(t.map(i => i.pos), [1, 2, 3, 4, 5, 6]); assert.equal(porBornera(P, cat, () => 'zz').puestos.length, 0);
  const r = P.rails.reduce((a, b) => a.y < b.y ? a : b); assert(t.every(i => i.rail === r.id));
  const l = P.items.filter(i => i.rail === r.id).sort((a, b) => a.x - b.x); l.forEach((i, k) => { if (k) assert(i.x - cat.get(i.ref).w / 2 >= l[k - 1].x + cat.get(l[k - 1].ref).w / 2 - .02); }); assert.equal(l.at(-1).ref, 'tope');
  const tm = P.items.find(i => i.tag === 'TM-01'), se = P.items.find(i => i.tag === 'SE-01'), m = P.items.find(i => i.tag === 'M-01'), pl = P.items.find(i => i.tag === 'PLC-01'); let n = 0; const nid = p => p + 'q' + (++n);
  P.wires.push({ id: 'd1', a: m.id + '|U', b: tm.id + '|2', mm: 4, fa: 'ojo', fb: 'puntera' }, { id: 'd2', a: pl.id + '|DI5', b: se.id + '|4', mm: .5, fa: 'puntera', fb: 'puntera' });
  assert(revisar(P, cat, analizar(P, cat), rutear(P, cat)).some(v => /directo de TM-01/.test(v.msg))); const q = porBornera(P, cat, nid); assert.equal(q.puestos.length, 2); assert.deepEqual(q.puestos.map(i => i.tag + ':' + i.pos), ['X-003:7', 'X-002:19']);
  const N = analizar(P, cat); assert.equal(N.netOf(m.id + '|U'), N.netOf(tm.id + '|2')); const d = P.wires.find(w => w.id === 'd1'), h = P.wires.find(w => w.b === m.id + '|U' && w.id !== 'd1' && w.fb === 'ojo' && w.a.startsWith(q.puestos[0].id)); assert.equal(d.a, tm.id + '|2'); assert(h); assert.equal(d.fb, 'puntera');
}
// cambio de equipo en su lugar y diferenciales según RIC
{
  const P = ejemplo(cat), t = g => P.items.find(i => i.tag === g), v = () => { const A = analizar(P, cat); return revisar(P, cat, A, rutear(P, cat)); }, hay = r => v().some(x => r.test(x.msg));
  assert.deepEqual([t('TM-00').ref, t('TM-00').o.In, t('ID-00').o.sens], ['nsx250_4', 50, '300 mA S']); assert.equal(codigo(cat.get('rcd4'), t('ID-00').o), 'A9R25463'); assert.deepEqual(v(), []);
  assert(P.items.every(i => !i.rail || P.rails.some(r => r.id === i.rail && i.x - cat.get(i.ref).w / 2 >= r.x - .5 && i.x + cat.get(i.ref).w / 2 <= r.x + r.len + .5)));
  { const o = i => P.wires.filter(w => w.a.startsWith(t(i).id + '|')).map(w => P.items.find(x => x.id === w.b.split('|')[0]).tag)[0]; assert.deepEqual([o('X-001'), o('TM-00'), o('ID-00')], ['TM-00', 'ID-00', 'RP-01']); assert(!t('SP-01')); // orden de entrada del usuario
    assert(!enPuerta(cat.get('nsx250_4'), t('TM-00').o)); assert.equal(codigo(cat.get('nsxna250_4'), { In: 100, mando: 'en puerta' }), 'LV429639 + LV429340T'); assert.equal(codigo(cat.get('secp4'), { In: 63 }), 'VCF3 + VZ12');
    for (const p of [3, 4]) for (const I of [40, 63, 80]) { const r = clasificar('Seccionador ' + codigo(cat.get('secp' + p), { In: I })); assert.deepEqual([r.ref, r.o.In], ['secp' + p, I]); }
    { const X = t('TM-00'), g = { ...X, o: { ...X.o } }; X.ref = 'secp4'; X.o = { In: 40 }; assert(hay(/TM-00 admite hasta 6 mm²/)); assert(hay(/va un automático de caja moldeada/)); Object.assign(X, g); }
    const ws = P.wires; P.wires = ws.filter(w => !w.a.startsWith(t('ID-00').id + '|')).map(w => w.b.startsWith(t('ID-00').id + '|') ? { ...w, b: t('RP-01').id + '|' + ['L1', 'L2', 'L3', 'N'][['1', '3', '5', 'N'].indexOf(w.b.split('|')[1])] } : w); assert(hay(/antes de RP-01 va un diferencial general/)); P.wires = ws; assert.deepEqual(v(), []); }
  assert.equal(codigo(cat.get('rcd4'), t('ID-02').o), 'A9R21425'); for (const [r, d] of [['ID-02', 'TM-01'], ['ID-03', 'TM-02']]) assert(P.wires.filter(w => w.a.startsWith(t(d).id + '|') && w.b.startsWith(t(r).id + '|')).length === 3); // los circuitos de fuerza también llevan 30 mA
  const g = t('ID-00'); g.o.sens = '300 mA'; assert(hay(/en serie.*8\.7\.7\.7/)); g.o.sens = '300 mA S'; g.o.In = 25; assert(hay(/6\.2\.6/)); g.o.In = 63; t('ID-00').o.tipo = 'AC'; assert(hay(/7\.8\.3/)); t('ID-00').o.tipo = 'A';
  { const de = i => P.wires.filter(w => w.b.startsWith(t(i).id + '|')).map(w => P.items.find(x => x.id === w.a.split('|')[0]).tag)[0]; for (const i of ['TM-01', 'TM-02', 'TM-03', 'TM-04']) assert.equal(de(i), 'RP-01'); assert.deepEqual([de('TC-01'), de('ID-01'), t('TC-01').ref], ['ID-01', 'TM-04', 'enchph']);
    t('ID-01').o.sens = '300 mA S'; assert(hay(/enchufe TC-01 le falta un diferencial de 30 mA/)); t('ID-01').o.sens = '30 mA'; assert.equal(clasificar('Enchufe riel DIN Phoenix').ref, 'enchph');
    const c = cat.get('nsx250_4'); assert.equal(corriente(c, { In: 50, ir: .8 }), 40); assert.equal(rating(c, { In: 50, ir: .8 }), '4x50A Ir 40A'); assert.equal(corriente(c, { In: 50 }), 50); t('TM-00').o.In = 63; assert(hay(/su protección es de 63 A/)); t('TM-00').o.ir = .8; assert(!hay(/su protección es de/)); t('TM-00').o.In = 50; t('TM-00').o.ir = 1; }
  const n = P.wires.length; let k = 0; const s = cambiarEquipo(P, cat, t('TM-00'), 'nsxna250_4', () => 'q' + ++k); assert(s && s.tag.startsWith('SP') && s.o.In === 100); assert.equal(P.wires.length, n); assert(cambiarEquipo(P, cat, t('TM-01'), 'gmot', () => 'q' + ++k).o.In === 23); assert.equal(P.wires.length, n);
}
console.log('OK');
// plano con símbolos de referencia: ningún conductor se pierde, los terminales son únicos y las flechas se enlazan de a dos
{
  const { aCompact, leerSimbolos } = await import('../js/compact.js'), { plano } = await import('../js/plano.js');
  const T = (n, up, dn = up) => [...Array(n)].flatMap((_, i) => [[i * 20, -30, 'n'], [i * 20, 20, 's']]), geo = { mcb1: T(1), mcb2: T(2), mcb3: T(3), mcb4: T(4), rcd2: T(2), rcd4: T(4), rep4: T(4), toma: [[-20, -23, 'n'], [0, -23, 'n'], [20, -23, 'n']], fuente: [[-20, -45, 'n'], [0, -45, 'n'], [20, -45, 'n'], [-10, 5, 's'], [0, 5, 's'], [10, 5, 's'], [20, 5, 's']], motor3: [[-20, -22, 'n'], [0, -23, 'n'], [20, -22, 'n'], [31, 20, 'e']], planta_i: [-40, -20, 0, 20, 40].map(y => [10, y, 'e']), planta_d: [-30, -10, 10, 30, 50].map(y => [-15, y, 'w']), sensor: [[34, 0, 'e'], [0, -30, 'n'], [0, 30, 's']], va: [[-13, 0, 'w']], viene: [[13, 0, 'e']], tierra: [[0, -11, 'n']], final: [[0, -10, 'n']], peligro: [] };
  geo.borne3 = [[0, -10, 'n'], [0, 10, 's'], [10, 0, 'e']];
  for (const k of ['fusible', 'borne', 'pulsador', 'seta', 'lampara', 'valvula', 'led', 'bocina']) geo[k] = T(1);
  const xml = `<compact>${Object.entries(geo).map(([k, t]) => `<simbolo id="${k}"><definition><description>${t.map(([x, y, o]) => `<terminal x="${x}" y="${y}" orientation="${o}"/>`).join('')}</description></definition></simbolo>`).join('')}</compact>`, S = leerSimbolos(xml); assert.equal(leerSimbolos('<html>'), null);
  const prueba = P => {
    const A = analizar(P, cat), q = aCompact(P, cat, A, plano(P, cat, A, rutear(P, cat), '01-01-2026', null), { simbolos: S, fecha: '01-01-2026' }); assert.deepEqual([q.sin, q.equipos], [[], []]); assert(!/NaN|undefined/.test(q.xml));
    const ids = [...q.xml.matchAll(/<terminal id="(\d+)"/g)].map(m => m[1]), set = new Set(ids); assert.equal(set.size, ids.length); for (const m of q.xml.matchAll(/<conductor terminal1="(\d+)" terminal2="(\d+)"/g)) assert(set.has(m[1]) && set.has(m[2]));
    const en = new Map([...q.xml.matchAll(/<element type="[^"]*(?:va|viene)\.elmt" uuid="([^"]+)"[\s\S]*?<\/element>/g)].map(m => [m[1], /link_uuid uuid="([^"]+)"/.exec(m[0])?.[1]])); assert(en.size > 40); for (const [a, b] of en) if (b) assert.equal(en.get(b), a); // sin pareja: punto disponible
    assert.equal([...en.values()].filter(b => !b).length, (q.xml.match(/text="(?:0 VDC\/ |24 VDC\/ )?DISPONIBLE"/g) || []).length - (q.xml.match(/rotation="270"[^>]*text="DISPONIBLE"/g) || []).length);
    return q;
  };
  for (const t of localTerms(cat.get('ptfix'))) assert.equal(t.s, t.id === 'a' ? 1 : -1); // PTFIX: alimentación por arriba, lo demás por abajo
  { // puentes de portafusibles y relés: un solo cable alimenta la fila
    const Z = structuredClone(P), de = r => filaDePuente(Z, cat, Z.items.find(i => i.ref === r)), fu = de('fusb'), rl = de('rele6'); assert(fu.length > 1 && rl.length > 1);
    ponerPuente(fu, '1', true); ponerPuente(rl, 'A2', true); const en = new Set(fu.slice(1).map(i => i.id + '|1')); Z.wires = Z.wires.filter(w => !en.has(w.a) && !en.has(w.b));
    let A2 = analizar(Z, cat); assert(fu.every(i => A2.netOf(i.id + '|1') === A2.netOf(fu[0].id + '|1') && A2.netOf(i.id + '|1').pot === '+24')); assert(!revisar(Z, cat, A2, rutear(Z, cat)).some(v => /puente/i.test(v.msg))); prueba(Z);
    const m = materiales(Z, cat, A2, rutear(Z, cat)); assert.equal(m.find(x => /polos para borne portafusible/.test(x.desc)).cod, '2004-4' + String(fu.length).padStart(2, '0')); assert(m.some(x => x.cod === '2966838'));
    fu.at(-1).x += 30; assert(revisar(Z, cat, analizar(Z, cat), rutear(Z, cat)).some(v => /ya no están pegados/.test(v.msg))); soltarPuentes(Z, new Set([fu[0].id])); assert(!fu[1].pts); ponerPuente(rl, 'A2', false); assert(rl.every(i => !i.pts));
  }
  assert(prueba(P).folios.includes('ALIMENTADORES')); // al borrar un contactor el motor queda sin fuerza: se avisa y el plano igual sale completo
  const Q = structuredClone(P), sk = Q.items.find(i => i.tag === 'SK-02').id; Q.items = Q.items.filter(i => i.id !== sk); Q.wires = Q.wires.filter(w => ![w.a, w.b].some(k => k.startsWith(sk + '|'))); prueba(Q); assert(!revisar(P, cat, A, R).some(v => /no recibe alimentación/.test(v.msg))); assert(revisar(Q, cat, analizar(Q, cat), rutear(Q, cat)).some(v => /M-01 no recibe alimentación/.test(v.msg)));
  const v = vacio(); aCompact(v, cat, analizar(v, cat), plano(v, cat, analizar(v, cat), rutear(v, cat), '01-01-2026', null), { simbolos: S, fecha: '01-01-2026' });
  assert.equal(clasificar('Toma corriente 3 polos RIEL DIN EO-L/UT/SH 804132').ref, 'enchph');
}
// máquina de tres tableros: un solo plano, sin etiquetas repetidas entre tableros
{
  const { unirTableros: unir, rutearMaquina } = await import('../js/maquina.js'), { plano } = await import('../js/plano.js');
  const partes = [0, 1, 2].map(k => { const p = ejemplo(cat); p.maq = { id: 'm', tipo: 'kuka', orden: k, tablero: `T${k + 1}` }; p.items = p.items.map(i => ({ ...i, id: `${k}${i.id}`, ...(i.pte ? { pte: `${k}${i.pte}` } : {}) })); p.wires = p.wires.map(w => ({ ...w, id: `${k}${w.id}`, a: `${k}${w.a}`, b: `${k}${w.b}` })); return p; });
  const M = unir(partes, 'Máquina'), tags = M.partes.map(p => new Set(p.items.map(i => i.tag).filter(Boolean)));
  for (const t of tags[1]) assert(!tags[0].has(t), 'repetida ' + t); for (const t of tags[2]) assert(!tags[0].has(t) && !tags[1].has(t), 'repetida ' + t);
  const A = analizar(M, cat), R = rutearMaquina(M, cat), H = plano(M, cat, A, R, '2026-01-01', null);
  assert.equal(R.rutas.size, M.wires.length); assert.equal(H.filter(h => /placa de montaje/.test(h.titulo)).length, 3); assert.equal(H.filter(h => h.titulo === 'Portada').length, 1);
  assert.equal(materiales(M, cat, A, R).filter(m => m.sec === 'Gabinete').reduce((s, m) => s + m.cant, 0), 3);
  console.log('máquina OK', H.length, 'folios');
}
{
  const { montarControlador } = await import('../js/maquina.js');
  const P = vacio(1080, 715, 400); P.maq = { id: 'm', tipo: 'kuka', orden: 1 }; montarControlador(P, cat, 1);
  const [u, k] = P.items; assert.equal(k.tag, 'KRC-01'); assert(u.x > k.x, 'acumulador a la derecha'); assert(k.x > 540, 'controlador en el lado derecho');
  const A = analizar(P, cat), msgs = revisar(P, cat, A, rutear(P, cat)).map(v => v.msg);
  assert(!msgs.some(m => /encima|choca|fondo/.test(m)), msgs.join(' / '));
  console.log('controlador KUKA OK');
}

{ // giro de componentes
  const k = cat.get('krc5micro'), a = cat.get('krc5micro@90'), b = cat.get('krc5micro@0c'), u = cat.get('kukaups');
  assert.ok(u.h > u.w && u.w > u.d, 'acumulador vertical');
  assert.deepEqual([a.w, a.h, a.d], [k.h, k.w, k.d]); assert.deepEqual([b.w, b.h, b.d], [k.d, k.h, k.w]);
  assert.equal(conGiro('krc5micro@90c', 0, false), 'krc5micro');
  for (const c of [a, b, cat.get('krc5micro@270c'), cat.get('kukaups@180')]) for (const t of localTerms(c)) assert.ok(Math.abs(t.x) <= c.w / 2 + .1 && Math.abs(t.y) <= c.h / 2 + .1 && t.z >= -.1 && t.z <= c.d + 5, c.id + ' borne fuera ' + t.id);
  const t0 = localTerms(k)[0], t9 = localTerms(a)[0]; assert.deepEqual([t9.x, t9.y], [-t0.y || 0, t0.x || 0]);
  console.log('giro OK');
}
{ // unilineal: el general arriba, el diferencial debajo y los circuitos colgando
  const { arbol, unilineal } = await import('../js/unilineal.js'), { aQET } = await import('../js/qet.js');
  const P = ejemplo(cat), A = analizar(P, cat), [g, ...otros] = arbol(P, cat, A); assert.equal(otros.length, 0); assert.equal(g.it.tag, 'TM-00'); assert.equal(g.hijos[0].it.tag, 'ID-00');
  assert.deepEqual(g.hijos[0].hijos.map(n => n.it.tag).sort(), ['TM-01', 'TM-02', 'TM-03', 'TM-04']);
  const h = unilineal(P, cat, A, '', null); assert(h.length >= 1 && h.every(f => f.p.every(p => Object.values(p).every(v => typeof v !== 'number' || Number.isFinite(v)))));
  const q = aQET(P, h, A, {}); assert.equal((q.xml || q).match(/<diagram /g).length, h.length);
  // RIC N°18: cuatro circuitos numerados, cuadros de cargas y alimentador
  const { circuitos, resumen } = await import('../js/unilineal.js');
  const cs = circuitos(P, cat, A); assert.deepEqual(cs.map(c => c.n), cs.map((_, i) => i + 1)); assert(cs.length >= 4 && cs.every(c => c.w === 0 && c.dif), 'circuitos con diferencial y 0 W sin carga declarada');
  P.ric = { cto: { [cs[0].clave]: { w: '1500', tipo: 'alumbrado' }, [cs[1].clave]: { w: '3000' } } }; const res = resumen(P, cat, A); assert.equal(res.kw, 4.5); assert.equal(res.alim.length, 1);
  const hr = unilineal(P, cat, A, ''); assert(hr.some(f => f.titulo === 'Cuadros de cargas')); assert(hr.at(-1).p.some(p => p.s === 'CUADRO RESUMEN DE ALIMENTADORES'));
  const textos = hr.flatMap(f => f.p).filter(p => p.t === 't').map(p => p.s); for (const t of ['CUADRO DE CARGAS DE FUERZA', 'CUADRO DE CARGAS DE ALUMBRADO', 'CUADRO DE SIMBOLOGÍA', 'EMPRESA DISTRIBUIDORA', 'CROQUIS DE UBICACIÓN']) assert(textos.includes(t), t);
  assert.deepEqual(circuitos(P, cat, A).map(c => c.mm).sort((a, b) => a - b), [1.5, 1.5, 2.5, 4]); console.log('unilineal OK', hr.length, 'folios,', cs.length, 'circuitos');
}
{ // CompactPallet: el controlador OmniCore como tablero, con su fuente e I/O dentro del espacio útil
  const { montarOmniCore } = await import('../js/maquina.js');
  const P = vacio(1310, 720, 390); P.maq = { id: 'm', tipo: 'cpallet', orden: 0 }; montarOmniCore(P, cat);
  assert.equal(P.enc.tipo, 'omnicore'); assert(P.enc.abierto); assert.deepEqual(P.items.map(i => i.ref), ['omnix102', 'dsqc1042', 'dsqc1030', 'dsqc1102', 'omniq0', 'dsqc1095']);
  const { encajar } = await import('../js/electrico.js'); const riel = P.rails[0]; assert(encajar(P, cat, riel, 100, 1000) !== null, 'queda riel libre en la puerta');
  assert.deepEqual(revisar(P, cat, analizar(P, cat), rutear(P, cat)).filter(x => /sobresale|superpone|encima|fondo/.test(x.msg || x.m || x.t || '')), []); assert.equal(P.wires.length, 0);
  { const { localTerms } = await import('../js/electrico.js'); for (const [ref, x1, x2] of [['dsqc1030', 20, 18], ['dsqc1042', 12, 24]]) { const c = cat.get(ref), T = localTerms(c), frente = T.filter(t => t.z > c.d); assert.equal(T.length, c.top.length + c.bot.length); assert.equal(frente.filter(t => t.id !== 'X3').length, x1 + x2, ref);
    for (const a of frente) for (const b of frente) if (a !== b) assert(Math.hypot(a.x - b.x, a.y - b.y) > 3, `${ref}: ${a.id} y ${b.id} se pisan`); }
    const t = id => localTerms(cat.get('dsqc1042')).find(t => t.id === id); assert(t('SDI1+').y > t('SDI1-').y && t('SDI1+').x < t('SDI2+').x && t('SDO1+').y > t('SDO3+').y); } rutear(P, cat); revisar(P, cat, analizar(P, cat), rutear(P, cat));
  { const { plano } = await import('../js/plano.js'), { aQET } = await import('../js/qet.js'), { K } = await import('../js/electrico.js'), it = r => P.items.find(i => i.ref === r).id;
    P.wires = [{ id: 'w1', a: K(it('omnix102'), 'a'), b: K(it('dsqc1042'), 'PWR DO') }, { id: 'w2', a: K(it('dsqc1042'), 'SDI1+'), b: K(it('dsqc1030'), '24V ') }];
    const A = analizar(P, cat), R = rutear(P, cat), h = plano(P, cat, A, R, '01-01-2026'), q = aQET(P, h, A, {}); assert(R.size ? R.size === 2 : Object.keys(R).length, 'se rutean los cables'); assert.equal((q.xml || q).match(/<diagram /g).length, h.length); assert(!(q.xml || q).includes('NaN')); }
  { const c = cat.get('dsqc1095'), T = (await import('../js/electrico.js')).localTerms(c), s = T.filter(t => /^X1[45]:/.test(t.id)); assert.equal(s.length, 34); // cadena de seguridad K5
    for (const a of s) for (const b of s) if (a !== b) assert(Math.hypot(a.x - b.x, a.y - b.y) > 2, `${a.id} y ${b.id} se pisan`);
    for (const t of T) assert(Math.abs(t.x) <= c.w / 2 && Math.abs(t.y) <= c.h / 2, `borne fuera ${t.id}`); }
  { const { placasLaterales } = await import('../js/maquina.js'); assert.equal(P.rails.length, 8); assert(!placasLaterales(P), 'no las duplica');
    const izq = P.rails[2], der = P.rails[5]; assert(izq.x + izq.len < 0 && der.x > P.enc.w, 'paredes fuera del frente');
    for (const r of [izq, der]) for (const u of [r.x, r.x + r.len]) { const z = r === izq ? 20 - u : u + 20 - P.enc.w; assert(z >= 135 && z <= 360, 'riel de pared dentro del fondo ' + z); }
    for (const [r, id] of [[izq, 'z1'], [der, 'z2']]) { const c = cat.get('dsqc1030'), x = encajar(P, cat, r, c.w, r.x + 60); assert(x !== null); P.items.push({ id, ref: c.id, tag: id, o: {}, x, y: r.y, rail: r.id }); }
    P.wires = [{ id: 'w3', a: 'z1|24V ', b: 'z2|0V ' }]; const R2 = rutear(P, cat), m = revisar(P, cat, analizar(P, cat), R2); assert(!m.some(v => /sobresale|encima|choca/.test(v.msg)), m.map(v => v.msg).join(' / ')); assert(R2.rutas.get('w3')); }
  console.log('OmniCore OK');
}
