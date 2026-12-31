/* Botón «Tableros» para una simulación 3D (three.js global, eje Z arriba, en metros).
   Trae los tableros que el Diseñador envió a Google Drive (o un archivo descargado) y los coloca en la escena.
   La simulación solo tiene que dejar su escena (o el grupo con Z arriba), su cámara y su clave en window.__tb = { sc, cam, id, cv? }.
   De Drive muestra los tableros enviados a esa clave (y los enviados a «todas»). */
(() => {
  const PRE = 'tablero3d--';
  let mcp = null, db = null, cargador = null, puestos = [], espera = null;
  const el = (t, p = {}, h = []) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) if (k === 'css') e.style.cssText = v; else e[k] = v; e.append(...h); return e; };
  const E = () => window.__tb;

  /* ---------- archivos ---------- */
  async function glbDe(buf) { // admite .glb, .glb.gz y el .zip de una sola entrada que descarga el Diseñador
    let u = new Uint8Array(buf);
    if (u[0] === 0x50 && u[1] === 0x4b) { const v = new DataView(u.buffer, u.byteOffset); const ini = 30 + v.getUint16(26, true) + v.getUint16(28, true); u = u.subarray(ini, ini + v.getUint32(18, true)); }
    if (u[0] === 0x1f && u[1] === 0x8b) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (String.fromCharCode(...u.subarray(0, 4)) !== 'glTF') throw Error('El archivo no es un tablero en 3D');
    return u.slice().buffer;
  }
  async function modelo(buf) {
    cargador ||= new Promise((si, no) => { if (THREE.GLTFLoader) return si(); document.head.append(el('script', { src: `https://cdn.jsdelivr.net/npm/three@0.${THREE.REVISION}.0/examples/js/loaders/GLTFLoader.js`, onload: si, onerror: () => { cargador = null; no(Error('No se pudo cargar el lector 3D')); } })); });
    await cargador;
    const g = await new Promise((si, no) => new THREE.GLTFLoader().parse(buf, '', si, no));
    const hijo = g.scene; hijo.rotation.x = Math.PI / 2; // glTF tiene la Y arriba; la simulación, la Z
    hijo.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
    const G = new THREE.Group(); G.add(hijo); return G;
  }

  /* ---------- guardado en este navegador ---------- */
  const abrirDB = () => new Promise(si => { try { const r = indexedDB.open('tableros-sim:' + document.title, 1); r.onupgradeneeded = () => r.result.createObjectStore('t', { keyPath: 'id' }); r.onsuccess = () => si(r.result); r.onerror = () => si(null); } catch { si(null); } });
  const guardar = t => db?.transaction('t', 'readwrite').objectStore('t').put({ id: t.id, nombre: t.nombre, buf: t.buf, x: t.x, y: t.y, z: t.z, g: t.g });
  const olvidar = id => db?.transaction('t', 'readwrite').objectStore('t').delete(id);
  const situar = t => { t.obj.position.set(t.x, t.y, t.z); t.obj.rotation.z = t.g * Math.PI / 180; };
  async function poner(t) { t.obj = await modelo(t.buf.slice(0)); situar(t); E().sc.add(t.obj); puestos.push(t); }

  /* ---------- panel ---------- */
  const BT = 'font:inherit;padding:6px 10px;border:1px solid #c5ccd6;border-radius:6px;background:#fff;color:#1b2430;cursor:pointer';
  const boton = (txt, f, css = '') => el('button', { type: 'button', textContent: txt, onclick: f, css: BT + ';' + css });
  const estado = el('p', { css: 'margin:6px 0;color:#8a5a00' }), lista = el('div'), drive = el('div');
  const decir = s => { estado.textContent = s || ''; };
  const agregar = async (nombre, buf) => {
    try { decir('Cargando ' + nombre + '…'); const t = { id: 't' + Date.now().toString(36), nombre, buf: await glbDe(buf), x: 0, y: 0, z: 0, g: 0 }; await poner(t); guardar(t); pintar(); decir(''); colocar(t); }
    catch (e) { decir('No pude cargarlo: ' + (e?.message || e)); }
  };
  function colocar(t) {
    espera = t; decir('Haz clic en el piso donde va ' + t.nombre + '. Esc para dejarlo donde está.');
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && espera) { espera = null; decir(''); } });
  let abajo = null;
  const lienzo = () => E().cv || [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  const enLienzo = e => { const c = lienzo(); if (!c || e.target.closest?.('button,input,select,a,label,textarea,[data-tb]')) return null; const r = c.getBoundingClientRect(); return (e.target === c || c.parentElement.contains(e.target)) && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom ? r : null; };
  addEventListener('pointerdown', e => { abajo = enLienzo(e) ? [e.clientX, e.clientY] : null; }, true);
  addEventListener('pointerup', e => {
    const r = espera && abajo && enLienzo(e);
    if (!r || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return; // arrastrar sigue moviendo la cámara
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), E().cam);
    ray.ray.applyMatrix4(E().sc.matrixWorld.clone().invert()); // por si la escena de la celda es un grupo girado
    const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -espera.z), p)) return;
    const t = espera; espera = null; t.x = Math.round(p.x * 100) / 100; t.y = Math.round(p.y * 100) / 100; situar(t); guardar(t); pintar(); decir('');
  }, true);
  function pintar() {
    lista.replaceChildren(...puestos.map(t => {
      const campo = (k, txt, paso) => el('label', { css: 'display:flex;flex-direction:column;font-size:11px;gap:2px' }, [txt, el('input', { type: 'number', step: paso, value: t[k], css: 'width:64px;font:inherit;padding:3px', oninput: e => { const n = +e.target.value; if (isFinite(n)) { t[k] = n; situar(t); guardar(t); } } })]);
      return el('div', { css: 'border-top:1px solid #dde2e8;padding:8px 0' }, [el('b', { textContent: t.nombre, css: 'display:block;margin-bottom:4px' }),
        el('div', { css: 'display:flex;gap:6px' }, [campo('x', 'X (m)', .1), campo('y', 'Y (m)', .1), campo('z', 'Altura (m)', .1), campo('g', 'Giro (°)', 15)]),
        el('div', { css: 'display:flex;gap:6px;margin-top:6px' }, [boton('Mover con clic', () => colocar(t)), boton('Quitar', () => { E().sc.remove(t.obj); puestos = puestos.filter(x => x !== t); olvidar(t.id); pintar(); }, 'color:#b3261e')])]);
    }));
  }
  const carga = r => { if (r?.isError) throw Error('Drive devolvió un error'); let p = r?.payload; if (p == null) { const s = r?.content?.find?.(c => c.type === 'text')?.text; try { p = JSON.parse(s); } catch { p = s; } } return p; };
  async function deDrive() {
    drive.replaceChildren(el('p', { textContent: 'Buscando en Drive…' }));
    try {
      const fs = (carga(await mcp.callTool('Google Drive', 'search_files', { query: `title contains '${PRE}'`, pageSize: 30, excludeContentSnippets: true }))?.files || []).filter(f => f.title?.startsWith(PRE)).sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)));
      const mios = fs.map(f => { const [, para, n] = f.title.slice(PRE.length).replace(/\.glb(\.gz)?$/, '').match(/^(?:\[([a-z0-9-]+)\] *)?(.*)$/s); return { ...f, para, n }; }).filter(f => !f.para || f.para === 'todas' || f.para === E().id);
      if (!mios.length) { drive.replaceChildren(el('p', { textContent: 'No hay tableros para esta simulación. En el Diseñador usa «Enviar a simulación» y elígela.' })); return; }
      drive.replaceChildren(...mios.map(f => { const n = f.n; return boton(n + (f.modifiedTime ? ' · ' + new Date(f.modifiedTime).toLocaleString('es') : ''), async () => {
        try { decir('Descargando de Drive…'); const r = await mcp.callTool('Google Drive', 'download_file_content', { fileId: f.id }); const p = r?.content?.find?.(c => c.resource?.blob)?.resource.blob ? null : carga(r); let b = r?.content?.find?.(c => c.resource?.blob)?.resource.blob || p?.resource?.blob || p?.blob || p?.data || (typeof p?.content === 'string' ? p.content : p?.content?.blob || p?.content?.[0]?.resource?.blob) || (typeof p === 'string' ? p : null);
          if (!b) throw Error('Drive no entregó el contenido'); await agregar(n, Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); }
        catch (e) { decir('No pude traerlo de Drive: ' + (e?.message || e?.code || e)); }
      }, 'display:block;width:100%;text-align:left;margin-bottom:4px'); }));
    } catch (e) { drive.replaceChildren(el('p', { textContent: 'No pude leer Drive: ' + (e?.message || e?.code || e) })); }
  }

  async function iniciar() {
    if (!E() || !window.THREE) return setTimeout(iniciar, 300);
    const archivo = el('input', { type: 'file', accept: '.glb,.gz,.zip', hidden: true, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (f) agregar(f.name.replace(/(-3D)?\.(zip|glb|glb\.gz)$/i, ''), await f.arrayBuffer()); } });
    const bDrive = boton('Buscar en Drive', deDrive); bDrive.hidden = true;
    const panel = el('div', { hidden: true, css: 'position:fixed;right:12px;bottom:58px;z-index:9999;width:310px;max-width:calc(100vw - 24px);max-height:65vh;overflow:auto;background:#fff;color:#1b2430;border:1px solid #c5ccd6;border-radius:10px;box-shadow:0 8px 28px #0004;padding:12px;font:13px/1.4 system-ui,sans-serif' },
      [el('b', { textContent: 'Tableros en esta simulación' }), el('div', { css: 'display:flex;gap:6px;margin:8px 0;flex-wrap:wrap' }, [bDrive, boton('Subir archivo', () => archivo.click()), archivo]), drive, estado, lista]);
    const abrir = boton('Tableros', () => { panel.hidden = !panel.hidden; }, 'position:fixed;right:12px;bottom:12px;z-index:9999;font:600 14px system-ui,sans-serif;padding:9px 16px;box-shadow:0 3px 12px #0003');
    abrir.id = 'tb-abrir'; panel.dataset.tb = ''; document.body.append(panel, abrir);
    window.claude?.use?.('mcp').then(x => { mcp = x; bDrive.hidden = !x; }).catch(() => { });
    db = await abrirDB(); if (!db) return;
    const r = db.transaction('t').objectStore('t').getAll(); r.onsuccess = async () => { for (const t of r.result) try { await poner(t); } catch (e) { decir('No pude recuperar ' + t.nombre); } pintar(); };
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
