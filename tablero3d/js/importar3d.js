// Lee STEP, IGES, STL, OBJ y GLB y los deja como [{pos, idx, col}] en milímetros.
import * as THREE from 'three';
const hex = c => '#' + c.getHexString();
export async function leer3D(file) {
  const ext = file.name.split('.').pop().toLowerCase(), datos = await file.arrayBuffer();
  if (['stp', 'step', 'igs', 'iges'].includes(ext)) return new Promise((ok, no) => { const w = new Worker(new URL('./step-worker.js', import.meta.url)); const fin = f => { w.terminate(); f(); }; w.onmessage = e => fin(() => e.data.ok ? ok(e.data.mallas) : no(Error(e.data.error))); w.onerror = e => fin(() => no(Error(e.message || 'No se pudo iniciar el lector STEP.'))); w.postMessage({ datos, tipo: ext[0] === 'i' ? 'iges' : 'step' }, [datos]); });
  let raiz;
  if (ext === 'stl') { const { STLLoader } = await import('three/addons/loaders/STLLoader.js'); raiz = new THREE.Mesh(new STLLoader().parse(datos), new THREE.MeshStandardMaterial({ color: '#c4cad2' })); }
  else if (ext === 'obj') { const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js'); raiz = new OBJLoader().parse(new TextDecoder().decode(datos)); }
  else if (ext === 'glb' || ext === 'gltf') { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); raiz = (await new GLTFLoader().parseAsync(datos, '')).scene; raiz.scale.setScalar(1000); } // glTF viene en metros
  else throw Error('Formato no soportado. Usa STEP, IGES, STL, OBJ o GLB.');
  raiz.updateMatrixWorld(true); const g = new Map();
  raiz.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone().applyMatrix4(m.matrixWorld), p = q.attributes.position, M = Array.isArray(m.material) ? m.material[0] : m.material, col = M?.color ? hex(M.color) : '#c4cad2', G = g.get(col) || { pos: [], idx: [] }, b = G.pos.length / 3; g.set(col, G); for (let i = 0; i < p.count; i++) G.pos.push(p.getX(i), p.getY(i), p.getZ(i)); if (q.index) for (const i of q.index.array) G.idx.push(i + b); else for (let i = 0; i < p.count; i++) G.idx.push(i + b); });
  if (!g.size) throw Error('El archivo no contiene mallas.'); return [...g].map(([col, G]) => ({ col, pos: Float32Array.from(G.pos), idx: Uint32Array.from(G.idx) }));
}
export function girar(mallas, eje) { for (const m of mallas) for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]]; [m.pos[i], m.pos[i + 1], m.pos[i + 2]] = eje === 'x' ? [x, -z, y] : eje === 'y' ? [z, y, -x] : [-y, x, z]; } return mallas; }
