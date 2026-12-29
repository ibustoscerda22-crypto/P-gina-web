// Lee STEP/IGES en segundo plano con OpenCascade (occt-import-js).
importScripts('../vendor/occt-import-js.js');
let occ;
onmessage = async e => {
  try {
    occ ||= await occtimportjs({ locateFile: f => new URL('../vendor/' + f, self.location.href).href });
    const { datos, tipo } = e.data, op = { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: .002, angularDeflection: .6 };
    const r = tipo === 'iges' ? occ.ReadIgesFile(new Uint8Array(datos), op) : occ.ReadStepFile(new Uint8Array(datos), op);
    if (!r.success || !r.meshes.length) throw Error('El archivo no contiene sólidos legibles.');
    const g = new Map(), hex = c => '#' + c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
    for (const m of r.meshes) { const col = m.color ? hex(m.color) : '#c4cad2'; if (!g.has(col)) g.set(col, { p: [], i: [], n: 0 }); const G = g.get(col); G.p.push(Float32Array.from(m.attributes.position.array)); G.i.push(Uint32Array.from(m.index.array, i => i + G.n)); G.n += m.attributes.position.array.length / 3; }
    const une = (a, T) => { const o = new T(a.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
    postMessage({ ok: true, mallas: [...g].map(([col, G]) => ({ col, pos: une(G.p, Float32Array), idx: une(G.i, Uint32Array) })) });
  } catch (x) { postMessage({ ok: false, error: String(x?.message || x) }); }
};
