// Catálogo base. Medidas en mm (ancho w, alto h, fondo d desde el riel o la placa).
// conf:true = medida contrastada con ficha de fabricante; el resto es aproximada y editable.
import { equipos } from './equipos.js';
import { familias } from './familias.js';
import { proteccion, iid } from './proteccion.js';
import { phoenix } from './phoenix.js';
import { otros } from './otros.js';

export const CATS = ['Protección', 'Caja moldeada', 'Bornes y distribución', 'Fuentes', 'Relés y contactores', 'PLC y módulos E/S', 'Switches y red', 'Control y red', 'Robot y control', 'ABB OmniCore', 'Variadores', 'Servicios y puerta', 'Prensas y tierra', 'Equipos en terreno', 'Estructura', 'Mis componentes'];

const IN = [1, 2, 3, 4, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63];
const odd = (n, k = 1) => Array.from({ length: n }, (_, i) => String(k + 2 * i));
const pares = n => odd(n).map((a, i) => [a, String(2 * i + 2)]);
const seq = (n, f = i => String(i + 1)) => Array.from({ length: n }, (_, i) => f(i));

const L = [];
const add = o => { L.push({ mount: 'din', h: 85, d: 70, top: [], bot: [], brand: '', code: '', ...o }); };

/* ---------- Protección ---------- */
const POL = { 1: 'monopolar', 2: 'bipolar', 3: 'tripolar', 4: 'tetrapolar' };
for (const p of [1, 2, 3, 4]) add({
  id: `mcb${p}`, cat: 'Protección', kind: 'mcb', sym: 'polos', pol: 'mcb', prefix: 'TM', name: `Automático ${p}P`, desc: `Termomagnético ${POL[p]}`,
  brand: 'Schneider iC60N', w: 18 * p, h: 85, d: 78.5, conf: true, poles: p, top: odd(p), bot: seq(p, i => String(2 * i + 2)), links: pares(p), prot: true, power: true,
  opts: { In: IN, curva: ['B', 'C', 'D'] }, def: { In: p > 2 ? 25 : 10, curva: 'C' }
});
for (const p of [2, 4]) add({
  id: `rcd${p}`, cat: 'Protección', kind: 'rcd', sym: 'polos', pol: 'rcd', prefix: 'ID', name: `Diferencial ${p}P`, desc: `Interruptor diferencial ${POL[p]}`,
  brand: 'Schneider iID', w: 18 * p, h: 90.4, d: 74.3, conf: true, poles: p, power: true,
  top: p === 2 ? ['1', 'N'] : ['1', '3', '5', 'N'], bot: p === 2 ? ['2', "N'"] : ['2', '4', '6', "N'"],
  links: p === 2 ? [['1', '2'], ['N', "N'"]] : [['1', '2'], ['3', '4'], ['5', '6'], ['N', "N'"]],
  por: ['In', 'sens', 'tipo'], cods: { ...iid(p), ...(p === 2 ? { '25|30 mA|A': 'A9R21225' } : { '25|30 mA|A': 'A9R21425', '40|30 mA|A': 'A9R21440', '63|30 mA|A': 'A9R21463' }) },
  opts: { In: [16, 25, 40, 63, 80, 100], sens: ['10 mA', '30 mA', '100 mA', '300 mA', '300 mA S', '500 mA', '500 mA S'], tipo: ['AC', 'A', 'A-SI', 'B'] }, def: { In: p === 2 ? 25 : 40, sens: p === 2 ? '30 mA' : '300 mA', tipo: 'A' }
});
for (const p of [3, 4]) add({
  id: `sec${p}`, cat: 'Protección', kind: 'sec', sym: 'polos', pol: 'sec', prefix: 'SP', name: `Seccionador INS ${p}P`, desc: `Interruptor seccionador rotativo ${POL[p]} bloqueable con candado`,
  brand: 'Schneider Compact INS', w: 90, h: 85, d: 79, conf: true, poles: p, power: true, top: odd(p), bot: seq(p, i => String(2 * i + 2)), links: pares(p),
  opts: { In: [40, 63, 80], color: ['rojo', 'negro'] }, def: { In: 40, color: 'rojo' }
});
// Seccionador de entrada con el mando en la puerta. El 4P es el 3P más el polo de neutro VZ, que va al costado. mmIn = cable flexible máximo según la corriente
for (const p of [3, 4]) add({
  id: `secp${p}`, cat: 'Protección', kind: 'secp', sym: 'polos', pol: 'sec', mount: 'door', prefix: 'SP', name: `Seccionador en puerta ${p}P`, desc: `Interruptor seccionador ${POL[p]} para puerta, mando rojo y amarillo con candado`,
  brand: 'Schneider TeSys Vario', w: p === 4 ? 80 : 60, h: 83, d: 60, sale: 34, poles: p, power: true, top: p === 4 ? ['1', '3', '5', 'N'] : odd(3), bot: p === 4 ? ['2', '4', '6', "N'"] : ['2', '4', '6'],
  links: [['1', '2'], ['3', '4'], ['5', '6'], ...(p === 4 ? [['N', "N'"]] : [])], mmIn: { 40: 6, 63: 16 }, opts: { In: [40, 63, 80] }, def: { In: 63 }
});
// Caja moldeada Compact NSX: dos tamaños (hasta 250 A y 400-630 A). m3d = malla que usa; van atornillados a la placa. El fondo incluye la palanca
for (const na of [false, true]) for (const g of [false, true]) for (const p of [3, 4]) add({
  id: `nsx${na ? 'na' : ''}${g ? 630 : 250}_${p}`, m3d: `nsx${g ? na ? 'n' : 'l' : 's'}${p}`, cat: 'Protección', kind: 'cm', na, g, sym: 'polos', pol: na ? 'sec' : 'mcb', mount: 'plate', prefix: na ? 'SP' : 'TM', ojo: true,
  name: `${na ? 'Seccionador' : 'Automático'} caja moldeada ${p}P ${g ? '400-630 A' : na ? '100-250 A' : '16-250 A'}`, desc: `${na ? 'Interruptor seccionador' : 'Interruptor automático regulable 36 kA'} de caja moldeada ${POL[p]}`,
  brand: `Schneider Compact NSX${na ? ' NA' : ''}`, w: g ? p === 4 ? 185 : 140 : p === 4 ? 140 : 105, h: g ? 255 : 161, d: g ? 162 : 126, conf: true, poles: p, power: true, ...(na ? {} : { prot: true }),
  top: p === 4 ? ['1', '3', '5', 'N'] : ['1', '3', '5'], bot: p === 4 ? ['2', '4', '6', "N'"] : ['2', '4', '6'], links: p === 4 ? [...pares(3), ['N', "N'"]] : pares(3),
  opts: { In: g ? [400, 630] : na ? [100, 160, 250] : [16, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250], ...(na ? {} : { ir: g ? [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] : [0.7, 0.8, 0.9, 1] }), ...(g ? {} : { mando: ['palanca', 'en puerta'] }) }, def: { In: g ? 630 : na ? 250 : 100, ...(na ? {} : { ir: 1 }), ...(g ? {} : { mando: 'palanca' }) }
});
add({ id: 'gmot', cat: 'Protección', kind: 'gmot', sym: 'polos', pol: 'mcb', prefix: 'GM', name: 'Guardamotor 3P', desc: 'Guardamotor magnetotérmico regulable', brand: 'Schneider TeSys GV2', w: 45, h: 89, d: 78, conf: true, poles: 3, prot: true, power: true, top: ['1', '3', '5'], bot: ['2', '4', '6'], links: pares(3), opts: { In: [.16, .25, .4, .63, 1, 1.6, 2.5, 4, 6.3, 10, 14, 18, 23, 25, 32] }, def: { In: 4 } });
add({ id: 'spd4', cat: 'Protección', kind: 'spd', sym: 'caja', prefix: 'DPS', name: 'Descargador de sobretensión 4P', desc: 'DPS tipo 2, 40 kA', brand: 'Schneider Acti9', code: 'A9L40601', w: 72, h: 90, d: 66, top: ['L1', 'L2', 'L3', 'N'], bot: ['PE'], pe: ['PE'] });
add({ id: 'pfus1', cat: 'Protección', kind: 'pfus', sym: 'polos', pol: 'fus', prefix: 'FU', name: 'Portafusible 10x38 1P', desc: 'Portafusible seccionable 10x38', brand: 'Schneider TeSys', code: 'DF101', w: 17.5, h: 79.3, d: 61, conf: true, poles: 1, prot: true, power: true, top: ['1'], bot: ['2'], links: [['1', '2']], opts: { In: [1, 2, 4, 6, 10, 16, 20, 25, 32] }, def: { In: 2 } });

