// Convierte STEP a la malla compacta que usa la app.  Uso: node tools/empacar.cjs entrada.stp salida.json [color] [colorPalanca] [regexPalanca]
// Requiere occt-import-js (npm i occt-import-js).
const fs = require('fs'), occ = require(process.env.OCCT || 'occt-import-js');
const [, , inp, out, base = '#e4e6e9', pal = '#2b2f36', re = 'MANETTE|BOUTON|INTERRUPTEUR'] = process.argv;
occ().then(o => {
  const r = o.ReadStepFile(new Uint8Array(fs.readFileSync(inp)), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: .25, angularDeflection: .6 });
  if (!r.success) throw Error('STEP no legible');
  const g = new Map(), R = new RegExp(re, 'i'), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], hex = c => '#' + c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  for (const m of r.meshes) { const p = m.attributes.position.array, ix = m.index.array, col = m.color && base === 'step' ? hex(m.color) : R.test(m.name) ? pal : base === 'step' ? '#d9dbde' : base; if (!g.has(col)) g.set(col, { p: [], i: [] }); const G = g.get(col), b = G.p.length / 3; for (let i = 0; i < p.length; i++) { G.p.push(p[i]); mn[i % 3] = Math.min(mn[i % 3], p[i]); mx[i % 3] = Math.max(mx[i % 3], p[i]); } for (const i of ix) G.i.push(i + b); }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]], b64 = a => Buffer.from(a.buffer).toString('base64');
  const j = { s: mx.map((v, i) => +(v - mn[i]).toFixed(1)), k: 50, g: [...g].map(([col, G]) => ({ c: col, p: b64(Int16Array.from(G.p, (v, i) => Math.round((v - c[i % 3]) * 50))), i: b64(Uint32Array.from(G.i)) })) };
  fs.writeFileSync(out, JSON.stringify(j)); console.log(out, j.s.join('x'), [...g].map(([c, G]) => c + ':' + G.i.length / 3).join(' '), (fs.statSync(out).size / 1024 | 0) + ' KB');
});
