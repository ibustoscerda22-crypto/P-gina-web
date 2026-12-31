// Modelos 3D. Los ítems con malla propia (STEP convertido) la usan; el resto se dibuja con sus medidas reales.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { localTerms, RAILH, RIELES, nomItem } from './electrico.js';
import { enPuerta, rating, COL } from './catalogo.js';
import { Lienzo, F, puertos } from './frentes.js';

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
  ins(p, c, it) { // Compact INS40-80: cotas H, L y P del catálogo LVPED213024
    const k = '#2f343b', o = '#0d0f12', neg = it?.o?.color === 'negro', am = neg ? '#434951' : '#f5c60c', ma = neg ? '#1b1d21' : '#c4161d', os = neg ? '#0b0c0e' : '#6f0a10', ciego = 4 - c.poles;
    p.caja(72.6, 80, 34, -8.6, 0, 0, k, .6);
    for (let i = 0; i < 4; i++) { const x = -36 + 18 * i; for (const s of [-1, 1]) { p.caja(17.3, 18.4, 42.4, x, s * 31.3, .6, k, .7); p.caja(9.4, 5, 11, x, s * 38.2, 21, o, 1.2); if (i < ciego) { p.caja(9, 11, .5, x, s * 30, 42.7, o, .6); continue; }
      p.cil(4.3, .4, x, s * 28.9, 42.8, o, 'z', {}, 24); p.cil(3.5, .7, x, s * 28.9, 42.9, '#c2bfa9', 'z', METAL, 20); p.caja(5, .8, .25, x, s * 28.9, 43.5, '#33362f', .05); p.caja(.8, 5, .25, x, s * 28.9, 43.5, '#33362f', .05); } }
    for (const x of [-27, 9]) for (const s of [-1, 1]) p.caja(3.4, 4.4, .4, x, s * 28.4, 42.9, o, .2);
    p.caja(15.8, 85, 39, 36.4, 0, 4, k, .9); for (const s of [-1, 1]) p.caja(14, 14.5, .5, 36.6, s * 34, 42.8, '#282c32', .5);
    const t = new THREE.TorusGeometry(3.8, 1.3, 8, 22); t.translate(0, 43.4, 5); p.add(t, k);
    p.perfil([[30, -24.4], [46, -24.4], [47, -22.6], [60, -22.6], [61.8, -21], [62.5, -18], [62.5, 18], [61.8, 21], [60, 22.6], [47, 22.6], [46, 24.4], [30, 24.4]], 89.8, am);
    const cono = (a, b, z0, z1) => { const g = new THREE.CylinderGeometry(b, a, z1 - z0, 40); g.rotateX(Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); p.add(g, ma, { roughness: .45 }); }; cono(14.4, 14, 62.5, 67); cono(14, 8.6, 67, 73.5);
    const f = new THREE.Shape(); f.moveTo(-17.3, 2.6); f.bezierCurveTo(-11, 4, -8, 8.6, 0, 8.8); f.bezierCurveTo(7, 8.6, 10, 5.4, 20, 5.2); f.lineTo(38, 3.9); f.lineTo(38, -3.9); f.lineTo(20, -5.2); f.bezierCurveTo(10, -5.4, 7, -8.6, 0, -8.8); f.bezierCurveTo(-8, -8.6, -11, -4.4, -17.3, -2.6);
    const g = new THREE.ExtrudeGeometry(f, { depth: 11.4, bevelThickness: 1.4, bevelSize: 1.2, bevelOffset: -1.2, bevelSegments: 3, curveSegments: 14 }); g.translate(0, 0, 66.2); p.add(g, ma, { roughness: .45 });
    p.caja(3.4, 7, 11, 37.2, 0, 67, '#16181b', .8); p.caja(9, 3.4, .5, 31.6, 0, 78.7, '#16181b', .2); for (let i = 0; i < 5; i++) p.caja(.6, 3.2, .4, 28.6 + i * 1.5, 0, 79, '#3b3f45', .05);
    for (const x of [17.5, 24.5]) p.cil(2.3, .5, x, .2, 78.8, os, 'z', {}, 20); p.caja(5, .9, .3, -13.4, 0, 78.4, '#f4f4f2', .05);
  },
  modular(p, c, o) {
    const w = c.w - .4, k = c.d; { p.perfil(modular(c.h, k), w, GR); const n = c.poles || 1, pw = w / n; if (c.kind === 'pfus') p.perfil([[k * .5, -20], [k + 2, -16], [k + 6, 12], [k * .7, 21]], w - 4, '#f3f4f5'); else for (let i = 0; i < n; i++) p.caja(pw * .5, 13, 9, -w / 2 + pw * (i + .5), -11, k - 1, OSC, 1.5); }
    this.bocas(p, c);
  },
  bocas(p, c) { for (const t of localTerms(c)) { const r = Math.min(3.2, c.w / 8); p.cil(r, 1.2, t.x, t.y - t.s * 4, c.d * .64 - .4, '#6d747d', 'z', METAL, 12); } },
  spd(p, c) { p.perfil(modular(c.h, c.d, .62), c.w - .4, GR); for (let i = 0; i < 4; i++) { p.caja(16.6, 25, 4, -27 + 18 * i, -13.5, c.d - .5, '#f4f5f5', 1); p.caja(7, 4, .6, -27 + 18 * i, -8, c.d + 3.4, '#3fb35a', .2); p.caja(12, 1.2, .8, -27 + 18 * i, -22, c.d + 3.2, '#9aa1a8', .1); } this.bocas(p, c); },
  borne(p, c, it) {
    const fu = c.kind === 'fusb', col = c.col === 'pe' ? '#4f9d3a' : c.col === 'azul' ? '#2f6fc4' : '#8f959b', a = c.h / 2, d = c.d, u = fu ? d * .8 : d, m = [[0, 10], [4, a - 4], [d * .35, a - 2.5], [d * .5, a], [u * .82, a], [u * .97, a - 3], [u * .97, a * .56], [u * .84, a * .52], [u * .84, a * .36], [u * .95, a * .34], [u * .95, a * .28], [u * .84, a * .26], [u * .84, 4], [u, 3.6], [u, 0]];
    p.perfil([...m.slice(0, -1).map(([z, y]) => [z, -y]), ...m.slice(0, -1).reverse()], c.w - .25, col); if (c.col === 'pe') p.caja(c.w * .4, 9, .6, 0, 0, u, '#f2c500', .1);
    for (const s of [-1, 1]) { c.tornillo ? (p.cil(Math.min(4, c.w * .37), 2.4, 0, s * (a * .7), u * .97 - 1, '#d3d6d9', 'z', {}, 18), p.caja(c.w * .56, .9, .3, 0, s * (a * .7), u * .97 + 1.4, '#3a3f45', .05)) : p.caja(c.w * .62, 4.4, 3, 0, s * (a * .66), u * .97 - 1.6, '#f07d1a', .3); p.cil(Math.min(1.9, c.w * .32), .6, 0, s * (a - 5.2), u * .9, '#1b1d21', 'z', {}, 12); }
    if (fu) { p.caja(c.w - .9, c.h * .5, d - u + 6, 0, 0, u * .84, '#23272d', .8); p.caja(c.w - 1.6, 5, 5, 0, -c.h * .2, d - 1, '#23272d', .8); p.cil(1, .8, 0, 11, d - .1, '#ff5140', 'z', { emissive: '#c01c10' }, 10); } else p.caja(c.w * .82, 6.4, .9, 0, 0, u - .2, '#f7f7f5', .1);
  },
  tope(p, c) { p.perfil([[0, -14], [6, -c.h / 2], [22, -c.h / 2], [c.d, -14], [c.d, 14], [22, c.h / 2], [6, c.h / 2], [0, 14]], c.w - .3, '#9aa0a6'); p.cil(2.6, .8, 0, 0, c.d + .2, '#6d747d', 'z', METAL, 14); p.caja(.7, 4, .3, 0, 0, c.d + 1, '#33383f', .05); p.caja(c.w * .7, 6, .7, 0, 9, c.d + .2, '#f7f7f5', .1); },
  acom(p, c) { const n = c.top.length, w = c.w / n; c.top.forEach((t, i) => { const col = t === 'PE' ? '#5aa637' : t === 'N' ? '#3f7fd6' : '#8d939b', x = -c.w / 2 + w * (i + .5), a = c.h / 2, d = c.d; p.perfil([[0, -a * .6], [d * .5, -a], [d, -a * .6], [d, a * .6], [d * .5, a], [0, a * .6]], w - .4, col, x); for (const s of [-1, 1]) p.cil(2.6, 1, x, s * 15, d + .1, '#6d747d', 'z', METAL, 12); if (t === 'PE') p.caja(w * .3, 24, .6, x, 0, d + .3, '#f2c500', .1); }); },
  ptfix(p, c, it) {
    const col = { rojo: '#c9272c', azul: '#2f6fc4', verde: '#4f9d3a', gris: '#a4aaaf', café: '#6b4327', amarillo: '#e8c11c', negro: '#2b2e33', blanco: '#eeeeea', violeta: '#7a4a9c', naranjo: '#e8791e', rosado: '#e08fa8' }[it?.o?.color] || '#a4aaaf', d = c.d; p.caja(c.w - .4, c.h, d - 7, 0, 0, 5, col, 1); p.caja(c.w - 1.6, c.h - 1.6, 2.4, 0, 0, d - 2.5, col, .8); p.caja(c.w * .5, 30, 6, 0, 0, 0, '#5d646d', 1);
    const e = Math.min(1, c.w / 28.6); for (const t of localTerms(c)) { const g = t.id === 'a', k = Math.sign(t.x) * e; p.cil((g ? 2.6 : 1.8) * e, .5, t.x + k * (g ? 1.6 : 3.4), t.y, d - .3, '#17191d', 'z', {}, 14); p.caja((g ? 5.6 : 4.2) * e, g ? 4.6 : 3.2, 2, t.x - k * (g ? 3 : 1.6), t.y, d - .8, '#f07d1a', .4); p.caja((g ? 3 : 2) * e, .5, .3, t.x - k * (g ? 3 : 1.6), t.y, d + 1.2, '#8f4305', .05); }
  },
  rep(p, c) {
    const { w, h, d } = c, z = d * .5; p.caja(w - .4, h, 16, 0, 0, 0, '#d9dbdc', 2); for (const s of [-1, 1]) p.caja(7, h, d - 1, s * (w / 2 - 3.7), 0, 0, '#d9dbdc', 1.5);
    for (let i = 0; i < 4; i++) { p.caja(w - 16, 9, 6, 0, 30 - i * 20, z - 4, '#c98f45', .6, METAL); p.caja(w - 14, 1.4, z + 2, 0, 20 - i * 20, 0, '#e9ebec', .2); } for (const t of localTerms(c)) p.cil(t.id[0] === 'L' || t.id === 'N' ? 3.2 : 2.1, 1.4, t.x, t.y, z + 2, '#9aa1a8', 'z', METAL, 10);
    const g = new THREE.BoxGeometry(w - 14, h - 4, 1.2); g.translate(0, 0, d - .8); p.add(g, '#dcebf7', { transparent: true, opacity: .2, depthWrite: false });
  },
  barra(p, c) { p.caja(c.w, 12, 4, 0, 0, 18, '#c98f45', .6, METAL); for (const s of [-1, 1]) p.caja(12, 16, 18, s * (c.w / 2 - 8), 0, 0, '#5aa637', 1); for (const t of localTerms(c)) p.cil(3, 4, t.x, 0, 22, '#8b929a', 'z', METAL, 6); },
  psu(p, c) {
    const { w, h, d } = c, l = -w / 2;
    if (c.id === 'psasi') { p.caja(w - .6, h, d - 3, 0, 0, 0, '#c2c7cb', 1, { metalness: .4, roughness: .45 }); p.caja(w - 1, h - 2, 3, 0, 0, d - 3, '#1f4470', 1); for (const s of [1, -1]) { const L = s > 0 ? c.top : c.bot, m = L.length; p.caja(w - 8, 13, 6, 0, s * (h / 2 - 9), d - 4, '#23272d', .8); L.forEach((_, i) => p.cil(2.6, .8, l + w * (i + .5) / m, s * (h / 2 - 9), d + 1.7, '#c9ced4', 'z', METAL, 12)); } }
    else {
      p.caja(w - .6, h, d - .6, 0, 0, 0, '#dfe4e2', 1.4); const con = (y0, y1, ps) => { p.caja(12, y0 - y1, 6, l + 16, (y0 + y1) / 2, d - .5, '#1d2024', .6); for (const y of ps) { p.cil(1.5, .3, l + 14.2, y, d + 5.4, '#050607', 'z', {}, 12); p.caja(2.4, 2.4, 1, l + 18.6, y, d + 5, '#e8710f', .3); } };
      con(58.4, 31.4, [55, 49.8, 44.6, 39.4, 34.2]); con(26, 15.6, [23, 18.6]); const n = c.bot.length > 3, q = n ? 6 : 8; con(-28 + q / 2, -28 - q * (c.bot.length - .5), c.bot.map((_, i) => -28 - i * q));
    }
    for (const s of [-1, 1]) for (let i = 0; i < Math.floor(d / 7) - 3; i++) p.caja(w - 9, .7, 3.6, 0, s * h / 2, 12 + i * 7, '#7d8583', .1);
  },
  cont(p, c) {
    const seg = c.seg, a = c.h / 2, d = c.d, k = '#30353b'; p.perfil([[0, -a], [d * .6, -a], [d * .6, -a * .72], [d * .8, -a * .7], [d * .8, -a * .5], [d, -a * .48], [d, a * .48], [d * .8, a * .5], [d * .8, a * .7], [d * .6, a * .72], [d * .6, a], [0, a]], c.w - .4, k);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -c.w * .36 + i * c.w * .24; p.cil(3, .8, x, s * a * .86, d * .6 - .2, '#aab1b9', 'z', METAL, 14); p.caja(4, .8, .3, x, s * a * .86, d * .6 + .6, '#3a3f45', .05); }
  },
  rseg(p, c) {
    const { w, h, d } = c, am = '#f4c800', a = h / 2; p.perfil([[0, -a * .72], [6, -a + 3], [d * .5, -a * .8], [d * .9, -a * .7], [d, -a * .62], [d, a * .62], [d * .9, a * .7], [d * .5, a * .8], [6, a - 3], [0, a * .72]], w - .3, am);
    for (const s of [-1, 1]) { const n = c.top.length; for (let i = 0; i < n; i++) { const z = d * (.35 + .5 * i / Math.max(1, n - 1)), q = d * .5 / Math.max(1, n - 1) * .9; p.caja(w - 1, 15, q, 0, s * (a - 7.6 - (c.dosfilas ? 0 : 0)), z - q / 2, i % 2 ? '#e6e8e8' : '#cfd3d4', .4); p.cil(Math.min(2, w * .18), .3, 0, s * (a - .1), z, '#23272d', 'y', {}, 10); } }
  },
  rele(p, c) {
    const { w, h, d } = c, wg = c.wg || c.id === 'ssr', a = h / 2, col = wg ? '#6c7279' : '#9aa09f'; p.perfil([[0, -a * .5], [5, -a], [d * .72, -a], [d * .86, -a * .62], [d * .86, -a * .36], [d, -a * .34], [d, a * .34], [d * .86, a * .36], [d * .86, a * .62], [d * .72, a], [5, a], [0, a * .5]], w - .3, col);
    for (const s of [-1, 1]) for (const k of [0, 1]) { p.caja(w * .6, 3, 2, 0, s * a * (.72 + .18 * k), d * (.82 - .07 * k), wg ? '#f07d1a' : '#e9ebea', .3); } p.cil(1, .7, 0, a * .3, d - .1, '#48e06a', 'z', { emissive: '#1f9a3f' }, 10);
  },
  modulo(p, c) {
    const { w, h, d } = c, bw = c.id === 'gwasi', s7 = c.id === 'plc', l = -w / 2, L0 = localTerms(c), por = (s, k, f) => { const L = s > 0 ? c.top : c.bot; if (!L.length) return; L.forEach((_, i) => f(l + w * (i + .5) / L.length, w / L.length, i)); };
    if (bw) {
      const pl = '#b9bdbf', AC = { metalness: .55, roughness: .4 }; p.caja(34, h, d - 2, l + 17, 0, 0, pl, .8, AC); p.caja(47, h, d - 1, l + 58.5, 0, 0, pl, 1, AC); p.caja(26, h - 6, d - 10, w / 2 - 13.5, 0, 0, '#23272d', 1); p.caja(25, 66, 8.6, w / 2 - 13, -2, d - 9.6, '#f2c500', .6);
      for (const y of [24, 4]) this.rj(p, l + 14, y, d); for (const [x, y] of [[l + 5, -50], [l + 29, 50]]) p.cil(2.6, 1, x, y, d - 2, '#8b929a', 'z', METAL, 14);
      por(1, 0, (x, a) => { p.caja(Math.min(a - 1, 13), 12, 8, x, h / 2 - 8, d - 5, '#23272d', .6); p.caja(5, 3, 1.2, x, h / 2 - 5, d + 2.6, '#f07d1a', .3); }); por(-1, 0, (x, a, i) => { const k = i < 4 ? '#f2c500' : '#23272d'; p.caja(Math.min(a - 1, 13), 12, 8, x, -h / 2 + 8, d - 5, k, .6); p.caja(5, 3, 1.2, x, -h / 2 + 11, d + 2.6, '#f07d1a', .3); p.cil(1.6, .4, x, -h / 2 + 5, d + 2.8, '#0b0d10', 'z', {}, 12); });
      return;
    }
    p.caja(w - .4, h, d - 4, 0, 0, 0, s7 ? '#5a6873' : '#474f59', 1.5); p.caja(w - 1, s7 ? h - 26 : h * .56, 4.4, 0, 0, d - 4.6, s7 ? '#64727f' : '#4b535d', 1);
    for (const s of [1, -1]) { p.caja(w - 6, 12, 3.4, 0, s * (h / 2 - 7.5), d - 5, '#1f252b', .6); por(s, 0, (x, a) => { const r = Math.min(1.9, a * .32); p.cil(r, .6, x, s * (h / 2 - 9), d - 1.8, '#b4bac1', 'z', METAL, 12); p.caja(r * 1.5, .5, .2, x, s * (h / 2 - 9), d - 1.2, '#363c43', .03); }); }
  },
  rj(p, x, y, z) { p.caja(15.6, 13, 1.4, x, y, z - .6, '#c9cdd1', .5, { metalness: .5, roughness: .4 }); p.caja(12, 9.6, .5, x, y, z + .6, '#0b0d10', .2); p.caja(8.4, 1.4, .3, x, y - 3.4, z + 1, '#c99a3a', .1, METAL); p.caja(2, 1.4, .3, x - 4.6, y + 5.6, z + .6, '#48e06a', .1, { emissive: '#1f9a3f' }); p.caja(2, 1.4, .3, x + 4.6, y + 5.6, z + .6, '#f0a51e', .1); },
  switch(p, c) {
    const { w, h, d } = c, AC = { metalness: .5, roughness: .42 }; p.caja(w - .4, h, d - 1, 0, 0, 0, '#bfc4c8', 1.2, AC); p.caja(w - .4, h, 1.4, 0, 0, d - 1.4, '#c6cacd', .6, AC); const n = c.ports / 2, a = (h - 40) / n; for (const j of [0, 1]) for (let i = 0; i < n; i++) this.rj(p, (j ? 1 : -1) * w * .22, h / 2 - 27 - i * a, d - .2);
    const z = d * .66, W = w * .55; p.caja(W + 4, 9, 14, 0, h / 2 + 4, z - 7, '#3f9d4a', .8); for (const t of localTerms(c)) { p.cil(1.8, .4, t.x, h / 2 + 5, z + 7, '#c9ced4', 'z', METAL, 12); p.caja(3, 3, .3, t.x, h / 2 + 1.6, z + 7, '#123c18', .1); }
  },
  vdf(p, c) {
    const { w, h, d } = c; p.caja(w, h * .98, 4, 0, 0, 0, '#9aa1a9', .5, METAL); if (!c.pf) { p.caja(w - 1, h * .96, d - 4, 0, 0, 3, '#3a4049', 3); return; }
    p.caja(w - 1, h - 2, d * .72, 0, 0, 4, '#24272b', 1.5); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) p.caja(1, h * .5, 3, s * (w / 2 - .4), h * .12, 24 + i * 9, '#0c0d0f', .2);
    p.caja(w - 1, h * .42, d * .3, 0, h * .285, d * .7 - .4, '#1d2024', 3); p.caja(w - 1, h * .57, d * .3 - 2, 0, -h * .21, d * .7, '#ecedec', 3); p.cil(5.6, 9, 18, h / 2 - 18, d - 1, '#2e3339', 'z', {}, 24); p.caja(1, 5, .5, 18, h / 2 - 16, d + 8, '#fff', .1); for (let i = 0; i < 8; i++) p.caja(w * .7, 1, 3, 0, h / 2 - .5, 30 + i * 9, '#0c0d0f', .2);
  },
  ench(p, c) { if (c.id === 'enchph') { const { w, h, d } = c, g = '#a9aeb3'; p.perfil(modular(h, d - 3, .7), w - .4, g); p.caja(w - 1, 50, 4, 0, 0, d - 4, g, 2); p.caja(24, 40, .5, 0, 0, d, '#8f959b', 4); p.caja(22, 38, .6, 0, 0, d + .1, '#9ba1a7', 4); for (const s of [-1, 0, 1]) { p.cil(3.4, .4, 0, s * 9.5, d + .7, '#7c8289', 'z', {}, 20); p.cil(2.4, .5, 0, s * 9.5, d + .8, '#101114', 'z', {}, 18); } this.bocas(p, c); return; } const { w, h, d } = c; p.perfil(modular(h, d, .66), w - .4, '#f1f1ee'); p.caja(w - 5, 46, 1.4, 0, 0, d - .5, '#fdfdfb', 1); for (const s of [-1, 0, 1]) { p.cil(3.2, .3, 0, s * 9.5, d + 1.3, '#d5d6d3', 'z', {}, 18); p.cil(2.3, .3, 0, s * 9.5, d + 1.5, '#101114', 'z', {}, 16); } this.bocas(p, c); },
  vent(p, c) { p.caja(c.w, c.h, 8, 0, 0, 0, '#d4d8dc', 2); for (let i = 0; i < 11; i++) p.caja(c.w * .82, 5, 3, 0, c.h * .38 - i * c.h * .076, 7, '#8f969e', .6); if (!c.pasivo) p.cil(c.w * .4, 60, 0, 0, -62, '#2c3138'); },
  piloto(p, c, it) { const k = { verde: '#25b14c', rojo: '#d2232a', azul: '#1f5fd0', amarillo: '#f2c200', blanco: '#f3f4f6' }[it?.o?.color] || '#25b14c', pil = c.kind === 'piloto'; p.cil(14.5, 3, 0, 0, 0, '#aab1b9', 'z', METAL, 32); p.cil(11.5, pil ? 8 : 5, 0, 0, 3, k, 'z', pil ? { emissive: k, emissiveIntensity: .35, transparent: true, opacity: .92 } : {}, 32); p.caja(28, 38, 42, 0, 0, -44, '#3a3f47', 1); },
  seta(p, c) { p.cil(30, 1, 0, 0, 0, '#f2c500', 'z', {}, 40); p.cil(12, 12, 0, 0, 1, '#aab1b9', 'z', METAL, 28); p.cil(20, 10, 0, 0, 13, '#d2232a', 'z', {}, 36); p.caja(30, 40, 42, 0, 0, -44, '#3a3f47', 1); },
  secp(p, c) { // placa y manilla por delante de la puerta; cuerpo y polo de neutro por detrás
    const x = c.poles === 4 ? -10 : 0, k = '#2b3036'; p.caja(60, 60, 5, x, 0, 0, '#f2c500', 3); p.cil(21, 7, x, 0, 5, '#d2232a', 'z', {}, 40); p.caja(13, 44, 22, x, 0, 12, '#d2232a', 4); p.caja(2, 13, .5, x, 13, 34, '#f7f7f5', .1);
    p.caja(58, 74, 46, x, 0, -52, k, 2); p.caja(46, 46, 6, x, 0, -7, '#8b929a', 1); if (c.poles === 4) p.caja(19, 83, 46, 30, 0, -52, c.serie ? '#4a525b' : '#3f7fd6', 1.5);
    for (const t of localTerms(c)) p.cil(3.4, 1, t.x, t.y, -53, '#c9ced4', 'z', METAL, 14);
  },
  hmi(p, c) { if (c.panel) { p.caja(c.w, c.h, 6, 0, 0, 0, '#23272c', 4); p.caja(c.w - 24, c.h - 26, c.d - 6, 0, 0, -c.d + 6, '#5b626b', 1); return; } p.caja(c.w, c.h, 6, 0, 0, 0, '#2b3036', 4); p.caja(156, 88, .4, 0, 9, 6, '#0d1013', .1); p.caja(c.w - 24, c.h - 26, c.d - 6, 0, 0, -c.d + 6, '#5b626b', 1); },
  campo(p, c) {
    const { w, h, d } = c; if (c.id === 'motor') { p.cil(24, 62, -2, -8, 26, '#39618f', 'x', {}, 28); for (let i = 0; i < 9; i++) p.cil(26, 1.6, -28 + i * 6.4, -8, 26, '#39618f', 'x', {}, 28); p.cil(5, 24, 38, -8, 26, '#b9bfc6', 'x', METAL); p.caja(34, 16, 24, -4, 22, 14, '#2f5178', 2); p.caja(60, 5, 44, 0, -34, 4, '#2f5178', 1); }
    else if (c.id === 'sens') { p.cil(6, 30, 0, -6, 20, '#c9ced4', 'y', METAL); p.cil(7.5, 6, 0, -6, 20, '#8b929a', 'y', METAL, 6); p.cil(5.4, 5, 0, -22, 20, '#2f7fd0', 'y'); p.cil(5, 10, 0, 13, 20, '#22262d', 'y'); }
    else if (c.id === 'torre') { p.cil(9, 14, 0, -34, 20, '#3a3f47', 'y');[['#25b14c', -18], ['#f2a900', 0], ['#d2232a', 18]].forEach(([k, y]) => p.cil(12, 17, 0, y, 20, k, 'y', { transparent: true, opacity: .85, emissive: k, emissiveIntensity: .25 }, 28)); p.cil(12, 10, 0, 32, 20, '#22262d', 'y'); }
    else if (c.id === 'ev') { p.caja(30, 18, 24, 0, -8, 8, '#c9ced4', 1.5, METAL); p.caja(20, 20, 22, 0, 9, 9, '#22262d', 1.5); }
    else { p.caja(w, h, d, 0, 0, 0, '#d7dbe0', 2); p.caja(w - 8, h - 8, 1, 0, 0, d, '#eef0f3', 1); p.caja(3, 12, 3, w / 2 - 9, 0, d + 1, '#3a3f47', .5); }
  },
  cm(p, c) { // caja moldeada sin malla del fabricante
    if (c.kA) { const w = c.w, h = c.h, n = c.poles, a = w / n, b = c.brand.startsWith('Schneider') ? '#3d4149' : c.brand.startsWith('Siemens') ? '#5b656e' : '#6a6f73', x = c.nder || n !== 4 ? 0 : a / 2, z = c.d - (c.g ? 14 : 8); p.caja(w, h * .74, z, 0, 0, 0, b, 1.5); p.caja(w, h, z * .2, 0, 0, 0, b, 1); for (let i = 0; i <= n; i++) p.caja(4, h, z * .85, (i - n / 2) * (w - 4) / n, 0, 0, b, .6); p.caja(w * .84, h * .5, c.g ? 14 : 8, 0, -h * .06, z, b, 2); p.caja(a * .9, h * .2, 1, x, h * .06, c.d, '#1b1d21', 1); p.caja(a * .5, h * .06, 22, x, h * .08, c.d, '#111316', 1.5); for (const t of localTerms(c)) p.caja(a * .4, h * .1, 4, t.x, t.y, t.z - 5, '#c3c7cb', .4, METAL); return; }
    const k = c.g ? 1 : .63, z = c.g ? 110 : 86, dx = (c.poles - 3) * (c.g ? 22.5 : 17.5), s = '#3d4149'; p.caja(c.w, c.h * .74, z, 0, 0, 0, s, 1.5); p.caja(c.w, c.h, z * .2, 0, 0, 0, s, 1); for (let i = 0; i <= c.poles; i++) p.caja(5, c.h, z * .85, (i - c.poles / 2) * (c.w - 5) / c.poles, 0, 0, s, .6);
    p.caja(122 * k, 116 * k, 8 * k, dx + 3 * k, 19 * k, z, s, 2); for (const t of localTerms(c)) p.caja(22 * k, 30 * k, 4, t.x, t.y, t.z - 5, '#c3c7cb', .4, METAL); p.caja(26 * k, 14 * k, 42 * k, dx - 1.5 * k, 2 * k, z + 8 * k, '#1b1d21', 2);
  },
  gen(p, c) { // caja con bornes arriba y abajo, puertos de red y perilla según el equipo
    const { w, h, d } = c, k = c.cuerpo || '#c4cad2'; p.caja(w - .4, h, d - 5, 0, 0, 0, k, 1.4); p.caja(w - .8, Math.max(8, h - (h > 50 ? 30 : 12)), 5, 0, 0, d - 5, k, .8);
    const T = localTerms(c), px = c.brand === 'Phoenix Contact' || c.brand === 'WAGO'; for (const s of [1, -1]) { const L = T.filter(t => t.s === s); if (!L.length) continue; if (!c.dosfilas) p.caja(w - 2, Math.min(13, h * .2), 4, 0, s * (h / 2 - Math.min(7.5, h * .12)), d - 7, px ? '#2f3338' : '#20242a', .6); for (const t of L) { const r = Math.min(2, w / L.length * .32, w * .3); p.cil(r, .7, t.x, c.dosfilas ? s * (h / 2 - 2) : t.y, c.dosfilas ? t.z : d - 3, px ? '#f07d1a' : '#b4bac1', 'z', px ? {} : METAL, 12); } }
    if (c.dosfilas) for (const s of [1, -1]) p.caja(w * .82, 9, d * .5, 0, s * (h / 2 - 4), d * .36, '#dfe2e2', .6);
    if (c.perilla) p.cil(9, 6, 0, -4, d, '#2c3036', 'z', {}, 28);
    for (const [x, y] of puertos(c)) this.rj(p, x, y, d);
  },
  dsqc(p, c) { // base de E/S de ABB: cuerpo, regletas enchufables con un alojamiento por borne, red, LEDs, traba azul y ranuras
    const { w, h, d } = c, k = c.cuerpo; p.caja(w - .3, h, d, 0, 0, 0, k, 1.2);
    for (const [x0, y0, x1, y1] of c.regletas) p.caja(x1 - x0, y0 - y1, 1.2, (x0 + x1) / 2, (y0 + y1) / 2, d - .6, c.enchufe, .3);
    for (const t of localTerms(c)) if (t.z > d) { if (t.id[0] === 'X') continue; p.caja(6, 2.7, .4, t.x, t.y, d + .6, '#0e1114', .1); p.caja(1.5, 1.5, .25, t.x + (t.x < 0 ? -1.2 : 1.2), t.y, d + 1, '#b8bec4', .1, METAL); }
    for (const [x, y] of c.puertos) this.rj(p, x, y, d);
    for (const [x, y] of c.leds) p.caja(1.5, 1.3, .5, x, y, d, '#5b646b', .1);
    p.cil(1.3, .6, c.rotulos.find(r => r[2] === 'RST')[0], -43.8, d, '#3a4046', 'z', {}, 16);
    for (let i = 0; i < 4; i++) p.caja(9 - i, 2.6, 4, -7.5 + i * 5, h / 2 - .4, d * .62, '#2b3035', .2); // X4 arriba
    for (let z = 6; z < d * .5; z += 5) p.caja(w * .8, .5, 1.6, 0, h / 2, z, '#6d6a55', .1);
    p.caja(1.6, 22, 30, -w / 2, -4, d * .3, '#3d55b8', .6);
  },
  q0(p, c) { // seccionador visto desde dentro de la puerta: cuerpo con escalón para los bornes y eje del mando
    const { w, h, d } = c; p.caja(w, h, 30, 0, 0, 0, '#23262b', 2); p.caja(w - 4, h - 34, d - 30, 0, 0, 30, '#2f343a', 2); p.caja(w - 14, 9, .6, 0, 14, d, '#d8b200', .1);
    for (const t of localTerms(c)) { p.caja(16, 14, 7, t.x, t.y, 30, '#1a1d21', .8); p.cil(4.5, 1.6, t.x, t.y, 36.4, '#b9bfc6', 'z', METAL, 16); }
  },
  camara(p, c) { p.caja(c.w, c.h, c.d, 0, 0, 0, '#2a2e33', 2.5); p.cil(c.w * .36, 26, 0, 0, c.d, '#1b1d20', 'z', METAL, 32); p.cil(c.w * .4, 5, 0, 0, c.d + 26, '#3a3f45', 'z', METAL, 32); p.cil(c.w * .28, 1, 0, 0, c.d + 31, '#1d3550', 'z', METAL, 32); },
  barraluz(p, c) { p.caja(c.w, c.h, c.d - 2, 0, 0, 0, '#22262b', 3); p.caja(c.w - 20, c.h - 10, 2.5, 0, 0, c.d - 2, '#f4f1dc', 1); for (const s of [-1, 1]) p.caja(8, c.h + 4, c.d * .6, s * (c.w / 2 - 4), 0, 0, '#9aa1a8', 1, METAL); },
  krc(p, c) { // KR C5 micro según las fotos de KUKA: tapa clara, costados gris hierro, conectores abajo y arriba
    const { w, h, d } = c, T = 18;
    p.caja(w - .6, h - 2, d - T, 0, 0, 0, '#585e66', 1.6); p.caja(w - .4, h, T, 0, 0, d - T, '#e2e4e6', 4);
    for (const s of [-1, 1]) p.caja(w * .9, 1.4, d - T - 40, 0, s * (h / 2 - .6), 20, '#b9bdc2', .3, METAL); // chapas de las caras con conectores
    for (const t of localTerms(c)) { const n = t.id.trim(), col = n.startsWith('XG11') ? '#e8b800' : n.startsWith('XG58') ? '#d2232a' : n.startsWith('XD2:') ? '#e0691b' : n.startsWith('XF21') || n === 'XG19' ? '#c9ced4' : '#1d2025';
      p.caja(Math.min(8, w * .7 / (c.top.length + 1)), 4, 16, t.x, t.y - t.s * 1.5, Math.max(T, t.z - 8), col, .6); }
  },
  akku(p, c) { // perfil según el CAD de KUKA (Akkubox): cuerpo achaflanado y dos pletinas de fijación atrás
    const { w, h, d } = c, a = w / 2, L = h - 32, k = c.cuerpo, f = 17;
    const s = new THREE.Shape([[-a, 5], [a, 5], [a, d - f], [a - f, d], [f - a, d], [-a, d - f]].map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, -L / 2, 0); p.add(g, k);
    for (const e of [-1, 1]) { p.caja(w * .855, 26, 5, 0, e * (h / 2 - 13), 0, '#aeb4ba', .6, METAL); for (const x of [-w * .25, w * .25]) p.cil(3.4, .6, x, e * (h / 2 - 7), 5, '#33373d', 'z', {}, 16); }
    for (const t of localTerms(c)) p.cil(3, 3, t.x, t.y, t.z - 3, '#c9ced4', 'z', METAL, 14);
  },
  prensa(p, c) { // lo de abajo queda fuera del gabinete, la rosca y la contratuerca dentro
    const M = c.rosca, L = c.h - c.lr, N = '#1c1e22', r = c.sw / 2 * 1.13, seis = (rr, l, y, col) => p.cil(rr, l, 0, y, 0, col, 'y', {}, 6);
    seis(r, L * .3, -L * .15, N); p.cil(c.sw * .46, L * .42, 0, -L * .51, 0, N, 'y', {}, 28); seis(r * .9, L * .2, -L * .82, N); p.cil(c.sw * .3, L * .08, 0, -L * .96, 0, '#34373c', 'y', {}, 24);
    p.cil(M / 2, c.lr, 0, c.lr / 2, 0, '#26292e', 'y', {}, 28); seis(r, 5, 5.5, N);
  },
  pinza(p, c) { const { w, h, d } = c, A = '#b8bfc6'; p.caja(w, 9, 6, 0, -h / 2 + 4.5, 0, A, .6, METAL); for (const s of [-1, 1]) p.caja(1.2, h - 6, d * .6, s * (w / 2 - .6), 3, 2, A, .3, METAL); p.caja(w - 1, 3, d * .6, 0, h / 2 - 1.5, 2, A, .5, METAL); p.cil(Math.min(w * .32, 9), w - 2.6, 0, -h * .08, d * .42, '#8f969d', 'x', METAL, 18); p.caja(w * .6, 7, 5, 0, h / 2 - 7, d * .55, '#f07d1a', .8); },
  pletina(p, c) { p.caja(c.w, c.h, 3, 0, 0, c.d - 14, '#d0d4d8', .3, METAL); for (const s of [-1, 1]) p.caja(12, 16, c.d - 14, s * (c.w / 2 - 14), 0, 0, '#5aa637', 1); },
  soporte(p, c) { p.caja(c.w - .4, c.h * .8, c.d * .5, 0, 0, 0, '#6b737c', 1); p.caja(c.w - .4, 16, c.d * .45, 0, 0, c.d * .5, '#6b737c', .8); },
  trenza(p, c) { for (let i = -2; i <= 2; i++) p.caja(c.w - 24, 1.6, 2.4, 0, i * 2.6, 2 + (i & 1), '#c6c9ba', .4, METAL); for (const s of [-1, 1]) { p.caja(18, c.h, 3, s * (c.w / 2 - 9), 0, 1, '#b4b9bf', 1.5, METAL); p.cil(4.5, 2, s * (c.w / 2 - 7), 0, 4, '#777e86', 'z', METAL, 6); } },
  perno(p, c) { p.cil(9, 1.6, 0, 0, 0, '#b4b9bf', 'z', METAL, 24); p.cil(6.8, 6, 0, 0, 1.6, '#c7a24a', 'z', METAL, 6); p.cil(8, 1, 0, 0, 7.6, '#b4b9bf', 'z', METAL, 24); p.cil(4, c.d - 8.6, 0, 0, 8.6, '#c7a24a', 'z', METAL, 20); },
  libre(p, c) { p.caja(c.w - .4, c.h, c.d, 0, 0, 0, '#c4cad2', 1.5); p.caja(c.w - 5, c.h * .5, 1, 0, 0, c.d - .3, '#eef0f3', .6); for (const t of localTerms(c)) p.cil(Math.min(2.2, c.w / 8), .8, t.x, t.y, c.d - .4, '#6d747d', 'z', METAL, 10); }
};
const CUAL = { mcb: 'modular', rcd: 'modular', sec: 'ins', gmot: 'modular', pfus: 'modular', fusb: 'borne', enchufe: 'ench', pulsador: 'piloto', rele: 'rele' };

