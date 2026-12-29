// Modelos 3D. Los ítems con malla propia (STEP convertido) la usan; el resto se dibuja con sus medidas reales.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { localTerms, RAILH, nomItem } from './electrico.js';
import { rating, COL } from './catalogo.js';

const MAT = new Map();
export function mat(c, o = {}) { const k = c + JSON.stringify(o); if (!MAT.has(k)) MAT.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: .62, metalness: 0, ...o })); return MAT.get(k); }
const METAL = { metalness: .85, roughness: .35 };

/* junta geometrías por material para que cada componente sea liviano */
class Pieza {
  constructor() { this.m = new Map(); }
  add(g, c, o) { const M = mat(c, o); if (!this.m.has(M)) this.m.set(M, []); g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a); this.m.get(M).push(g); return this; }
  caja(w, h, d, x, y, z, c, r = .8, o) { r = Math.min(r, w / 2.2, h / 2.2, d / 2.2); const g = r > .3 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z + d / 2); return this.add(g, c, o); } // z = cara trasera
  cil(r, l, x, y, z, c, eje = 'z', o, n = 20) { const g = new THREE.CylinderGeometry(r, r, l, n); if (eje === 'z') g.rotateX(Math.PI / 2); if (eje === 'x') g.rotateZ(Math.PI / 2); g.translate(x, y, eje === 'z' ? z + l / 2 : z); return this.add(g, c, o); }
  perfil(pts, w, c, x = 0, o) { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); const b = Math.min(.5, w * .06), g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1 }); g.rotateY(-Math.PI / 2); g.translate(x + w / 2 - b, 0, 0); return this.add(g, c, o); } // perfil (z,y) extruido en x
  grupo() { const G = new THREE.Group(); for (const [M, gs] of this.m) { const me = new THREE.Mesh(mergeGeometries(gs), M); me.castShadow = me.receiveShadow = true; G.add(me); } return G; }
}
/* perfil modular clásico: hombros bajos y nariz al centro */
const modular = (h, d, n = .5) => { const a = h / 2, s = d * .64, k = h * n / 2; return [[0, -a], [s, -a], [s, -k], [d, -k + 2], [d, k - 2], [s, k], [s, a], [0, a], [0, 20], [4, 18], [4, -18], [0, -20]]; };