/* ---------- Bornes y distribución ---------- */
add({ id: 'acom', cat: 'Bornes y distribución', kind: 'acom', sym: 'origen', prefix: 'X', name: 'Acometida 3F+N+PE', desc: 'Bornes de llegada de planta 16 mm²', brand: 'WAGO', code: '2016-1201/-1204/-1207', w: 62, h: 60, d: 48, top: ['L1', 'L2', 'L3', 'N', 'PE'], bot: ['l1', 'l2', 'l3', 'n', 'pe'], bridge: [['L1', 'l1'], ['L2', 'l2'], ['L3', 'l3'], ['N', 'n'], ['PE', 'pe']], emit: { l1: 'L1', l2: 'L2', l3: 'L3', n: 'N', pe: 'PE' }, src: true, maxmm: 16, wideTerms: 1 });
add({ id: 'acom1', cat: 'Bornes y distribución', kind: 'acom', sym: 'origen', prefix: 'X', name: 'Acometida monofásica F+N+PE', desc: 'Bornes de llegada monofásica 16 mm²', brand: 'WAGO', code: '2016-1201/-1204/-1207', w: 37, h: 60, d: 48, top: ['L1', 'N', 'PE'], bot: ['l1', 'n', 'pe'], bridge: [['L1', 'l1'], ['N', 'n'], ['PE', 'pe']], emit: { l1: 'L1', n: 'N', pe: 'PE' }, src: true, maxmm: 16 });
add({ id: 'borne25', cat: 'Bornes y distribución', kind: 'borne', sym: 'borne', prefix: 'X', name: 'Borne de paso 2,5 mm²', desc: 'Borne push-in 2 conductores, gris', brand: 'WAGO', code: '2202-1201', w: 5.2, h: 48.5, d: 39.5, conf: true, top: ['a'], bot: ['b'], bridge: [['a', 'b']], maxmm: 4, block: true, puente: '2002-402' });
add({ id: 'borneN', cat: 'Bornes y distribución', kind: 'borne', sym: 'borne', col: 'azul', prefix: 'X', name: 'Borne neutro 2,5 mm²', desc: 'Borne push-in 2 conductores, azul', brand: 'WAGO', code: '2202-1204', w: 5.2, h: 48.5, d: 39.5, top: ['a'], bot: ['b'], bridge: [['a', 'b']], maxmm: 4, block: true, puente: '2002-402' });
add({ id: 'bornePE', cat: 'Bornes y distribución', kind: 'borne', sym: 'borne', col: 'pe', prefix: 'X', name: 'Borne de tierra 2,5 mm²', desc: 'Borne push-in PE a riel', brand: 'WAGO', code: '2202-1207', w: 5.2, h: 48.5, d: 39.5, top: ['a'], bot: ['b'], bridge: [['a', 'b']], maxmm: 4, block: true, puente: '2002-402' });
add({ id: 'borne10', cat: 'Bornes y distribución', kind: 'borne', sym: 'borne', prefix: 'X', name: 'Borne de paso 10 mm²', desc: 'Borne 2 conductores 10 mm²', brand: 'WAGO', code: '2010-1201', w: 10, h: 58, d: 46, top: ['a'], bot: ['b'], bridge: [['a', 'b']], maxmm: 16, block: true });
add({ id: 'fusb', cat: 'Bornes y distribución', kind: 'fusb', sym: 'polos', pol: 'fus', prefix: 'F', name: 'Borne portafusible 5x20', pte: ['1', '2'], puenteN: '2004-4', desc: 'Borne portafusible con LED 5x20 mm', brand: 'WAGO', code: '2202-1611/1000-541', w: 6.2, h: 66, d: 50, top: ['1'], bot: ['2'], links: [['1', '2']], prot: true, maxmm: 4, opts: { In: [0.2, 0.5, 1, 2, 3, 4, 6.3] }, def: { In: 2 } });
add({ id: 'ptfix', cat: 'Bornes y distribución', kind: 'ptfix', sym: 'dist', prefix: 'PTFX', name: 'Distribuidor PTFIX 18 vías', desc: 'Distribuidor push-in 1x6 + 18x2,5 mm²', brand: 'Phoenix Contact', code: 'PTFIX 6/18X2,5', w: 28.6, h: 56.5, d: 38, top: ['a', ...seq(9)], bot: seq(9, i => String(i + 10)), bridge: [['a', ...seq(18)]], maxmm: 6, opts: { color: ['rojo', 'azul', 'verde', 'gris'] }, def: { color: 'gris' } });
add({ id: 'rep4', cat: 'Bornes y distribución', kind: 'rep', sym: 'dist', prefix: 'RP', name: 'Repartidor tetrapolar 125 A', desc: 'Repartidor modular 4P de barras escalonadas, 14 salidas por polo', brand: 'Legrand', code: '400409', w: 143, h: 92, d: 50, top: ['L1', 'L2', 'L3', 'N'], bot: [1, 2, 3, 4].flatMap(p => seq(14, i => `${p}${i + 1}`)), bridge: ['L1', 'L2', 'L3', 'N'].map((l, p) => [l, ...seq(14, i => `${p + 1}${i + 1}`)]), maxmm: 25 });
add({ id: 'barraPE', cat: 'Bornes y distribución', kind: 'barra', sym: 'dist', mount: 'plate', prefix: 'TP', name: 'Barra de tierra 12 puntos', desc: 'Barra de cobre con 12 bornes', w: 160, h: 18, d: 32, top: seq(12), bot: [], bridge: [seq(12)], maxmm: 25 });
add({ id: 'tope', cat: 'Bornes y distribución', kind: 'tope', sym: 'nada', prefix: 'TF', name: 'Tope final de riel', desc: 'Tope final para riel DIN 35', brand: 'WAGO', code: '249-117', w: 10, h: 50, d: 36 });