/* ---------- mallas propias ---------- */
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const KC = { verde: '#1f9d45', rojo: '#d2232a', azul: '#1f5fd0', amarillo: '#f2c200', blanco: '#f3f4f6' };
export function mallaGrupo(j, c, it) { // j = {s,k,g:[{c,p,i}]}
  const G = new THREE.Group(); for (const q of j.g) { const p = b64(q.p, Int16Array), a = new Float32Array(p.length); for (let i = 0; i < p.length; i++) a[i] = p[i] / j.k; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(b64(q.i, Uint32Array), 1)); const f = g.toNonIndexed(); f.computeVertexNormals(); const m = new THREE.Mesh(f, q.c === '@color' ? mat(KC[it?.o?.color] || KC.verde, { roughness: .4 }) : q.c === '@luz' ? mat(KC[it?.o?.color] || KC.verde, { roughness: .25, emissive: KC[it?.o?.color] || KC.verde, emissiveIntensity: .45 }) : mat(q.c)); m.castShadow = m.receiveShadow = true; G.add(m); }
  if (c.mount === 'door') G.position.z = (c.sale ?? c.d) - j.s[2]; else if (c.mount === 'din') G.position.z = -Math.max(0, Math.min(RAILH, j.s[2] - c.d + RAILH)); return G;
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

