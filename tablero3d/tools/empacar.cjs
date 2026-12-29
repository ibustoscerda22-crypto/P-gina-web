// Convierte STEP a la malla compacta que usa la app.  Uso: node tools/empacar.cjs entrada.stp salida.json ['{opciones}']
// Opciones: base (color, o "step" para usar los del archivo), eje ("x,-z,y": qué eje del archivo va a cada eje; z apunta al frente),
//           defl (tolerancia en mm), reglas [{m: índice(s) o texto del sólido, caja: [x0,x1,y0,y1,z0,z1] ya centrada, c: color}] (gana la última que calza;
//           c "" descarta esa parte, "@color" toma el color elegido en la app y "@luz" lo mismo pero encendido).
// Requiere occt-import-js (npm i occt-import-js, o la ruta en OCCT).
const fs = require('fs'), occ = require(process.env.OCCT || 'occt-import-js');
const [, , inp, out, ops = '{}'] = process.argv, { base = '#e4e6e9', eje = 'x,y,z', defl = .25, reglas = [{ m: 'MANETTE|BOUTON|INTERRUPTEUR', c: '#2b2f36' }] } = JSON.parse(ops);
const EJ = eje.split(',').map(e => { const s = e.trim(); return [s[0] === '-' ? -1 : 1, 'xyz'.indexOf(s.at(-1))]; });
occ().then(o => {
  const r = o.ReadStepFile(new Uint8Array(fs.readFileSync(inp)), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: defl, angularDeflection: .6 });
  if (!r.success) throw Error('STEP no legible');
  const g = new Map(), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], hex = c => '#' + c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  const ms = r.meshes.map(m => { const p = m.attributes.position.array, q = new Array(p.length); for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = EJ[k][0] * p[i + EJ[k][1]]; q[i + k] = v; mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); } return { p: q, ix: m.index.array, col: m.color, name: m.name || '' }; });
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]], b64 = a => Buffer.from(a.buffer).toString('base64');
  ms.forEach((m, mi) => {
    const b0 = base === 'step' ? m.col ? hex(m.col) : '#d9dbde' : base, R = reglas.filter(q => q.m === undefined || (typeof q.m === 'string' ? new RegExp(q.m, 'i').test(m.name) : [].concat(q.m).includes(mi))), idx = new Map();
    for (let t = 0; t < m.ix.length; t += 3) {
      const v = [0, 1, 2].map(k => (m.p[m.ix[t] * 3 + k] + m.p[m.ix[t + 1] * 3 + k] + m.p[m.ix[t + 2] * 3 + k]) / 3 - c[k]); let col = b0;
      for (const q of R) if (!q.caja || v.every((a, k) => a >= q.caja[2 * k] && a <= q.caja[2 * k + 1])) col = q.c;
      if (!col) continue; if (!g.has(col)) g.set(col, { p: [], i: [] }); const G = g.get(col); if (!idx.has(col)) idx.set(col, new Map()); const M = idx.get(col);
      for (let k = 0; k < 3; k++) { const a = m.ix[t + k]; if (!M.has(a)) { M.set(a, G.p.length / 3); G.p.push(m.p[a * 3], m.p[a * 3 + 1], m.p[a * 3 + 2]); } G.i.push(M.get(a)); }
    }
  });
  const j = { s: mx.map((v, i) => +(v - mn[i]).toFixed(1)), k: 50, g: [...g].map(([col, G]) => ({ c: col, p: b64(Int16Array.from(G.p, (v, i) => Math.round((v - c[i % 3]) * 50))), i: b64(Uint32Array.from(G.i)) })) };
  fs.writeFileSync(out, JSON.stringify(j)); console.log(out, j.s.join('x'), [...g].map(([c, G]) => c + ':' + G.i.length / 3).join(' '), (fs.statSync(out).size / 1024 | 0) + ' KB');
});