/* ---------- Fuentes ---------- */
const psu = (id, code, A, w, tri, name) => add({ id, cat: 'Fuentes', kind: 'psu', sym: 'fuente', prefix: 'PS', name, desc: `Fuente 24 VDC ${A} A, entrada ${tri ? 'trifásica' : 'monofásica'}`, brand: 'Phoenix Contact TRIO', code, w, h: 130, d: w > 40 ? 160 : 115, conf: !tri, amp: A, top: ['+', '+ ', '-', '- ', '13', '14'], bot: tri ? ['L1', 'L2', 'L3', 'PE'] : ['L', 'N', 'PE'], bridge: [['+', '+ '], ['-', '- ']], links: [], emit: { '+': '+24', '-': '0V' }, sup: tri ? { L1: 'L', L2: 'L', L3: 'L' } : { L: 'L', N: 'NL' }, pe: ['PE'] });
psu('ps5', '2903148', 5, 35, false, 'Fuente 24 VDC 5 A');
psu('ps10', '2903149', 10, 42, false, 'Fuente 24 VDC 10 A');
psu('ps20', '2903151', 20, 68, false, 'Fuente 24 VDC 20 A');
psu('ps20t', '2903155', 20, 68, true, 'Fuente 24 VDC 20 A trifásica');
add({ id: 'psasi', cat: 'Fuentes', kind: 'psu', sym: 'fuente', prefix: 'PS', name: 'Fuente ASi 30 VDC 8 A', desc: 'Fuente ASi 30 VDC', brand: 'Bihl+Wiedemann', code: 'BW4219', w: 70, h: 125, d: 120, amp: 8, top: ['L', 'N', 'PE'], bot: ['+', '-'], emit: { '+': 'ASi+', '-': 'ASi-' }, sup: { L: 'L', N: 'NL' }, pe: ['PE'] });