/* ---------- impresiones del fabricante: [dibujo, ancho, alto, x, y, z fijo] ---------- */
const IMP = {
  cm: c => { if (c.kA) return [['cmX', c.w * .78, c.h * (c.m3d ? .15 : .17), 0, -c.h * (c.m3d ? .228 : .2), 'max']]; const k = c.g ? 1 : .655, dx = (c.poles - 3) * (c.g ? 22.5 : 17.5); return [['cmRot', 28 * k, 82 * k, dx + (c.g ? -44 : -26), c.g ? 34 : 14.5, 'max'], ['cmIO', 12 * k, 72 * k, dx + (c.g ? 23 : 13.5), c.g ? 23 : 12.5, 'max'], ['cmOff', c.g ? 24 : 12.4, c.g ? 9 : 5.4, dx - (c.g ? 1.4 : .8), c.g ? 49 : 32, 'max'], ['cmTrip', 52 * k, 9 * k, dx + (c.g ? 4 : 2.4), c.g ? -33 : -22.5, 'max'], ['cmPan', c.w - (c.g ? 14 : 12), c.g ? 38 : 20, 0, c.g ? -67 : -41.5, 'max']]; },
  mcb: c => [['mcb', c.w - .7, 17.2, 0, 14.6]], rcd: c => [['rcd', c.w - .7, 17.2, 0, 14.6]], gmot: (c, ml) => [['gmot', 42.5, 19.4, 0, -11.2, 'max'], ...(ml ? [['boton', 7, 7, -2.8, 6.2, 'max']] : [])], pfus: () => [['pfus', 16.6, 19, 0, -9, 'max']], sec: () => [['sec', 88, 40, 0, 0, 63]], spd: c => [['spd', c.w - .8, 18, 0, 13, c.d + .7]],
  cont: (c, ml) => c.seg ? [['contS', c.w - 1, c.h * .46, 0, 0]] : [['cont', c.w - 1.2, 28.6, 0, 0]], rseg: c => [c.id === 'xpsuaf' ? ['xpsuaf', c.w - 1, 95, 0, 0] : c.id === 'psr' ? ['psr', c.w - 1.4, 71, 0, 0] : ['bws', c.w - 1.4, 60, 0, 0]], rele: c => [['rele', c.w - .8, c.h * .33, 0, 0]],
  psu: c => c.id === 'psasi' ? [['asi', c.w - 2, 92, 0, 0]] : [['psu', c.w - 1.4, 129, 0, 0, c.d + .05]], modulo: c => c.id === 'plc' ? [['s7', c.w - 1.2, 74, 0, 0]] : c.id === 'gwasi' ? [['gw', c.w, c.h, 0, 0, c.d - .8]] : [['io', c.w - 1.2, c.h * .55, 0, 0]],
  switch: c => [['sw', c.w - .8, c.h - 1, 0, 0, c.d + .1]], vdf: (c, ml) => c.pf ? [['pf', c.w - 2, c.h - 3, 0, 0, c.d]] : !ml ? [['vdf', c.w * .8, c.h * .4, 0, c.h * .2]] : c.id === 'vdf1' ? [['atvd', 34, 12, 16, 58, 'max'], ['atv', 64, 26, 16, -16]] : [['atvd', 34, 12, 31, 72, 'max'], ['atv', 62, 26, 31, -16]], enchufe: c => c.id === 'enchph' ? [['enchph', 42, 49, 0, 0, c.d + .15]] : [['ench', c.w - 5.4, 45, 0, 0, c.d + 1]], ptfix: c => [['ptfix', 4.2, 44, 0, -2, c.d + .1]], rep: c => [['rep', c.w - 4, c.h - 4, 0, 0, c.d + .6]], hmi: c => [[c.panel ? 'panel' : 'ktp', c.w - 5, c.h - 5, 0, 0, 6.5]], secp: c => [['secp', 58, 58, c.poles === 4 ? -10 : 0, 0, 5.1]], seta: () => [['pe', 60, 60, 0, 0, .8]]
};
const RAY = new THREE.Raycaster();
function zFrente(base, w, h, x, y, mx) { base.updateMatrixWorld(true); const z = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { RAY.set(new THREE.Vector3(x + w * (i - 2) * .19, y + h * (j - 2) * .19, 2000), new THREE.Vector3(0, 0, -1)); const q = RAY.intersectObject(base, true)[0]; if (q) z.push(q.point.z); } z.sort((a, b) => a - b); return z.length ? z[mx ? z.length - 1 : Math.floor(z.length * .6)] : 0; }
const PR = new Map();
function impresos(c, it, base, ml) {
  const o = it?.o || c.def || {}, k = [c.id, c.w, c.h, c.d, c.name, c.brand, c.code, o.In, o.curva, o.sens, o.tipo, o.ir, c.kind === 'sec' ? o.color : ''].join('|'); let L = PR.get(k); if (L && L.ml === ml) return L; if (PR.size > 160) { for (const l of PR.values()) for (const m of l) { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); } PR.clear(); }
  const lib = c.propio && !ml, lista = c.id === 'krc5micro' && !ml ? [['krc', c.w - 6, c.h - 8, 0, 0, c.d]] : lib ? [['libre', Math.max(4, c.w - 3), c.h * .5, 0, 0]] : c.gen ? [ml ? ['gen', c.w * .88, c.h * .4, 0, 0, 'max'] : ['gen', c.w - 1.4, Math.max(8, c.h - (c.h > 50 ? 31 : 13)), 0, 0, c.d]] : c.propio || ml?.de ? [] : IMP[c.kind]?.(c, ml) || [];
  L = lista.map(([f, w, h, x, y, z]) => { const q = new Lienzo(w, h); F[f](q, c, o); const m = q.malla(); m.position.set(x, y, (typeof z === 'number' ? z : zFrente(base, w, h, x, y, z)) + .12); return m; }); L.ml = ml; PR.set(k, L); return L;
}
/* dónde va la etiqueta del equipo: [y, alto, z o null para apoyarla en el frente] */
const ETI = { cm: c => c.kA ? [c.h * .29, 7] : c.g ? [88, 9] : [48.5, 7], mcb: [-27.4, 6], rcd: [-27.4, 6], gmot: [-27, 7], pfus: [-24, 5.4], sec: [-34, 5.6, 36.6, 13.4], spd: [-34, 7], cont: c => [-c.h * .31, 7], rseg: c => c.id === 'xpsuaf' ? [15, 6.4] : [c.id === 'psr' ? 31 : 13, 5], psu: c => c.id === 'psasi' ? [-41, 9] : [-15.4, 6.4], modulo: c => c.id === 'plc' ? [18, 8] : c.id === 'gwasi' ? [40, 0] : [-23, 8], switch: c => [-c.h / 2 + 6.5, 7], vdf: c => c.pf ? [-22, 9] : [c.h * .08, 10], enchufe: [-31, 7], rep: [-41, 7] };
const GEO = new Map(), ZE = new Map(), claveGeo = (c, color = '') => c.id + '|' + color + '|' + [c.w, c.h, c.d, c.rev || 0, c.giro || 0, c.canto ? 1 : 0], botar = g => g?.traverse(m => m.geometry?.dispose());
/* arma un modelo solo para la foto del catálogo y después libera lo que no estaba ya en uso */
export function efimero(c, mallas, usar) {
  const key = claveGeo(c), a = GEO.get(key), pr = new Map(PR);
  try { return usar(modelo(c, null, mallas)); } finally {
    const b = GEO.get(key); if (b !== a) { botar(b); if (a) GEO.set(key, a); else GEO.delete(key); ZE.delete(key); }
    for (const [k, L] of [...PR]) if (pr.get(k) !== L) { for (const m of L) { m.material.map?.dispose(); m.material.dispose(); m.geometry.dispose(); } if (pr.has(k)) PR.set(k, pr.get(k)); else PR.delete(k); }
  }
}
export function modelo(c, it, mallas) {
  if (c.base) { // girado: se arma derecho y se rota entero, con sus bornes y rótulos
    const dentro = modelo(c.base, it, mallas), medio = new THREE.Group(), G = new THREE.Group();
    if (c.canto) { dentro.rotation.y = Math.PI / 2; dentro.position.set(-c.base.d / 2, 0, c.base.w / 2); }
    medio.add(dentro); medio.rotation.z = c.giro * Math.PI / 180; G.add(medio); G.userData.item = it?.id; return G;
  }
  const G = new THREE.Group(), color = it?.o?.color || '', key = claveGeo(c, color); let base = GEO.get(key); const ml = mallas.get(c.id);
  if (!base || base.userData.ml !== ml) { if (ml) base = mallaGrupo(ml, c, it); else { const p = new Pieza(), f = c.forma ? c.forma : c.propio ? 'libre' : c.id === 'kukaups' ? 'akku' : c.id === 'krc5micro' ? 'krc' : c.gen ? 'gen' : CUAL[c.kind] || c.kind; (B[f] || B.libre).call(B, p, c, it); base = p.grupo(); } base.userData.ml = ml; GEO.set(key, base); ZE.delete(key); }
  G.add(base.clone()); for (const m of c.rotulos && !ml ? [serigrafia(c)] : impresos(c, it, base, ml)) G.add(m.clone());
  if (c.cara && !ml) { const q = lamina(c.cara, c.w - .6, c.h - .6); q.position.z = c.d + .7; G.add(q); }
  if (enPuerta(c, it?.o)) { const p = new Pieza(), x = (c.poles - 3) * 17.5; p.caja(86, 66, 34, x, 1, c.d - 32, '#23272d', 3); p.cil(14, 8, x, 1, c.d + 2, '#8b929a', 'z', METAL, 28); G.add(p.grupo()); }
  const t = it ? nomItem(it) : ''; if (t && c.kind !== 'tope') {
    const campo = c.mount === 'field', door = c.mount === 'door';
    if (campo || door) { const l = etiqueta([t], campo ? Math.max(c.w, 50) : 30, campo ? 15 : 10); l.position.set(0, -c.h / 2 - (campo ? 14 : c.kind === 'seta' ? 14 : 8), campo ? c.d + 6 : 1.2); G.add(l); }
    else if (['prensa', 'perno', 'pinza', 'soporte', 'trenza'].includes(c.kind)) { } // piezas sin etiqueta
    else if (it.pos || c.kind === 'fusb') { const l = etiqueta([it.pos ? String(it.pos) : t], it.pos ? 4.6 : 15, Math.min(5.6, c.w - 1)); if (!it.pos) l.rotation.z = Math.PI / 2; l.position.set(0, 0, c.d + (c.kind === 'fusb' ? .4 : .9)); G.add(l); }
    else if (c.kind === 'ptfix') { const e = Math.min(1, c.w / 28.6), l = etiqueta([t], 14 * e, 5 * e); l.position.set(6.4 * e, 23.6, c.d + .5); G.add(l); }
    else if (c.w < 14) { const l = etiqueta([t], c.kind === 'rele' ? 15 : 17, Math.min(5, c.w - 1)); l.rotation.z = Math.PI / 2; const y = c.kind === 'rele' ? -c.h * .25 : -29; if (!ZE.has(key)) ZE.set(key, zFrente(base, 2, 8, 0, y)); l.position.set(0, y, ZE.get(key) + 2.4); G.add(l); }
    else { const e = c.etiY ? [c.etiY, 3.6] : c.gen ? [-c.h / 2 + 14, Math.min(6, c.h * .1)] : c.propio || ml?.de ? [c.h * .32, 7] : (typeof ETI[c.kind] === 'function' ? ETI[c.kind](c) : ETI[c.kind]) || [0, 8], gw = c.id === 'gwasi', psu = c.kind === 'psu' && c.id !== 'psasi', h = gw ? 6 : e[1], w = e[3] || (gw ? 30 : psu ? Math.min(24, c.w - 12) : Math.min(c.w - 2, h * 4.4)), x = e[2] ?? (gw ? -37 : psu ? 3.4 : 0); if (!ZE.has(key)) ZE.set(key, zFrente(base, w * .8, h, x, e[0])); const l = etiqueta([t], w, h); l.position.set(x, e[0], Math.max(ZE.get(key), gw || c.pf ? c.d - .2 : 0) + .45); G.add(l); }
  }
  G.userData.item = it?.id; return G;
}

