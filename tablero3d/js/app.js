// Interfaz del diseñador: estado del proyecto, edición, paneles, listas, plano y guardado.
import { BASE, Catalogo, conGiro, CATS, MM, COL, GABS, FTEMP, TERMINALES, POTNOM, codigo, corriente, rating, sinCodigo } from './catalogo.js';
import { unirTableros, rutearMaquina, montarControlador, montarOmniCore, placasLaterales } from './maquina.js';
import { reservar, cambiarEquipo, estorban, hacerEspacio, K, unK, nomItem, analizar, rutear, revisar, encajar, nuevoTag, estructura, seccionPara, colorDe, marcar, marcasSerie, porBornera, sinBornera, filaDePuente, tiraPuente, ponerPuente, soltarPuentes, RIELES } from './electrico.js';
import { materiales, punteras, listaCables, listaMarcas, leerBOM, clasificar, csv, MARCAS_CABLE } from './bom.js';
import { plano, aSVG, aPDF, aDXF, juntas } from './plano.js';
import { leerRotulo } from './rotulo.js';
import { unilineal, circuitos, resumen, faltantes, claveDe } from './unilineal.js';
import { aQET } from './qet.js';
import { aCompact, leerSimbolos } from './compact.js';
import { qetAHojas } from './qet2hoja.js';
import { zip } from './zip.js';
import { ejemplo, vacio } from './ejemplo.js';

const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nn = v => String(v).replace('.', ','), clon = o => JSON.parse(JSON.stringify(o)), nid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hoy = () => new Date().toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
const cat = new Catalogo(BASE.map(c => [c.id, c])), mallas = Object.assign(new Map(), { pend: new Map(), baja: new Map() });
// los 3D del fabricante se bajan recién cuando se van a mostrar
mallas.get = id => { const j = Map.prototype.get.call(mallas, id), m = !j && mallas.pend.get(id); if (m) { mallas.pend.delete(id); let q = mallas.baja.get(m); if (!q) mallas.baja.set(m, q = fetch(`modelos/${m}.json`).then(r => r.ok ? r.json() : null).catch(() => null)); q.then(j => { if (j && !mallas.has(id)) { mallas.set(id, j); clearTimeout(mallas.t); mallas.t = setTimeout(pintarSuave, 120); } }); } return j; };
let P, A, R, REV = [], pid = null, sel = null, tab = 'tablero', modo = null, hist = [], fut = [], vista = null, V = null, hojas = null, folio = 0, T = null, S = null, lista = 'mat', panel = null, busca = '', cab = { mm: 'auto', color: 'auto', f: 'puntera', n: 1, num: '' }, op = { puerta: 'retirada', tapas: false, cables: true, marcas: true }, drive = null, zoom = 1, caps = {}, proyectos = [];