/* ---------- Relés y contactores ---------- */
add({ id: 'cont9', cat: 'Relés y contactores', kind: 'cont', sym: 'polos', pol: 'na', prefix: 'K', name: 'Contactor 3P 9 A, bobina 24 VDC', desc: 'Contactor tripolar 9 A con auxiliar NC', brand: 'Schneider TeSys D', code: 'LC1D09BD', w: 45, h: 77, d: 95, conf: true, power: true, poles: 3, top: ['A1', '1', '3', '5', '21'], bot: ['A2', '2', '4', '6', '22'], links: [['1', '2'], ['3', '4'], ['5', '6'], ['21', '22']], coil: ['A1', 'A2'], sup: { A1: '+24', A2: '0V' }, nc: ['21'] });
add({ id: 'contS', cat: 'Relés y contactores', kind: 'cont', sym: 'polos', pol: 'na', seg: true, prefix: 'SK', name: 'Contactor de seguridad 3P', desc: 'Contactor de seguridad 9 A, contacto espejo', brand: 'Allen-Bradley', code: '100S-C09DJ14C', w: 45, h: 81, d: 125, power: true, poles: 3, top: ['A1', '1', '3', '5', '21'], bot: ['A2', '2', '4', '6', '22'], links: [['1', '2'], ['3', '4'], ['5', '6'], ['21', '22']], coil: ['A1', 'A2'], sup: { A1: '+24', A2: '0V' }, nc: ['21'] });
add({ id: 'psr', cat: 'Relés y contactores', kind: 'rseg', sym: 'polos', pol: 'na', seg: true, prefix: 'RS', name: 'Relé de seguridad 3NA', desc: 'Relé de seguridad 2 canales, 3 contactos NA 6 A', brand: 'Phoenix Contact', code: 'PSR-MC40-3NO-1DO-24DC-SP', w: 12.5, h: 116.6, d: 114.5, conf: true, dosfilas: true, top: ['A1', 'S12', 'S22', 'S34', '13', '23', '33'], bot: ['A2', 'S11', 'S21', 'M1', '14', '24', '34'], links: [['13', '14'], ['23', '24'], ['33', '34']], coil: ['A1', 'A2'], sup: { A1: '+24', A2: '0V' } });
add({ id: 'xpsuaf', cat: 'Relés y contactores', kind: 'rseg', sym: 'polos', pol: 'na', seg: true, prefix: 'RS', name: 'Relé de seguridad Preventa 22,5 mm', desc: 'Módulo de seguridad universal, 3 contactos NA', brand: 'Schneider Preventa', code: 'XPSUAF13AP', w: 22.6, h: 125, d: 117.2, conf: true, dosfilas: true, top: ['A1', 'S12', 'S22', 'S34', '13', '23', '33'], bot: ['A2', 'S11', 'S21', '14', '24', '34'], links: [['13', '14'], ['23', '24'], ['33', '34']], coil: ['A1', 'A2'], sup: { A1: '+24', A2: '0V' } });
add({ id: 'bwu2539', cat: 'Relés y contactores', kind: 'rseg', sym: 'polos', pol: 'na', seg: true, prefix: 'SR', name: 'Relé de seguridad 2 canales', desc: 'Relé de salida de seguridad 2 canales', brand: 'Bihl+Wiedemann', code: 'BWU2539', w: 22.5, h: 99, d: 114, top: ['1A1', '2A1', '13', '23'], bot: ['1A2', '2A2', '14', '24'], links: [['13', '14'], ['23', '24']], sup: { '1A2': '0V', '2A2': '0V' } });
add({ id: 'rele6', cat: 'Relés y contactores', kind: 'rele', sym: 'polos', pol: 'na', prefix: 'RL', name: 'Relé de interfaz 6 mm', pte: ['A1', 'A2', '11', '14'], puenteM: '2966838', desc: 'Relé 24 VDC, 1 contacto conmutado 6 A', brand: 'Phoenix Contact PLC-RSC-24DC/21', code: '2966171', w: 6.2, h: 80, d: 94, conf: true, dosfilas: true, top: ['A1', '11'], bot: ['A2', '14', '12'], links: [['11', '14']], coil: ['A1', 'A2'], sup: { A1: '+24', A2: '0V' } });
add({ id: 'ssr', cat: 'Relés y contactores', kind: 'rele', sym: 'polos', pol: 'na', prefix: 'RL', name: 'Relé de estado sólido 6 mm', pte: ['A1', 'A2', '13+', '14'], desc: 'Módulo de relé de estado sólido 24 VDC', brand: 'WAGO', code: '857-724', w: 6, h: 96, d: 94, dosfilas: true, top: ['A1', '13+'], bot: ['A2', '14'], links: [['13+', '14']], coil: ['A1', 'A2'], sup: { A1: '+24', A2: '0V' } });