/* manilla en la puerta de un equipo que va en la placa: el origen es el centro del equipo en la cara de la puerta */
export function manilla(c, it, eje) {
  const p = new Pieza(), x = (c.poles - 3) * 17.5, y = 1; p.caja(75, 75, 6, x, y, 0, '#f2c500', 3); p.cil(27, 8, x, y, 6, '#d2232a', 'z', {}, 40); p.caja(16, 62, 24, x, y, 14, '#d2232a', 5); p.caja(2.4, 16, .5, x, y + 20, 38, '#f7f7f5', .1);
  if (eje > 0) p.caja(8, 8, eje, x, y, -eje, '#aab1b9', .5, METAL); const G = p.grupo(), l = etiqueta([nomItem(it)], 30, 10); l.position.set(x, y - 47, 1.2); G.add(l); G.userData.item = it.id; return G;
}
/* textos impresos en la cara del equipo */
const SERI = new Map();
function serigrafia(c) {
  let m = SERI.get(c.id); if (m) return m;
  const K = 14, cv = document.createElement('canvas'); cv.width = c.w * K; cv.height = c.h * K; const g = cv.getContext('2d'); g.fillStyle = '#14181c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, y, t, a = 2.4] of c.rotulos) { g.font = `600 ${a * K}px sans-serif`; g.fillText(t, (x + c.w / 2) * K, (c.h / 2 - y) * K); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  m = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })); m.position.z = c.d + .25; m.userData.eti = true; SERI.set(c.id, m); return m;
}
/* dibujo del fabricante pegado como cara; si la imagen no está (no va al repositorio) queda transparente */
const CARAS = new Map();
function lamina(url, w, h) {
  let m = CARAS.get(url); if (!m) { m = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, depthWrite: false }); CARAS.set(url, m); if (typeof document !== 'undefined') new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.opacity = 1; m.transparent = false; m.depthWrite = true; m.needsUpdate = true; window.dispatchEvent(new Event('textura')); }); }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