const GR = '#e3e5e8', OSC = '#2b3038';
const B = {
  modular(p, c, o) {
    const w = c.w - .4, k = c.d; p.perfil(modular(c.h, k), w, GR);
    const n = c.poles || 1, pw = w / n;
    if (c.kind === 'pfus') p.perfil([[k * .5, -20], [k + 2, -16], [k + 6, 12], [k * .7, 21]], w - 4, '#f3f4f5');
    else if (c.kind === 'sec') { p.caja(w * .8, 30, 4, 0, 0, k, '#f2c500', 2); p.cil(9, 6, 0, 0, k + 4, '#c81e25'); p.caja(9, 30, 9, 0, 0, k + 8, '#c81e25', 2); }
    else if (c.kind === 'gmot') { p.cil(9, 7, 0, 3, k, OSC); p.caja(4, 16, 4, 0, 3, k + 7, '#f3f4f5', 1); p.cil(4, 1.5, 0, -14, k, '#1f5fd0'); }
    else { for (let i = 0; i < n; i++) p.caja(pw * .5, 13, 9, -w / 2 + pw * (i + .5), -3, k - 1, OSC, 1.5); }
    this.bocas(p, c);
  },
  bocas(p, c) { for (const t of localTerms(c)) { const r = Math.min(3.2, c.w / 8); p.cil(r, 1.2, t.x, t.y - t.s * 4, c.d * .64 - .4, '#6d747d', 'z', METAL, 12); } },
  spd(p, c) { p.perfil(modular(c.h, c.d, .62), c.w - .4, GR); for (let i = 0; i < 4; i++) p.caja(14, 38, 3, -27 + 18 * i, 0, c.d - 1, '#3aa33a', 1); this.bocas(p, c); },
  borne(p, c, it) {
    const col = c.col === 'pe' ? '#5aa637' : c.col === 'azul' ? '#3f7fd6' : c.kind === 'fusb' ? '#3a3f47' : '#9ba1a8', a = c.h / 2, d = c.d; p.perfil([[0, -a * .55], [d * .45, -a], [d * .86, -a * .8], [d, -a * .35], [d, a * .35], [d * .86, a * .8], [d * .45, a], [0, a * .55]], c.w - .25, col);
    if (c.col === 'pe') p.caja(c.w * .4, c.h * .5, .8, 0, 0, d, '#f2c500', .1);
    for (const s of [-1, 1]) { p.caja(c.w * .55, 4, 1, 0, s * a * .62, d * .9, '#f07d1a', .2); }
    if (c.kind === 'fusb') { p.caja(c.w - .8, c.h * .42, 9, 0, 0, d, '#22262d', .6); p.cil(.9, 1, 0, 7, d + 9, '#ff5140', 'z', { emissive: '#7a1008' }, 8); } else p.caja(c.w * .7, 5, .8, 0, 0, d, '#f7f7f5', .1);
  },
  tope(p, c) { p.perfil([[0, -14], [22, -c.h / 2], [c.d, -12], [c.d, 12], [22, c.h / 2], [0, 14]], c.w - .3, '#b4b9bf'); p.cil(2, 1, 0, 0, c.d, '#6d747d', 'z', METAL, 10); },
  acom(p, c) { const n = c.top.length, w = c.w / n; c.top.forEach((t, i) => { const col = t === 'PE' ? '#5aa637' : t === 'N' ? '#3f7fd6' : '#8d939b', x = -c.w / 2 + w * (i + .5), a = c.h / 2, d = c.d; p.perfil([[0, -a * .6], [d * .5, -a], [d, -a * .6], [d, a * .6], [d * .5, a], [0, a * .6]], w - .4, col, x); for (const s of [-1, 1]) p.cil(2.6, 1, x, s * 15, d - .5, '#6d747d', 'z', METAL, 12); if (t === 'PE') p.caja(w * .3, 24, .6, x, 0, d, '#f2c500', .1); }); },
  ptfix(p, c, it) { const col = { rojo: '#cf2b2f', azul: '#3f7fd6', verde: '#5aa637', gris: '#9ba1a8' }[it?.o?.color] || '#9ba1a8'; p.caja(c.w - .4, c.h, c.d - 6, 0, 0, 6, col, 1.5); p.caja(c.w * .5, 30, 6, 0, 0, 0, '#5d646d', 1); for (const t of localTerms(c)) { p.cil(1.9, .8, t.x, t.y - t.s * 2, c.d - .5, '#20242a', 'z', {}, 10); p.caja(2.6, 5, 1.2, t.x, t.y - t.s * 9, c.d - .2, '#f07d1a', .2); } },
  rep(p, c) { p.caja(c.w - .4, c.h, c.d * .5, 0, 0, 0, GR, 2); const n = 4; for (let i = 0; i < n; i++) p.caja(c.w * .86, 9, 6, 0, 30 - i * 20, c.d * .5, '#c98f45', .6, METAL); for (const t of localTerms(c)) p.cil(1.8, 2, t.x, t.y - t.s * 5, c.d * .62, '#7f868e', 'z', METAL, 10); const g = new THREE.BoxGeometry(c.w - 1, c.h - 6, c.d * .5 - 1); g.translate(0, 0, c.d * .75); p.add(g, '#cfe2f3', { transparent: true, opacity: .22, depthWrite: false }); },
  barra(p, c) { p.caja(c.w, 12, 4, 0, 0, 18, '#c98f45', .6, METAL); for (const s of [-1, 1]) p.caja(12, 16, 18, s * (c.w / 2 - 8), 0, 0, '#5aa637', 1); for (const t of localTerms(c)) p.cil(3, 4, t.x, 0, 22, '#8b929a', 'z', METAL, 6); },
  psu(p, c) {
    const { w, h, d } = c; p.caja(w - .6, h, d - 6, 0, 0, 0, '#b9bfc6', 1, { metalness: .35, roughness: .5 }); p.caja(w - 1.4, h - 2, 6, 0, 0, d - 6, '#31363e', 1.4); p.caja(w - 6, h * .3, .8, 0, 0, d, '#f4f5f6', .3);
    for (const s of [1, -1]) { const L = s > 0 ? c.top : c.bot; p.caja(w - 5, 15, 5, 0, s * (h / 2 - 11), d - 3, '#4c9a44', .8); const m = L.length; L.forEach((_, i) => p.cil(Math.min(2.2, w / m / 3), 1, -w / 2 + w * (i + .5) / m, s * (h / 2 - 11), d + 1.6, '#c9ced4', 'z', METAL, 10)); }
    p.cil(1.5, 1, w / 2 - 6, h * .22, d, '#48e06a', 'z', { emissive: '#1c7a33' }, 10); for (let i = 0; i < Math.floor(d / 10) - 2; i++) p.caja(w - 8, .8, 4, 0, h / 2, 12 + i * 10, '#6f757d', .1);
  },
  cont(p, c) { const seg = c.seg, a = c.h / 2, d = c.d; p.perfil([[0, -a], [d * .6, -a], [d * .6, -a * .5], [d, -a * .5], [d, a * .5], [d * .6, a * .5], [d * .6, a], [0, a]], c.w - .4, seg ? '#c5cad0' : '#3a4047'); p.caja(c.w * .7, c.h * .34, 2, 0, 0, d - .5, seg ? '#c81e25' : '#d9dce0', .8); for (const t of localTerms(c)) p.cil(2.6, 1, t.x, t.y - t.s * 3, d * .6 - .3, '#8b929a', 'z', METAL, 12); },
  rseg(p, c) { const { w, h, d } = c; p.perfil([[0, -h / 2], [d * .75, -h / 2], [d, -h * .3], [d, h * .3], [d * .75, h / 2], [0, h / 2]], w - .4, '#f2c500'); p.caja(w - 1.6, h * .5, 1, 0, 0, d - .3, '#2f353d', .3); for (let i = 0; i < 4; i++) p.cil(Math.min(1.1, w / 9), .8, 0, h * .18 - i * 6, d + .7, i ? '#48e06a' : '#f2c500', 'z', { emissive: i ? '#1c7a33' : '#6b5600' }, 8); for (const s of [-1, 1]) p.caja(w * .7, 9, 2, 0, s * h * .4, d * .86, '#31363e', .4); },
  rele(p, c) { const { w, h, d } = c; p.perfil([[0, -h / 2], [d * .7, -h / 2], [d * .85, -h * .3], [d * .85, h * .3], [d * .7, h / 2], [0, h / 2]], w - .3, '#50565f'); p.caja(w - .8, h * .3, d * .15, 0, -2, d * .85, c.id === 'ssr' ? '#5d8f3c' : '#e8eaec', .4); p.caja(w - .8, 5, 5, 0, h * .24, d * .82, '#f07d1a', .4); },
  modulo(p, c) {
    const { w, h, d } = c, bw = c.id === 'gwasi', col = bw ? '#e8b400' : c.plc ? '#4b535d' : '#d4d8dc'; p.caja(w - .4, h, d - 8, 0, 0, 0, col, 1.5); p.caja(w - 6, h * .52, 8, 0, 0, d - 8, bw ? '#30353c' : c.plc ? '#dfe3e7' : '#aeb4bb', 1.5);
    for (const s of [1, -1]) { const L = s > 0 ? c.top : c.bot; if (!L.length) continue; p.caja(w - 8, 14, 5, 0, s * (h / 2 - 9), d - 9, '#22272e', .8); L.forEach((_, i) => p.cil(Math.min(1.7, w / L.length / 3), .8, -w / 2 + w * (i + .5) / L.length, s * (h / 2 - 9), d - 4.2, '#aab1b9', 'z', METAL, 8)); }
    for (let i = 0; i < Math.min(16, Math.floor(w / 6)); i++) p.caja(2, 2, .6, -w / 2 + 6 + i * 5.4, h * .17, d, i % 3 ? '#2a7d3e' : '#48e06a', .1, i % 3 ? {} : { emissive: '#1c7a33' });
    if (bw) p.caja(w * .5, 16, .8, 0, 2, d, '#9fd6e8', .2, { emissive: '#1b4c5c' });
  },
  switch(p, c) { const { w, h, d } = c; p.caja(w - .4, h, d, 0, 0, 0, '#a9b0b7', 1.4, { metalness: .4, roughness: .5 }); const cols = c.ports > 8 ? 2 : 1, n = c.ports / cols; for (let j = 0; j < cols; j++) for (let i = 0; i < n; i++) { const x = cols > 1 ? (j ? 13 : -13) : 4, y = h / 2 - 22 - i * (h - 34) / n; p.caja(13.5, 9, 1, x, y, d - .4, '#23272d', .3); p.caja(10, 5, .8, x, y, d + .4, '#0b0d10', .1); p.cil(.9, .8, x - 9, y + 2, d, '#48e06a', 'z', { emissive: '#1c7a33' }, 8); } p.caja(w * .55, 8, 5, 0, h / 2 - 7, d - 3, '#4c9a44', .6); },
  vdf(p, c) { const { w, h, d } = c; for (let i = 0; i < Math.floor(w / 7); i++) p.caja(1.6, h * .92, d * .32, -w / 2 + 6 + i * 7, 0, 3, '#878e97', .1, METAL); p.caja(w, h, 3, 0, 0, 0, '#9aa1a9', .5, METAL); p.caja(w - 1, h * .96, d * .66, 0, 0, d * .34, '#3a4049', 3); p.caja(w * .62, h * .34, 2.5, 0, h * .2, d, '#22262d', 1); p.caja(w * .44, h * .11, 1, 0, h * .27, d + 2.4, '#8fc3a4', .3, { emissive: '#17402a' }); p.cil(Math.min(9, w * .1), 5, 0, h * .1, d + 2.4, '#c9ced4'); p.caja(w * .8, h * .26, 1.5, 0, -h * .26, d - .4, '#59616b', 1); for (let i = 0; i < 6; i++) p.caja(w * .6, 1.4, 1, 0, h / 2 - 8 - i * 3, d - .2, '#1d2127', .1); },
  ench(p, c) { const { w, h, d } = c; p.perfil(modular(h, d, .62), w - .4, '#f4f4f2'); p.caja(w - 6, 42, 1.4, 0, 0, d - .5, '#ffffff', 1); for (const s of [-1, 0, 1]) p.cil(2.4, 1, 0, s * 13, d + .6, '#1b1d21', 'z', {}, 14); },
  vent(p, c) { p.caja(c.w, c.h, 8, 0, 0, 0, '#d4d8dc', 2); for (let i = 0; i < 11; i++) p.caja(c.w * .82, 5, 3, 0, c.h * .38 - i * c.h * .076, 7, '#8f969e', .6); p.cil(c.w * .4, 60, 0, 0, -62, '#2c3138'); },
  piloto(p, c, it) { const k = { verde: '#25b14c', rojo: '#d2232a', azul: '#1f5fd0', amarillo: '#f2c200', blanco: '#f3f4f6' }[it?.o?.color] || '#25b14c', pil = c.kind === 'piloto'; p.cil(14.5, 3, 0, 0, 0, '#aab1b9', 'z', METAL, 32); p.cil(11.5, pil ? 8 : 5, 0, 0, 3, k, 'z', pil ? { emissive: k, emissiveIntensity: .35, transparent: true, opacity: .92 } : {}, 32); p.caja(28, 38, 42, 0, 0, -44, '#3a3f47', 1); },
  seta(p, c) { p.cil(30, 1, 0, 0, 0, '#f2c500', 'z', {}, 40); p.cil(12, 12, 0, 0, 1, '#aab1b9', 'z', METAL, 28); p.cil(20, 10, 0, 0, 13, '#d2232a', 'z', {}, 36); p.caja(30, 40, 42, 0, 0, -44, '#3a3f47', 1); },
  hmi(p, c) { p.caja(c.w, c.h, 6, 0, 0, 0, '#30353c', 4); p.caja(c.w - 34, c.h - 30, .8, 0, 3, 6, '#123a5c', .5, { emissive: '#0c3a63' }); for (let i = 0; i < 3; i++) p.caja((c.w - 60) / 3, 24, .5, -(c.w - 50) / 3 + i * (c.w - 50) / 3, 22, 6.8, ['#2f7fd0', '#25b14c', '#e0a100'][i], .2, { emissive: ['#123f6b', '#0f5223', '#604500'][i] }); p.caja(c.w - 24, c.h - 26, 42, 0, 0, -42, '#5b626b', 1); },
  campo(p, c) {
    const { w, h, d } = c; if (c.id === 'motor') { p.cil(24, 62, -2, -8, 26, '#39618f', 'x', {}, 28); for (let i = 0; i < 9; i++) p.cil(26, 1.6, -28 + i * 6.4, -8, 26, '#39618f', 'x', {}, 28); p.cil(5, 24, 38, -8, 26, '#b9bfc6', 'x', METAL); p.caja(34, 16, 24, -4, 22, 14, '#2f5178', 2); p.caja(60, 5, 44, 0, -34, 4, '#2f5178', 1); }
    else if (c.id === 'sens') { p.cil(6, 30, 0, -6, 20, '#c9ced4', 'y', METAL); p.cil(7.5, 6, 0, -6, 20, '#8b929a', 'y', METAL, 6); p.cil(5.4, 5, 0, -22, 20, '#2f7fd0', 'y'); p.cil(5, 10, 0, 13, 20, '#22262d', 'y'); }
    else if (c.id === 'torre') { p.cil(9, 14, 0, -34, 20, '#3a3f47', 'y');[['#25b14c', -18], ['#f2a900', 0], ['#d2232a', 18]].forEach(([k, y]) => p.cil(12, 17, 0, y, 20, k, 'y', { transparent: true, opacity: .85, emissive: k, emissiveIntensity: .25 }, 28)); p.cil(12, 10, 0, 32, 20, '#22262d', 'y'); }
    else if (c.id === 'ev') { p.caja(30, 18, 24, 0, -8, 8, '#c9ced4', 1.5, METAL); p.caja(20, 20, 22, 0, 9, 9, '#22262d', 1.5); }
    else { p.caja(w, h, d, 0, 0, 0, '#d7dbe0', 2); p.caja(w - 8, h - 8, 1, 0, 0, d, '#eef0f3', 1); p.caja(3, 12, 3, w / 2 - 9, 0, d + 1, '#3a3f47', .5); }
  },
  libre(p, c) { p.caja(c.w - .4, c.h, c.d, 0, 0, 0, '#c4cad2', 1.5); p.caja(c.w - 5, c.h * .5, 1, 0, 0, c.d - .3, '#eef0f3', .6); for (const t of localTerms(c)) p.cil(Math.min(2.2, c.w / 8), .8, t.x, t.y, c.d - .4, '#6d747d', 'z', METAL, 10); }
};
const CUAL = { mcb: 'modular', rcd: 'modular', sec: 'modular', gmot: 'modular', pfus: 'modular', fusb: 'borne', enchufe: 'ench', pulsador: 'piloto', rele: 'rele' };