/* ---------- Control y red ---------- */
const box = o => add({ sym: 'caja', kind: 'modulo', cat: 'Control y red', ...o });
box({ id: 'plc', prefix: 'PLC', name: 'PLC S7-1200 CPU 1214C DC/DC/DC', desc: 'PLC compacto 14DI / 10DO, 24 VDC', brand: 'Siemens', code: '6ES7214-1AG40-0XB0', w: 110, h: 100, d: 75, conf: true, plc: true, top: ['L+', 'M', 'PE', ...seq(14, i => `DI${i}`)], bot: ['2L+', '2M', ...seq(10, i => `DO${i}`)], sup: { 'L+': '+24', M: '0V', '2L+': '+24', '2M': '0V' }, pe: ['PE'] });
box({ id: 'io16', prefix: 'IO', name: 'Módulo E/S 16DI / 16DO', desc: 'Módulo de entradas y salidas digitales 24 VDC', w: 104, h: 115, d: 49, plc: true, top: ['24V', '0V', ...seq(16, i => `DO${i + 1}`)], bot: ['24V ', '0V ', ...seq(16, i => `DI${i + 1}`)], bridge: [['24V', '24V '], ['0V', '0V ']], sup: { '24V': '+24', '0V': '0V' } });
box({ id: 'gwasi', prefix: 'GW', name: 'Gateway ASi con monitor', desc: 'Gateway ASi-5/ASi-3 con seguridad', brand: 'Bihl+Wiedemann', code: 'BWU3866', w: 109, h: 120, d: 106, conf: true, top: ['24V', '0V', 'PE', 'LAN'], bot: ['ASi1+', 'ASi1-', 'ASi2+', 'ASi2-', '1.14', '2.14'], sup: { '24V': '+24', '0V': '0V' }, pe: ['PE'] });
box({ id: 'sw8', kind: 'switch', prefix: 'SW', name: 'Switch FL SWITCH 2008, 8 puertos', desc: 'Switch industrial administrable 8xRJ45', brand: 'Phoenix Contact', code: '2702324', w: 45, h: 130, d: 119, conf: true, ports: 8, top: ['24V', '0V', 'PE'], bot: [], sup: { '24V': '+24', '0V': '0V' } });
box({ id: 'sw16', kind: 'switch', prefix: 'SW', name: 'Switch Ethernet 16 puertos', desc: 'FL SWITCH 1016N', brand: 'Phoenix Contact', code: '1085255', w: 40, h: 140.4, d: 92, conf: true, ports: 16, top: ['24V', '0V', 'PE'], bot: [], sup: { '24V': '+24', '0V': '0V' } });

/* ---------- Variadores ---------- */
const vdf = o => add({ cat: 'Variadores', kind: 'vdf', sym: 'caja', mount: 'plate', prefix: 'VDF', top: ['L1', 'L2', 'L3', 'PE'], bot: ['U', 'V', 'W', 'PE ', 'STO', '24V', 'COM', 'DI1', 'DI2'], bridge: [['PE', 'PE ']], sup: { L1: 'L', L2: 'L', L3: 'L' }, pe: ['PE'], load: ['U', 'V', 'W'], ...o });
vdf({ id: 'vdf1', name: 'Variador 0,75 kW 380 V', desc: 'Variador compacto 0,75 kW', brand: 'Schneider ATV320', code: 'ATV320U07N4C', kw: '0,75 kW', w: 105, h: 143, d: 138, conf: true });
vdf({ id: 'vdf2', name: 'Variador 2,2 kW 380 V', desc: 'Variador compacto 2,2 kW', brand: 'Schneider ATV320', code: 'ATV320U22N4C', kw: '2,2 kW', w: 140, h: 184, d: 158, conf: true });
vdf({ id: 'pf525', pf: true, name: 'PowerFlex 525 marco A', desc: 'Variador 25B, montaje en riel o placa', brand: 'Allen-Bradley', code: '25B-D1P4N114', w: 72, h: 152, d: 172 });
vdf({ id: 'pf525b', pf: true, name: 'PowerFlex 525 marco B, 10,5 A', desc: 'Variador 25B trifásico 400 V, montaje en riel o placa', brand: 'Allen-Bradley', code: '25B-D010N104', w: 87, h: 180, d: 172 });

