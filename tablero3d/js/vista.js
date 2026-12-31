// Escena 3D del tablero: cámara, selección, borne más cercano y fantasma al colocar.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { manilla, modelo, efimero, riel, canaleta, gabinete, puerta, conductor, terminal, marca, mat, DZ, PUERTA_X, porBisagra } from './modelos.js';
import { itemPos, termPos, unK, K, FIELDY, puentes } from './electrico.js';
import { enPuerta, FER, OD } from './catalogo.js';
import { placa, tornillosRiel, herrajes, sombraPared, salidas, prensaCable, pasacables } from './realismo.js';

const V3 = THREE.Vector3;
const PARED = { puerta: { x: 0, giro: 0 }, izq: { x: 1, giro: Math.PI / 2 }, der: { x: 615, giro: -Math.PI / 2 } }; // caras interiores del OmniCore
export class Vista {
  constructor(host, fondo) {
    this.host = host; const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .8;
    host.append(r.domElement); r.domElement.id = 'lienzo'; r.domElement.setAttribute('aria-label', 'Tablero en 3D'); r.domElement.setAttribute('role', 'img');
    this.sc = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); this.sc.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.sc.environmentIntensity = .75; this.fondo(fondo);
    this.cam = new THREE.PerspectiveCamera(32, 1, 20, 20000); this.ct = new OrbitControls(this.cam, r.domElement); this.ct.enableDamping = false; this.ct.screenSpacePanning = true; this.ct.zoomToCursor = true; this.ct.addEventListener('change', () => this.pintar()); this.ct.minDistance = 80; this.ct.maxDistance = 9000; Object.assign(this.ct, { minAzimuthAngle: -1.45, maxAzimuthAngle: 1.45, minPolarAngle: .35, maxPolarAngle: 2.7 });
    this.sol = new THREE.DirectionalLight('#fff', 1.9); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0004; this.sol.shadow.normalBias = .6; this.sc.add(this.sol, this.sol.target);
    this.raiz = new THREE.Group(); this.sc.add(this.raiz); this.ray = new THREE.Raycaster();
    if (!matchMedia('(pointer: coarse)').matches) this.cargarSombras(); // en teléfonos y tabletas no, para que no se ponga lento
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdido = true; }); r.domElement.addEventListener('webglcontextrestored', () => { this.perdido = false; this.r.shadowMap.needsUpdate = true; this.pintar(); });
    new ResizeObserver(() => this.medir()).observe(host); this.medir();
  }
  async cargarSombras() { // oclusión ambiental: oscurece rincones y uniones, como en un tablero de verdad
    try {
      const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'GTAOPass', 'OutputPass'].map(n => import(`three/addons/postprocessing/${n}.js`)));
      const r = this.r, rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }), c = new EffectComposer(r, rt), ao = new GTAOPass(this.sc, this.cam, 1, 1);
      ao.updateGtaoMaterial({ radius: 22, distanceExponent: 1.6, thickness: 14, scale: 1.25, samples: 16 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, rings: 2, samples: 16 }); ao.blendIntensity = .92;
      c.addPass(new RenderPass(this.sc, this.cam)); c.addPass(ao); c.addPass(new OutputPass()); this.comp = c; this.pintar();
    } catch (e) { console.warn('Sin sombras de contacto:', e.message); }
  }
  fino() { // cuadro de calidad, solo con la escena quieta
    const c = this.comp; if (!c || this.perdido || !this.host.clientWidth) return; const w = this.host.clientWidth, h = this.host.clientHeight;
    try { c.setPixelRatio(Math.min(devicePixelRatio, 1.5)); c.setSize(w, h); c.render(); } catch (e) { this.comp = null; console.warn('Sin sombras de contacto:', e.message); this.pintar(); }
  }
  fondo(c) { this.r.setClearColor(0x000000, 0); this.r.domElement.style.background = c; this.pintar(); }
  medir() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.reencuadrar) { const f = this.reencuadrar; this.encuadrar(f); } this.pintar(); }
  pintar() { if (this.cola) return; this.cola = requestAnimationFrame(() => { this.cola = 0; if (!this.perdido && this.host.clientWidth) { this.r.render(this.sc, this.cam); clearTimeout(this.quieta); this.quieta = setTimeout(() => this.fino(), 220); } }); }
  encuadrar(cual = 'iso') {
    this.ultima = cual; const e = this.enc || { w: 600, h: 600, d: 250 }, campo = this.hayCampo, y0 = campo ? FIELDY - 60 : e.tipo === 'omnicore' ? -200 : -40, y1 = e.h + 110, c = new V3(e.w / 2, (y0 + y1) / 2, cual === 'iso' ? e.d * .3 : 0), dir = cual === 'iso' ? new V3(.42, .2, 1) : new V3(0, 0, 1); dir.normalize();
    if (!this.host.clientWidth) { this.reencuadrar = cual; return; } this.reencuadrar = null;
    const lado = e.lat && (cual === 'izq' || cual === 'der') ? cual : null; this.r.clippingPlanes = !lado ? [] : [lado === 'izq' ? new THREE.Plane(new V3(-1, 0, 0), 110) : new THREE.Plane(new V3(1, 0, 0), -500), ...(lado === 'der' ? [new THREE.Plane(new V3(-1, 0, 0), 625)] : [])]; // corta lo que tapa la pared
    if (lado) { const x = PARED[lado].x, dist = 390 / Math.tan(this.cam.fov * Math.PI / 360) * Math.max(1, .75 / this.cam.aspect); this.ct.target.set(x, 420, 210); this.cam.position.set(x + (lado === 'izq' ? dist : -dist), 420, 210); this.ct.update(); this.pintar(); return; }
    const t = Math.tan(this.cam.fov * Math.PI / 360), m = cual === 'iso' ? 1.14 : 1.04, dist = Math.max((y1 - y0) / 2 / t, (e.w + 90 + (cual === 'iso' ? e.d * .6 : 0)) / 2 / t / this.cam.aspect) * m + e.d * .6; this.ct.target.copy(c); this.cam.position.copy(c).addScaledVector(dir, dist); this.ct.update(); this.pintar();
  }
  lado(x) { return !this.enc?.lat ? null : x < 0 ? 'izq' : x > this.enc.w ? 'der' : x >= PUERTA_X ? 'puerta' : null; }
  grupoDe(x) { return this.paredes?.[this.lado(x)] || this.raiz; }
  plegar(v) { const g = this.paredes?.[this.lado(v.x)]; return g ? v.applyMatrix4(g.matrix) : v; } // punto del tablero → dónde está de verdad
  colocar(g, p) { const de = this.grupoDe(p.x); if (g.parent !== de) de.add(g); g.position.set(p.x, p.y, p.z); }
  limpiar() { this.raiz.traverse(m => { m.geometry?.dispose(); if (m.userData.eti) m.material.dispose(); if (m.isInstancedMesh) m.dispose(); }); this.raiz.clear(); }
  construir(P, cat, A, R, o) { // o: {sel, puerta, tapas, cables, bornes, inicio, mallas}
    this.limpiar(); this.P = P; this.cat = cat; this.enc = P.enc; this.items = new Map(); this.terms = []; const G = this.raiz, { w, h, d } = P.enc, sel = o.sel || {}; if (P.enc.abierto) o = { ...o, puerta: 'abierta' };
    this.paredes = null; if (P.enc.lat) { this.paredes = {}; for (const [k, p] of Object.entries(PARED)) { const g = new THREE.Group(); g.rotation.y = p.giro; g.position.set(p.x, 0, k === 'puerta' ? DZ : k === 'izq' ? 20 : 20 - w); g.updateMatrix(); G.add(g); this.paredes[k] = g; } }
    G.add(gabinete(P.enc), ...(P.enc.abierto ? [] : [placa(w, h)]), ...(P.enc.tipo === 'omnicore' ? [] : [herrajes(P.enc), Object.assign(sombraPared(P.enc), { name: 'sombra' })])); { const a = G.getObjectByName('arnes'); if (a) { a.visible = o.cables !== false; const mc = P.items.find(i => i.ref === 'dsqc1095');
      for (const p of a.children) if (p.name.startsWith('puente:')) { const [, x, n, , m] = p.name.split(':'), k = [`${mc?.id}|${x}:${n}`, `${mc?.id}|${x}:${m}`]; p.visible = !P.wires.some(w => k.includes(w.a) || k.includes(w.b)); } } } for (const r of P.rails) this.grupoDe(r.x).add(riel(r), tornillosRiel(r)); for (const c of P.ducts) G.add(canaleta(c, o.tapas));
    if (o.puerta !== 'retirada') { const p = puerta(P.enc, o.puerta); p.position.z = d - 9; G.add(p); }
    const oculto = c => c.mount === 'door' && o.puerta === 'retirada' || !['door', 'field', 'piso'].includes(c.mount) && o.puerta === 'cerrada'; this.hayCampo = false;
    for (const it of P.items) { const c = cat.get(it.ref); if (!c) continue; if (c.mount === 'field') this.hayCampo = true; if (enPuerta(c, it.o) && o.puerta !== 'retirada') { const g = manilla(c, it, o.puerta === 'cerrada' ? 0 : d - c.d - 10), p = itemPos(P, it, c); g.position.set(p.x, p.y, d - 2); G.add(g); } if (oculto(c)) continue; const g = modelo(c, it, o.mallas), p = itemPos(P, it, c); this.colocar(g, p); this.items.set(it.id, g); for (const t of [...c.top, ...c.bot]) { const q = termPos(P, it, c, t); if (q) this.terms.push({ k: K(it.id, t), v: this.plegar(new V3(q.x, q.y, q.z + 2)) }); } }
    for (const { a, b, t } of puentes(P, cat)) { // barra del puente, apoyada en el frente de los dos equipos
      const c = cat.get(a.ref), ga = this.items.get(a.id), gb = this.items.get(b.id); if (!ga || !gb) continue; const p = termPos(P, a, c, t), q = termPos(P, b, c, t), n = c.pte.indexOf(t), y = p.y - p.s * (c.dosfilas ? 9 + (n >> 1) * 9 : 9), R = this.ray; ga.updateMatrixWorld(true);
      R.set(new V3(p.x, y, 900), new V3(0, 0, -1)); const z = R.intersectObject(ga, true)[0]?.point.z ?? p.z, pot = A.netOf(K(a.id, t))?.pot, col = { '+24': '#d2232a', '0V': '#1f5fd0' }[pot] || '#8f959e', m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(p.x - q.x) + 3.4, 3.2, 3), new THREE.MeshStandardMaterial({ color: col, roughness: .55 })); m.position.set((p.x + q.x) / 2, y, z + 1.2); m.castShadow = true; m.userData.eti = true; m.userData.item = a.id; this.grupoDe(m.position.x).add(m);
    }
    const letras = Math.min(8, Math.max(0, ...P.wires.map(w => String(A.netOf(w.a)?.label || '').length)));
    const ext = o.cables ? salidas(P, cat, R.rutas) : null;
    G.add(pasacables(P.enc, ext?.prensas || [])); for (const p of ext?.prensas || []) G.add(prensaCable(p));
    if (o.cables) for (const wr of P.wires) {
      let rt = ext.ver.get(wr.id) || R.rutas.get(wr.id); const ia = A.byId.get(unK(wr.a)[0]), ib = A.byId.get(unK(wr.b)[0]); if (!rt || !ia || !ib) continue; if (oculto(cat.get(ia.ref)) || oculto(cat.get(ib.ref))) continue;
      if (this.paredes) rt = { ...rt, pts: porBisagra(rt.pts.map(p => this.plegar(new V3(...p)).toArray())) };
      const od = OD[wr.mm] || 3; G.add(conductor(wr, rt, od, wr.color, sel.t === 'wire' && sel.id === wr.id)); const f = FER[wr.mm] || ['', '#999', 8], n = rt.pts.length;
      if (o.marcas) { const t = A.netOf(wr.a)?.label; if (t) for (const q of [rt.pts, [...rt.pts].reverse()]) { const m = marca(wr, t, q, od, letras); if (m) G.add(m); } }
      if (wr.fa !== 'nada') G.add(terminal(wr.fa, f[1], f[2], od, rt.pts[0], rt.pts[1])); if (wr.fb !== 'nada') G.add(terminal(wr.fb, f[1], f[2], od, rt.pts[n - 1], rt.pts[n - 2]));
    }
    const caja = sel.t === 'item' ? this.items.get(sel.id) : sel.t === 'rail' || sel.t === 'duct' ? (G.updateMatrixWorld(true), this.buscar(sel.t, sel.id)) : null;
    if (caja) { const b = new THREE.Box3().setFromObject(caja).expandByScalar(1.5), hl = new THREE.Box3Helper(b, '#1240e0'); hl.material.depthTest = false; hl.material.transparent = true; hl.renderOrder = 9; G.add(hl); this.marco = hl; } else this.marco = null;
    if (o.bornes && this.terms.length) { const usados = new Set(P.wires.flatMap(x => [x.a, x.b])), im = new THREE.InstancedMesh(new THREE.SphereGeometry(2.1, 10, 8), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: .92 }), this.terms.length), M = new THREE.Matrix4(), c = new THREE.Color(); this.terms.forEach((t, i) => { const s = t.k === o.inicio ? 1.9 : 1; M.makeScale(s, s, s).setPosition(t.v); im.setMatrixAt(i, M); im.setColorAt(i, c.set(t.k === o.inicio ? '#ff6a00' : usados.has(t.k) ? '#7e8ba3' : '#1240e0')); }); im.renderOrder = 8; im.frustumCulled = false; G.add(im); }
    const m = Math.max(w, h) + 300; this.sol.position.set(w * .15, h + 500, 1600); this.sol.target.position.set(w / 2, h / 2 - 60, 0); const s = this.sol.shadow.camera; s.left = s.bottom = -m * .75; s.right = s.top = m * .75; s.near = 100; s.far = 4000; s.updateProjectionMatrix(); this.r.shadowMap.needsUpdate = true; this.pintar();
  }
  ndc(x, y) { const b = this.r.domElement.getBoundingClientRect(); return new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); }
  dentro(x, y) { const e = document.elementFromPoint(x, y); return e === this.r.domElement; }
  buscar(t, id) { let r = null; this.raiz.traverse(g => { if (!r && g.userData[t] === id) r = g; }); return r; }
  cortado(v) { return this.r.clippingPlanes.some(p => p.distanceToPoint(v) < 0); }
  tocar(x, y) { this.ray.setFromCamera(this.ndc(x, y), this.cam); for (const h of this.ray.intersectObjects(this.raiz.children, true)) { if (this.cortado(h.point) || h.object.material?.opacity < .5 || h.object.isInstancedMesh || h.object.isLine) continue; let o = h.object; while (o && o !== this.raiz) { const u = o.userData; if (u.item) return { t: 'item', id: u.item }; if (u.wire) return { t: 'wire', id: u.wire }; if (u.rail) return { t: 'rail', id: u.rail }; if (u.duct) return { t: 'duct', id: u.duct }; o = o.parent; } return null; } return null; }
  borne(x, y, max = 24) { const b = this.r.domElement.getBoundingClientRect(), q = new V3(); let best = null, bd = max; for (const t of this.terms) { if (this.cortado(t.v)) continue; q.copy(t.v).project(this.cam); if (q.z > 1) continue; const d = Math.hypot((q.x + 1) / 2 * b.width + b.left - x, (1 - q.y) / 2 * b.height + b.top - y); if (d < bd) { bd = d; best = t.k; } } return best; }
  punto(x, y, z) { this.ray.setFromCamera(this.ndc(x, y), this.cam); const v = new V3();
    if (this.enc?.lat) { const { origin: o, direction: dir } = this.ray.ray; // primero las paredes, si el puntero da en ellas por dentro
      for (const [k, p] of Object.entries(PARED)) { if (k === 'puerta') continue; const s = k === 'izq' ? -1 : 1; if (dir.x * s <= 0) continue; const t = (p.x - s * 8 - o.x) / dir.x; if (t <= 0) continue; const h = o.clone().addScaledVector(dir, t); if (h.y > 80 && h.y < 700 && h.z > 100 && h.z < 385) return new V3(k === 'izq' ? 20 - h.z : h.z - 20 + this.enc.w, h.y, 8); }
      const q = new V3(); if (this.ray.ray.intersectPlane(new THREE.Plane(new V3(0, 0, 1), -z - DZ), q) && q.x >= PUERTA_X && q.x <= this.enc.w) return q; } return this.ray.ray.intersectPlane(new THREE.Plane(new V3(0, 0, 1), -z), v); }
  proyectar(k) { const t = this.terms.find(t => t.k === k); if (!t) return null; const b = this.r.domElement.getBoundingClientRect(), q = t.v.clone().project(this.cam); return { x: (q.x + 1) / 2 * b.width + b.left, y: (1 - q.y) / 2 * b.height + b.top }; }
  fantasma(c, it, mallas) { if (this.fa) { this.sc.remove(this.fa); this.fa = null; } if (c) { const g = modelo(c, it, mallas), m = new THREE.MeshBasicMaterial({ color: '#1240e0', transparent: true, opacity: .45, depthWrite: false }); g.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false; } }); g.visible = false; this.fa = g; this.famat = m; this.sc.add(g); } this.pintar(); }
  moverFantasma(p, ok) { if (!this.fa) return; this.fa.visible = !!p; if (p) { const l = this.lado(p.x); this.fa.position.copy(this.plegar(new V3(p.x, p.y, p.z))); this.fa.rotation.y = l ? PARED[l].giro : 0; } this.famat.color.set(ok ? '#1240e0' : '#d2232a'); this.pintar(); }
}
/* fotos chicas para el catálogo: un solo lienzo que dibuja cada componente una vez */
let foto;
export function miniatura(c, mallas) {
  if (!foto) { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(144, 144, false); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .85; const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .8; const l = new THREE.DirectionalLight('#fff', 1.9); l.position.set(-200, 500, 800); sc.add(l); foto = { r, sc, cam: new THREE.PerspectiveCamera(20, 1, 1, 9000) }; }
  const { r, sc, cam } = foto, tomar = g => {
    const b = new THREE.Box3().setFromObject(g), m = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()), d = new THREE.Vector3(.42, .28, 1).normalize();
    sc.add(g); const R = Math.hypot(Math.max(t.x, t.y * .4), t.y, t.z * .5) / 2; cam.position.copy(m).addScaledVector(d, R / Math.tan(Math.PI / 18) + t.z * .3); cam.lookAt(m); r.render(sc, cam); sc.remove(g); return r.domElement.toDataURL();
  };
  if (!c.estr) return efimero(c, mallas, tomar);
  const g = c.estr === 'rail' ? riel({ x: 0, y: 0, len: 130, tipo: c.riel }) : canaleta({ o: 'h', x: 0, y: 0, len: 130, w: c.cw, h: c.ch }), s = tomar(g); g.traverse(m => m.geometry?.dispose()); return s;
}
/* visor pequeño para revisar un modelo importado */
export class Mini {
  constructor(host) { this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); host.append(this.r.domElement); this.host = host; this.sc = new THREE.Scene(); this.sc.add(new THREE.HemisphereLight('#fff', '#8a93a5', 2.2)); const l = new THREE.DirectionalLight('#fff', 2); l.position.set(1, 2, 3); this.sc.add(l); this.cam = new THREE.PerspectiveCamera(30, 1, 1, 20000); this.ct = new OrbitControls(this.cam, this.r.domElement); this.ct.addEventListener('change', () => this.pintar()); }
  poner(g, s) { if (this.g) this.sc.remove(this.g); this.g = g; this.sc.add(g); g.position.set(0, 0, -s[2] / 2); const m = Math.max(...s) * 2.6 + 20, w = this.host.clientWidth || 260, h = this.host.clientHeight || 200; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.cam.position.set(m * .4, m * .3, m * .9); this.ct.target.set(0, 0, 0); this.ct.update(); this.pintar(); }
  pintar() { this.r.render(this.sc, this.cam); }
  fin() { this.ct.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}
