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

// controlador OmniCore del CompactPallet: fuente interna arriba y las dos tarjetas de I/O abajo de ella, sin cablear
export function montarOmniCore(P, cat) {
  P.enc.tipo = 'omnicore'; let k = 0; const filas = [...P.rails].sort((a, b) => b.y - a.y);
  for (const [fila, lista] of [[0, [['dsqc1102', 'PS-01']]], [1, [['dsqc1030', 'IO-01'], ['dsqc1042', 'IOS-01']]]]) {
    const r = filas[fila]; let x = r.x + 20;
    for (const [ref, tag] of lista) { const c = cat.get(ref); P.items.push({ id: `${P.maq.id}_${++k}`, ref, tag, o: {}, rail: r.id, x: x + c.w / 2 }); x += c.w + 12; }
  }
  return P;
}