/* ---------- Servicios y puerta ---------- */
add({ id: 'ench', cat: 'Servicios y puerta', kind: 'enchufe', sym: 'enchufe', prefix: 'TC', name: 'Enchufe riel DIN 2P+T 10/16 A', desc: 'Toma 2P+T Magic con adaptador riel DIN', brand: 'BTicino', code: '5180 + E80AM', w: 45, h: 85, d: 60, top: ['L', 'N', 'PE'], bot: [], sup: { L: 'L', N: 'NL' }, pe: ['PE'] });
add({ id: 'enchph', cat: 'Servicios y puerta', kind: 'enchufe', sym: 'enchufe', prefix: 'TC', name: 'Enchufe riel DIN Phoenix EO-L', desc: 'Toma para riel DIN 2P+T 16 A 250 V, tipo L, bornes de tornillo, EO-L/UT/SH', brand: 'Phoenix Contact', code: '0804126', w: 45, h: 75, d: 57.5, conf: true, top: ['L', 'N', 'PE'], bot: [], sup: { L: 'L', N: 'NL' }, pe: ['PE'] });
add({ id: 'vent', cat: 'Servicios y puerta', kind: 'vent', sym: 'motor', mount: 'door', prefix: 'VE', name: 'Ventilador con filtro', desc: 'Ventilador de tablero con rejilla, 230 V', brand: 'Schneider ClimaSys', code: 'NSYCVF85M230DG', w: 150, h: 178, d: 88, conf: true, sale: 16, top: ['L', 'N', 'PE'], bot: [], sup: { L: 'L', N: 'NL' }, pe: ['PE'] });
add({ id: 'pil', cat: 'Servicios y puerta', kind: 'piloto', sym: 'lampara', mount: 'door', prefix: 'H', name: 'Luz piloto LED 22 mm', desc: 'Piloto LED Ø22, 24 V', brand: 'Schneider Harmony XB5', w: 30, h: 42, d: 54, sale: 14, top: ['X1'], bot: ['X2'], opts: { color: ['blanco', 'verde', 'rojo', 'amarillo', 'azul'] }, def: { color: 'verde' } });
add({ id: 'pul', cat: 'Servicios y puerta', kind: 'pulsador', sym: 'polos', pol: 'na', mount: 'door', prefix: 'S', name: 'Pulsador 22 mm 1NA', desc: 'Pulsador Ø22 con contacto NA', brand: 'Schneider Harmony XB5', w: 30, h: 42, d: 57, sale: 15, top: ['13'], bot: ['14'], links: [['13', '14']], opts: { color: ['verde', 'rojo', 'azul', 'blanco'] }, def: { color: 'verde' } });
add({ id: 'pe22', cat: 'Servicios y puerta', kind: 'seta', sym: 'polos', pol: 'na', mount: 'door', seg: true, prefix: 'PE', name: 'Parada de emergencia 2NC', desc: 'Seta Ø40 con 2 contactos NC', brand: 'Schneider Harmony', sale: 30, w: 40, h: 50, d: 60, top: ['11', '21'], bot: ['12', '22'], links: [['11', '12'], ['21', '22']], nc: ['11', '21'] });
add({ id: 'hmi7', cat: 'Servicios y puerta', kind: 'hmi', sym: 'caja', mount: 'door', prefix: 'HMI', name: 'Panel HMI KTP700 Basic 7"', desc: 'Panel de operador 7 pulgadas, 24 VDC', brand: 'Siemens', code: '6AV2123-2GB03-0AX0', w: 214, h: 158, d: 39, top: ['24V', '0V', 'PE', 'LAN'], bot: [], sup: { '24V': '+24', '0V': '0V' }, pe: ['PE'] });

/* ---------- Equipos en terreno ---------- */
const cam = o => add({ cat: 'Equipos en terreno', mount: 'field', kind: 'campo', bot: [], d: 60, h: 60, ...o });
cam({ id: 'motor', sym: 'motor', prefix: 'M', name: 'Motor trifásico', desc: 'Motor trifásico 380 V', w: 80, top: ['U', 'V', 'W', 'PE'], pe: ['PE'] });
cam({ id: 'eq3f', sym: 'caja', prefix: 'EQ', name: 'Equipo trifásico', desc: 'Máquina o controlador alimentado en 380 V', w: 90, top: ['L1', 'L2', 'L3', 'PE'], sup: { L1: 'L', L2: 'L', L3: 'L' }, pe: ['PE'] });
cam({ id: 'eq1f', sym: 'caja', prefix: 'EQ', name: 'Equipo monofásico', desc: 'Equipo 220 V', w: 70, top: ['L', 'N', 'PE'], sup: { L: 'L', N: 'NL' }, pe: ['PE'] });
cam({ id: 'eq24', sym: 'caja', prefix: 'EQ', name: 'Equipo 24 VDC', desc: 'Equipo alimentado en 24 VDC', w: 50, top: ['+', '-'], sup: { '+': '+24', '-': '0V' } });
cam({ id: 'sens', sym: 'caja', prefix: 'SE', name: 'Sensor PNP 3 hilos', desc: 'Sensor M12, 1 marrón, 3 azul, 4 negro', w: 40, h: 40, top: ['1', '3', '4'], sup: { '1': '+24', '3': '0V' } });
cam({ id: 'ev', sym: 'lampara', carga: 'EV', prefix: 'EV', name: 'Electroválvula 24 VDC', desc: 'Bobina 24 VDC', w: 36, h: 40, top: ['1', '2'], sup: { '2': '0V' } });
cam({ id: 'torre', sym: 'caja', prefix: 'TS', name: 'Torreta 3 colores + bocina', desc: 'Torreta de señalización 24 VDC', w: 60, h: 90, top: ['0V', 'VE', 'AM', 'RO', 'BZ'], sup: { '0V': '0V' } });