/* el OmniCore abierto: cuerpo oficial, puerta oficial girada 180° sobre su bisagra y las dos vistas del plano */
/* La puerta del OmniCore abierta queda en el plano del frente del gabinete (z + DZ). Lo que va de ella al interior (x < 625)
   baja por delante de los accionamientos, avanza bajo el riel más bajo de la pared derecha y rodea su borde por la bisagra. */
export const DZ = 390, PUERTA_X = 625;
export function porBisagra(pts) { const r = [];
  pts.forEach((b, i) => { const a = pts[i - 1]; if (a && (a[0] < PUERTA_X) !== (b[0] < PUERTA_X)) { const [c, p] = a[0] < PUERTA_X ? [a, b] : [b, a], y = 125 + Math.max(0, Math.min(760, (c[1] + p[1]) / 2)) * .075, x = 590 + (c[1] % 20) * .5,
    paso = [[x, y, 128], [x + 4, y, 372], [610, y, DZ + 8], [648, y, DZ + 10]]; r.push(...(a === c ? paso : paso.reverse())); } r.push(b); });
  return r;
}
function omniAbierto() {
  const G = omni('cuerpo'), p = omni('puerta'), H = 643.6; p.rotation.y = Math.PI; p.position.set(2 * H, 0, 374.5 + DZ); G.add(p); // abierta 180°, a ras del borde delantero
  const a = lamina('img/omni-interior.png', 653, 882); a.position.set(-23 + 653 / 2, 762 - 882 / 2, -3); const b = lamina('img/omni-puerta.png', 659, 800); b.position.set(H + 659 / 2, 735 - 400, -3 + DZ); const f = lamina('img/omni-fip.png', 653, 178); f.position.set(-23 + 653 / 2, -12, 250); f.rotation.x = Math.atan2(143, 100); G.add(a, b, f);
  unidades(G); alimentacion(G, f); return G;
}
/* unidades de accionamiento y potencia con fondo: caja gris y, al frente, su parte del dibujo del interior (medidas en px de la vista) */
function unidades(G) {
  const p = new Pieza();
  for (const [x0, x1, y0, y1, z] of [[19, 145, 520, 674, 100], [147, 287, 520, 674, 100], [291, 418, 520, 674, 100], [12, 289, 76, 508, 118], [291, 554, 76, 508, 118]]) {
    const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2, y = (y0 + y1) / 2; p.caja(w, h, z, x, y, -2, '#a9aeb3', 1.5, { metalness: .45, roughness: .5 });
    const q = lamina('img/omni-interior.png', w, h), uv = q.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + 23 + uv.getX(i) * w) / 653, 1 - (762 - y0 - uv.getY(i) * h) / 882); q.position.set(x, y, z - 1.7); G.add(q);
  }
  G.add(p.grupo());
}
/* cable de fábrica por una lista de puntos; PE en verde y amarillo */
const RAYAS = typeof document !== 'undefined' && (() => { const t = new THREE.DataTexture(new Uint8Array([46, 150, 70, 255, 240, 205, 20, 255]), 2, 1); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; })();
function cable(pts, radio, color, directo) {
  pts = pts.map(([x, y, z]) => [x, y, x >= PUERTA_X ? z + DZ : z]); if (!directo) pts = porBisagra(pts);
  const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), false, 'centripetal'), g = new THREE.TubeGeometry(c, pts.length * 14, radio, 10);
  let m; if (color === 'pe') { const t = RAYAS.clone(); t.repeat.x = c.getLength() / 16; t.needsUpdate = true; m = new THREE.MeshStandardMaterial({ map: t, roughness: .55 }); } else m = new THREE.MeshStandardMaterial({ color, roughness: .5 });
  return new THREE.Mesh(g, m);
}
/* lo que trae cableado el controlador (plano 3HAC074000-008, hojas 11-13 y 63): X0 → Q0 → A1.X1, tierra, A1.X15 → DSQC1102 → X102.
   Los conectores Q0, DSQC1102 y X102 son equipos del tablero; los recorridos son de referencia. */
