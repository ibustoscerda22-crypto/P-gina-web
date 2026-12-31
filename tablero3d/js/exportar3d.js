// El tablero como modelo 3D (GLB, en metros, apoyado en su base y centrado) para meterlo en una simulación de máquina o celda.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export async function aGLB(raiz, enc, nombre) {
  const copia = raiz.clone(true), sobra = [];
  copia.traverse(o => { if (o.isLine || o.name === 'sombra') sobra.push(o); }); // contornos de selección y sombra del muro
  for (const o of sobra) o.removeFromParent();
  const G = new THREE.Group(), e = new THREE.Box3().setFromObject(copia);
  copia.position.set(-enc.w / 2, -e.min.y, 0); G.add(copia); G.scale.setScalar(.001); G.name = nombre;
  return new GLTFExporter().parseAsync(G, { binary: true, onlyVisible: true });
}

/* zip sin comprimir de un solo archivo: el visor de Claude no deja descargar un .glb suelto */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function zipUno(nombre, datos) {
  const d = new Uint8Array(datos), n = new TextEncoder().encode(nombre);
  let c = -1; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); c = ~c >>> 0;
  const bloque = (...campos) => { const v = new DataView(new ArrayBuffer(campos.reduce((s, [t]) => s + t, 0))); let i = 0; for (const [t, x] of campos) { t === 4 ? v.setUint32(i, x, true) : v.setUint16(i, x, true); i += t; } return v.buffer; };
  const comun = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
  const local = bloque([4, 0x04034b50], ...comun), ini = local.byteLength + n.length + d.length;
  const central = bloque([4, 0x02014b50], [2, 20], ...comun, [2, 0], [2, 0], [2, 0], [4, 0], [4, 0]);
  const fin = bloque([4, 0x06054b50], [2, 0], [2, 0], [2, 1], [2, 1], [4, central.byteLength + n.length], [4, ini], [2, 0]);
  return new Blob([local, n, d, central, n, fin], { type: 'application/zip' });
}