/* ---------- Estructura ---------- */
add({ id: 'riel', cat: 'Estructura', kind: 'riel', estr: 'rail', name: 'Riel DIN 35x7,5', desc: 'Riel simétrico ranurado', w: 300, h: 35, d: 7.5 });
for (const [id, riel, name, desc, h, d] of [['riel3515', '35x15', 'Riel DIN 35x15', 'Riel simétrico alto, para equipos pesados', 35, 15], ['riel15', '15x5.5', 'Riel DIN 15x5,5', 'Miniatura, para bornes y equipos pequeños', 15, 5.5], ['rielg32', 'G32', 'Riel G32', 'Perfil asimétrico para bornes', 32, 15]]) add({ id, cat: 'Estructura', kind: 'riel', estr: 'rail', riel, name, desc, w: 300, h, d });
for (const [w, h] of [[25, 60], [40, 60], [40, 80], [60, 80], [80, 80]]) add({ id: `can${w}x${h}`, cat: 'Estructura', kind: 'canaleta', estr: 'duct', name: `Canaleta ranurada ${w}x${h}`, desc: `Canaleta PVC gris ${w} mm de ancho, ${h} mm de alto`, w: 300, h: w, d: h, cw: w, ch: h });

equipos(add, { odd, pares, seq }); familias(add, { odd, pares, seq }); proteccion(add, { odd, pares, seq }); phoenix(add, { odd, pares, seq });
otros(add, { odd, pares, seq });
for (const c of L) if (c.kind === 'cm') c.cat = 'Caja moldeada'; else if (c.cat === 'Control y red') { if (c.red || c.kind === 'switch' || ['SW', 'RT'].includes(c.prefix)) c.cat = 'Switches y red'; else if (c.plc || ['PLC', 'BK', 'SPLC'].includes(c.prefix)) c.cat = 'PLC y módulos E/S'; }
export const BASE = L;

/* Tableros comerciales más comunes: ancho x alto x fondo del gabinete */
export const GABS = [[400, 500, 200], [400, 500, 250], [500, 500, 250], [600, 600, 250], [600, 800, 250], [600, 800, 300], [800, 1000, 300], [800, 1200, 300], [1000, 1200, 300], [800, 2000, 400], [1200, 2000, 400]];

/* Conductores: ampacidad IEC 60204-1, cobre PVC a 40 °C, método B1; od = diámetro exterior H07V-K aprox. */
export const MM = [0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120];
export const AMP = { 0.5: 6, 0.75: 8.6, 1: 10.3, 1.5: 13.5, 2.5: 18.3, 4: 24, 6: 31, 10: 44, 16: 59, 25: 77, 35: 96, 50: 117, 70: 149, 95: 180, 120: 208 };
export const FTEMP = { 30: 1.15, 35: 1.08, 40: 1, 45: 0.91, 50: 0.82, 55: 0.71 };
export const OD = { 0.5: 2.1, 0.75: 2.4, 1: 2.6, 1.5: 3, 2.5: 3.6, 4: 4.2, 6: 4.8, 10: 6.2, 16: 7.3, 25: 9, 35: 10.4, 50: 12.4, 70: 14.3, 95: 16.2, 120: 18 };

/* Punteras: código de color DIN 46228-4 y largo de casquillo usual */
export const FER = { 0.5: ['blanco', '#f4f4f2', 8], 0.75: ['gris', '#9aa0a6', 8], 1: ['rojo', '#d2232a', 8], 1.5: ['negro', '#1b1b1d', 8], 2.5: ['azul', '#1f5fd0', 8], 4: ['gris', '#9aa0a6', 10], 6: ['amarillo', '#f2c200', 12], 10: ['rojo', '#d2232a', 12], 16: ['azul', '#1f5fd0', 12], 25: ['amarillo', '#f2c200', 16], 35: ['rojo', '#d2232a', 16], 50: ['azul', '#1f5fd0', 20], 70: ['amarillo', '#f2c200', 20], 95: ['rojo', '#d2232a', 25], 120: ['azul', '#1f5fd0', 27] };
export const TERMINALES = { puntera: 'Puntera simple', doble: 'Puntera doble', ojo: 'Terminal ojo', horquilla: 'Terminal horquilla', nada: 'Sin terminal' };

export const COL = { azul: '#1746c7', negro: '#17181b', rojo: '#c81e25', blanco: '#f3f3ef', 'verde-amarillo': '#3aa33a', café: '#7a4a24', celeste: '#58aee6', amarillo: '#f0c419', naranja: '#ee7a16', gris: '#8d939b', violeta: '#7b46b5' };
export const POTCOL = { L1: 'azul', L2: 'negro', L3: 'rojo', N: 'blanco', PE: 'verde-amarillo', '+24': 'café', '0V': 'celeste', 'ASi+': 'café', 'ASi-': 'celeste', S: 'gris' };
export const POTNOM = { L1: 'Fase R', L2: 'Fase S', L3: 'Fase T', N: 'Neutro', PE: 'Tierra', '+24': '+24 VDC', '0V': '0 VDC', 'ASi+': 'ASi +', 'ASi-': 'ASi -', S: 'Señal' };