/* ---------- mallas propias ---------- */
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export function mallaGrupo(j, c) { // j = {s,k,g:[{c,p,i}]}
  const G = new THREE.Group(); for (const q of j.g) { const p = b64(q.p, Int16Array), a = new Float32Array(p.length); for (let i = 0; i < p.length; i++) a[i] = p[i] / j.k; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(b64(q.i, Uint32Array), 1)); const f = g.toNonIndexed(); f.computeVertexNormals(); const m = new THREE.Mesh(f, mat(q.c)); m.castShadow = m.receiveShadow = true; G.add(m); }
  if (c.mount === 'door') G.position.z = c.id === 'pe22' ? 30 - j.s[2] : c.d - j.s[2]; else if (c.mount === 'din') G.position.z = -Math.max(0, Math.min(RAILH, j.s[2] - c.d + RAILH)); return G;
}
export function empacar(meshes) { // [{pos:Float32Array, idx, col}] -> formato propio, centrado en x,y y apoyado en z=0
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const m of meshes) for (let i = 0; i < m.pos.length; i++) { const k = i % 3; mn[k] = Math.min(mn[k], m.pos[i]); mx[k] = Math.max(mx[k], m.pos[i]); }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]], s = mx.map((v, i) => +(v - mn[i]).toFixed(1)), k = Math.min(50, 32000 / Math.max(...s, 1)), e = a => { const u = new Uint8Array(a.buffer); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
  return { s, k, g: meshes.map(m => ({ c: m.col, p: e(Int16Array.from(m.pos, (v, i) => Math.round((v - c[i % 3]) * k))), i: e(Uint32Array.from(m.idx)) })) };
}