function alimentacion(G, fip) {
  const C = new THREE.Group(); C.name = 'arnes'; G.add(C);
  const p = new Pieza(), NG = '#17191c', AZ = '#1d55b8';
  p.caja(26, 56, 17, 523, 127, 116, '#2f7d4f', 1.5); for (const y of [142, 132, 122, 112]) p.cil(3.4, 2, 523, y, 133, '#c9ced3', 'z', METAL, 14); // A1.X1
  p.caja(34, 18, 14, 425, 477, 116, '#2f7d4f', 1.2); // A1.X15
  p.cil(6, 6, 600, 60, -2, '#c9a44a', 'z', METAL, 6); G.add(p.grupo()); // perno de tierra +D2-PE
  for (const [i, x] of [-22, 0, 22].entries()) {
    const n = i * 9;
    C.add(cable([[560 + n, 8, 215], [584 + n, 60, 90], [590 + n, 250, 30], [592 + n, 600, 24 + n], [616 + n, 690, 40], [662, 718 - n, 52], [727 + x, 712 - n, 46], [727 + x, 685, 37]], 3.6, NG)); // X0 → Q0 1-3-5
    C.add(cable([[727 + x, 611, 37], [727 + x, 588 - n, 50], [690, 566 - n, 56], [640, 556 - n, 70], [592 - n, 520, 90], [575 - n, 300, 120], [568 - n, 122 - n, 138], [524, 132 - i * 10, 135]], 3.6, NG)); // Q0 2-4-6 → A1.X1:2-4
  }
  C.add(cable([[588, 8, 210], [612, 45, 60], [600, 60, 4]], 3.8, 'pe'), cable([[600, 60, 4], [590, 110, 60], [560, 150, 134], [524, 142, 135]], 3.8, 'pe'));
  C.add(cable([[417, 477, 130], [400, 500, 140], [430, 545, 120], [462, 640, 90], [478, 668, 40], [482, 655, 14]], 1.7, NG), cable([[434, 477, 130], [446, 505, 136], [480, 545, 110], [510, 640, 90], [505, 668, 40], [500, 655, 14]], 1.7, NG)); // A1.X15 → fuente L, N
  for (const [n, dx] of [[0, 0], [7, 8]]) C.add(cable([[490 + dx * 2, 545, 14], [500 + dx, 525 - n, 70], [590, 520 - n, 60], [640, 535 - n, 56], [700, 530 - n, 50], [780, 500 - n, 40], [810 + dx, 500, 30], [811 + dx, 520, 24]], 2.3, AZ)); // fuente +, - → X102
  // X0: caperuza del conector de red, prensaestopa y la acometida del cliente
  const h = new Pieza(), X = 568 - 303.5; h.caja(54, 96, 10, X, 0, .5, '#8d949b', 3, METAL); h.caja(46, 86, 40, X, 0, 10, '#6f767d', 6, METAL); for (const y of [-30, 30]) h.caja(58, 7, 8, X, y, 14, '#c3c8cd', 2, METAL); h.cil(13, 14, X, -18, 50, '#2b2f34', 'z', {}, 24);
  const H = h.grupo(); H.position.copy(fip.position); H.rotation.copy(fip.rotation); G.add(H);
  const m = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(fip.rotation).add(fip.position).toArray(), s = m(X, -18, 62);
  C.add(cable([s, m(X, -30, 96), [s[0] + 8, s[1] - 90, s[2] + 40], [s[0] + 12, -260, s[2] + 10], [s[0] + 12, -360, s[2] - 40]], 10, NG));
  arnes(C, m);
}
/* resto del cableado de base del V250XT (hojas 28, 32, 38, 39, 41, 43, 55, 57, 59, 60 y 109 del plano). Coordenadas en mm sobre las vistas; el recorrido es de referencia */
function arnes(C, fip) {
  const NG = '#1b1d20', AZ = '#1d55b8', VD = '#2e9b4f', GR = '#5d646c', MALLA = '#a9a48f';
  const w = (r, col, ...pts) => C.add(cable(pts, r, col));
  const haz = (n, paso, r, col, pts) => { for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * paso; w(r, col, ...pts.map(([x, y, z], k) => k && k < pts.length - 1 ? [x + d * .3, y + d, z] : [x + d, y, z])); } };
  const atras = X => fip(X - 303.5, 25, -12); // conectores del panel inferior, por detrás
  // unidad de potencia (A1) ↔ accionamiento principal (T4)
  haz(2, 8, 3.6, NG, [[318, 487, 120], [315, 512, 148], [268, 500, 148], [262, 454, 120]]);                       // bus DC, X4 → X5
  haz(2, 4, 1.6, AZ, [[528, 361, 120], [510, 420, 146], [420, 515, 150], [300, 515, 146], [255, 470, 120]]);      // 24 V drive, X5 → X1
  w(4.5, NG, [487, 477, 120], [470, 440, 150], [350, 250, 152], [285, 150, 145], [262, 130, 118]);                 // frenos, X11 → X13
  w(2.8, VD, [75, 475, 118], [80, 512, 142], [300, 528, 142], [505, 430, 142], [528, 402, 120]);                   // realimentación, X17 → X2
  w(2.8, VD, [530, 302, 120], [500, 300, 150], [300, 420, 160], [120, 505, 150], [108, 475, 118]);                 // EtherCAT, X12 → T4.X3
  haz(2, 9, 2.6, NG, [[388, 487, 120], [388, 515, 135], [400, 560, 90], [405, 600, 0]]);                           // resistencia de frenado, X10
  // motores: seis salidas del accionamiento al conector X1 del panel, control (X15) y medida SMB
  for (const [i, y] of [389, 281, 164].entries()) {
    w(4, NG, [28, y, 118], [6 - i * 3, y - 20, 140], [2 + i * 8, 80, 150], atras(8 + i * 8));
    w(4, NG, [262, y, 118], [275 + i * 6, y - 25, 140], [250 - i * 40, 62 - i * 6, 160], [70 + i * 4, 40, 170], atras(32 + i * 7));
  }
  w(3, GR, [262, 92, 118], [200, 50, 150], [60, 40, 185], atras(45));
  w(3, VD, [145, 476, 118], [150, 505, 130], [135, 300, 134], [148, 100, 150], atras(152));
  // puerta ↔ gabinete: mazo que cruza por la bisagra hacia el computador principal
  const mazo = (de, a, k, r, col) => w(r, col, de, [de[0], 362 + k * 3.4, 62], [800, 366 + k * 3.4, 34], [700, 352 + k * 3.4, 40], [650, 335 + k * 3.4, 88], [608, 340 + k * 3.4, 60], [586 - k * 2, a[1], 130], a);
  for (let i = 0; i < 5; i++) mazo([928 + i * 4, 338, 72], [512, 488 - i * 5, 124], i, 1.6, AZ);                 // 24 V trunk, A1.X6 → A2.K1.X1
  mazo([950, 338, 72], [512, 462, 124], 5, 1.8, 'pe');
  mazo([958, 338, 72], [528, 344, 122], 6, 1.6, AZ); mazo([964, 338, 72], [528, 421, 122], 7, 1.4, NG);          // 24 V drive y AC_OK
  mazo([1065, 338, 72], [530, 274, 122], 8, 2.8, VD);                                                             // EtherCAT K3.X9 → A1.X3
  for (const [x, X, k] of [[1000, 300, 9], [976, 500, 10]]) w(2.4, AZ, [x, 338, 66], [x, 374, 50], [800, 384, 30], [690, 420, 36], [648, 520 + k * 3, 80], [610, 700, 50], [X, 742, -4]); // ventiladores traseros G1 y G2
  w(1.4, NG, [1005, 338, 58], [1000, 378, 40], [800, 390, 24], [690, 440, 30], [646, 560, 72], [605, 720, 40], [580, 735, -4]); // sonda de temperatura B4
  w(2.2, AZ, [992, 338, 62], [988, 400, 40], [900, 470, 22], [905, 660, 30], [938, 672, 60]);                    // ventilador de puerta G5
  // computador ↔ mando, lámpara, puertos y consola del frente de la puerta
  w(3, GR, [1020, 338, 60], [1010, 390, 24], [900, 450, 14], [780, 510, 18], [732, 526, 22]);                    // pantalla HMIP P1
  for (const k of [2, 3]) w(.8, AZ, [1071.6 + (k - 2) * 2.4, 272.6, 91], [1094 + k * 2, 280, 108], [1108, 345, 40 - k * 3], [950, 430 + k * 4, 10], [800, 575 + k * 3, 16], [736, 580 + k * 3, 20]); // lámpara motores ON, X15:3 y X15:4
  w(2.6, VD, [1035, 338, 80], [1030, 372, 96], [860, 402, 24], [760, 455, 20], [728, 456, 26]);                  // puerto local MGMT, X24
  // cadena de seguridad: K5.X13 → consola TPU X4 (cable X4-W1001, 16 conductores con los colores del plano)
  const BL = '#e8e8e4', TPU = [BL, BL, '#7a3fa8', AZ, VD, '#e2c200', '#8d9196', BL, '#e8871e', '#e8d96a', NG, '#7a4a25', '#c62828', '#e8871e', '#d86a6a', '#55595e'];
  TPU.forEach((col, i) => { const a = i % 4 - 1.5, b = (i >> 2) - 1.5; w(.7, col, [1076 + a * 1.4, 301 + b * 3, 91], [1102 + a * 2, 296 + b * 2, 104 + b * 2], [1112 + a * 2, 230 + b, 70 + b * 2], [1060, 165 + a * 2.2, 30 + b * 2.2], [820, 170 + a * 2.2, 20 + b * 2.2], [762 + a * 2.2, 340, 20 + b * 2], [730 + a * 2, 388 + b * 2, 24]); });
  // puentes de fábrica de la parada de emergencia externa (W121, W125, W122, W126); cada uno se quita al cablear sus bornes
  const px = k => 1071.6 + (k % 2 ? 2.4 : 0), py = k => 262 - 31.3 - 3.78 * (k >> 1);
  for (const [a, b] of [[1, 3], [2, 4], [5, 7], [6, 8]]) { const s = a % 2 ? -1 : 1, x = px(a - 1), P = cable([[x, py(a - 1), 91], [x + s * 4, py(a - 1) - .4, 97], [x + s * 4, py(b - 1) + .4, 97], [x, py(b - 1), 91]], .75, AZ); P.name = `puente:X14:${a}:X14:${b}`; C.add(P); }
  w(2.4, VD, [1055, 338, 82], [1052, 380, 100], [900, 352, 80], [770, 360, 40], [724, 382, 30]);                 // consola TPU X4, red
  // I/O: red DEV (K3.X4 → 1030 → 1042) y alimentación lógica X4
  w(2.6, VD, [1045, 338, 82], [1040, 400, 98], [940, 455, 70], [892, 478, 45], [889, 494, 48]);
  w(2.6, VD, [890, 509, 84], [884, 486, 100], [860, 470, 70], [854, 494, 48]);
  for (const x of [854, 889]) haz(2, 4, 1.2, AZ, [[x, 596, 62], [x + 8, 622, 56], [940, 610, 30], [955, 400, 40], [975, 338, 62]]);
  // tierras: puente a la puerta y trenzas de la bisagra
  w(3.4, 'pe', [600, 60, 4], [620, 40, 60], [660, 70, 50], [700, 100, 8]);
  for (const y of [110, 705]) C.add(cable([[608, y, 372], [622, y - 14, 404], [650, y - 14, 414 - DZ], [684, y, 388 - DZ]], 4, MALLA, true)); // en la bisagra, del borde a la puerta
}
/* ---------- estructura ---------- */
export function riel(r) { const p = new Pieza(), L = r.len, c = '#d3d7da', t = RIELES[r.tipo] || RIELES['35x7.5'], A = t.h / 2, P = t.d, G = r.tipo === 'G32';
  p.caja(L, t.base, 1, L / 2, 0, 0, c, .1, METAL);
  for (const s of [-1, 1]) { const y = s * t.base / 2, ala = (t.h - t.base) / 2; p.caja(L, 1, P, L / 2, y, 0, c, .1, METAL); if (G) { p.caja(L, s > 0 ? 6 : 4.5, 1, L / 2, y - s * (s > 0 ? 3 : 2.2), P - 1, c, .1, METAL); p.caja(L, 1, s > 0 ? 4 : 3, L / 2, y - s * (s > 0 ? 6 : 4.5), P - (s > 0 ? 4 : 3), c, .1, METAL); } else p.caja(L, ala, 1, L / 2, s * (A - ala / 2), P - 1, c, .1, METAL); }
  for (let x = 12; x < L - 12; x += 25) p.caja(15, Math.min(5.2, t.base * .4), .3, x, 0, 1, '#4a515a', .1); const g = p.grupo(); g.position.set(r.x, r.y, 0); g.userData.rail = r.id; return g; }
