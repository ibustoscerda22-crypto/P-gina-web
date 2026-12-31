// Una máquina con varios tableros (Deltapack) lleva un solo plano: aquí se juntan en un proyecto, con etiquetas que no se repiten.
import { rutear, hacerEspacio } from './electrico.js';

const libre = (tag, usados) => { // mismo prefijo y ancho, con el primer número sin usar
  const [, pre, num] = /^(.*?)(\d*)$/.exec(tag); let n = 1, t;
  do t = pre + (num ? '' : '-') + String(n++).padStart(num.length || 2, '0'); while (usados.has(t)); return t;
};

export function unirTableros(partes, nombre) { // partes: los tableros en su orden
  const usados = [], copias = partes.map((p, k) => {
    const c = structuredClone(p), pre = k ? `m${k}_` : '', previos = new Set(usados.map(i => i.tag)), cambio = new Map();
    for (const r of [...c.rails, ...c.ducts]) r.id = pre + r.id;
    for (const i of c.items) if (i.rail) i.rail = pre + i.rail;
    for (const i of c.items) {
      if (!i.tag || !previos.has(i.tag)) continue;
      if (!cambio.has(i.tag)) cambio.set(i.tag, libre(i.tag, new Set([...previos, ...c.items.map(x => x.tag), ...cambio.values()])));
    }
    for (const i of c.items) if (cambio.has(i.tag)) i.tag = cambio.get(i.tag);
    usados.push(...c.items); return c;
  });
  let dx = 0; const items = [], wires = [], rails = [], ducts = [];
  for (const c of copias) {
    const mover = o => ({ ...o, x: o.x + dx });
    items.push(...c.items.map(i => ({ ...mover(i), parte: copias.indexOf(c) }))); rails.push(...c.rails.map(mover)); ducts.push(...c.ducts.map(mover)); wires.push(...c.wires); dx += c.enc.w + 200;
  }
  const base = copias[0];
  return { ...base, name: nombre || base.name, rot: { ...base.rot }, enc: { ...base.enc, w: dx - 200, h: Math.max(...copias.map(c => c.enc.h)), d: Math.max(...copias.map(c => c.enc.d)) }, items, wires, rails, ducts, partes: copias };
}
export function rutearMaquina(M, cat) { // cada tablero se rutea por sus propias canaletas
  const R = { rutas: new Map(), lleno: new Map() };
  for (const p of M.partes) { const r = rutear(p, cat); for (const k of ['rutas', 'lleno']) for (const [a, b] of r[k]) R[k].set(a, b); }
  return R;
}

// tablero de controlador KUKA: acumulador pegado al costado derecho y el KR C5 micro a su izquierda, ambos en la placa
export function montarControlador(P, cat, n) {
  let derecha = P.enc.w - 65, s = 0; const num = String(n).padStart(2, '0'), y = P.enc.h / 2; // 65 = canaleta vertical y holgura
  for (const [ref, pre] of [['kukaups', 'UPS'], ['krc5micro', 'KRC']]) {
    const c = cat.get(ref), x = derecha - c.w / 2;
    hacerEspacio(P, cat, x, y, c, p => `${p}k${++s}`);
    P.items.push({ id: `${P.maq.id}_${pre}${num}`, ref, tag: `${pre}-${num}`, o: {}, x, y }); derecha -= c.w + 30;
  }
  return P;
}

// Controlador OmniCore del CompactPallet, con la puerta abierta a la derecha del gabinete y lo que trae de fábrica, sin cablear.
// Posiciones en mm medidas en las vistas «inside» y «door» del plano 3HAC074000-008. Lo que sobra del riel de la puerta queda libre.
export function montarOmniCore(P, cat) {
  Object.assign(P.enc, { tipo: 'omnicore', abierto: true, w: 1310, h: 720, d: 390 }); let k = 0; const id = () => `${P.maq.id}_${++k}`;
  const puerta = { id: id(), x: 801, y: 545, len: 396 }, fuente = { id: id(), x: 425, y: 600, len: 150 }; P.rails = [puerta, fuente]; P.ducts = [];
  for (const [ref, tag, rail, x] of [['omnix102', 'X102', puerta, 815], ['dsqc1042', 'IOS-01', puerta, 854], ['dsqc1030', 'IO-01', puerta, 889], ['dsqc1102', 'PS-01', fuente, 500]]) if (cat.get(ref)) P.items.push({ id: id(), ref, tag, o: {}, rail: rail.id, x });
  P.items.push({ id: id(), ref: 'omniq0', tag: 'Q0', o: {}, x: 727, y: 648 });
  P.items.push({ id: id(), ref: 'dsqc1095', tag: 'MC-01', o: {}, x: 1006, y: 262 });
  placasLaterales(P);
  return P;
}

// Paredes laterales internas del OmniCore. En la lógica del tablero van «abatidas» a cada lado, fuera de 0..w;
// vista.js las pliega sobre la pared real. u mide el fondo: z = 20 - u a la izquierda y u + 20 - w a la derecha.
export function placasLaterales(P) {
  if (P.enc?.tipo !== 'omnicore' || P.enc.lat === 2) return false;
  const pre = P.maq?.id || 'o', x = [-340, P.enc.w + 115], L = 225;
  if (P.enc.lat) for (const r of P.rails) { const i = r.id.match(/_lat([01])\d$/)?.[1]; if (i === undefined) continue; for (const it of P.items) if (it.rail === r.id) it.x += x[i] - r.x; r.x = x[i]; r.len = L; } // versión de placas aparte
  else x.forEach((u, i) => [590, 420, 250].forEach((y, j) => P.rails.push({ id: `${pre}_lat${i}${j}`, x: u, y, len: L })));
  P.enc.lat = 2; return true;
}
