// Lee una plantilla de rótulo de QElectroTech (titleblocktemplate) y la dibuja en el plano. Sin DOM.
const des = s => String(s || '').replace(/&(lt|gt|quot|apos|amp|#(\d+));/g, (m, a, n) => n ? String.fromCharCode(n) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[a]);
const atr = s => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], des(m[2])]));
export function leerRotulo(xml) {
  const t = /<titleblocktemplate\b[^>]*>[\s\S]*?<\/titleblocktemplate>/.exec(xml || '')?.[0]; if (!t) return null;
  const g = atr(/<grid\b([^>]*)>/.exec(t)?.[1] || ''), med = s => (s || '').split(';').filter(Boolean).map(v => parseFloat(v)), logos = new Map(), celdas = [];
  for (const m of t.matchAll(/<logo\b([^>]*?)(?:\/>|>([\s\S]*?)<\/logo>)/g)) { const a = atr(m[1]); if (a.storage === 'base64') logos.set(a.name, { tipo: /png/i.test(a.type) ? 'png' : 'jpeg', b64: m[2].replace(/\s/g, '') }); else if (a.row) celdas.push({ ...a, logo: a.resource }); }
  const txt = (s, k) => { const v = new RegExp(`<${k}\\b[^>]*>([\\s\\S]*?)</${k}>`).exec(s)?.[1] || ''; const q = [...v.matchAll(/<translation[^>]*>([^<]*)<\/translation>/g)]; return des((q.find(x => /lang="es"/.test(x[0]) && x[1]) || q.find(x => x[1]) || [0, ''])[1]); };
  for (const m of t.matchAll(/<field\b([^>]*?)(?:\/>|>([\s\S]*?)<\/field>)/g)) { const a = atr(m[1]); celdas.push({ ...a, valor: txt(m[2] || '', 'value'), etiqueta: a.displaylabel === 'false' ? '' : txt(m[2] || '', 'label') }); }
  return { xml: t, nombre: atr(/<titleblocktemplate\b([^>]*)>/.exec(t)[1]).name, filas: med(g.rows), cols: med(g.cols), logos, celdas };
}
/* valores que usan las plantillas, compartidos por el PDF y el proyecto QElectroTech */
export function valores(P, titulo, fecha) {
  const r = P.rot, f = (quien, cual) => r[cual] || (r[quien] ? fecha : '');
  return { cliente: r.cliente, cliente_logo: r.cliente, proyecto: r.proyecto || P.name, plano: r.plano, rev: r.rev, rev_desc: r.rev_desc, area: 'ELÉCTRICA', titulo, dibujo: r.autor, f_dibujo: r.f_autor || fecha, diseno: r.diseno, f_diseno: f('diseno', 'f_diseno'), reviso: r.reviso, f_reviso: f('reviso', 'f_reviso'), aprobo: r.aprobo, f_aprobo: f('aprobo', 'f_aprobo'), f_rev: fecha };
}
const medidas = l => { const b = atob(l.b64.slice(0, l.tipo === 'png' ? 64 : undefined)), c = i => b.charCodeAt(i); if (l.tipo === 'png') return [c(16) << 24 | c(17) << 16 | c(18) << 8 | c(19), c(20) << 24 | c(21) << 16 | c(22) << 8 | c(23)]; for (let i = 2; i < b.length;) { const m = c(i + 1), L = c(i + 2) << 8 | c(i + 3); if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return [c(i + 7) << 8 | c(i + 8), c(i + 5) << 8 | c(i + 6)]; i += 2 + L; } return [3, 1]; };
export function dibujarRotulo(h, T, V, x0, y0, w, alto, n, tot) {
  const sx = w / T.cols.reduce((a, b) => a + b, 0), sy = alto / T.filas.reduce((a, b) => a + b, 0), ac = (a, k) => a.slice(0, k).reduce((x, y) => x + y, 0);
  const val = s => s.replace(/%\{(\w+)\}/g, (m, k) => V[k] ?? '').replace(/%filename\b/g, V.titulo).replace(/%title\b/g, V.titulo).replace(/%folio\b/g, `${n}/${tot}`).replace(/%author\b/g, V.dibujo || '').replace(/%date\b/g, V.f_dibujo || '').replace(/%indexrev\b/g, V.rev || '').replace(/%\w+/g, '');
  for (const c of T.celdas) {
    const r = +c.row, k = +c.col; let rs = +c.rowspan || 0, cs = +c.colspan || 0; // una celda no se extiende sobre otra, igual que en QElectroTech
    const libre = (a, b) => !T.celdas.some(o => o !== c && +o.row >= r && +o.row <= r + a && +o.col >= k && +o.col <= k + b);
    while ((rs || cs) && !libre(rs, cs)) { if (cs && !libre(0, cs)) cs--; else if (rs) rs--; else cs--; }
    const x = x0 + ac(T.cols, k) * sx, y = y0 + ac(T.filas, r) * sy, W = (ac(T.cols, k + cs + 1) - ac(T.cols, k)) * sx, H = (ac(T.filas, r + rs + 1) - ac(T.filas, r)) * sy;
    h.r(x, y, W, H, .18);
    if (c.logo) { const l = T.logos.get(c.logo); if (l) { const [a, b] = l.wh ||= medidas(l), e = Math.min((W - 2) / a, (H - 1) / b); h.p.push({ t: 'i', x: x + (W - a * e) / 2, y: y + (H - b * e) / 2, w: a * e, h: b * e, tipo: l.tipo, b64: l.b64 }); } continue; }
    const v = val(c.valor).trim(), s = c.etiqueta ? `${c.etiqueta}: ${v}` : v; if (!s.trim()) continue; const a = { left: 'i', center: 'm', right: 'f' }[c.align] || 'i', al = Math.min((+c.fontsize || 8) * .28, H * .6);
    h.fit(a === 'i' ? x + .8 : a === 'm' ? x + W / 2 : x + W - .8, y + H / 2 + al * .42, s, al, W + .6, { a });
  }
}