export function canaleta(d, tapa) {
  const p = new Pieza(), h = d.o === 'h', L = d.len, c = '#aab2bb', w = d.w, a = d.h, b = (l, an, al, x, y, z, k = c, o) => h ? p.caja(l, an, al, x, y, z, k, .1, o) : p.caja(an, l, al, y, x, z, k, .1, o);
  b(L, w, 1.4, L / 2, w / 2, 0); for (const y of [.8, w - .8]) { b(L, 1.6, a * .22, L / 2, y, 0); for (let x = 4; x < L - 3; x += 12.5) b(7.5, 1.6, a * .74, x + 2, y, a * .22); }
  const g = p.grupo(); if (tapa) { const t = new THREE.Mesh(new THREE.BoxGeometry(h ? L : w + 1, h ? w + 1 : L, 2), mat('#bcc4cc', { transparent: true, opacity: tapa === 'solida' ? 1 : .28, depthWrite: tapa === 'solida' })); t.position.set(h ? L / 2 : w / 2, h ? w / 2 : L / 2, a); t.renderOrder = 3; g.add(t); } g.position.set(d.x, d.y, 0); g.userData.duct = d.id; return g;
}
/* gabinete oficial del OmniCore V250XT: se carga una vez y reemplaza la caja genérica */
let OMNI = null;
export async function cargarOmni() { if (OMNI) return false; const r = await fetch('modelos/omnicore.json'); if (!r.ok) return false; OMNI = await r.json(); return true; }
function omni(parte, o) { const G = new THREE.Group(); for (const q of OMNI[parte]) { const p = b64(q.p, Int16Array), a = new Float32Array(p.length); for (let i = 0; i < p.length; i++) a[i] = p[i] / OMNI.k; let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(b64(q.i, Uint32Array), 1)); g = g.toNonIndexed(); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(q.c, { side: THREE.DoubleSide, roughness: .55, ...o })); m.castShadow = !o; m.receiveShadow = true; G.add(m); } return G; }
export function gabinete(e) { if (e.tipo === 'omnicore' && OMNI) { const g = e.abierto ? omniAbierto() : omni('cuerpo'); return g; } const p = new Pieza(), { w, h, d } = e, t = 1.8, z0 = -16, c = '#cbd0cc'; p.caja(w + 60, h + 60, t, w / 2, h / 2, z0, c, .1); for (const s of [0, 1]) { p.caja(t, h + 60, d, s ? w + 30 : -30, h / 2, z0, c, .1); p.caja(w + 60, t, d, w / 2, s ? h + 30 : -30, z0, c, .1); p.caja(12, h + 60, t, s ? w + 24 : -24, h / 2, z0 + d - t, c, .1); p.caja(w + 60, 12, t, w / 2, s ? h + 24 : -24, z0 + d - t, c, .1); } for (const x of [20, w - 20]) for (const y of [20, h - 20]) p.cil(5, 3, x, y, 0, '#7d848c', 'z', METAL, 6); const g = p.grupo(); g.traverse(m => { m.castShadow = false; }); return g; }
export function puerta(e, modo) { // puerta de una hoja con burlete perimetral y dos cerraduras de un cuarto de vuelta
  if (e.abierto) return new THREE.Group();
  if (e.tipo === 'omnicore' && OMNI) { const g = new THREE.Group(), q = omni('puerta', modo === 'cerrada' ? undefined : { transparent: true, opacity: .16, depthWrite: false }); q.position.z = 9 - e.d; g.add(q); return g; } // vista.js la corre a d-9
  const g = new THREE.Group(), m = new THREE.Mesh(new RoundedBoxGeometry(e.w + 60, e.h + 60, 14, 2, 4), mat('#cbd0cc', modo === 'cerrada' ? {} : { transparent: true, opacity: .16, depthWrite: false })); m.position.set(e.w / 2, e.h / 2, 0); m.renderOrder = 4; g.add(m);
  const p = new Pieza(); for (const y of [e.h * .2, e.h * .8]) { p.cil(13, 4, e.w + 8, y, 7, '#2b3038'); p.cil(9, 3, e.w + 8, y, 11, '#14161a'); p.caja(3, 11, 1.5, e.w + 8, y, 14, '#8b9299', .1); }
  if (modo === 'cerrada') for (const [an, al, x, y] of [[e.w + 24, 4, e.w / 2, -12], [e.w + 24, 4, e.w / 2, e.h + 12], [4, e.h + 24, -12, e.h / 2], [4, e.h + 24, e.w + 12, e.h / 2]]) p.caja(an, al, 2, x, y, -9, '#25282c', .1);
  g.add(p.grupo()); return g;
}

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
/* marca del conductor: manguito blanco con el texto a lo largo, repetido alrededor para leerlo de cualquier lado */
const MA = new Map();
function pielMarca(t, L, r) {
  const k = [t, L, r].join('|'); if (MA.has(k)) return MA.get(k); if (MA.size > 500) { for (const m of MA.values()) { m.map.dispose(); m.dispose(); } MA.clear(); }
  const C = 2 * Math.PI * r, e = 14, cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = Math.round(C * e); cv.height = Math.round(L * e); x.fillStyle = '#fdfdf8'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#0b0d12'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let f = Math.min(3.4, C / 3 * .8) * e; x.font = `700 ${f}px Arial`; const a = x.measureText(t).width; if (a > cv.height * .9) x.font = `700 ${f * cv.height * .9 / a}px Arial`;
  for (const u of [1 / 6, .5, 5 / 6]) { x.save(); x.translate(cv.width * u, cv.height / 2); x.rotate(-Math.PI / 2); x.fillText(t, 0, 0); x.restore(); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: tx, roughness: .6 }); MA.set(k, m); return m;
}
export function marca(w, t, pts, od, letras) { // pts parte en el borne; todas las marcas quedan a la misma distancia del borne y con el mismo largo
  t = String(t); const r = Math.max(2.1, od * .62), L = Math.min(18, Math.max(9, (letras || t.length) * 2.1 + 2)), D = 9 + L / 2; let c = null, d = null;
  for (let i = 0, s = 0; i < pts.length - 1; i++) { const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), l = a.distanceTo(b); if (l < .1) continue; d = b.clone().sub(a).normalize(); c = a.clone().addScaledVector(d, Math.min(l, D - s)); if (s + l >= D) break; s += l; }
  if (!c) return null;
  if (Math.abs(d.x) > .3 ? d.x < 0 : d.y < 0) d.negate(); const Z = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z); if (Z.lengthSq() < .02) Z.set(0, -1, 0).addScaledVector(d, d.y); Z.normalize(); const X = d.clone().cross(Z);
  const g = new THREE.CylinderGeometry(r, r, L, 18, 1); g.rotateY(Math.PI); const piel = pielMarca(t, +L.toFixed(1), +r.toFixed(2)), tapa = mat('#fdfdf8', { roughness: .6 }), m = new THREE.Mesh(g, [piel, tapa, tapa]); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, d, Z)); m.position.copy(c); m.userData.wire = w.id; return m;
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
  if (tipo === 'ojo' || tipo === 'horquilla') { const t = new THREE.Mesh(new THREE.TorusGeometry(Math.min(od * .95, 10), Math.min(od * .32, 3), 6, 24, tipo === 'ojo' ? Math.PI * 2 : Math.PI * 1.4), mat('#c9ced4', METAL)); t.position.copy(a); g.add(t); cy(r * 1.2, r * 1.2, 5, 2, '#c9ced4', METAL); return g; }
  cy(r * .62, r * .62, Math.min(largo, 8), -4, '#d5d9dd', METAL); cy(r * 1.55, r * 1.15, 6, 2.5, col, { roughness: .4 }); if (tipo === 'doble') { cy(r * 1.7, r * 1.7, 3, 6.5, col, { roughness: .4 }); } return g;
}