/* ---------- etiquetas ---------- */
const TX = new Map();
function etiqueta(lineas, w, h) {
  const k = lineas.join('|') + w.toFixed(1) + h; let t = TX.get(k); if (!t) { const esc = 8, cv = document.createElement('canvas'); cv.width = Math.max(8, Math.round(w * esc)); cv.height = Math.max(8, Math.round(h * esc)); const x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#0b1020'; x.textAlign = 'center'; x.textBaseline = 'middle'; const lh = cv.height / lineas.length; lineas.forEach((s, i) => { let f = lh * .82; x.font = `700 ${f}px Arial`; const m = x.measureText(s).width; if (m > cv.width * .92) f *= cv.width * .92 / m; x.font = `700 ${f}px Arial`; x.fillText(s, cv.width / 2, lh * (i + .54)); }); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (TX.size > 400) TX.clear(); TX.set(k, t); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.userData.eti = true; return m;
}

const GEO = new Map();
export function modelo(c, it, mallas) {
  const G = new THREE.Group(), color = it?.o?.color || '', key = c.id + '|' + color + '|' + [c.w, c.h, c.d, c.rev || 0]; let base = GEO.get(key); const ml = mallas.get(c.id);
  if (!base || base.userData.ml !== ml) { if (ml) base = mallaGrupo(ml, c); else { const p = new Pieza(), f = c.propio ? 'libre' : CUAL[c.kind] || c.kind; (B[f] || B.libre).call(B, p, c, it); base = p.grupo(); } base.userData.ml = ml; GEO.set(key, base); }
  G.add(base.clone());
  const t = it ? nomItem(it) : ''; if (t && c.kind !== 'tope') {
    const r = rating(c, it.o || {}), door = c.mount === 'door', ancho = c.mount === 'field' ? Math.max(c.w, 50) : Math.min(c.w - 1, 52), z = c.mount === 'field' ? c.d + 6 : door ? 2 : c.d + (ml ? .6 : ['rseg', 'psu', 'rele', 'modulo', 'switch'].includes(c.kind) ? 1.4 : .9);
    if (c.w >= 14) { const l = etiqueta(r && c.w >= 17 && !door ? [t, r] : [t], door ? Math.max(ancho, 30) : ancho, r && c.w >= 17 && !door ? 16 : c.mount === 'field' ? 15 : 10); l.position.set(0, door ? -c.h / 2 - 8 : c.mount === 'field' ? -c.h / 2 - 14 : ml ? (c.kind === 'cont' ? 4 : 13) : c.kind === 'switch' ? -c.h / 2 + 8 : ['mcb', 'rcd', 'gmot', 'sec'].includes(c.kind) ? 14 : c.kind === 'rep' ? 0 : c.kind === 'vdf' ? -c.h * .26 : c.kind === 'modulo' ? -4 : 0, c.kind === 'vdf' ? z + 1 : z); G.add(l); }
    else { const l = etiqueta([it.pos ? String(it.pos) : t], it.pos ? 4.6 : 26, Math.min(5.6, c.w - .5)); if (!it.pos) l.rotation.z = Math.PI / 2; l.position.set(0, c.kind === 'fusb' ? -6 : 0, c.d + (c.kind === 'fusb' ? 9.2 : 1.2)); G.add(l); }
  }
  G.userData.item = it?.id; return G;
}

/* ---------- estructura ---------- */
export function riel(r) { const p = new Pieza(), L = r.len, c = '#c3c9cf'; p.caja(L, 25, 1, L / 2, 0, 0, c, .1, METAL); for (const s of [-1, 1]) { p.caja(L, 1, RAILH, L / 2, s * 12.5, 0, c, .1, METAL); p.caja(L, 5, 1, L / 2, s * 15, RAILH - 1, c, .1, METAL); } for (let x = 12; x < L - 12; x += 25) p.caja(15, 5.2, .3, x, 0, 1, '#4a515a', .1); const g = p.grupo(); g.position.set(r.x, r.y, 0); g.userData.rail = r.id; return g; }
export function canaleta(d, tapa) {
  const p = new Pieza(), h = d.o === 'h', L = d.len, c = '#aab2bb', w = d.w, a = d.h, b = (l, an, al, x, y, z, k = c, o) => h ? p.caja(l, an, al, x, y, z, k, .1, o) : p.caja(an, l, al, y, x, z, k, .1, o);
  b(L, w, 1.4, L / 2, w / 2, 0); for (const y of [.8, w - .8]) { b(L, 1.6, a * .22, L / 2, y, 0); for (let x = 4; x < L - 3; x += 12.5) b(7.5, 1.6, a * .74, x + 2, y, a * .22); }
  const g = p.grupo(); if (tapa) { const t = new THREE.Mesh(new THREE.BoxGeometry(h ? L : w + 1, h ? w + 1 : L, 2), mat('#bcc4cc', { transparent: true, opacity: tapa === 'solida' ? 1 : .28, depthWrite: tapa === 'solida' })); t.position.set(h ? L / 2 : w / 2, h ? w / 2 : L / 2, a); t.renderOrder = 3; g.add(t); } g.position.set(d.x, d.y, 0); g.userData.duct = d.id; return g;
}
export function gabinete(e) { const p = new Pieza(), { w, h, d } = e, t = 1.8, z0 = -16, c = '#d9dcdf'; p.caja(w, h, 2.5, w / 2, h / 2, -2.6, '#cfd4d9', .1, { metalness: .5, roughness: .55 }); p.caja(w + 60, h + 60, t, w / 2, h / 2, z0, c, .1); for (const s of [0, 1]) { p.caja(t, h + 60, d, s ? w + 30 : -30, h / 2, z0, c, .1); p.caja(w + 60, t, d, w / 2, s ? h + 30 : -30, z0, c, .1); p.caja(12, h + 60, t, s ? w + 24 : -24, h / 2, z0 + d - t, c, .1); p.caja(w + 60, 12, t, w / 2, s ? h + 24 : -24, z0 + d - t, c, .1); } for (const x of [20, w - 20]) for (const y of [20, h - 20]) p.cil(5, 3, x, y, 0, '#7d848c', 'z', METAL, 6); const g = p.grupo(); g.traverse(m => { m.castShadow = false; }); return g; }
export function puerta(e, modo) { const g = new THREE.Group(), m = new THREE.Mesh(new RoundedBoxGeometry(e.w + 60, e.h + 60, 14, 2, 4), mat('#d9dcdf', modo === 'cerrada' ? {} : { transparent: true, opacity: .16, depthWrite: false })); m.position.set(e.w / 2, e.h / 2, 0); m.renderOrder = 4; g.add(m); const p = new Pieza(); p.cil(8, 6, e.w + 12, e.h / 2, 7, '#3a3f47'); p.caja(2, 10, 1, e.w + 12, e.h / 2, 13, '#c9ced4', .1); g.add(p.grupo()); return g; }

/* ---------- conductores ---------- */
const TUB = new Map();
export function conductor(w, ruta, od, col, sel) {
  const v = ruta.pts.map(p => new THREE.Vector3(...p)), g = new THREE.Group(), cu = new THREE.CurvePath();
  for (let i = 0; i < v.length - 1; i++) { let a = v[i], b = v[i + 1]; const L = a.distanceTo(b), ra = i ? Math.min(9, L / 2, v[i - 1].distanceTo(a) / 2) : 0, rb = i < v.length - 2 ? Math.min(9, L / 2, b.distanceTo(v[i + 2]) / 2) : 0, d = b.clone().sub(a).normalize(), a2 = a.clone().addScaledVector(d, ra), b2 = b.clone().addScaledVector(d, -rb); if (a2.distanceTo(b2) > .05) cu.add(new THREE.LineCurve3(a2, b2)); if (i < v.length - 2) { const d2 = v[i + 2].clone().sub(b).normalize(); cu.add(new THREE.QuadraticBezierCurve3(b2, b, b.clone().addScaledVector(d2, rb))); } }
  const R = od / 2 * (sel ? 1.5 : 1), n = Math.min(260, 6 + cu.curves.length * 5), k = COL[col] || '#888', pts = []; // puntos adaptados: cada curva con los suyos, así las esquinas quedan redondas
  cu.curves.forEach((q, i) => { const m = q.isLineCurve3 ? 1 : 4; for (let j = i ? 1 : 0; j <= m; j++) pts.push(q.getPoint(j / m)); });
  const g0 = tubo(pts, R, 7), m = new THREE.Mesh(g0, sel ? mat(k, { emissive: '#1240e0', emissiveIntensity: .9 }) : mat(k, { roughness: .45 })); m.userData.wire = w.id; g.add(m);
  if (col === 'verde-amarillo') { const f = new THREE.Mesh(tubo(pts, R * 1.03, 7, 2), mat('#f2d21f', { roughness: .45 })); f.userData.wire = w.id; g.add(f); }
  return g;
}
function tubo(pts, r, n, tiras) { // tubo liviano con marcos paralelos; con «tiras» solo dibuja algunas caras (franja del verde-amarillo)
  const pos = [], nor = [], idx = [], T = pts.map((p, i) => pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize()); let N = new THREE.Vector3(0, 0, 1); if (Math.abs(N.dot(T[0])) > .9) N.set(1, 0, 0); N.addScaledVector(T[0], -N.dot(T[0])).normalize();
  pts.forEach((p, i) => { N.addScaledVector(T[i], -N.dot(T[i])); if (N.lengthSq() < 1e-6) N.set(T[i].y, T[i].z, T[i].x).cross(T[i]); N.normalize(); const B2 = T[i].clone().cross(N); for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, x = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B2, Math.sin(a)); nor.push(x.x, x.y, x.z); pos.push(p.x + x.x * r, p.y + x.y * r, p.z + x.z * r); } });
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < (tiras || n); j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export function terminal(tipo, col, largo, od, p, q) { // puntera u ojo en el extremo p, mirando desde q
  const g = new THREE.Group(), a = new THREE.Vector3(...p), d = new THREE.Vector3(...q).sub(a).normalize(), z = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion().setFromUnitVectors(z, d), r = od * .5;
  const cy = (r1, r2, L, o, k, m) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, L, 12), mat(k, m)); x.position.copy(a).addScaledVector(d, o + L / 2); x.quaternion.copy(Q); g.add(x); };
  if (tipo === 'ojo' || tipo === 'horquilla') { const t = new THREE.Mesh(new THREE.TorusGeometry(od * .95, od * .32, 6, 18, tipo === 'ojo' ? Math.PI * 2 : Math.PI * 1.4), mat('#c9ced4', METAL)); t.position.copy(a); g.add(t); cy(r * 1.2, r * 1.2, 5, 2, '#c9ced4', METAL); return g; }
  cy(r * .62, r * .62, Math.min(largo, 8), -4, '#d5d9dd', METAL); cy(r * 1.55, r * 1.15, 6, 2.5, col, { roughness: .4 }); if (tipo === 'doble') { cy(r * 1.7, r * 1.7, 3, 6.5, col, { roughness: .4 }); } return g;
}
