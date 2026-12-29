// Proyecto de ejemplo genérico. Sirve para mostrar la app; no es un diseño aprobado.
import { analizar, cambiarEquipo, colorDe, encajar, estructura, hacerEspacio, K } from './electrico.js';

export function vacio(w = 600, h = 600, d = 250) { return { v: 1, name: 'Tablero nuevo', rot: { cliente: '', proyecto: '', plano: '', autor: '', rev: '0' }, enc: { w, h, d }, temp: 40, items: [], wires: [], ...estructura(w, h, d) }; }

export function ejemplo(cat) {
  const P = vacio(800, 1000, 300); P.name = 'Celda de paletizado (ejemplo)'; P.rot = { cliente: 'Cliente', proyecto: 'Celda de paletizado', plano: 'TAB-001', autor: '', rev: '0' };
  let n = 0; const T = {};
  const put = (ref, tag, r, o = {}, ex = {}) => { const c = cat.get(ref), rail = P.rails[r]; const it = { id: 'i' + (++n), ref, tag, o: { ...(c.def || {}), ...o }, ...ex }; if (c.mount === 'din') { it.rail = rail.id; it.x = encajar(P, cat, rail, c.w, rail.x + (ex.gap || 0)); if (ex.gap) it.x = encajar(P, cat, rail, c.w, ex.gap); delete it.gap; } P.items.push(it); T[ex.pos ? tag + ':' + ex.pos : tag] = it; return it; };
  put('tope', '', 0); put('sec4', 'TM-00', 0, { In: 40 }); put('rcd4', 'ID-00', 0, { In: 40, sens: '300 mA S' }); put('rep4', 'RP-01', 0); put('mcb3', 'TM-01', 0, { In: 20 }); put('mcb3', 'TM-02', 0, { In: 10 }); put('rcd4', 'ID-01', 0, { In: 40, sens: '30 mA' }); put('mcb2', 'TM-03', 0, { In: 10 }); put('mcb2', 'TM-04', 0, { In: 10 }); put('tope', '', 0, {}, { gap: 9999 });
  put('tope', '', 1); put('ps10', 'PS-01', 1); for (let i = 1; i <= 6; i++) put('fusb', `F-0${i}`, 1, { In: i === 1 ? 4 : 2 }); put('ptfix', 'PTFX-001', 1, { color: 'rojo' }); put('ptfix', 'PTFX-002', 1, { color: 'azul' }); put('psr', 'RS-01', 1); put('contS', 'SK-01', 1); put('contS', 'SK-02', 1); put('ench', 'TC-01', 1); put('sw8', 'SW-01', 1); put('rcd4', 'ID-02', 1, { In: 25, sens: '30 mA' }); put('rcd4', 'ID-03', 1, { In: 25, sens: '30 mA' });
  put('tope', '', 2); put('plc', 'PLC-01', 2); put('io16', 'IO-01', 2); for (let i = 1; i <= 4; i++) put('rele6', `RL-0${i}`, 2);
  put('acom', 'X-001', 3); put('tope', '', 3);
  const X = (ref, pos, o) => put(ref, 'X-002', 3, o, { pos });
  for (let i = 1; i <= 16; i++) X('borne25', i); X('bornePE', 17); X('bornePE', 18); put('tope', '', 3);
  const f = (ref, tag, x, dist) => put(ref, tag, 0, {}, { x, dist });
  f('eq3f', 'EQ-01', 90, 8); f('motor', 'M-01', 200, 12); f('sens', 'SE-01', 290, 10); f('sens', 'SE-02', 350, 10); f('ev', 'EV-01', 410, 9); f('ev', 'EV-02', 465, 9); f('torre', 'TS-01', 540, 5);
  const d = (ref, tag, x, y, o) => { put(ref, tag, 0, o, { x, y }); }; d('hmi7', 'HMI-01', 400, 700); d('pe22', 'PE-01', 250, 520); d('pul', 'S-01', 330, 520, { color: 'azul' }); d('pil', 'H-01', 400, 520, { color: 'verde' });
  const sp = put('nsxna250_4', 'SP-01', 0, { In: 100, mando: 'en puerta' }, { x: 655, y: P.rails[2].y }); // caja moldeada en la placa, con la manilla en la puerta
  const w = (a, ta, b, tb, mm, fa = 'puntera', fb = 'puntera') => P.wires.push({ id: 'w' + (P.wires.length + 1), a: K(T[a].id, ta), b: K(T[b].id, tb), mm, color: 'gris', fa, fb });
  const F3 = [['1', 'L1'], ['3', 'L2'], ['5', 'L3']];
  ['l1', 'l2', 'l3', 'n'].forEach((l, i) => { w('X-001', l, 'SP-01', ['1', '3', '5', 'N'][i], 10); w('SP-01', ['2', '4', '6', "N'"][i], 'TM-00', String(2 * i + 1), 10); });
  ['L1', 'L2', 'L3', 'N'].forEach((l, i) => { w('TM-00', String(2 * i + 2), 'ID-00', ['1', '3', '5', 'N'][i], 10); w('ID-00', ['2', '4', '6', "N'"][i], 'RP-01', l, 10); }); // general de 300 mA selectivo: deja actuar primero al de 30 mA
  F3.forEach(([t], i) => { w('RP-01', `${i + 1}1`, 'TM-01', t, 10); w('RP-01', `${i + 1}2`, 'TM-02', t, 10); w('RP-01', `${i + 1}3`, 'ID-01', t, 10); }); w('RP-01', '43', 'ID-01', 'N', 10);
  F3.forEach(([t, l], i) => { w('TM-01', String(2 * i + 2), 'ID-02', t, 4); w('ID-02', String(2 * i + 2), 'EQ-01', l, 4); }); // cada circuito con su diferencial de 30 mA
  F3.forEach(([t], i) => { w('TM-02', String(2 * i + 2), 'ID-03', t, 1.5); w('ID-03', String(2 * i + 2), 'SK-01', t, 1.5); w('SK-01', String(2 * i + 2), 'SK-02', t, 1.5); w('SK-02', String(2 * i + 2), 'M-01', 'UVW'[i], 1.5, 'puntera', 'ojo'); });
  w('ID-01', '2', 'TM-03', '1', 10); w('ID-01', "N'", 'TM-03', '3', 10); w('ID-01', '4', 'TM-04', '1', 10); w('ID-01', "N'", 'TM-04', '3', 10);
  w('TM-03', '2', 'PS-01', 'L', 1.5); w('TM-03', '4', 'PS-01', 'N', 1.5); w('TM-04', '2', 'TC-01', 'L', 1.5); w('TM-04', '4', 'TC-01', 'N', 1.5);
  w('X-001', 'pe', 'X-002:17', 'a', 4); T['X-002:18'].pte = T['X-002:17'].id;
  w('X-002:17', 'a', 'PS-01', 'PE', 1.5); w('X-002:18', 'a', 'TC-01', 'PE', 1.5); w('X-002:17', 'b', 'EQ-01', 'PE', 4); w('X-002:18', 'b', 'M-01', 'PE', 1.5, 'puntera', 'ojo'); w('X-002:18', 'a', 'PLC-01', 'PE', 1.5); w('X-002:18', 'b', 'HMI-01', 'PE', 1.5);
  w('PS-01', '+', 'PTFX-001', 'a', 2.5); w('PS-01', '-', 'PTFX-002', 'a', 2.5);
  for (let i = 1; i <= 6; i++) w('PTFX-001', String(i), `F-0${i}`, '1', 1);
  [['F-01', 'PLC-01', 'L+'], ['F-02', 'IO-01', '24V'], ['F-03', 'RS-01', 'A1'], ['F-04', 'HMI-01', '24V'], ['F-05', 'SW-01', '24V'], ['F-06', 'X-002:1', 'a']].forEach(([a, b, t]) => w(a, '2', b, t, 0.75));
  w('PLC-01', 'L+', 'PLC-01', '2L+', 0.75); [['PLC-01', 'M'], ['PLC-01', '2M'], ['IO-01', '0V'], ['RS-01', 'A2'], ['HMI-01', '0V'], ['SW-01', '0V'], ['X-002:5', 'a'], ['SK-01', 'A2'], ['SK-02', 'A2'], ['RL-01', 'A2'], ['RL-02', 'A2'], ['RL-03', 'A2'], ['RL-04', 'A2']].forEach(([b, t], i) => w('PTFX-002', String(i + 1), b, t, 0.75));
  for (let i = 2; i <= 4; i++) { T[`X-002:${i}`].pte = T[`X-002:${i - 1}`].id; T[`X-002:${i + 4}`].pte = T[`X-002:${i + 3}`].id; }
  w('RS-01', 'S11', 'PE-01', '11', 0.75); w('PE-01', '12', 'RS-01', 'S12', 0.75); w('RS-01', 'S21', 'PE-01', '21', 0.75); w('PE-01', '22', 'RS-01', 'S22', 0.75);
  w('X-002:2', 'a', 'RS-01', '13', 0.75); w('X-002:2', 'a', 'RS-01', '23', 0.75); w('RS-01', '14', 'SK-01', 'A1', 0.75); w('RS-01', '24', 'SK-02', 'A1', 0.75);
  [1, 2].forEach(i => { w(`X-002:${i === 1 ? 1 : 3}`, 'b', `SE-0${i}`, '1', 0.5); w(`X-002:${4 + i}`, 'b', `SE-0${i}`, '3', 0.5); w(`X-002:${8 + i}`, 'b', `SE-0${i}`, '4', 0.5); w('PLC-01', `DI${i - 1}`, `X-002:${8 + i}`, 'a', 0.5); });
  for (let i = 1; i <= 4; i++) { w('PLC-01', `DO${i - 1}`, `RL-0${i}`, 'A1', 0.5); w(i < 3 ? 'X-002:3' : 'X-002:4', 'a', `RL-0${i}`, '11', 0.75); w(`RL-0${i}`, '14', `X-002:${10 + i}`, 'a', 0.75); }
  w('X-002:11', 'b', 'EV-01', '1', 0.75); w('X-002:12', 'b', 'EV-02', '1', 0.75); w('X-002:7', 'b', 'EV-01', '2', 0.75); w('X-002:7', 'b', 'EV-02', '2', 0.75); w('X-002:13', 'b', 'TS-01', 'VE', 0.75); w('X-002:14', 'b', 'TS-01', 'RO', 0.75); w('X-002:8', 'b', 'TS-01', '0V', 0.75);
  w('X-002:1', 'a', 'S-01', '13', 0.75); w('S-01', '14', 'PLC-01', 'DI2', 0.75); w('PLC-01', 'DO4', 'H-01', 'X1', 0.75); w('X-002:8', 'a', 'H-01', 'X2', 0.75);
  cambiarEquipo(P, cat, T['TM-00'], 'nsx250_4', p => p + 'e' + (++n), { In: 40 }).tag = 'TM-00'; // interruptor general de caja moldeada
  hacerEspacio(P, cat, sp.x, sp.y, cat.get(sp.ref), p => p + 'e' + (++n));
  pintar(P, cat); return P;
}
export function pintar(P, cat, solo) { const A = analizar(P, cat); for (const w of P.wires) if (!solo || solo.has(w.id)) { const n = A.netOf(w.a); if (n) w.color = colorDe(n.pot); } return A; }
