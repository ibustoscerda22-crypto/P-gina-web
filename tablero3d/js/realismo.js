// Detalles que hacen que el tablero se vea como uno armado: placa galvanizada, pernos, bisagras, prensaestopas y mangueras de terreno.
import * as THREE from 'three';
import { mat } from './modelos.js';

const V3 = THREE.Vector3, ACERO = { metalness: .85, roughness: .32 };
function malla(g, m, x, y, z, sombra = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sombra; return o; }
const cil = (r, l, c, x, y, z, eje = 'z', o, n = 20) => { const g = new THREE.CylinderGeometry(r, r, l, n); if (eje === 'z') g.rotateX(Math.PI / 2); if (eje === 'x') g.rotateZ(Math.PI / 2); return malla(g, mat(c, o), x, y, z); };

/* zinc con su «flor»: manchas claras y oscuras, siempre iguales */
let ZINC;
function zinc() {
  if (ZINC) return ZINC;
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = 512; x.fillStyle = '#c9ced2'; x.fillRect(0, 0, 512, 512);
  let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    const cx = az() * 512, cy = az() * 512, r = 6 + az() * 22, v = 188 + Math.round(az() * 34), n = 5 + Math.floor(az() * 3), a0 = az() * 6.28;
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (cx + dx < -30 || cx + dx > 542 || cy + dy < -30 || cy + dy > 542) continue; x.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.28, q = r * (k % 2 ? .62 : 1); x[k ? 'lineTo' : 'moveTo'](cx + dx + Math.cos(a) * q, cy + dy + Math.sin(a) * q); } x.closePath(); x.fillStyle = `rgba(${v},${v + 4},${v + 8},.38)`; x.fill(); }
  }
  ZINC = new THREE.CanvasTexture(cv); ZINC.colorSpace = THREE.SRGBColorSpace; ZINC.wrapS = ZINC.wrapT = THREE.RepeatWrapping; ZINC.anisotropy = 8; return ZINC;
}
const PLACA = new Map();
export function placa(w, h) { // placa de montaje: cara frontal en z = -0,1
  const k = w + 'x' + h; if (!PLACA.has(k)) { const t = zinc().clone(); t.repeat.set(w / 260, h / 260); PLACA.set(k, new THREE.MeshStandardMaterial({ map: t, metalness: .55, roughness: .46 })); }
  const g = new THREE.Group(); g.add(malla(new THREE.BoxGeometry(w, h, 2.5), PLACA.get(k), w / 2, h / 2, -1.35));
  for (const x of [11, w - 11]) for (const y of [11, h - 11]) { g.add(cil(7.5, 1.4, '#aeb4ba', x, y, .6, 'z', ACERO), cil(5, 4, '#8b9299', x, y, 3, 'z', ACERO, 6), cil(2.6, 1.6, '#5d646c', x, y, 5.4, 'z', ACERO)); }
  return g;
}
export function tornillosRiel(r) { // el riel va atornillado a la placa
  const g = new THREE.Group(), n = Math.max(2, Math.round(r.len / 220) + 1);
  for (let i = 0; i < n; i++) { const x = r.x + 16 + (r.len - 32) * i / (n - 1); g.add(cil(4.6, 2, '#9aa1a8', x, r.y, 2.2, 'z', ACERO), malla(new THREE.BoxGeometry(5.6, 1.2, .5), mat('#3d434a'), x, r.y, 3.35, false)); }
  return g;
}
/* gabinete como la serie ST de Quadritalia: bisagras ocultas por dentro, orejas de fijación a muro y pernos de tierra de cobre */
export function herrajes(e) {
  const g = new THREE.Group(), { w, h, d } = e, z = d - 26;
  for (const y of [h * .15, h * .85]) g.add(cil(3.5, 34, '#aeb4ba', -25, y, z, 'y', ACERO), malla(new THREE.BoxGeometry(2, 30, 16), mat('#aeb4ba', ACERO), -28.5, y, z - 8));
  for (const x of [-12, w + 12]) for (const s of [-1, 1]) { const y = s < 0 ? -44 : h + 44, o = malla(new THREE.TorusGeometry(7, 3.2, 8, 24), mat('#b4bac0', ACERO), x, y + s * 6, -17); g.add(malla(new THREE.BoxGeometry(24, 30, 3), mat('#b4bac0', ACERO), x, y - s * 6, -17.5), o, cil(4, 2, '#6f767e', x, y - s * 12, -15.4, 'z', ACERO, 6)); }
  g.add(cil(3.2, 16, '#b87a45', -12, 30, 6, 'z', ACERO), cil(6, 4, '#b87a45', -12, 30, 4, 'z', ACERO, 6));
  return g;
}
const PARED = new Map();
export function sombraPared(e) { // sombra suave que el gabinete colgado deja en la pared
  const clave = e.w + 'x' + e.h; if (PARED.has(clave)) return PARED.get(clave).clone();
  const M = 110, W = e.w + 60 + 2 * M, H = e.h + 60 + 2 * M, cv = document.createElement('canvas'), k = 320 / Math.max(W, H); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const x = cv.getContext('2d'); x.filter = `blur(${Math.round(34 * k)}px)`; x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect((M + 14) * k, (M + 30) * k, (e.w + 60) * k, (e.h + 60) * k);
  const t = new THREE.CanvasTexture(cv), m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.position.set(e.w / 2, e.h / 2, -22); PARED.set(clave, m); return m.clone();
}
export function pasacables(e, prensas) { // placa desmontable de la base, atornillada, con su junta
  const g = new THREE.Group(), xs = prensas.map(p => p.x), a = Math.min(e.w / 2 - 175, ...xs.map(x => x - 30)), b = Math.max(e.w / 2 + 175, ...xs.map(x => x + 30)), x0 = Math.max(-6, a), x1 = Math.min(e.w + 6, b), z = prensas.length ? prensas[0].z : Math.min(60, e.d / 2), an = x1 - x0, cx = (x0 + x1) / 2;
  g.add(malla(new THREE.BoxGeometry(an + 8, 1.6, 98), mat('#25282c', { roughness: .9 }), cx, BASE_Y - 1.4, z), malla(new THREE.BoxGeometry(an, 2, 90), mat('#c3c8c4', { roughness: .5, metalness: .2 }), cx, BASE_Y - 3, z));
  for (const x of [x0 + 7, cx, x1 - 7]) for (const dz of [-37, 37]) g.add(cil(3.4, 2, '#8b9299', x, BASE_Y - 4.6, z + dz, 'y', ACERO, 6));
  return g;
}