const aviso = (t, ms = 4200) => { $('#aviso').textContent = t; clearTimeout(aviso.t); aviso.t = setTimeout(() => { $('#aviso').textContent = ''; }, ms); };
const script = (u, g) => window[g] ? Promise.resolve(window[g]) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = () => ok(window[g]); s.onerror = () => { s.remove(); no(Error('No se pudo cargar una librería. Revisa la conexión y vuelve a intentar.')); }; document.head.append(s); });
const jspdf = () => script('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'jspdf').then(x => x.jsPDF), xlsx = () => script('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX');
const IT = id => P.items.find(i => i.id === id), C = it => cat.get(it?.ref);

/* ---------- estado ---------- */
const aguasAbajo = (w, n) => { // sin protección aguas arriba manda el equipo que recibe; si ninguno declara corriente, el mayor de la red
  const In = i => { const c = C(i); return c?.power && corriente(c, i.o) || 0; }, e = [w.a, w.b].map(k => In(IT(unK(k)[0]))).filter(Boolean); return e.length ? Math.min(...e) : Math.max(0, ...[...n.items].map(i => In(IT(i)))); };
function autos() { // sección y color automáticos según la red a la que quedó conectado cada cable
  A = analizar(P, cat);
  const M = maquina(); reservar(M ? M.partes.filter(p => p.maq.orden !== P.maq.orden).flatMap(p => p.items.map(i => i.tag)) : []);
  if (M) { const AM = analizar(M, cat); for (const n of A.nets.values()) n.label = AM.netOf(n.keys[0])?.label ?? n.label; } // marcas seguidas en toda la máquina
  for (const w of P.wires) {
    const n = A.netOf(w.a); if (!n) continue; if (w.ac) w.color = colorDe(n.pot);
    if (w.am) { const ca = [w.a, w.b].map(k => C(IT(unK(k)[0]))), ps = ca.find(c => c?.kind === 'psu'), dc = ['+24', '0V', 'S', 'ASi+', 'ASi-'].includes(n.pot); w.mm = n.pot === 'PE' ? 2.5 : dc ? (ps && n.pot !== 'S' ? seccionPara(ps.amp, P.temp, 1.5) : seccionPara(n.prot, P.temp, .75) || .75) : seccionPara(n.prot || aguasAbajo(w, n), P.temp, 1.5) || 2.5; }
  }
}
let encAnt = '';
function recalcular() { autos(); R = rutear(P, cat); REV = revisar(P, cat, A, R); hojas = null; pintarTodo(); const e = JSON.stringify([P.enc.w, P.enc.h, P.enc.d]); if (e !== encAnt) { encAnt = e; vista?.encuadrar(vista.ultima); } }
function commit(f, que) { hist.push(JSON.stringify(P)); if (hist.length > 80) hist.shift(); fut = []; f(); if (sel && !existe(sel)) sel = null; recalcular(); guardar(); if (que) { const t = typeof que === 'function' ? que() : que; if (t) aviso(t); } }
const existe = s => s.t === 'item' ? IT(s.id) : s.t === 'wire' ? P.wires.some(w => w.id === s.id) : s.t === 'rail' ? P.rails.some(w => w.id === s.id) : P.ducts.some(w => w.id === s.id);
function mover(de, a) { if (!de.length) return; a.push(JSON.stringify(P)); P = JSON.parse(de.pop()); if (sel && !existe(sel)) sel = null; if (modo?.t === 'cable') modo.a = null; recalcular(); guardar(); }
function abrir(p, id) { if (tG) { clearTimeout(tG); volcar(); } vT = 0; P = p; P.bom ||= []; placasLaterales(P); pid = id; hist = []; fut = []; sel = null; modo = null; folio = 0; recalcular(); vista?.encuadrar('iso'); }

/* ---------- guardado ---------- */
let tG = 0, vT = 0, escribiendo = false, pend = false; const LS = 'tablero3d:';
const est = t => { $('#estado').textContent = t; };
function guardar() { est('Sin guardar'); clearTimeout(tG); tG = setTimeout(volcar, 900); }
async function volcar() {
  tG = 0; if (escribiendo) { pend = true; return; } escribiendo = true;
  if (pid && caps.db) { const q = proyectos.find(p => p.id === pid); if (q && vT && q.t > vT && q.json !== JSON.stringify(P)) { pid = null; P.name += ' (copia)'; pintarTodo(); aviso('Este tablero cambió en otro lugar mientras lo editabas. Guardé lo tuyo como copia para no perder nada.', 8000); } }
  pid ||= nid('p'); const id = pid, d = { name: P.name, n: P.items.length, t: Date.now(), json: JSON.stringify(P), ...(P.maq ? { maq: P.maq } : {}) }; vT = d.t;
  try { if (caps.db) await caps.db.doc('proyectos/' + id).set(d); else { localStorage.setItem(LS + id, JSON.stringify(d)); proyectos = locales(); } try { localStorage.setItem(LS + 'ultimo', id); } catch { } est('Guardado'); }
  catch (e) { est('No se guardó'); aviso('No se pudo guardar: ' + (e?.message || 'error desconocido') + '. Descarga el proyecto como respaldo desde el menú Proyectos.', 8000); }
  escribiendo = false; if (pend) { pend = false; volcar(); }
}
/* el tablero abierto cambió fuera de esta página: se carga lo nuevo y Deshacer vuelve a lo anterior */
function alDia() {
  const q = pid && proyectos.find(p => p.id === pid); if (!q || !(q.t > vT) || tG || escribiendo) return; const antes = JSON.stringify(P); vT = q.t; if (q.json === antes) return;
  let n; try { n = JSON.parse(q.json); } catch { return; } hist.push(antes); fut = []; P = n; P.bom ||= []; placasLaterales(P); if (sel && !existe(sel)) sel = null; modo = null; recalcular(); est('Guardado'); aviso('Cargué la versión más nueva de este tablero. Con Deshacer vuelves a la anterior.', 6000);
}
const locales = () => { const o = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LS + 'p')) o.push({ id: k.slice(LS.length), ...JSON.parse(localStorage.getItem(k)) }); } } catch { } return o.sort((a, b) => b.t - a.t); };
async function bajar(filename, data) { // solo entrega si el usuario acepta
  if (caps.dl) { try { await caps.dl.save({ filename, data }); aviso('Archivo entregado: ' + filename); } catch (e) { if (e?.code !== 'declined') aviso('No se pudo descargar: ' + (e?.message || e?.code)); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
const nomArch = s => (P.rot.plano || P.name || 'tablero').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') + s;

/* ---------- pintado ---------- */
const TABS = [['tablero', 'Tablero'], ['plano', 'Plano'], ['listas', 'Listas'], ['revision', 'Revisión']];
function pintarTodo() {
  document.title = 'Diseñador de tableros 3D'; pintarMaq(); $('#nombre-proyecto').textContent = P.name; $('#btn-deshacer').disabled = !hist.length; $('#btn-rehacer').disabled = !fut.length;
  const g = REV.filter(r => r.sev > 0).length; $('#tabs').innerHTML = TABS.map(([k, t]) => `<button role="tab" id="tab-${k}" data-a="tab" data-v="${k}" aria-selected="${tab === k}">${t}${k === 'revision' && g ? `<b>${g}</b>` : ''}</button>`).join('');
  for (const [k] of TABS) $('#v-' + k).hidden = k !== tab; $('.pie').classList.toggle('no', tab !== 'tablero');
  if (tab === 'tablero') { pintar3D(); pintarCat(); pintarProp(); pintarHerr(); pintarModo(); } else if (tab === 'plano') pintarPlano(); else if (tab === 'listas') pintarListas(); else pintarRev();
}
addEventListener('textura', () => vista?.pintar());
function pintar3D() { if (!vista) return; if (P.enc.tipo === 'omnicore') import('./modelos.js').then(M => M.cargarOmni()).then(n => n && pintar3D()); vista.construir(P, cat, A, R, { sel, puerta: op.puerta, tapas: op.tapas, cables: op.cables, marcas: op.marcas, bornes: modo?.t === 'cable', inicio: modo?.a, mallas }); }
function pintarHerr() {
  const b = (id, a, t, on, x = '') => `<button class="bt" id="${id}" data-a="${a}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} ${x}>${t}</button>`;
  $('#herr').innerHTML = b('h-cable', 'cablear', 'Cablear', modo?.t === 'cable') + b('h-iso', 'camara', '3D', undefined, 'data-v="iso"') + b('h-fr', 'camara', 'Frente', undefined, 'data-v="frente"') + (P.enc.lat ? b('h-pi', 'camara', 'Pared izq.', undefined, 'data-v="izq"') + b('h-pd', 'camara', 'Pared der.', undefined, 'data-v="der"') : '') + b('h-cab', 'verCables', 'Cables', op.cables) + b('h-mar', 'verMarcas', 'Marcas', op.marcas) + b('h-tap', 'verTapas', 'Tapas', op.tapas) + `<select class="sel" id="h-puerta" aria-label="Puerta">${[['retirada', 'Sin puerta'], ['transparente', 'Puerta transparente'], ['cerrada', 'Puerta cerrada']].map(([v, t]) => `<option value="${v}" ${op.puerta === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  document.body.classList.toggle('cableando', modo?.t === 'cable'); document.body.classList.toggle('colocando', modo?.t === 'poner');
}
const ultimos = () => (modo?.ult || []).map(id => P.wires.find(w => w.id === id)).filter(Boolean);
const nomK = k => { const [i, t] = unK(k), it = IT(i); return it ? `${nomItem(it)}:${t.trim()}` : '?'; };
const opt = (v, t, s) => `<option value="${esc(v)}" ${String(v) === String(s) ? 'selected' : ''}>${esc(t)}</option>`;
const opMM = (s, auto) => (auto ? opt('auto', 'Automática', s) : '') + MM.map(m => opt(m, nn(m) + ' mm²', s)).join(''), opCol = (s, auto) => (auto ? opt('auto', 'Automático', s) : '') + Object.keys(COL).map(c => opt(c, c, s)).join(''), opTer = s => Object.entries(TERMINALES).map(([k, t]) => opt(k, t, s)).join('');
function pintarModo() {
  const m = $('#modo'); m.hidden = !modo; if (!modo) return;
  if (modo.t === 'poner') { const c = cat.get(modo.ref); m.innerHTML = `<p><b>${esc(c.name)}</b><br>${c.estr ? 'Toca dónde va dentro del tablero.' : c.mount === 'piso' ? 'Toca en qué punto del fondo del gabinete va.' : c.mount === 'door' ? 'Toca el punto de la puerta donde va.' : c.mount === 'field' ? 'Queda fuera del tablero, abajo.' : c.mount === 'plate' ? 'Toca la placa donde va.' : 'Toca el riel donde va.'}</p>${c.estr ? '' : `<label>Cantidad<br><input class="in" type="number" id="m-cant" min="1" max="60" value="${modo.n || 1}"></label>`}<button class="bt pri" id="m-hueco" data-a="hueco">Poner en el primer hueco</button><button class="bt" id="m-fin" data-a="finModo">Cancelar</button>`; return; }
  const ult = ultimos(), na = modo.a && A.netOf(modo.a), corr = !modo.a && ult.length;
  m.innerHTML = `<p>${modo.a ? `Desde <b>${esc(nomK(modo.a))}</b>. Toca el borne de destino.` : 'Toca el borne donde parte el cable.'}</p><label>${corr ? `Marca de ${esc(nomK(ult[0].b))}` : 'Marca'}<br><input class="in" id="c-num" autocomplete="off" value="${esc(corr ? ult.map(w => A.netOf(w.a)?.label).join(', ') : cab.num)}" placeholder="${esc(na?.wires.length ? na.label : 'Automática')}"></label><label>Sección<br><select class="sel" id="c-mm">${opMM(cab.mm, 1)}</select></label><label>Color<br><select class="sel" id="c-color">${opCol(cab.color, 1)}</select></label><label>Terminal<br><select class="sel" id="c-f">${opTer(cab.f)}</select></label><label>Conductores<br><select class="sel" id="c-n">${[1, 2, 3, 4].map(n => opt(n, n === 1 ? '1' : `${n} en paralelo`, cab.n)).join('')}</select></label>${modo.a ? '<button class="bt" id="c-otro" data-a="otroInicio">Cambiar inicio</button>' : ''}<button class="bt pri" id="m-fin" data-a="finModo">Terminar</button>`;
}

/* ---------- catálogo ---------- */
const sinT = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let abierta = 'Protección', origen = 'cat';
const FOTOS = new Map(); let turno = 0;
const TANDA = 60; let ver = TANDA, asoc = null, ultMalla = null; // tarjetas a la vista por categoría o búsqueda; el resto se agrega al bajar
const claveFoto = c => { const j = Map.prototype.get.call(mallas, c.id); return [c.id, c.w, c.h, c.d, c.name, c.brand, c.code, j ? j.de || true : mallas.pend.has(c.id)].join('|'); };
async function mallaFoto(m) { if (ultMalla?.m !== m) { ultMalla = null; const j = await fetch(`modelos/${m}.json`).then(r => r.ok ? r.json() : null).catch(() => null); ultMalla = { m, j }; } return ultMalla.j; } // la foto usa el 3D del fabricante y lo suelta: solo guarda el último
function fotos() { // dibuja de a una las fotos de las tarjetas a la vista
  masTarjetas(); if (turno || !V) return;
  const f = async () => {
    const t0 = performance.now(); let queda = false;
    for (const e of document.querySelectorAll('#cat .mini[data-foto]')) {
      const b = e.getBoundingClientRect(); if (!b.height || b.top > innerHeight + 200 || b.bottom < -200) continue; if (performance.now() - t0 > 12) { queda = true; break; }
      const c = cat.get(e.dataset.foto), id = e.dataset.foto; e.removeAttribute('data-foto'); if (!c) continue;
      try { const k = claveFoto(c); if (!FOTOS.has(k)) { const m = !mallas.has(id) && mallas.pend.get(id), j = m && await mallaFoto(m); FOTOS.set(k, V.miniatura(c, m ? { get: () => j || undefined } : mallas)); if (m) queda = true; } const d = e.isConnected ? e : document.getElementById('k-' + id)?.querySelector('.mini'); if (d) { d.removeAttribute('data-foto'); d.innerHTML = `<img alt="" src="${FOTOS.get(k)}">`; } } catch { }
      if (queda) break;
    }
    turno = queda ? setTimeout(f, 30) : 0; if (!queda) ultMalla = null;
  }; turno = setTimeout(f, 30);
}
const tarjetas = l => l.slice(0, ver).map(tarjeta).join('') + (l.length > ver ? `<button class="bt" id="mas-c" data-a="masComp">Ver más, quedan ${l.length - ver}</button>` : '');
function masTarjetas(ya) { // agrega la tanda siguiente cuando el final de la lista se acerca
  const b = $('#mas-c'); if (!b) return; const q = b.getBoundingClientRect(); if (!ya && (!q.height || q.top > innerHeight + 300)) return;
  const l = deLista(), n = ver; ver += TANDA; b.insertAdjacentHTML('beforebegin', l.slice(n, ver).map(tarjeta).join('')); if (l.length > ver) b.textContent = `Ver más, quedan ${l.length - ver}`; else b.remove();
}
function tarjeta(c) { const m = 38 / Math.max(c.w, c.h, 40), im = c.img?.[0] || FOTOS.get(claveFoto(c)); return `<button class="comp" id="k-${esc(c.id)}" data-a="elegir" data-v="${esc(c.id)}" aria-pressed="${modo?.t === 'poner' && modo.ref === c.id}"><span class="mini" aria-hidden="true" ${im ? '' : `data-foto="${esc(c.id)}"`}>${im ? `<img alt="" src="${im}">` : `<i style="width:${Math.max(4, c.w * m)}px;height:${Math.max(4, c.h * m)}px"></i>`}</span><div>${esc(c.name)}<small>${esc([c.brand, codigo(c, c.def)].filter(Boolean).join(' '))}</small><small>${esc([c.estr ? '' : `${nn(c.w)} mm`, mallas.has(c.id) || mallas.pend.has(c.id) ? c.propio ? '3D propio' : '3D del fabricante' : ''].filter(Boolean).join(' · '))}</small></div></button>`; }
const restan = b => Math.max(0, b.cant - P.items.filter(i => i.bom === b.id).length);
function pintarCat() {
  const y = $('#cat').scrollTop, foco = document.activeElement?.id, q = sinT(busca.trim()), todos = [...cat.values()];
  let h = `<div class="cabcat"><div class="seg"><button class="bt" id="o-cat" data-a="origen" data-v="cat" aria-pressed="${origen === 'cat'}">Catálogo</button><button class="bt" id="o-bom" data-a="origen" data-v="bom" aria-pressed="${origen === 'bom'}">BOM${P.bom.length ? ` (${P.bom.filter(b => b.ref && restan(b)).length})` : ''}</button></div>${origen === 'cat' ? `<input class="in" id="buscar" type="search" placeholder="Buscar componente o código" aria-label="Buscar componente o código" value="${esc(busca)}">` : ''}</div><div id="cat-lista">`;
  h += origen === 'cat' ? listaCat(q, todos) : listaBom(); $('#cat').innerHTML = h + '</div>'; $('#cat').scrollTop = y; fotos(); if (foco && $('#cat').querySelector('#' + CSS.escape(foco))) document.getElementById(foco).focus({ preventScroll: true });
}
const buscarEn = (q, todos) => { const ps = q.split(/\s+/), pl = s => s.replace(/[^a-z0-9]/g, ''); return todos.filter(c => { const s = sinT(`${c.name} ${c.desc} ${c.brand} ${c.code} ${Object.values(c.cods || {}).join(' ')}`), u = pl(s); return ps.every(w => s.includes(w) || w.length > 4 && pl(w).length > 4 && u.includes(pl(w))); }); };
const deLista = () => { const q = sinT(busca.trim()), l = [...cat.values()]; return q ? buscarEn(q, l) : l.filter(c => c.cat === abierta); };
function listaCat(q, todos) {
  if (q) { const r = buscarEn(q, todos); return r.length ? tarjetas(r) : `<p class="nota">Nada coincide con «${esc(busca)}».</p><button class="bt" id="nuevo-c" data-a="nuevoComp">Crear componente</button>`; }
  return CATS.map(k => { const l = todos.filter(c => c.cat === k); return `<details data-cat="${k}" ${abierta === k ? 'open' : ''}><summary>${k}<span>${l.length}</span></summary><div class="cartas">${abierta === k ? tarjetas(l) : ''}</div>${k === 'Mis componentes' ? '<button class="bt" id="nuevo-c" data-a="nuevoComp">Crear componente o cargar STEP</button>' : ''}</details>`; }).join('');
}
function listaBom() {
  let h = `<div class="fila"><button class="bt" id="b-drive" data-a="bomDrive">Buscar en Drive</button><button class="bt" id="b-file" data-a="bomArchivo">Subir Excel o CSV</button></div>`;
  if (!P.bom.length) return h + '<p class="nota">Carga el BOM del proyecto y aparecerán aquí sus componentes listos para poner en el tablero.</p>';
  const si = P.bom.filter(b => b.ref && cat.has(b.ref)), no = P.bom.filter(b => !b.ref || !cat.has(b.ref));
  h += `<p class="nota">${esc(P.bomNom || '')}</p>` + si.map(b => { const r = restan(b), c = cat.get(b.ref); return `<button class="comp" id="b-${b.id}" data-a="ponerBom" data-v="${b.id}" ${r ? '' : 'disabled'} aria-pressed="${modo?.bom === b.id}"><div>${esc(b.desc)}<small>${esc([b.cod, r ? `quedan ${r} de ${b.cant}` : 'todo puesto', 'como ' + c.name].filter(Boolean).join(' · '))}</small></div></button>`; }).join('');
  if (no.length) h += `<details id="b-no" ${no.some(b => b.id === asoc) ? 'open' : ''}><summary>Sin modelo asociado<span>${no.length}</span></summary><p class="nota">Cables, accesorios o equipos que no reconocí. Asocia los que van en el tablero.</p>${no.map(b => b.id !== asoc ? `<div class="campo">${esc(b.desc)} ${b.cod ? `(${esc(b.cod)})` : ''} x${nn(b.cant)}<button class="bt" id="as-${b.id}" data-a="asociarBom" data-v="${b.id}">Asociar a un componente</button></div>` : `<label class="campo">${esc(b.desc)} ${b.cod ? `(${esc(b.cod)})` : ''} x${nn(b.cant)}<select class="sel" data-c="asociar" data-v="${b.id}" id="as-${b.id}"><option value="">No va en el tablero</option><option value="+">Crear componente nuevo</option>${[...cat.values()].filter(c => !c.estr).map(c => opt(c.id, c.name)).join('')}</select></label>`).join('')}</details>`;
  return h + '<button class="bt pel" id="b-quitar" data-a="bomQuitar">Quitar este BOM</button>';
}

/* ---------- propiedades ---------- */
const num = (id, t, v, x = '') => `<label class="campo">${t}<input class="in" type="number" id="${id}" data-c="p" value="${v}" ${x}></label>`, txt = (id, t, v, x = '') => `<label class="campo">${t}<input class="in" id="${id}" data-c="p" value="${esc(v ?? '')}" ${x}></label>`, sl = (id, t, o) => `<label class="campo">${t}<select class="sel" id="${id}" data-c="p">${o}</select></label>`;
const pto = c => `<span class="pt" style="background:${COL[c] || '#888'}"></span>`;
function pintarProp() {
  const el = $('#prop'), y = el.scrollTop, foco = document.activeElement?.id; let h = '';
  if (!sel) {
    const e = P.enc, r = P.rot, l = R.lleno; const lib = P.rails.map((x, i) => `Riel ${i + 1}: ${Math.round(x.len - P.items.filter(t => t.rail === x.id && C(t)).reduce((s, t) => s + C(t).w, 0))} mm libres`).join('<br>');
    h = `<h2>Proyecto</h2>${txt('p-name', 'Nombre', P.name)}<label class="campo">Marca de los cables<select class="sel" id="p-cab" data-c="p">${Object.entries(MARCAS_CABLE).map(([k, m]) => opt(k, m.nombre, P.cables || '')).join('')}</select></label>${P.cables === 'covisa' ? '<p class="nota">Covifree viene en blanco, rojo, verde, azul y negro hasta 4 mm²; sobre esa sección, solo negro.</p>' : ''}<h3>Gabinete</h3>${P.enc.tipo === 'omnicore' ? '<p class="nota">El propio ABB OmniCore V250XT, 650 x 475 x 960 mm, con su 3D oficial y la puerta abierta. Los equipos de fábrica salen en su lugar; el riel libre de la puerta es para los tuyos.</p>' : ''}<div ${P.enc.tipo === 'omnicore' ? 'hidden' : ''}><label class="campo">Medida comercial<select class="sel" id="g-pre" data-c="p">${opt('', 'A medida', '')}${GABS.map(g => opt(g.join('x'), `${g[0]} x ${g[1]} x ${g[2]} mm`, `${e.w}x${e.h}x${e.d}`)).join('')}</select></label><div class="tres">${num('g-w', 'Ancho', e.w, 'min="200" max="3000"')}${num('g-h', 'Alto', e.h, 'min="200" max="2400"')}${num('g-d', 'Fondo', e.d, 'min="120" max="1000"')}</div></div><button class="bt" id="g-red" data-a="redistribuir" ${P.enc.abierto ? 'hidden' : ''}>Redistribuir rieles y canaletas</button><p class="nota">${lib}</p><h3>Para tus simulaciones</h3><div class="fila"><button class="bt pri" id="g-sim" data-a="elegirSim">Enviar a simulación</button><button class="bt" id="g-3d" data-a="exportar3D">Descargar 3D</button></div>${sl('g-t', 'Temperatura interior', Object.keys(FTEMP).map(t => opt(t, t + ' °C', P.temp)).join(''))}<h3>Rótulo del plano</h3>${txt('r-cliente', 'Cliente', r.cliente)}${txt('r-proyecto', 'Proyecto', r.proyecto)}<div class="dos">${txt('r-plano', 'Plano N°', r.plano)}${txt('r-rev', 'Revisión', r.rev)}</div>${txt('r-rev_desc', 'Descripción de la revisión', r.rev_desc)}<div class="dos">${txt('r-autor', 'Dibujó', r.autor)}${txt('r-diseno', 'Diseñó', r.diseno)}${txt('r-reviso', 'Revisó', r.reviso)}${txt('r-aprobo', 'Aprobó', r.aprobo)}</div>`;
  } else if (sel.t === 'item') {
    const it = IT(sel.id), c = C(it), campo = c.mount === 'field';
    h = `<h2>${esc(nomItem(it) || c.name)}</h2><p class="nota">${esc([c.desc, c.brand, it.cod || codigo(c, it.o)].filter(Boolean).join(' · '))}</p>`;
    if (c.kind !== 'tope') h += `<div class="${c.block ? 'dos' : ''}">${txt('i-tag', c.block ? 'Bornera' : 'Etiqueta', it.tag)}${c.block ? num('i-pos', 'Número', it.pos || '', 'min="1"') : ''}</div>`;
    for (const [k, v] of Object.entries(c.opts || {})) h += sl('o-' + k, { In: 'Corriente nominal (A)', curva: 'Curva', sens: 'Sensibilidad (S = selectivo)', ir: 'Regulación Ir (x In)', tipo: 'Clase', mando: 'Mando', color: 'Color' }[k] || k, v.map(x => opt(x, nn(x), it.o?.[k])).join(''));
    if (sinCodigo(c, it.o) && !it.cod) h += '<p class="nota">El fabricante no tiene esta combinación en su catálogo. Cambia la corriente u otra opción.</p>';
    if (c.opts?.ir) h += `<p class="nota">Regulado a ${nn(corriente(c, it.o))} A.</p>`;
    if (c.block) h += `<label class="campo">Puente<select class="sel" id="i-pte" data-c="p">${opt('', 'Sin puente', it.pte || '')}${P.items.filter(x => x !== it && C(x)?.block && x.tag === it.tag && Math.abs((x.pos || 0) - (it.pos || 0)) < 3).map(x => opt(x.id, 'Con ' + nomItem(x), it.pte || '')).join('')}</select></label>`;
    if (c.pte && it.rail) { const fila = filaDePuente(P, cat, it), rg = l => `${esc(nomItem(l[0]))} a ${esc(nomItem(l.at(-1)))}`; h += '<h3>Puentes</h3>' + (fila.length < 2 ? '<p class="nota">Pega otro equipo igual a este en el riel para poder puentearlos.</p>' : `<table class="bor"><tbody>${c.pte.map((t, i) => { const l = tiraPuente(P, cat, it, t), hay = l.length > 1; return `<tr><td>${esc(t)}</td><td>${hay ? 'Unidos ' + rg(l) : '<span class="nota">Sin puente</span>'}</td><td>${hay && l.length >= fila.length ? '' : `<button class="lk" data-a="puente" data-v="${esc(t)}" id="pt-${i}">Unir ${rg(fila)}</button>`}${hay ? ` <button class="lk" data-a="sinPuente" data-v="${esc(t)}" id="pq-${i}">Quitar</button>` : ''}</td></tr>`; }).join('')}</tbody></table>`); }
    if (c.poles && !c.propio) h += `<label class="campo">Cambiar por<select class="sel" id="i-camb" data-c="p">${opt('', 'Elegir otro equipo', '')}${[...cat.values()].filter(x => x !== c && x.poles === c.poles && x.sym === 'polos' && ['din', 'plate'].includes(x.mount)).map(x => opt(x.id, x.name, '')).join('')}</select></label>`;
    if (!campo) h += `<h3>Giro</h3><div class="dos">${sl('i-giro', 'Sobre la placa', [0, 90, 180, 270].map(g => opt(g, g + '°', c.giro || 0)).join(''))}${sl('i-canto', 'Cara contra la placa', opt('', 'La trasera', c.canto ? 'c' : '') + opt('c', 'El costado', c.canto ? 'c' : ''))}</div><button class="bt" id="i-rot" data-a="girarEquipo">Girar 90° (tecla R)</button>`;
    h += campo ? num('i-dist', 'Distancia al tablero (m)', it.dist ?? 5, 'min="0" step="0.5"') : c.mount === 'din' ? `<div class="dos">${sl('i-rail', 'Riel', P.rails.map((r, i) => opt(r.id, 'Riel ' + (i + 1), it.rail)).join(''))}${num('i-x', 'Centro X (mm)', +it.x.toFixed(1), 'step="0.1"')}</div>` : c.mount === 'piso' ? num('i-x', 'Centro X (mm)', Math.round(it.x)) : `<div class="dos">${num('i-x', 'Centro X (mm)', Math.round(it.x))}${num('i-y', 'Centro Y (mm)', Math.round(it.y))}</div>`;
    if (c.mount === 'plate' && estorban(P, cat, it.x, it.y, c).length) h += `<p class="nota am">Está encima de un riel, una canaleta u otro equipo.</p><button class="bt" id="i-esp" data-a="hacerSitio">Hacerle espacio</button>`;
    h += txt('i-cod', 'Código para la lista', it.cod || '', `placeholder="${esc(codigo(c, it.o) || 'Sin código')}"`);
    h += `<div class="fila"><button class="bt" id="i-dup" data-a="duplicar">Duplicar</button><button class="bt pel" id="i-del" data-a="borrar">Eliminar</button></div>`;
    const ts = [...c.top, ...c.bot]; if (ts.length) {
      h += `<h3>Bornes</h3><table class="bor"><tbody>${ts.map((t, i) => { const k = K(it.id, t), w = P.wires.filter(w => w.a === k || w.b === k), n = A.netOf(k); return `<tr><td>${esc(t.trim())}${w.length && n?.label ? `<small class="mar">${esc(n.label)}</small>` : ''}</td><td>${w.map(w => `<button class="lk" data-a="selCable" data-v="${w.id}" id="bw-${i}-${w.id}">${pto(w.color)}${esc(nomK(w.a === k ? w.b : w.a))}</button>`).join('<br>') || `<span class="nota">${n?.pot && n.pot !== 'S' ? esc(POTNOM[n.pot]) : 'Libre'}</span>`}</td><td><button class="lk" data-a="desde" data-v="${esc(k)}" id="bd-${i}">Conectar</button></td></tr>`; }).join('')}</tbody></table>`;
      h += `<h3>Conectar por lista</h3><div class="dos">${`<label class="campo">Borne<select class="sel" id="l-a">${ts.map(t => opt(t, t.trim())).join('')}</select></label>`}<label class="campo">Con el equipo<select class="sel" id="l-i" data-c="listaEq"><option value="">Elegir</option>${P.items.filter(x => x !== it && C(x) && C(x).kind !== 'tope').map(x => opt(x.id, nomItem(x))).join('')}</select></label></div><label class="campo">Borne de destino<select class="sel" id="l-b"></select></label><button class="bt" id="l-ok" data-a="conectarLista">Conectar</button>`;
    }
    if (c.img) h += `<h3>Foto del equipo</h3>${c.img.map(u => `<img class="real" alt="Foto de ${esc(c.name)}" src="${u}" onerror="this.remove()">`).join('')}<p class="nota">Foto: KUKA.</p>`;
    h += `<h3>Modelo 3D</h3><p class="nota ${c.conf || c.propio ? '' : 'am'}">${nn(c.w)} x ${nn(c.h)} x ${nn(c.d)} mm${c.conf || c.propio ? '' : '. Medida por confirmar con la ficha del fabricante.'}</p><button class="bt" id="i-3d" data-a="cambiar3D" data-v="${esc(c.id)}">Cambiar medidas o cargar STEP</button>`;
  } else if (sel.t === 'wire') {
    const w = P.wires.find(w => w.id === sel.id), n = A.netOf(w.a), [ia] = unK(w.a), [ib] = unK(w.b);
    h = `<h2>${pto(w.color)}${esc(n?.label || 'Conductor')}</h2><p class="nota">${esc(POTNOM[n?.pot] || '')}${n?.prot ? `, protegido a ${nn(n.prot)} A` : ''}. Largo estimado ${nn((R.rutas.get(w.id)?.largo || 0) / 1000)} m.</p><p><button class="lk" data-a="selItem" data-v="${ia}" id="w-ia">${esc(nomK(w.a))}</button> a <button class="lk" data-a="selItem" data-v="${ib}" id="w-ib">${esc(nomK(w.b))}</button></p><div class="dos">${sl('w-mm', 'Sección', opMM(w.am ? 'auto' : w.mm, 1))}${sl('w-color', 'Color', opCol(w.ac ? 'auto' : w.color, 1))}</div>${w.am ? `<p class="nota">Sección calculada: ${nn(w.mm)} mm²</p>` : ''}${sl('w-fa', 'Terminal en ' + esc(nomK(w.a)), opTer(w.fa))}${sl('w-fb', 'Terminal en ' + esc(nomK(w.b)), opTer(w.fb))}${txt('w-num', 'Marca', w.num || '', `placeholder="${esc(n?.label || '')}" autocomplete="off"`)}<p class="nota">${w.num ? 'Marca escrita por ti. Bórrala para volver a la automática.' : 'Marca automática. Escribe otra para cambiarla.'}${n?.wires.length > 1 ? ` La llevan los ${n.wires.length} cables unidos a este punto.` : ''}</p>${num('w-extra', 'Holgura (mm)', w.extra ?? 40, 'min="0" step="10"')}<div class="fila"><button class="bt pel" id="w-del" data-a="borrar">Eliminar conductor</button></div>`;
  } else if (sel.t === 'rail') {
    const r = P.rails.find(x => x.id === sel.id); h = `<h2>Riel ${P.rails.indexOf(r) + 1}</h2><label class="campo">Perfil<select class="sel" id="s-tipo" data-c="p">${Object.entries(RIELES).map(([k, t]) => opt(k, t.nombre, r.tipo || '35x7.5')).join('')}</select></label><div class="tres">${num('s-x', 'X (mm)', Math.round(r.x))}${num('s-y', 'Y (mm)', Math.round(r.y))}${num('s-len', 'Largo', Math.round(r.len), 'min="40"')}</div><p class="nota">Al cambiar la altura, los componentes se mueven con el riel.</p><div class="fila"><button class="bt" id="s-comp" data-a="compactar">Juntar a la izquierda</button><button class="bt pel" id="s-del" data-a="borrar">Eliminar riel y su contenido</button></div>`;
  } else {
    const d = P.ducts.find(x => x.id === sel.id), l = R.lleno.get(d.id) || 0; h = `<h2>Canaleta ${d.w}x${d.h}</h2><p class="nota ${l > 60 ? 'am' : ''}">Ocupación: ${Math.round(l)} %</p><div class="tres">${num('s-x', 'X (mm)', Math.round(d.x))}${num('s-y', 'Y (mm)', Math.round(d.y))}${num('s-len', 'Largo', Math.round(d.len), 'min="40"')}</div><div class="dos">${num('s-w', 'Ancho', d.w, 'min="15"')}${num('s-h', 'Alto', d.h, 'min="25"')}</div><div class="fila"><button class="bt" id="s-gir" data-a="girarCanal">${d.o === 'h' ? 'Poner vertical' : 'Poner horizontal'}</button><button class="bt pel" id="s-del" data-a="borrar">Eliminar canaleta</button></div>`;
  }
  el.innerHTML = h; el.scrollTop = y; if (foco) { const f = document.getElementById(foco); if (f && el.contains(f)) f.focus({ preventScroll: true }); }
}
function cambioProp(id, v) {
  const n = parseFloat(String(v).replace(',', '.')), ok = isFinite(n);
  commit(() => {
    if (id === 's-tipo') { const r = P.rails.find(x => x.id === sel.id); if (r) r.tipo = v; } else if (id === 'p-cab') P.cables = v; else if (id === 'p-name') P.name = v.trim() || 'Tablero'; else if (id === 'g-t') P.temp = n; else if (id.startsWith('r-')) P.rot[id.slice(2)] = v.trim();
    else if (id === 'g-pre') { if (v) { const [w, h, d] = v.split('x').map(Number); medida(w, h, d); } } else if (/^g-[whd]$/.test(id)) { if (ok) { const e = { ...P.enc, [id[2]]: Math.min(3000, Math.max(120, n)) }; medida(e.w, e.h, e.d); } }
    else if (sel?.t === 'item') {
      const it = IT(sel.id), c = C(it); if (id === 'i-tag') { const viejo = it.tag; if (c.block && it.tag) { for (const x of P.items) if (C(x)?.block && x.tag === viejo) x.tag = v.trim(); } else it.tag = v.trim(); } else if (id === 'i-pos' && ok) it.pos = n; else if (id.startsWith('o-')) { const k = id.slice(2), o = c.opts[k].find(x => String(x) === v); it.o = { ...it.o, [k]: o }; }
      else if (id === 'i-giro') it.ref = conGiro(it.ref, +v, c.canto); else if (id === 'i-canto') it.ref = conGiro(it.ref, c.giro || 0, v === 'c');
      else if (id === 'i-pte') { if (v) it.pte = v; else delete it.pte; } else if (id === 'i-dist' && ok) it.dist = Math.max(0, n); else if (id === 'i-cod') it.cod = v.trim(); else if (id === 'i-y' && ok) it.y = n;
      else if (id === 'i-camb') { if (v) { const n = cambiarEquipo(P, cat, it, v, nid); aviso(n ? `Cambiado por ${cat.get(v).name}. Conservé los cables.` : 'No cabe en ese riel. Mueve otros equipos o agranda el gabinete.', 5000); } }
      else if (id === 'i-rail') { const r = P.rails.find(r => r.id === v), x = encajar(P, cat, r, c.w, it.x, it.id); if (x === null) aviso('No hay espacio en ese riel.'); else { it.rail = v; it.x = x; } }
      else if (id === 'i-x' && ok) { if (c.mount === 'din') { const x = encajar(P, cat, P.rails.find(r => r.id === it.rail), c.w, n, it.id); if (x !== null) it.x = x; } else it.x = n; }
    } else if (sel?.t === 'wire') { const w = P.wires.find(w => w.id === sel.id); if (id === 'w-mm') { w.am = v === 'auto'; if (!w.am) w.mm = n; } else if (id === 'w-color') { w.ac = v === 'auto'; if (!w.ac) w.color = v; } else if (id === 'w-num') { marcar(P, A, w, v); } else if (id === 'w-extra' && ok) w.extra = n; else w[id.slice(2)] = v; }
    else if (sel && ok) { const s = (sel.t === 'rail' ? P.rails : P.ducts).find(x => x.id === sel.id), k = id.slice(2); if (sel.t === 'rail' && k === 'x') for (const it of P.items) if (it.rail === s.id) it.x += n - s.x; s[k] = n; }
  });
}
function medida(w, h, d) { const e = P.enc; if (w === e.w && h === e.h && d === e.d) return; P.enc = { ...e, w, h, d }; delete P.enc.cod; redistribuir(); }
function redistribuir() { // rehace la estructura y vuelve a poner cada equipo en su riel
  const { w, h, d } = P.enc, viejos = P.rails, altos = [], N = estructura(w, h, d); P.rails = N.rails.map((r, i) => viejos[i]?.tipo ? { ...r, tipo: viejos[i].tipo } : r); P.ducts = N.ducts; const din = P.items.filter(i => C(i)?.mount === 'din').sort((a, b) => a.x - b.x), idx = new Map(din.map(i => [i.id, Math.max(0, viejos.findIndex(r => r.id === i.rail))])); let fuera = 0;
  for (const i of din) i.rail = null; for (const i of din) { const k = Math.min(idx.get(i.id), P.rails.length - 1); let ok = false; for (const r of [P.rails[k], ...P.rails]) { const x = encajar(P, cat, r, C(i).w, r.x, i.id); if (x !== null) { i.rail = r.id; i.x = x; ok = true; break; } } if (!ok) { i.rail = P.rails[k].id; i.x = P.rails[k].x + P.rails[k].len + C(i).w / 2; fuera++; } }
  for (const i of P.items) { const c = C(i); if (c?.mount === 'piso') i.x = Math.min(i.x, w - c.w / 2); if (c && ['door', 'plate'].includes(c.mount)) { i.x = Math.min(i.x, w - c.w / 2); i.y = Math.min(i.y, h - c.h / 2); } } if (fuera) setTimeout(() => aviso(`${fuera} componentes no caben en los rieles; agranda el gabinete o muévelos.`, 6000));
}

/* ---------- colocar ---------- */
function destino(c, p, sin) { // punto de la escena -> posición válida
  if (!p) return null; if (c.estr) return { x: p.x, y: p.y, z: 0, ok: true };
  if (c.mount === 'din') { let r = null, b = 1e9; for (const q of P.rails) { const d = Math.abs(q.y - p.y) + Math.max(0, q.x - p.x, p.x - q.x - q.len) * .5; if (d < b) { b = d; r = q; } } if (!r) return { x: p.x, y: p.y, z: 8, ok: false }; const x = encajar(P, cat, r, c.w, p.x, sin); return x === null || b > 260 ? { x: p.x, y: p.y, z: 8, ok: false } : { x, y: r.y, z: 7.5, rail: r.id, ok: true }; }
  if (c.mount === 'field') return { x: Math.round(p.x), y: -170, z: 0, ok: true };
  if (c.mount === 'piso') { const x = Math.round(p.x / 5) * 5; return { x, y: -30, z: Math.round(P.enc.d / 2) - 16, ok: x > c.w / 2 && x < P.enc.w - c.w / 2 }; }
  const x = Math.round(p.x / 5) * 5, y = Math.round(p.y / 5) * 5; return { x, y, z: c.mount === 'door' ? P.enc.d - 2 : 0, ok: x > c.w / 2 - 20 && x < P.enc.w - c.w / 2 + 20 && y > c.h / 2 - 20 && y < P.enc.h - c.h / 2 + 20 };
}
const terDe = k => cab.f === 'puntera' && C(IT(unK(k)[0]))?.ojo ? 'ojo' : cab.f; // las barras de una caja moldeada reciben terminal de ojo
const zDe = c => c.mount === 'door' ? P.enc.d : c.mount === 'din' ? 50 : 20;
function primerHueco(c) { // en la placa: primero libre, luego donde baste cortar rieles o canaletas
  if (c.mount === 'din') { for (const r of P.rails) { const x = encajar(P, cat, r, c.w, r.x); if (x !== null) return { x, rail: r.id, ok: true }; } return null; } if (c.mount === 'field') { const l = P.items.filter(i => C(i)?.mount === 'field'); return { x: l.length ? Math.max(...l.map(i => i.x + C(i).w / 2)) + c.w / 2 + 14 : c.w / 2 + 20, ok: true }; }
  if (c.mount === 'piso') { for (let x = 40 + c.w / 2; x < P.enc.w - c.w / 2 - 20; x += 5) if (!P.items.some(i => C(i)?.mount === 'piso' && Math.abs(i.x - x) < (C(i).w + c.w) / 2 + 8)) return { x, y: -30, ok: true }; return null; }
  for (const niv of c.mount === 'plate' ? [0, 1, 2] : [2]) for (let y = P.enc.h - c.h / 2 - 60; y > c.h / 2; y -= 20) for (let x = c.w / 2 + 60; x < P.enc.w - c.w / 2 - (c.mount === 'plate' ? 60 : 0); x += 20) if (!(niv < 2 && estorban(P, cat, x, y, c, niv ? 25 : 5).some(e => !niv || e.eq || e.d?.o === 'v')) && !P.items.some(i => C(i)?.mount === c.mount && Math.abs(i.x - x) < (C(i).w + c.w) / 2 + 8 && Math.abs(i.y - y) < (C(i).h + c.h) / 2 + 8)) return { x, y, ok: true }; return null; }
function poner(ref, d, cant = 1, bom = null) {
  const c = cat.get(ref); if (!d?.ok) { aviso(c.mount === 'din' ? 'No hay espacio ahí. Acércate a un riel con lugar libre.' : 'Ahí no cabe.'); return; }
  if (c.estr) { commit(() => { const id = nid('s'); if (c.estr === 'rail') P.rails.push({ id, x: Math.max(0, d.x - 150), y: d.y, len: 300, ...(c.riel ? { tipo: c.riel } : {}) }); else P.ducts.push({ id, o: 'h', x: Math.max(0, d.x - 150), y: d.y - c.cw / 2, len: 300, w: c.cw, h: c.ch }); sel = { t: c.estr, id }; modo = null; vista?.fantasma(null); }); return; }
  let n = 0; commit(() => {
    for (let i = 0; i < cant; i++) {
      let q = d; if (i) { if (c.mount === 'din') { const r = P.rails.find(r => r.id === d.rail), x = encajar(P, cat, r, c.w, ult.x + c.w); q = x === null ? primerHueco(c) : { x, rail: r.id, ok: true }; } else q = primerHueco(c); if (!q) break; }
      const it = { id: nid('i'), ref, tag: '', o: { ...(c.def || {}), ...(bom?.o || {}) }, x: q.x }; if (q.rail) it.rail = q.rail; if (q.y !== undefined && c.mount !== 'din') it.y = q.y; if (c.mount === 'field') it.dist = 5; if (bom) { it.bom = bom.id; it.cod = bom.cod || ''; }
      if (c.block) { const v = P.items.filter(x => C(x)?.block), cerca = v.sort((a, b) => Math.abs(a.x - it.x) + (a.rail === it.rail ? 0 : 1e4) - Math.abs(b.x - it.x) - (b.rail === it.rail ? 0 : 1e4))[0]; it.tag = cerca?.rail === it.rail ? cerca.tag : nuevoTag(P, cat, c); it.pos = Math.max(0, ...v.filter(x => x.tag === it.tag).map(x => x.pos || 0)) + 1; } else it.tag = nuevoTag(P, cat, c);
      P.items.push(it); var ult = it; n++; sel = { t: 'item', id: it.id };
    }
    if (bom && !restan(bom) || !bom) { modo = null; vista?.fantasma(null); } else modo.n = 1;
  }, () => n < cant ? `Puse ${n} de ${cant}; no queda espacio.` : ''); if (matchMedia('(max-width:1000px)').matches) panelMovil(null);
}
function empezar(ref, bom) { const c = cat.get(ref); if (!c) return; if (c.mount === 'door' && op.puerta === 'retirada') op.puerta = 'transparente'; modo = { t: 'poner', ref, n: bom ? restan(bom) : 1, bom: bom?.id }; sel = null; vista?.fantasma(c, { id: '', ref, tag: '', o: c.def || {} }, mallas); panelMovil(null); pintarTodo(); }
const bomDe = () => P.bom.find(b => b.id === modo?.bom) || null, cantM = () => Math.min(60, Math.max(1, parseInt($('#m-cant')?.value) || 1));

/* ---------- cablear ---------- */
const textoBorn = ({ puestos: p, faltan }) => { const g = new Map(); for (const i of p) { if (!g.has(i.tag)) g.set(i.tag, []); g.get(i.tag).push(i.pos); } const t = [...g].map(([k, l]) => `${k}:${l.length > 1 ? `${l[0]} a ${l.at(-1)}` : l[0]}`).join(' y '); return [t && `Va a terreno, así que lo pasé por la bornera ${t}.`, faltan && `${faltan === 1 ? 'Un cable quedó' : faltan + ' cables quedaron'} sin bornera: no hay espacio en los rieles o el cable es muy grueso.`].filter(Boolean).join(' '); };
function unir(a, b) {
  const [ia, ta] = unK(a), [ib, tb] = unK(b), ca = C(IT(ia)), cb = C(IT(ib)); const serie = (c, t) => { const l = c.top.includes(t) ? c.top : c.bot; return l.slice(l.indexOf(t)); }, la = serie(ca, ta), lb = serie(cb, tb), n = Math.min(+cab.n, la.length, lb.length), nuevos = [];
  for (let i = 0; i < n; i++) { const x = K(ia, la[i]), y = K(ib, lb[i]); if (x === y || P.wires.some(w => w.a === x && w.b === y || w.a === y && w.b === x)) continue; nuevos.push([x, y]); }
  if (!nuevos.length) { aviso('Esos bornes ya están conectados.'); return; }
  const esc_ = marcasSerie(cab.num, nuevos.length), previa = k => A.netOf(k)?.wires.find(w => w.num)?.num, num = nuevos.map(([x, y], i) => esc_[i] || previa(x) || previa(y) || ''), ids = []; let born = null;
  commit(() => { for (const [x, y] of nuevos) { const id = nid('w'); ids.push(id); P.wires.push({ id, a: x, b: y, mm: cab.mm === 'auto' ? 1.5 : +cab.mm, am: cab.mm === 'auto', color: cab.color === 'auto' ? 'gris' : cab.color, ac: cab.color === 'auto', fa: terDe(x), fb: terDe(y) }); } const N = analizar(P, cat); ids.forEach((id, i) => { if (num[i]) marcar(P, N, P.wires.find(w => w.id === id), num[i]); }); autos(); born = porBornera(P, cat, nid, new Set(ids)); if (born.puestos.length) autos(); cab.num = ''; if (modo) { modo.a = null; modo.ult = ids; } });
  const pu = P.wires.find(w => w.id === ids[0]), red = A.netOf(pu.a), igual = esc_[0] && red.wires.length > nuevos.length;
  const corto = REV.find(r => r.sev === 2); aviso(corto ? corto.msg : born.puestos.length ? textoBorn(born) : born.faltan ? textoBorn(born) : n < +cab.n ? `Conecté ${nuevos.length}; no hay más bornes seguidos.` : igual ? `Los ${red.wires.length} cables de ese punto llevan la marca ${red.label}` : `${nomK(a)} con ${nomK(b)}, marca ${ids.map(id => A.netOf(P.wires.find(w => w.id === id).a)?.label).join(', ')}`, corto ? 7000 : 3600);
}
function tocarBorne(k) { if (!modo.a) { modo.a = k; pintar3D(); pintarModo(); } else if (modo.a === k) { modo.a = null; pintar3D(); pintarModo(); } else unir(modo.a, k); }

/* ---------- lienzo ---------- */
function eventos() {
  const el = $('#lienzo'); let ini = null, arr = null; el.tabIndex = 0;
  el.addEventListener('pointerdown', e => { if (e.button) return; ini = { x: e.clientX, y: e.clientY, id: e.pointerId }; if (modo) return; const h = vista.tocar(e.clientX, e.clientY); if (h?.t === 'item' && (e.pointerType === 'mouse' || sel?.id === h.id)) { vista.ct.enabled = false; arr = { id: h.id, g: vista.items.get(h.id) }; } }, true);
  addEventListener('pointermove', e => {
    if (modo?.t === 'poner' && vista.dentro(e.clientX, e.clientY)) { const c = cat.get(modo.ref); modo.d = destino(c, vista.punto(e.clientX, e.clientY, zDe(c))); vista.moverFantasma(modo.d, modo.d?.ok); }
    const kt = modo?.t === 'cable' && e.pointerType === 'mouse' && vista.dentro(e.clientX, e.clientY) ? vista.borne(e.clientX, e.clientY, 18) : null, tp = $('#tip'); tp.hidden = !kt; if (kt) { const n = A.netOf(kt); tp.textContent = nomK(kt) + (n?.pot ? ` (${n.label || POTNOM[n.pot]})` : ''); tp.style.left = Math.min(e.clientX + 14, innerWidth - 190) + 'px'; tp.style.top = e.clientY - 34 + 'px'; }
    if (arr && ini && (arr.on || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 6)) { arr.on = true; const it = IT(arr.id), c = C(it); arr.d = destino(c, vista.punto(e.clientX, e.clientY, zDe(c)), it.id); if (arr.d) { vista.colocar(arr.g, arr.d); if (vista.marco) vista.marco.visible = false; vista.pintar(); } }
  });
  addEventListener('pointerup', e => {
    if (!ini) return; const mv = Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 6, a = arr; ini = null; arr = null; vista.ct.enabled = true;
    if (a?.on) { const it = IT(a.id); if (a.d?.ok) commit(() => { it.x = a.d.x; if (a.d.rail) it.rail = a.d.rail; else if (C(it).mount !== 'field') it.y = a.d.y; sel = { t: 'item', id: it.id }; }); else { aviso('Ahí no cabe.'); pintar3D(); } return; }
    if (mv || !vista.dentro(e.clientX, e.clientY)) return;
    if (modo?.t === 'poner') { const c = cat.get(modo.ref); poner(modo.ref, destino(c, vista.punto(e.clientX, e.clientY, zDe(c))), cantM(), bomDe()); return; }
    if (modo?.t === 'cable') { const k = vista.borne(e.clientX, e.clientY, e.pointerType === 'mouse' ? 18 : 30); if (k) tocarBorne(k); return; }
    sel = vista.tocar(e.clientX, e.clientY); pintar3D(); pintarProp(); if (sel) panelMovil('prop'); else panelMovil(null);
  }); addEventListener('pointercancel', () => { ini = arr = null; vista.ct.enabled = true; });
  /* arrastrar desde el catálogo con el mouse */
  let sac = null; $('#cat').addEventListener('pointerdown', e => { const b = e.target.closest('[data-a=elegir],[data-a=ponerBom]'); if (b && e.pointerType === 'mouse' && !b.disabled) sac = { b, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => { if (sac && !sac.on && Math.hypot(e.clientX - sac.x, e.clientY - sac.y) > 8) { sac.on = true; const v = sac.b.dataset.v, b = sac.b.dataset.a === 'ponerBom' ? P.bom.find(x => x.id === v) : null; empezar(b ? b.ref : v, b); modo.n = 1; pintarModo(); } });
  addEventListener('pointerup', e => { const s = sac; sac = null; if (s?.on) { saltar = true; setTimeout(() => { saltar = false; }); if (vista.dentro(e.clientX, e.clientY) && modo?.t === 'poner') { const c = cat.get(modo.ref); poner(modo.ref, destino(c, vista.punto(e.clientX, e.clientY, zDe(c))), 1, bomDe()); } } });
}
let saltar = false;
function panelMovil(k) { panel = k; for (const p of ['cat', 'prop']) { $('#' + p).classList.toggle('abierto', p === k); $('#pie-' + p).setAttribute('aria-pressed', p === k); } fotos(); }

/* ---------- plano ---------- */
// en una máquina de varios tableros el plano es uno solo, con todos
function maquina() {
  const m = P.maq; if (!m) return null;
  const l = proyectos.filter(p => p.maq?.id === m.id && p.id !== pid).map(p => { try { return JSON.parse(p.json); } catch { return null; } }).filter(p => p?.maq);
  return l.length ? unirTableros([...l, P].sort((a, b) => a.maq.orden - b.maq.orden), MAQS[m.tipo]?.nom) : null;
}
let PM = null;
function paraPlano() { const M = maquina(); return PM = M ? { P: M, A: analizar(M, cat), R: rutearMaquina(M, cat) } : { P, A, R }; }
const hacerPlano = () => { if (!hojas) { const q = paraPlano(); hojas = plano(q.P, cat, q.A, q.R, hoy(), T); } return hojas; };
const hacerQET = () => { const h = hacerPlano(); return aCompact(PM.P, cat, PM.A, h, { rotulo: T?.xml || '', simbolos: S, fecha: hoy() }); };
// lo que se ve y se descarga: con los símbolos de la empresa sale del mismo .qet; sin ellos, el plano genérico
let tipoPlano = 'multi';
const hacerUni = () => { const h = hacerPlano(); return h.uni ||= unilineal(PM.P, cat, PM.A, hoy()); };
function salida() {
  if (tipoPlano === 'uni') return hacerUni();
  const h = hacerPlano(); if (!S) return h;
  try { return h.qet ||= qetAHojas(hacerQET().xml, PM.P, { rotulo: T, fecha: hoy() }); } catch (e) { console.error(e); return h; }
}
function pintarPlano() {
  const el = $('#v-plano'); if (!P.items.length && !maquina()?.items.length) { el.innerHTML = '<div class="hoja"><h2>Plano eléctrico</h2><p class="nota">El plano se dibuja solo a partir del tablero. Pon componentes y conéctalos para verlo aquí.</p></div>'; return; }
  const h = salida(); folio = Math.min(folio, h.length - 1);
  el.innerHTML = `<div class="hoja"><h2>Plano eléctrico</h2><div class="seg"><button class="bt" id="pt-multi" data-a="tipoPlano" data-v="multi" aria-pressed="${tipoPlano === 'multi'}">Multifilar</button><button class="bt" id="pt-uni" data-a="tipoPlano" data-v="uni" aria-pressed="${tipoPlano === 'uni'}">Unilineal</button></div>${PM.P.partes ? `<p class="nota">Un solo plano para los ${PM.P.partes.length} tableros de la máquina.</p>` : ''}<div class="acc"><button class="bt pri" id="d-qet" data-a="bajarQET">QElectroTech</button><button class="bt" id="d-pdf" data-a="bajarPDF">PDF</button><button class="bt" id="d-dxf" data-a="bajarDXF">DXF</button><button class="bt" id="d-ant" data-a="folio" data-v="-1" ${folio ? '' : 'disabled'}>Anterior</button><select class="sel" id="d-fol" aria-label="Folio">${h.map((x, i) => opt(i, `${i + 1}. ${x.titulo}`, folio)).join('')}</select><button class="bt" id="d-sig" data-a="folio" data-v="1" ${folio < h.length - 1 ? '' : 'disabled'}>Siguiente</button><button class="bt" id="d-zm" data-a="zoom" data-v="-1" aria-label="Alejar">−</button><button class="bt" id="d-zp" data-a="zoom" data-v="1" aria-label="Acercar">+</button></div>${tipoPlano === 'uni' ? formRIC() : ''}<div class="papel" id="papel"><div style="width:${zoom * 100}%">${aSVG(h[folio])}</div></div><p class="nota">El archivo de QElectroTech baja dentro de un .zip: descomprímelo y abre el .qet. Los planos generados deben ser revisados por un profesional competente antes de fabricar.</p></div>`;
}
// datos que pide el RIC N°18 y que no salen del cableado: se escriben aquí
let verRIC = '';
const CAMPOS_RIC = { titulo: 'Título del proyecto', comuna: 'Comuna', calle: 'Calle y número', destino: 'Destino (industrial, comercial...)', utm: 'Coordenadas UTM o geodésicas WGS84', propietario: 'Propietario', rut: 'RUT propietario', instalador: 'Instalador', licencia: 'Licencia SEC o título', domicilio: 'Domicilio comercial', telefono: 'Teléfono', empalme: 'Tipo de empalme', potEmp: 'Potencia del empalme (kW)', acomSec: 'Sección de la acometida', acomLargo: 'Longitud de la acometida (m)', material: 'Material del tablero', ip: 'Grado IP del tablero', tp: 'Tierra de protección (Ω)', ts: 'Tierra de servicio (Ω)', metodo: 'Método de medición', instrumento: 'Instrumento utilizado', cosfi: 'cos φ para calcular In' };
function formRIC() {
  const q = PM.P, d = q.ric || {}, cs = circuitos(q, cat, PM.A), res = resumen(q, cat, PM.A, undefined, cs), f = faltantes(q, cat, PM.A);
  const inp = (c, k, v, ph = '', x = '') => `<input class="in" id="c|${c}|${k}" data-c="ric" value="${esc(v ?? '')}" placeholder="${esc(ph)}" aria-label="${k}" ${x}>`, v = c => d.cto?.[c] || {};
  const det = (k, t, h) => `<details data-ric="${k}" ${verRIC === k ? 'open' : ''}><summary><b>${t}</b></summary>${h}</details>`;
  const tb = (cab, filas) => `<div class="tab ric"><table><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<p class="nota">Según el pliego RIC N°18 de la SEC. Potencia instalada declarada: ${nn(+res.kw.toFixed(2))} kW.${f.length ? ' Falta: ' + esc(f.join('; ')) + '.' : ''}</p>`
    + det('cto', `Cuadro de cargas (${cs.length} circuitos)`, tb(['N°', 'Protege', 'Descripción', 'Cuadro', 'Potencia W', 'Largo m', 'Ducto Ø', 'Ubicación', 'kA', 'Luces', 'Enchufes'], cs.map(c => [c.n, esc(c.equipos.join(' ')), inp(c.clave, 'desc', v(c.clave).desc, c.desc), `<select class="sel" id="c|${c.clave}|tipo" data-c="ric" aria-label="Cuadro">${opt('fuerza', 'Fuerza', c.tipo)}${opt('alumbrado', 'Alumbrado', c.tipo)}${opt('clima', 'Clima', c.tipo)}</select>`, inp(c.clave, 'w', v(c.clave).w, '0', 'inputmode="numeric"'), inp(c.clave, 'largo', v(c.clave).largo), inp(c.clave, 'ducto', v(c.clave).ducto), inp(c.clave, 'ubic', v(c.clave).ubic), inp(c.clave, 'kA', v(c.clave).kA), inp(c.clave, 'port', v(c.clave).port), inp(c.clave, 'ench', v(c.clave).ench)])))
    + det('alim', 'Alimentadores', tb(['Nombre', 'Desde', 'Hasta', 'Sección mm²', 'T.P. mm²', 'Aislación', 'Largo m', 'Ducto'], res.alim.map(a => ['nombre', 'desde', 'hasta', 'mm', 'pemm', 'aisl', 'alargo', 'aducto'].map(k => inp(a.clave, k, v(a.clave)[k], String({ nombre: a.nombre, desde: a.desde, hasta: a.hasta, mm: a.mm || '', pemm: a.pe || '', alargo: a.largo || '' }[k] ?? ''))))))
    + det('gen', 'Datos del proyecto, empalme y tierra', `<div class="dos">${Object.entries(CAMPOS_RIC).map(([k, t]) => `<label class="campo">${t}<input class="in" id="ric-${k}" data-c="ric" value="${esc(d[k] ?? '')}" ${k === 'cosfi' ? 'placeholder="0,93"' : ''}></label>`).join('')}</div>`);
}
// en una máquina los datos del plano se guardan en todos sus tableros, porque el plano es uno solo
function cambioRIC(id, v) {
  v = v.trim(); if (id === 'ric-cosfi') v = v.replace(',', '.');
  const poner = p => { const d = p.ric ||= {}; if (id.startsWith('ric-')) d[id.slice(4)] = v; else { const [, c, k] = id.split('|'); ((d.cto ||= {})[c] ||= {})[k] = ['w', 'largo', 'alargo', 'mm', 'pemm'].includes(k) ? v.replace(',', '.') : v; } };
  commit(() => poner(P));
  if (P.maq) for (const q of proyectos.filter(p => p.maq?.id === P.maq.id && p.id !== pid)) { try { const p = JSON.parse(q.json); p.ric = structuredClone(P.ric); Object.assign(q, { json: JSON.stringify(p), t: Date.now() }); const doc = { name: q.name, n: q.n, t: q.t, json: q.json, maq: q.maq }; if (caps.db) caps.db.doc('proyectos/' + q.id).set(doc).catch(() => aviso('No se pudieron guardar los datos RIC en los otros tableros.')); else localStorage.setItem(LS + q.id, JSON.stringify(doc)); } catch { } }
  hojas = null; pintarTodo();
}
document.addEventListener('toggle', e => { const k = e.target.dataset?.ric; if (k) verRIC = e.target.open ? k : verRIC === k ? '' : verRIC; }, true);

/* ---------- listas ---------- */
const LIS = { mat: ['Materiales', ['Sección', 'Descripción', 'Marca', 'Código', 'Cantidad', 'Unidad', 'Etiquetas'], () => materiales(P, cat, A, R).map(m => [m.sec, m.desc, m.marca, m.cod, m.cant, m.un, m.tags.filter(Boolean).join(', ')])], cab: ['Conductores', ['Marca', 'Potencial', 'Desde', 'Borne', 'Hasta', 'Borne', 'mm²', 'Color', 'Largo mm', 'Terminal 1', 'Terminal 2', 'Cable'], () => listaCables(P, cat, A, R).map(c => [c.num, c.pot, c.de, c.bde, c.a, c.ba, c.mm, c.color, c.largo, c.fa, c.fb, c.cable])], mar: ['Marcas', ['Marca', 'Cantidad', 'Sección mm²', 'Potencial', 'Va en'], () => listaMarcas(P, A).map(m => [m.marca, m.cant, m.mm, m.pot, m.en])], fer: ['Punteras', ['Descripción', 'Sección mm²', 'Color', 'Cantidad'], () => punteras(P).map(f => [f.desc, f.mm, f.color, f.cant])] };
function pintarListas() {
  const [t, cs, f] = LIS[lista], r = f(); $('#v-listas').innerHTML = `<div class="hoja"><h2>${t}</h2><div class="acc">${Object.entries(LIS).map(([k, [n]]) => `<button class="bt" id="t-${k}" data-a="lista" data-v="${k}" aria-pressed="${lista === k}">${n}</button>`).join('')}<button class="bt pri" id="t-xlsx" data-a="bajarXLSX">Excel con todas las listas</button><button class="bt" id="t-csv" data-a="bajarCSV">CSV</button></div>${lista === 'cab' ? '<p class="nota">Largos estimados según el recorrido por canaleta más la holgura de cada conductor.</p>' : ''}${lista === 'mar' && P.wires.length ? `<p class="nota">Van dos por conductor, una en cada extremo. ${P.wires.every(w => w.num) ? 'Todas están fijas.' : 'Las automáticas pueden cambiar si agregas equipos; fíjalas antes de imprimirlas.'}</p>${P.wires.every(w => w.num) ? '' : '<button class="bt" id="t-fijar" data-a="fijarMarcas">Fijar marcas</button>'}` : ''}${r.length ? `<div class="tab"><table><thead><tr>${cs.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map(v => `<td class="${typeof v === 'number' ? 'n' : ''}">${esc(typeof v === 'number' ? nn(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="nota">Todavía no hay nada en esta lista.</p>'}</div>`;
}
function pintarRev() { const S = ['Aviso', 'Revisar', 'Error']; $('#v-revision').innerHTML = `<div class="hoja"><h2>Revisión</h2><p class="nota">Comprueba cortocircuitos entre potenciales, secciones, tierras, alimentaciones, choques y llenado de canaletas. Ayuda a encontrar errores, pero no reemplaza la revisión de un profesional.</p>${REV.length ? `<ul class="rev">${REV.map((r, i) => `<li><button data-a="irRev" data-v="${i}" id="rv-${i}"><b class="s${r.sev}">${S[r.sev]}</b><span>${esc(r.msg)}</span></button></li>`).join('')}</ul>${sinBornera(P, cat).length ? '<p><button class="bt pri" id="rv-born" data-a="bornear">Pasar por bornera lo que va a terreno</button></p>' : ''}` : P.items.length ? '<p>Sin observaciones en lo que la app revisa.</p>' : '<p>El tablero está vacío.</p>'}</div>`; }

/* ---------- máquinas: cada una se arma con varios tableros ---------- */
const MAQS = {
  kuka: { nom: 'Deltapack KUKA', res: '1 tablero grande vertical y 2 de controlador horizontales, con KR C5 micro y acumulador a la derecha', tableros: [['Tablero general', 750, 1900, 400], ['Tablero controlador 1', 1080, 715, 400], ['Tablero controlador 2', 1080, 715, 400]] },
  cpallet: { nom: 'CompactPallet', res: 'El ABB OmniCore V250XT con la puerta abierta: computador, I/O, bornes de 24 V y fuente interna de fábrica; el riel libre es para tus equipos', tableros: [['Controlador OmniCore', 1310, 720, 390]] },
  abb: { nom: 'Deltapack ABB', res: '3 tableros pequeños horizontales (2 anchos y 1 angosto)', tableros: [['Tablero 1 (ancho)', 1251, 564, 650], ['Tablero 2 (ancho)', 1251, 564, 650], ['Tablero 3 (angosto)', 1130, 564, 650]] },
};
let antesMaq = '';
function pintarMaq() {
  const m = P.maq, l = m ? proyectos.filter(p => p.maq?.id === m.id && p.id !== pid).map(p => ({ ...p.maq, id: p.id })) : []; if (m) l.push({ ...m, id: pid, abierto: true });
  l.sort((a, b) => a.orden - b.orden);
  const h = (m ? `<b>${esc(MAQS[m.tipo]?.nom || 'Máquina')}</b>` + l.map((t, i) => `<button class="bt" id="mq-${i}" data-a="verTablero" data-v="${esc(t.id || '')}" aria-pressed="${!!t.abierto}">${esc(t.tablero)}</button>`).join('') : '') + '<button class="bt" id="mq-mas" data-a="masMaq" aria-haspopup="dialog">+ Máquina</button>';
  if (h !== antesMaq) $('#maq').innerHTML = antesMaq = h;
}
// Simulaciones que tienen el botón «Tableros»; la clave va en el nombre del archivo de Drive.
const SIMS = { deltapack: 'Línea Deltapack', te: 'Línea de té', encajado: 'Encajado con dos robots en relevo', paletizado: 'Paletizado de dos celdas', salsas: 'Displays de salsas', 'celda-cp': 'Celda CompactPallet', 'sim-cp': 'Simulación CompactPallet', sopraval: 'Celda Sopraval PAT-060', snacks: 'Encajado de snacks', todas: 'Todas las simulaciones' };
function dlgSim() {
  abrirD(`<h2 id="dlg-t">¿A qué simulación lo envío?</h2><p class="nota">Se guarda en tu Google Drive. En la simulación lo traes con «Tableros» y «Buscar en Drive».</p><div class="fila">${Object.entries(SIMS).map(([k, n]) => `<button class="bt${k === 'todas' ? '' : ' pri'}" id="sm-${k}" data-a="enviarSim" data-v="${k}">${n}</button>`).join('')}</div><div class="fila"><button class="bt" data-a="cerrar">Cancelar</button></div>`);
}
function dlgMaq() {
  abrirD(`<h2 id="dlg-t">¿Para qué máquina es?</h2><p class="nota">Se crean sus tableros vacíos, para que los armes. Las medidas se pueden cambiar en cada uno.</p><div class="fila">${Object.entries(MAQS).map(([k, m]) => `<button class="bt pri" id="mq-${k}" data-a="crearMaq" data-v="${k}">${m.nom}<br><small>${m.res}</small></button>`).join('')}</div><div class="fila"><button class="bt" data-a="cerrar">Cancelar</button></div>`);
}
async function crearMaq(tipo) {
  const M = MAQS[tipo], mid = nid('m'); cerrar(); if (tG) { clearTimeout(tG); await volcar(); }
  const nuevos = M.tableros.map(([tablero, w, h, d], orden) => { const p = vacio(w, h, d); p.name = `${M.nom} · ${tablero}`; p.maq = { id: mid, tipo, orden, tablero }; if (tipo === 'kuka' && orden) montarControlador(p, cat, orden); if (tipo === 'cpallet') montarOmniCore(p, cat); return { p, id: nid('p') }; });
  try {
    for (const { p, id } of nuevos) { const d = { name: p.name, n: p.items.length, t: Date.now(), json: JSON.stringify(p), maq: p.maq }; if (caps.db) await caps.db.doc('proyectos/' + id).set(d); else localStorage.setItem(LS + id, JSON.stringify(d)); if (!proyectos.some(q => q.id === id)) proyectos.push({ id, ...d }); }
  } catch (e) { aviso('No se pudieron crear los tableros: ' + (e?.message || 'error desconocido'), 8000); return; }
  X.abrirP(nuevos[0].id); tab = 'tablero'; panelMovil(null); pintarTodo();
}

/* ---------- diálogos ---------- */
const dlg = $('#dlg'); let cerrarD = null; const abrirD = (h, fin) => { cerrarD?.(); cerrarD = fin || null; dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }; const cerrar = () => dlg.close(); dlg.addEventListener('close', () => { cerrarD?.(); cerrarD = null; dlg.innerHTML = ''; });
function dlgProyectos(borrar) {
  abrirD(`<h2 id="dlg-t">Proyectos</h2><div class="fila"><button class="bt pri" id="y-nuevo" data-a="nuevoP">Tablero nuevo</button><button class="bt" id="y-ej" data-a="verEjemplo">Abrir ejemplo</button><button class="bt" id="y-dup" data-a="duplicarP">Duplicar actual</button><button class="bt" id="y-exp" data-a="exportarP">Descargar respaldo</button><button class="bt" id="y-imp" data-a="importarP">Cargar respaldo</button></div>${proyectos.length ? `<ul class="lista">${proyectos.map(p => `<li><button class="ab" data-a="abrirP" data-v="${esc(p.id)}" id="ya-${esc(p.id)}">${esc(p.name)}${p.id === pid ? ' (abierto)' : ''}<small>${+p.n || 0} componentes, ${new Date(+p.t || 0).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })}</small></button>${borrar === p.id ? `<button class="bt pel" data-a="borrarPsi" data-v="${esc(p.id)}" id="yb-${esc(p.id)}">Confirmar</button>` : `<button class="bt" data-a="borrarP" data-v="${esc(p.id)}" id="yb-${esc(p.id)}">Eliminar</button>`}</li>`).join('')}</ul>` : '<p class="nota">Aún no hay proyectos guardados. Se guardan solos al hacer el primer cambio.</p>'}<div class="fila"><button class="bt" id="y-cerrar" data-a="cerrar">Cerrar</button></div>`);
}
let F = null;
function dlgComp(id, pre = {}) { // crear componente propio, o cambiar medidas y malla de uno existente
  const c = id ? cat.get(id) : { name: '', desc: '', brand: '', code: '', w: 45, h: 90, d: 70, mount: 'din', prefix: 'EQ', top: ['+', '-'], bot: ['1', '2'], ...pre }, base = id && !c.propio; F = { id, c, mallas: null, ml: id ? mallas.get(id) : null, mini: null, bom: pre.bomId };
  abrirD(`<h2 id="dlg-t">${id ? esc(c.name) : 'Componente nuevo'}</h2>${base ? '<p class="nota">Lo que cambies se aplica a este componente en todos tus proyectos.</p>' : `<label class="campo">Nombre<input class="in" id="f-name" value="${esc(c.name)}"></label><div class="dos"><label class="campo">Marca<input class="in" id="f-brand" value="${esc(c.brand)}"></label><label class="campo">Código<input class="in" id="f-code" value="${esc(c.code)}"></label><label class="campo">Montaje<select class="sel" id="f-mount">${[['din', 'Riel DIN'], ['plate', 'Placa de montaje'], ['door', 'Puerta'], ['field', 'En terreno']].map(([v, t]) => opt(v, t, c.mount)).join('')}</select></label><label class="campo">Letra de etiqueta<input class="in" id="f-prefix" value="${esc(c.prefix)}" maxlength="5"></label></div><label class="campo">Bornes de arriba, separados por coma<input class="in" id="f-top" value="${esc(c.top.map(t => t.trim()).join(', '))}"></label><label class="campo">Bornes de abajo, separados por coma<input class="in" id="f-bot" value="${esc(c.bot.map(t => t.trim()).join(', '))}"></label><label class="campo">Función eléctrica<select class="sel" id="f-fun">${[['', 'Equipo con bornes independientes'], ['prot', 'Protección: cada borne de arriba pasa al de abajo'], ['cont', 'Contacto: cada borne de arriba pasa al de abajo']].map(([v, t]) => opt(v, t, c.fun || '')).join('')}</select></label>`}
  <h3>Modelo 3D</h3><label class="campo">Archivo STEP, IGES, STL, OBJ o GLB<input class="in" type="file" id="f-3d" accept=".stp,.step,.igs,.iges,.stl,.obj,.glb,.gltf" style="padding:8px"></label><p class="nota" id="f-est">${F.ml ? 'Usa un modelo propio.' : 'Sin archivo, se dibuja una forma simple con las medidas de abajo.'}</p><div id="f-prev" class="prev" hidden></div><div class="fila" id="f-gir" hidden><button class="bt" id="gx" data-a="girar" data-v="x">Girar X</button><button class="bt" id="gy" data-a="girar" data-v="y">Girar Y</button><button class="bt" id="gz" data-a="girar" data-v="z">Girar Z</button><button class="bt" id="gm" data-a="usarMedidas">Usar sus medidas</button></div><div class="tres"><label class="campo">Ancho (mm)<input class="in" type="number" id="f-w" value="${c.w}" min="1" step="0.1"></label><label class="campo">Alto (mm)<input class="in" type="number" id="f-h" value="${c.h}" min="1" step="0.1"></label><label class="campo">Fondo (mm)<input class="in" type="number" id="f-d" value="${c.d}" min="1" step="0.1"></label></div>
  <div class="fila"><button class="bt pri" id="f-ok" data-a="guardarComp">Guardar</button>${F.ml ? '<button class="bt" id="f-sin" data-a="quitarMalla">Quitar modelo propio</button>' : ''}${id && c.propio ? '<button class="bt pel" id="f-del" data-a="borrarComp">Eliminar componente</button>' : ''}<button class="bt" id="f-can" data-a="cerrar">Cancelar</button></div>`, () => { F?.mini?.fin(); F = null; });
  if (F.ml) previa();
}
async function previa() { const f = F; if (!f) return; const M = await import('./modelos.js'), VV = await import('./vista.js'); if (F !== f || !f.ml) return; $('#f-prev').hidden = false; $('#f-gir').hidden = !f.mallas; f.mini ||= new VV.Mini($('#f-prev')); f.mini.poner(M.mallaGrupo(f.ml, { mount: 'plate' }), f.ml.s); const n = f.ml.g.reduce((s, g) => s + g.i.length * .75 / 12, 0); $('#f-est').textContent = `Medidas del modelo: ${f.ml.s.map(nn).join(' x ')} mm (ancho x alto x fondo), ${Math.round(n).toLocaleString('es-CL')} caras.${n > 250000 ? ' Es muy pesado; conviene una versión simplificada.' : ''} ${f.mallas ? 'Gíralo hasta verlo de frente, con el riel atrás.' : ''}`; }
async function cargar3D(file) { const f = F; $('#f-est').textContent = 'Leyendo ' + file.name + '… Un STEP grande puede tardar un minuto.'; try { const I = await import('./importar3d.js'), M = await import('./modelos.js'), m = await I.leer3D(file); if (F !== f) return; f.mallas = m; f.ml = M.empacar(m); await previa(); usarMedidas(); } catch (e) { if (F === f) $('#f-est').textContent = 'No pude leer el archivo: ' + (e?.message || e); } }
const usarMedidas = () => { ['w', 'h', 'd'].forEach((k, i) => { $('#f-' + k).value = F.ml.s[i]; }); };
const AJ = 'ajustes/', idDoc = id => id.replace(/[^\w-]/g, '_');
async function guardarComp() {
  const f = F, id = f.id || nid('c'), g = k => $('#f-' + k)?.value ?? '', n = k => parseFloat(g(k)), m = { w: n('w'), h: n('h'), d: n('d') }; if (!(m.w > 0 && m.h > 0 && m.d > 0)) { aviso('Completa las medidas.'); return; }
  let def = null; if (!f.id || f.c.propio) { const usa = new Set(), b = s => s.split(',').map(t => t.trim()).filter(Boolean).map(t => { while (usa.has(t)) t += ' '; usa.add(t); return t; }), top = b(g('top')), bot = b(g('bot')), fun = g('fun'); if (!g('name').trim()) { $('#f-name').focus(); aviso('Ponle un nombre al componente.'); return; } if (fun && top.length !== bot.length) { aviso('Para esa función, arriba y abajo deben tener la misma cantidad de bornes.'); return; } def = { name: g('name').trim(), brand: g('brand').trim(), code: g('code').trim(), mount: g('mount'), prefix: g('prefix').trim().toUpperCase() || 'EQ', top, bot, fun }; }
  const bt = $('#f-ok'); bt.disabled = true; bt.textContent = 'Guardando…'; const aj = { ...m, def, malla: f.quitar ? null : ajustes.get(id)?.malla || null, id }; let local = false;
  try { if (f.mallas) { if (caps.assets) { const a = await caps.assets.upload(new Blob([JSON.stringify(f.ml)], { type: 'application/json' })); aj.malla = a.id; } else local = true; } if (caps.db) await caps.db.doc(AJ + idDoc(id)).set(aj); else try { localStorage.setItem(LS + 'aj:' + id, JSON.stringify(aj)); } catch { } }
  catch (e) { bt.disabled = false; bt.textContent = 'Guardar'; aviso('No se pudo guardar el componente: ' + (e?.message || e), 7000); return; }
  if (f.mallas) mallas.set(id, f.ml); if (f.quitar) mallas.delete(id); aplicarAjuste(aj); if (f.bom) { const b = P.bom.find(b => b.id === f.bom); if (b) b.ref = id; } cerrar(); recalcular(); if (f.bom) guardar(); if (!f.id) { origen = 'cat'; abierta = 'Mis componentes'; empezar(id); } aviso(local ? 'Guardado, pero el modelo 3D solo dura hasta cerrar la página.' : 'Componente guardado');
}
const ajustes = new Map(), orig = new Map(BASE.map(c => [c.id, c]));
function aplicarAjuste(a) {
  ajustes.set(a.id, a); const rev = (cat.get(a.id)?.rev || 0) + 1, m = { w: +a.w, h: +a.h, d: +a.d, rev };
  if (!a.def) { const o = orig.get(a.id); if (o) cat.set(a.id, { ...o, ...m, conf: o.conf || a.w !== o.w || a.h !== o.h || a.d !== o.d }); return; }
  const d = a.def, l = d.fun ? d.top.map((t, i) => [t, d.bot[i]]) : undefined; cat.set(a.id, { id: a.id, cat: 'Mis componentes', kind: 'libre', propio: true, conf: true, sym: d.fun ? 'polos' : 'caja', pol: d.fun === 'prot' ? 'mcb' : 'na', desc: d.name, ...d, ...m, ...(l ? { links: l, power: true, prot: d.fun === 'prot', poles: d.top.length } : {}), ...(d.fun === 'prot' ? { opts: { In: [1, 2, 4, 6, 10, 16, 20, 25, 32, 40, 63, 80, 100, 125] }, def: { In: 10 } } : {}), pe: [...d.top, ...d.bot].filter(t => /^(PE|GND|TIERRA)$/i.test(t.trim())) });
}
async function mallaDe(a) { if (!a.malla || mallas.has(a.id) && mallas.get(a.id).de === a.malla) return false; try { const r = await fetch('/_blob/' + encodeURIComponent(a.malla)); if (!r.ok) throw 0; const j = await r.json(); j.de = a.malla; mallas.set(a.id, j); return true; } catch { return false; } }

/* ---------- BOM ---------- */
async function abrirBOM(datos, nombre) { try { const X = await xlsx(), wb = X.read(datos, { type: 'array' }), l = leerBOM(wb.SheetNames.map(n => ({ name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }) }))); if (!l.length) { aviso('No encontré una tabla con descripción y cantidad o código en ese archivo.', 6000); return false; } commit(() => { P.bom = l.slice(0, 600).map((b, i) => ({ id: 'b' + i, desc: String(b.desc).slice(0, 160), cod: String(b.cod).slice(0, 60), marca: String(b.marca).slice(0, 60), cant: b.cant, ref: b.ref, o: b.o })); P.bomNom = nombre; for (const it of P.items) delete it.bom; }); origen = 'bom'; pintarCat(); aviso(`${l.length} líneas leídas; ${l.filter(b => b.ref).length} con componente asociado.`); return true; } catch (e) { aviso('No pude abrir el archivo: ' + (e?.message || e), 7000); return false; } }
const bytes64 = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '')), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const carga = r => { if (r?.isError) throw Error(r.content?.map?.(c => c.text).filter(Boolean).join(' ') || 'Drive devolvió un error'); let p = r?.payload; if (p === undefined || p === null) { const t = r?.content?.find?.(c => c.type === 'text')?.text; try { p = JSON.parse(t); } catch { p = t; } } return p; };
async function dlgDrive(q = '') {
  abrirD(`<h2 id="dlg-t">BOM en Google Drive</h2><form id="fd" class="fila"><input class="in" id="d-q" style="flex:1" placeholder="Número o nombre del proyecto" aria-label="Número o nombre del proyecto" value="${esc(q)}"><button class="bt pri" id="d-b">Buscar</button></form><div id="d-r"><p class="nota">Buscando…</p></div><div class="fila"><button class="bt" id="d-c" data-a="cerrar">Cerrar</button></div>`); buscarDrive(q);
}
async function buscarDrive(q) {
  const el = $('#d-r'); if (!caps.mcp) { el.innerHTML = '<p class="nota">Google Drive no está disponible en esta vista. Descarga el BOM y súbelo con «Subir Excel o CSV».</p>'; return; } el.innerHTML = '<p class="nota">Buscando…</p>';
  try { const s = q.replace(/['\\]/g, ' ').trim(), p = carga(await caps.mcp.callTool('Google Drive', 'search_files', { query: `title contains 'BOM'${s ? ` and title contains '${s}'` : ''}`, pageSize: 40, excludeContentSnippets: true })), f = (p?.files || []).filter(f => /spreadsheet|excel|csv/.test(f.mimeType || '') || /\.(xlsx?|csv)$/i.test(f.title || '')); drive = f; if (!$('#d-r')) return; $('#d-r').innerHTML = f.length ? `<ul class="lista">${f.map((x, i) => `<li><button class="ab" data-a="driveAbrir" data-v="${i}" id="dr-${i}">${esc(x.title)}<small>${esc(x.modifiedTime ? new Date(x.modifiedTime).toLocaleDateString('es-CL') : '')}</small></button></li>`).join('')}</ul>` : '<p class="nota">No hay planillas BOM con ese nombre.</p>'; }
  catch (e) { if ($('#d-r')) $('#d-r').innerHTML = `<p class="nota am">No pude consultar Drive: ${esc(e?.message || e?.code || e)}. También puedes subir el Excel desde tu equipo.</p>`; }
}
async function abrirDrive(f) {
  $('#d-r').innerHTML = `<p class="nota">Abriendo ${esc(f.title)}…</p>`;
  try { const g = f.mimeType === 'application/vnd.google-apps.spreadsheet', r = await caps.mcp.callTool('Google Drive', 'download_file_content', { fileId: f.id, ...(g ? { exportMimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } : {}) }), p = carga(r); let b = r?.content?.find?.(c => c.resource?.blob)?.resource.blob || p?.resource?.blob || p?.blob || p?.data; if (!b) { const c = typeof p === 'string' ? p : p?.content; b = typeof c === 'string' ? c : c?.blob || c?.[0]?.resource?.blob; } if (!b || b.length < 100) throw Error('Drive no entregó el contenido'); if (await abrirBOM(bytes64(b), f.title)) cerrar(); else $('#d-r').innerHTML = '<p class="nota am">Ese archivo no tiene una lista de componentes reconocible.</p>'; }
  catch (e) { if ($('#d-r')) $('#d-r').innerHTML = `<p class="nota am">No pude abrir el archivo: ${esc(e?.message || e)}. Descárgalo de Drive y súbelo desde tu equipo.</p>`; }
}

/* ---------- acciones ---------- */
const ocupado = async (b, f) => { const t = b.textContent; b.disabled = true; b.textContent = 'Generando…'; await new Promise(r => setTimeout(r, 30)); try { await f(); } catch (e) { aviso('No se pudo generar: ' + (e?.message || e), 7000); } if (b.isConnected) { b.disabled = false; b.textContent = t; } };
const X = {
  tab: v => { tab = v; if (modo) { modo = null; vista?.fantasma(null); } pintarTodo(); }, panel: v => panelMovil(panel === v ? null : v), deshacer: () => mover(hist, fut), rehacer: () => mover(fut, hist), camara: v => vista?.encuadrar(v),
  verCables: () => { op.cables = !op.cables; pintar3D(); pintarHerr(); }, verMarcas: () => { op.marcas = !op.marcas; if (op.marcas) op.cables = true; pintar3D(); pintarHerr(); }, fijarMarcas: () => commit(() => { for (const w of P.wires) w.num = A.netOf(w.a)?.label || undefined; }, 'Marcas fijas. Puedes deshacerlo.'), verTapas: () => { op.tapas = !op.tapas; pintar3D(); pintarHerr(); }, cablear: () => { const on = modo?.t === 'cable'; vista?.fantasma(null); modo = on ? null : { t: 'cable', a: null }; if (!on) op.cables = true; panelMovil(null); pintarTodo(); }, finModo: () => { modo = null; $('#tip').hidden = true; vista?.fantasma(null); pintarTodo(); }, otroInicio: () => { modo.a = null; pintar3D(); pintarModo(); },
  elegir: v => modo?.t === 'poner' && modo.ref === v ? X.finModo() : empezar(v), hueco: () => { const c = cat.get(modo.ref); const d = c.estr ? { x: P.enc.w / 2, y: P.enc.h / 2, ok: true } : primerHueco(c); if (d) poner(modo.ref, d, cantM(), bomDe()); else aviso('No queda espacio. Agranda el gabinete o agrega un riel.'); },
  masComp: () => { masTarjetas(true); fotos(); }, asociarBom: v => { asoc = v; pintarCat(); $('#as-' + v)?.focus(); }, ponerBom: v => { const b = P.bom.find(b => b.id === v); empezar(b.ref, b); }, origen: v => { origen = v; pintarCat(); }, desde: v => { modo = { t: 'cable', a: v }; op.cables = true; panelMovil(null); pintarTodo(); }, conectarLista: () => { const i = $('#l-i').value, b = $('#l-b').value; if (!i || !b) { aviso('Elige el equipo y su borne.'); return; } unir(K(sel.id, $('#l-a').value), K(i, b)); },
  selCable: v => { sel = { t: 'wire', id: v }; pintar3D(); pintarProp(); $('#prop').scrollTop = 0; }, selItem: v => { sel = { t: 'item', id: v }; pintar3D(); pintarProp(); $('#prop').scrollTop = 0; },
  borrar: () => { if (!sel) return; commit(() => { const s = sel; sel = null; const quitar = ids => { P.items = P.items.filter(i => !ids.has(i.id)); P.wires = P.wires.filter(w => !ids.has(unK(w.a)[0]) && !ids.has(unK(w.b)[0])); for (const i of P.items) if (ids.has(i.pte)) delete i.pte; soltarPuentes(P, ids); }; if (s.t === 'item') quitar(new Set([s.id])); else if (s.t === 'wire') P.wires = P.wires.filter(w => w.id !== s.id); else if (s.t === 'rail') { quitar(new Set(P.items.filter(i => i.rail === s.id).map(i => i.id))); P.rails = P.rails.filter(r => r.id !== s.id); } else P.ducts = P.ducts.filter(r => r.id !== s.id); }, 'Eliminado. Puedes deshacerlo.'); },
  puente: t => { const l = filaDePuente(P, cat, IT(sel.id)), n = P.wires.filter(w => l.some(i => w.a === K(i.id, t) || w.b === K(i.id, t))).length; commit(() => ponerPuente(filaDePuente(P, cat, IT(sel.id)), t, true), `Puente puesto en el borne ${t}: ${nomItem(l[0])} a ${nomItem(l.at(-1))}.${n > 1 ? ` Hay ${n} cables en esos bornes y con el puente puede bastar uno.` : ''}`); }, sinPuente: t => commit(() => ponerPuente(tiraPuente(P, cat, IT(sel.id), t), t, false), 'Puente quitado'),
  hacerSitio: () => { const it = IT(sel.id), c = C(it), no = hacerEspacio(clon(P), cat, it.x, it.y, c, nid); if (no.length) { aviso(`Primero mueve ${[...new Set(no)].join(' y ')}, o corre este equipo.`, 6000); return; } commit(() => { hacerEspacio(P, cat, it.x, it.y, c, nid); }, () => 'Corté los rieles y canaletas que quedaban debajo.'); },
  duplicar: () => { const it = IT(sel.id), c = C(it), r = P.rails.find(r => r.id === it.rail), x = c.mount === 'din' ? encajar(P, cat, r, c.w, it.x + c.w) : it.x + c.w + 10; if (x === null) { aviso('No queda espacio en este riel.'); return; } commit(() => { const n = { ...clon(it), id: nid('i'), x }; delete n.pte; delete n.pts; delete n.bom; if (c.block) n.pos = Math.max(...P.items.filter(i => i.tag === it.tag).map(i => i.pos || 0)) + 1; else n.tag = nuevoTag(P, cat, c); P.items.push(n); sel = { t: 'item', id: n.id }; }); },
  girarEquipo: () => { const it = sel?.t === 'item' && IT(sel.id), c = it && C(it); if (!c || c.mount === 'field') return; commit(() => { it.ref = conGiro(it.ref, ((c.giro || 0) + 90) % 360, c.canto); }); },
  compactar: () => commit(() => { const r = P.rails.find(r => r.id === sel.id); let x = r.x; for (const i of P.items.filter(i => i.rail === r.id && C(i)).sort((a, b) => a.x - b.x)) { const w = C(i).w; i.x = x + w / 2; x += w; } }), girarCanal: () => commit(() => { const d = P.ducts.find(d => d.id === sel.id); d.o = d.o === 'h' ? 'v' : 'h'; }), redistribuir: () => commit(redistribuir, 'Rieles y canaletas repartidos de nuevo'),
  cambiar3D: v => dlgComp(v), nuevoComp: () => dlgComp(null, { name: busca }), girar: async v => { const I = await import('./importar3d.js'), M = await import('./modelos.js'); I.girar(F.mallas, v); F.ml = M.empacar(F.mallas); previa(); usarMedidas(); }, usarMedidas, guardarComp, quitarMalla: () => { F.quitar = true; F.ml = F.mallas = null; const o = orig.get(F.id); if (o) ['w', 'h', 'd'].forEach(k => { $('#f-' + k).value = o[k]; }); $('#f-prev').hidden = $('#f-gir').hidden = true; $('#f-est').textContent = 'Al guardar vuelve a la forma dibujada.'; },
  borrarComp: async () => { const id = F.id; if (P.items.some(i => i.ref.split('@')[0] === id)) { aviso('Está en uso en este tablero; quítalo primero.'); return; } try { if (caps.db) await caps.db.doc(AJ + idDoc(id)).delete(); else localStorage.removeItem(LS + 'aj:' + id); cat.delete(id); cerrar(); recalcular(); } catch (e) { aviso('No se pudo eliminar: ' + (e?.message || e)); } },
  bornear: () => { let q; commit(() => { q = porBornera(P, cat, nid); }, () => textoBorn(q).replace('Va a terreno, así que lo pasé', 'Lo que va a terreno ahora pasa')); },
  irRev: v => { sel = REV[v].sel; tab = 'tablero'; if (sel?.t === 'item' && C(IT(sel.id))?.mount === 'door') op.puerta = 'transparente'; pintarTodo(); panelMovil('prop'); }, folio: v => { folio += +v; pintarPlano(); }, zoom: v => { zoom = Math.min(4, Math.max(1, zoom + +v * .5)); pintarPlano(); }, lista: v => { lista = v; pintarListas(); },
  tipoPlano: v => { tipoPlano = v; folio = 0; zoom = 1; pintarPlano(); },
  bajarPDF: (v, b) => ocupado(b, async () => { const J = await jspdf(); await bajar(nomArch(`${tipoPlano === 'uni' ? '-unilineal' : ''}.pdf`), aPDF(salida(), J).output('blob')); }), bajarDXF: (v, b) => ocupado(b, () => bajar(nomArch(`${tipoPlano === 'uni' ? '-unilineal' : ''}-DXF.zip`), zip([{ nombre: '00-Plano-completo.dxf', datos: aDXF(juntas(salida())) }, ...salida().map((h, i) => ({ nombre: `${String(i + 1).padStart(2, '0')}-${h.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-')}.dxf`, datos: aDXF(h) }))]))), bajarQET: (v, b) => ocupado(b, () => tipoPlano === 'uni' ? bajar(nomArch('-unilineal-QElectroTech.zip'), zip([{ nombre: nomArch('-unilineal.qet'), datos: aQET(PM?.P || P, hacerUni(), PM?.A || A, { fecha: hoy() }) }])) : bajar(nomArch('-QElectroTech.zip'), zip([{ nombre: nomArch('.qet'), datos: S ? hacerQET().xml : aQET(P, hacerPlano(), A, { rotulo: T?.xml || '', fecha: hoy() }) }]))),
  bajarCSV: () => { const [t, c, f] = LIS[lista]; bajar(nomArch(`-${t}.csv`), csv([c, ...f()])); }, bajarXLSX: (v, b) => ocupado(b, async () => { const S = await xlsx(), wb = S.utils.book_new(); for (const [t, c, f] of Object.values(LIS)) { const r = f(), ws = S.utils.aoa_to_sheet([c, ...r]); ws['!cols'] = c.map((h, i) => ({ wch: Math.min(48, Math.max(h.length, ...r.slice(0, 200).map(x => String(x[i] ?? '').length)) + 2) })); S.utils.book_append_sheet(wb, ws, t); } await bajar(nomArch('-listas.xlsx'), new Blob([S.write(wb, { type: 'array', bookType: 'xlsx' })])); }),
  proyectos: () => dlgProyectos(), cerrar, nuevoP: () => { cerrar(); tab = 'tablero'; abrir(vacio(600, 800, 250), null); est(''); panelMovil(null); }, verEjemplo: () => { cerrar(); abrir(ej(), null); est(''); }, duplicarP: () => { cerrar(); const p = clon(P); p.name += ' (copia)'; delete p.maq; abrir(p, null); guardar(); }, masMaq: () => dlgMaq(), crearMaq, verTablero: v => { if (v && v !== pid) X.abrirP(v); }, abrirP: v => { const p = proyectos.find(p => p.id === v); try { const q = JSON.parse(p.json); cerrar(); abrir(q, v); vT = p.t; est('Guardado'); try { localStorage.setItem(LS + 'ultimo', v); } catch { } } catch { aviso('Ese proyecto está dañado y no se puede abrir.'); } }, borrarP: v => dlgProyectos(v), borrarPsi: async v => { try { if (v === pid) { clearTimeout(tG); pid = null; est('Sin guardar'); } if (caps.db) await caps.db.doc('proyectos/' + v).delete(); else localStorage.removeItem(LS + v); proyectos = proyectos.filter(p => p.id !== v); pintarMaq(); dlgProyectos(); } catch (e) { aviso('No se pudo eliminar: ' + (e?.message || e)); } },
  exportar3D: (v, b) => ocupado(b, async () => { const X = await import('./exportar3d.js'), f = nomArch('.glb'), glb = await X.aGLB(vista.raiz, P.enc, P.name); if (caps.dl) await bajar(nomArch('-3D.zip'), X.zipUno(f, glb)); else await bajar(f, new Blob([glb])); }),
  elegirSim: () => dlgSim(),
  enviarSim: (v, b) => ocupado(b, async () => {
    if (!caps.mcp) { aviso('Google Drive no está disponible en esta vista. Descarga el 3D y súbelo en la simulación con «Subir archivo».', 7000); return; }
    const X = await import('./exportar3d.js'), glb = await X.aGLB(vista.raiz, P.enc, P.name);
    const u = new Uint8Array(await new Response(new Blob([glb]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    try { carga(await caps.mcp.callTool('Google Drive', 'create_file', { title: `tablero3d--[${v}] ${P.name.replace(/['\\/]/g, ' ')}.glb.gz`, base64Content: btoa(s), contentMimeType: 'application/gzip', disableConversionToGoogleType: true })); }
    catch (e) { aviso(`No pude guardarlo en Drive (${e?.message || e?.code || e}). Descarga el 3D y súbelo en la simulación con «Subir archivo».`, 9000); return; }
    cerrar(); aviso(`Enviado a ${SIMS[v]}. En la simulación abre «Tableros» y luego «Buscar en Drive».`, 7000);
  }),
  exportarP: () => bajar(nomArch('.json'), JSON.stringify(P)), importarP: () => $('#f-json').click(), bomArchivo: () => $('#f-bom').click(), bomDrive: () => dlgDrive(P.rot.proyecto || ''), driveAbrir: v => abrirDrive(drive[v]), bomQuitar: () => commit(() => { P.bom = []; P.bomNom = ''; }, 'BOM quitado')
};
const ej = () => { const p = ejemplo(cat); for (const w of p.wires) w.ac = true; return p; };
document.addEventListener('click', e => { if (saltar) return; const b = e.target.closest('[data-a]'); if (b && !b.disabled) X[b.dataset.a]?.(b.dataset.v, b); });
document.addEventListener('scroll', () => fotos(), true);
document.addEventListener('toggle', e => { fotos(); const k = e.target.dataset?.cat; if (k && k !== abierta && e.target.open && e.target.isConnected) { abierta = k; ver = TANDA; for (const d of document.querySelectorAll('#cat details[data-cat]')) if (d !== e.target) { d.open = false; d.querySelector('.cartas').innerHTML = ''; } e.target.querySelector('.cartas').innerHTML = tarjetas(deLista()); e.target.querySelector('summary').scrollIntoView({ block: 'nearest' }); fotos(); } }, true);
document.addEventListener('input', e => { if (e.target.id === 'c-num' && (modo?.a || !ultimos().length)) cab.num = e.target.value.trim(); if (e.target.id === 'buscar') { busca = e.target.value; ver = TANDA; $('#cat').scrollTop = 0; $('#cat-lista').innerHTML = listaCat(sinT(busca.trim()), [...cat.values()]); fotos(); } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'fd') buscarDrive($('#d-q').value); });
document.addEventListener('change', async e => {
  const t = e.target, id = t.id;
  if (t.dataset.c === 'ric') cambioRIC(id, t.value); else if (t.dataset.c === 'p') cambioProp(id, t.value); else if (t.dataset.c === 'listaEq') { const c = C(IT(t.value)); $('#l-b').innerHTML = c ? [...c.top, ...c.bot].map(x => opt(x, x.trim())).join('') : ''; }
  else if (t.dataset.c === 'asociar') { const b = P.bom.find(b => b.id === t.dataset.v); if (t.value === '+') dlgComp(null, { name: b.desc.slice(0, 60), code: b.cod, brand: b.marca, bomId: b.id }); else commit(() => { b.ref = t.value || null; }); }
  else if (id === 'h-puerta') { op.puerta = t.value; pintar3D(); } else if (id === 'd-fol') { folio = +t.value; pintarPlano(); } else if (/^c-(mm|color|f|n)$/.test(id)) cab[id.slice(2)] = t.value; else if (id === 'c-num' && modo) { const u = ultimos(); if (!modo.a && u.length) { const v = marcasSerie(t.value, u.length); commit(() => u.forEach((w, i) => marcar(P, A, w, v[i])), () => `Marca ${u.map(w => A.netOf(w.a)?.label).join(', ')} puesta`); } else cab.num = t.value.trim(); } else if (id === 'm-cant') modo.n = cantM();
  else if (id === 'f-3d' && t.files[0]) cargar3D(t.files[0]); else if (id === 'f-bom' && t.files[0]) { const f = t.files[0]; t.value = ''; abrirBOM(new Uint8Array(await f.arrayBuffer()), f.name); }
  else if (id === 'f-json' && t.files[0]) { const f = t.files[0]; t.value = ''; try { const p = JSON.parse(await f.text()); if (!Array.isArray(p.items) || !Array.isArray(p.wires) || !Array.isArray(p.rails) || !Array.isArray(p.ducts) || !p.enc) throw 0; p.rot ||= {}; p.temp ||= 40; cerrar(); abrir(p, null); guardar(); } catch { aviso('Ese archivo no es un respaldo de esta app.'); } }
});
addEventListener('keydown', e => { if (dlg.open) return; const ed = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName), k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && !ed && k === 'z') { e.preventDefault(); e.shiftKey ? X.rehacer() : X.deshacer(); } else if ((e.ctrlKey || e.metaKey) && !ed && k === 'y') { e.preventDefault(); X.rehacer(); } else if (k === 'escape') { if (modo?.a) X.otroInicio(); else if (modo) X.finModo(); else if (sel) { sel = null; pintarTodo(); } } else if (!ed && !e.ctrlKey && !e.metaKey && k === 'r' && tab === 'tablero' && sel?.t === 'item') { e.preventDefault(); X.girarEquipo(); } else if (!ed && (k === 'delete' || k === 'backspace') && sel && tab === 'tablero') { e.preventDefault(); X.borrar(); } });

/* ---------- arranque ---------- */
const colorFondo = () => { const d = document.createElement('i'); d.style.color = 'var(--lienzo)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
async function visor() {
  try { V = await import('./vista.js'); vista = new V.Vista($('#lienzo-host'), colorFondo()); $('#carga').hidden = true; eventos(); pintar3D(); vista.encuadrar('iso'); const f = () => vista.fondo(colorFondo()); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', f); new MutationObserver(f).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); }
  catch (e) { console.error(e); $('#carga').textContent = 'No se pudo abrir el visor 3D en este dispositivo. Puedes seguir armando el tablero con las listas, y ver el plano.'; }
}
async function oficiales() { try { const r = await fetch('modelos/index.json'); if (!r.ok) return; const l = new Set(await r.json()); for (const c of BASE) { const m = c.m3d || c.id; if (l.has(m)) mallas.pend.set(c.id, m); } pintarSuave(); } catch { } }
const pintarSuave = () => { if (tab === 'tablero') { pintar3D(); if (document.activeElement?.id !== 'buscar') pintarCat(); } };
async function nube() {
  const u = async n => { try { return await window.claude?.use?.(n) || null; } catch { return null; } }; if (!window.claude?.use) { proyectos = locales(); try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LS + 'aj:')) aplicarAjuste(JSON.parse(localStorage.getItem(k))); } } catch { } return; }
  u('downloads').then(x => { caps.dl = x; }); u('assets').then(x => { caps.assets = x; }); u('mcp').then(x => { caps.mcp = x; });
  const db = await u('db'); if (!db) { proyectos = locales(); return; } caps.db = db; let primera = true;
  db.collection('proyectos').onSnapshot(s => { proyectos = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.t - a.t); if (primera && !(s.metadata?.fromCache && !s.docs.length)) { primera = false; let u0; try { u0 = localStorage.getItem(LS + 'ultimo'); } catch { } const p = proyectos.find(p => p.id === u0) || proyectos[0]; if (p && !pid && !hist.length && !recuperado) try { abrir(JSON.parse(p.json), p.id); vT = p.t; est('Guardado'); } catch { } } alDia(); pintarMaq(); if (P.maq) { hojas = null; if (tab === 'plano') pintarPlano(); } if (dlg.open && $('#y-nuevo')) dlgProyectos(); }, () => aviso('No se pudieron leer los proyectos guardados.'));
  db.collection('ajustes').onSnapshot(async s => { const l = s.docs.map(d => d.data()); for (const a of l) aplicarAjuste(a); if (l.length) { recalcular(); if ((await Promise.all(l.map(mallaDe))).some(Boolean)) pintarSuave(); } }, () => { });
}
let recuperado = false;
function start(d = {}) {
  if (d.P) { recuperado = true; P = d.P; pid = d.pid; vT = d.vT || 0; op = { ...op, ...d.op }; tab = d.tab || tab; } else P = ej(); P.bom ||= []; recalcular(); if (d.sucio) guardar(); visor().then(oficiales); nube();
  fetch('privado/compact.xml').then(r => r.ok ? r.text() : '').then(x => { S = leerSimbolos(x); hojas = null; if (S && tab === 'plano') pintarPlano(); }).catch(() => { }); // símbolos y portada de los planos de la empresa
  fetch('privado/rotulo.xml').then(r => r.ok ? r.text() : '').then(x => { T = leerRotulo(x); hojas = null; if (T && tab === 'plano') pintarPlano(); }).catch(() => { });
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ P, pid, op, tab, vT, sucio: !!tG || escribiendo })); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