/* Código comercial del automático según polos y corriente (serie iC60N curva C) */
export const corriente = (c, o) => c?.prot ? +(+o?.In * (+o?.ir || 1)).toFixed(1) : +o?.In; // la que deja pasar: en un caja moldeada regulable es Ir
export const enPuerta = (c, o) => c?.kind === 'cm' && !c.g && o?.mando === 'en puerta'; // equipo en la placa con la manilla en la puerta
export function codigo(c, o = {}) {
  if (c.por) return c.cods[c.por.map(k => o[k]).join('|')] || ''; // el código depende de varias opciones
  if (c.serie === 'Easy9') return c.kind === 'mcb' ? `EZ9F56${c.poles}${String(o.In).padStart(2, '0')}` : 'EZ9R36225';
  if (c.kA) return c.cods?.[o.In] || ''; // familias de caja moldeada: un código por corriente
  if (c.kind === 'secp' && c.serie) return { Lovato: { 40: 'GA040C + GAX42040C', 63: 'GA063C + GAX42063C' }, Eaton: { 32: 'P1-32/EA/SVB/N', 63: 'P3-63/EA/SVB/N' }, Siemens: { 63: '3LD2504-0TK53' } }[c.serie][o.In] || '';
  if (c.kind === 'mcb' && c.brand === 'Schneider iC60N') return `A9F7${{ B: c.poles === 4 && +o.In >= 6 && +o.In !== 13 ? 6 : 3, C: 9, D: 5 }[o.curva || 'C']}${c.poles}${String(o.In).padStart(2, '0')}`;
  if (enPuerta(c, o)) return `${codigo(c, { In: o.In })} + LV429340T`; // manilla rotativa prolongada roja y amarilla, eje de 185 a 600 mm
  if (c.kind === 'cm') { // NSX...F: TM-D hasta 250 A y Micrologic 2.3 en 400 y 630 A; en 4P con neutro protegido (4d)
    const I = +o.In, q = c.poles === 4; if (c.g) return 'LV' + ({ 400: c.na ? 432756 : 432676, 630: c.na ? 432956 : 432876 }[I] + q);
    if (c.na) return 'LV' + ({ 100: 429629, 160: 430629, 250: 431629 }[I] + (q ? 10 : 0));
    return 'LV' + ({ 100: 429630, 80: 429631, 63: 429632, 50: 429633, 40: 429634, 32: 429635, 25: 429636, 16: 429637, 160: 430630, 125: 430631, 250: 431630, 200: 431631 }[I] + (q ? 20 : 0));
  }
  if (c.id === 'gmot') return { .16: 'GV2ME01', .25: 'GV2ME02', .4: 'GV2ME03', .63: 'GV2ME04', 23: 'GV2ME21', 1: 'GV2ME05', 1.6: 'GV2ME06', 2.5: 'GV2ME07', 4: 'GV2ME08', 6.3: 'GV2ME10', 10: 'GV2ME14', 14: 'GV2ME16', 18: 'GV2ME20', 25: 'GV2ME22', 32: 'GV2ME32' }[o.In] || '';
  if (c.kind === 'secp') { const b = { 40: ['VCF2', 'VZ11'], 63: ['VCF3', 'VZ12'], 80: ['VCF4', 'VZ12'] }[o.In]; return b ? b.slice(0, c.poles - 2).join(' + ') : ''; }
  if (c.kind === 'sec' && c.brand) { const b = { 40: 28900, 63: 28902, 80: 28904 }[o.In]; return b ? String(b + c.poles - 3 + (o.color === 'negro' ? 0 : 16)) : ''; }
  if (c.id === 'pil') return { blanco: 'XB5AVB1', verde: 'XB5AVB3', rojo: 'XB5AVB4', amarillo: 'XB5AVB5', azul: 'XB5AVB6' }[o.color] || '';
  if (c.id === 'pul') return { blanco: 'XB5AA11', verde: 'XB5AA31', azul: 'XB5AA61' }[o.color] || '';
  return c.code || '';
}
export function rating(c, o = {}) {
  const n = v => String(v).replace('.', ',');
  if (c.kind === 'mcb') return `${c.poles}x${o.curva}${n(o.In)}A`;
  if (c.kind === 'rcd') return `${c.poles}x${c.prot && o.curva ? o.curva : ''}${n(o.In)}A ${o.sens}${o.tipo ? ' clase ' + o.tipo : ''}`;
  if (['sec', 'secp', 'cm'].includes(c.kind)) return `${c.poles}x${n(o.In)}A${c.prot && o.ir && +o.ir !== 1 ? ` Ir ${n(corriente(c, o))}A` : ''}`;
  if (o.In) return `${n(o.In)}A`;
  if (c.kind === 'psu') return `${c.emit['+'] === '+24' ? '24V' : '30V'}/${c.amp}A`;
  return '';
}
/* la combinación elegida no tiene código en el catálogo del fabricante */
export const sinCodigo = (c, o) => !!c?.por && !codigo(c, o);

/* ---------- giro de componentes ---------- */
// El giro va en la referencia del equipo ('krc5micro@90', '@0c', '@270c'): así medidas, bornes, choques y planos lo siguen solos.
// g = grados sobre la placa (antihorario); c = de canto, con el costado contra la placa.
export const conGiro = (ref, g = 0, canto = false) => ref.split('@')[0] + (g || canto ? `@${g}${canto ? 'c' : ''}` : '');
export class Catalogo extends Map {
  get(id) {
    const m = /^(.+)@(0|90|180|270)(c?)$/.exec(id || ''); if (!m) return super.get(id);
    const base = super.get(m[1]); if (!base) return;
    this.giros ||= new Map(); let v = this.giros.get(id);
    if (v?.base !== base) {
      const giro = +m[2], canto = !!m[3]; let w = base.w, h = base.h, d = base.d;
      if (canto) [w, d] = [d, w]; if (giro % 180) [w, h] = [h, w];
      this.giros.set(id, v = { ...base, w, h, d, giro, canto, base });
    }
    return v;
  }
  has(id) { return !!this.get(id); }
}
