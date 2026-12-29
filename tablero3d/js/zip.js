// ZIP sin compresión, suficiente para juntar varios archivos en una descarga.
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(archivos) { // [{nombre, datos: string|Uint8Array}]
  const te = new TextEncoder(), L = [], C = []; let off = 0;
  for (const a of archivos) {
    const n = te.encode(a.nombre), d = typeof a.datos === 'string' ? te.encode(a.datos) : a.datos, k = crc(d), cab = c => { const v = new DataView(new ArrayBuffer(c ? 46 : 30)); let o = c ? 6 : 4; v.setUint32(0, c ? 0x02014b50 : 0x04034b50, true); if (c) v.setUint16(4, 20, true); v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, k, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true); if (c) v.setUint32(42, off, true); return new Uint8Array(v.buffer); };
    L.push(cab(false), n, d); C.push(cab(true), n); off += 30 + n.length + d.length;
  }
  const tam = C.reduce((s, x) => s + x.length, 0), f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, archivos.length, true); f.setUint16(10, archivos.length, true); f.setUint32(12, tam, true); f.setUint32(16, off, true);
  return new Blob([...L, ...C, new Uint8Array(f.buffer)], { type: 'application/zip' });
}