/* lo que va a terreno sale del gabinete dentro de una manguera, por un prensaestopa en la base */
export const BASE_Y = -30;
export function salidas(P, cat, rutas) { // devuelve el recorrido visible de cada conductor de terreno y las prensas con su manguera
  const byId = new Map(P.items.map(i => [i.id, i])), grupos = new Map(), ver = new Map();
  for (const w of P.wires) {
    const rt = rutas.get(w.id); if (!rt) continue;
    const A = byId.get(w.a.split('|')[0]), B = byId.get(w.b.split('|')[0]), campo = [A, B].find(i => i && cat.get(i.ref)?.mount === 'field'); if (!campo) continue;
    const alReves = campo === A, pts = alReves ? [...rt.pts].reverse() : rt.pts, k = pts.findIndex(p => p[1] < BASE_Y); if (k < 1) continue;
    if (!grupos.has(campo.id)) grupos.set(campo.id, []); grupos.get(campo.id).push({ w, pts, k, alReves });
  }
  const prensas = [];
  for (const l of grupos.values()) {
    const med = f => l.reduce((s, o) => s + f(o), 0) / l.length, x = med(o => o.pts[o.k][0]), z = med(o => o.pts[o.k][2]), fin = Math.max(...l.map(o => o.pts.at(-1)[1])) + 16;
    const r = Math.min(8, 2.6 + Math.sqrt(l.reduce((s, o) => s + o.w.mm, 0)) * 1.1);
    for (const o of l) { const dentro = o.pts.slice(0, o.k), u = dentro.at(-1), q = [...dentro, [u[0], BASE_Y + 34, u[2]], [x, BASE_Y + 8, z], [x, fin, z], o.pts.at(-1)]; ver.set(o.w.id, { ...rutas.get(o.w.id), pts: o.alReves ? q.reverse() : q }); }
    prensas.push({ x, z, r, fin, id: l[0].w.id });
  }
  return { ver, prensas };
}
export function prensaCable({ x, z, r, fin }) { // prensaestopa de poliamida gris con la manguera negra
  const g = new THREE.Group(), c = '#8d949c', y = BASE_Y - 4;
  g.add(cil(r * 1.75, 4, c, x, y - 2, z, 'y', undefined, 6), cil(r * 1.45, 7, c, x, y - 7.5, z, 'y'), cil(r * 1.65, 6, c, x, y - 14, z, 'y', undefined, 6), cil(r * 1.2, 4, '#3b4046', x, y - 19, z, 'y'));
  g.add(cil(r * 1.6, 3, '#b9bec4', x, BASE_Y + 1.5, z, 'y', ACERO, 6));
  const largo = BASE_Y - 22 - fin; if (largo > 4) g.add(cil(r, largo, '#1d2025', x, fin + largo / 2, z, 'y', { roughness: .5 }));
  return g;
}
