# Diseñador de tableros 3D

Página para armar tableros eléctricos en 3D y obtener el plano a partir del montaje. No necesita compilación.

- **Tablero:** componentes sobre riel DIN, placa, puerta y terreno; canaletas; cableado borne a borne con sección, color y puntera.
- **Marcas:** cada conductor lleva su marca en los dos extremos. Es la misma en todos los cables unidos por un borne o un PTFIX y cambia al pasar por un equipo. Se escribe al cablear o después.
- **Plano:** folios A3 en PDF y DXF, y proyecto editable de **QElectroTech** (`.qet` dentro de un `.zip`).
- **Listas:** materiales, conductores y punteras en Excel o CSV. Lee BOM en Excel, CSV o desde Google Drive.
- **Revisión:** cortocircuitos entre potenciales, secciones, tierras, alimentaciones, choques y llenado de canaletas.
- **Diferenciales:** la revisión compara corriente nominal, selectividad en serie y clase con los pliegos RIC N°02 (6.2.6) y N°05 (7.8.3 y 8.7.7.7) de la SEC.
- **Modelos:** importa STEP, IGES, STL, OBJ y GLB.

Los resultados son un apoyo de diseño: debe revisarlos un profesional competente antes de fabricar.

## Archivos que no están en el repositorio

| Carpeta | Contenido | Cómo obtenerlo |
|---|---|---|
| `vendor/` | `occt-import-js.js` y `.wasm` 0.0.23 (lector STEP) | `npm i occt-import-js` y copiar desde `dist/` |
| `modelos/` | mallas de fabricantes y `index.json` con la lista de ids | bajar el STEP del fabricante y convertirlo con `node tools/empacar.cjs entrada.stp modelos/<id>.json` |
| `privado/rotulo.xml` | plantilla de rótulo (`titleblocktemplate` de QElectroTech) | exportarla desde QElectroTech; sin ella se usa un rótulo simple |

Los modelos de Schneider Electric usados son MCADFD0001098 a 1101 (iC60N 1P a 4P), MCADFD0001851 y 1852 (iID), MCADID0001239 (XPSUAF), MCADPP0003371 (TeSys D), GV2ME16AE20 (guardamotor), MCADPP0003438 (DF101), MCADID0000940 y 946 (ATV320), MCADUE0002275 (ventilador), XB5AW31B5 (pulsador) y MCADID0002173 (piloto). La parada de emergencia viene de la biblioteca de piezas de FreeCAD (CC-BY 3.0). Los Compact NSX de caja moldeada son MCADPP0000319 y 320 (`nsxn3`, `nsxn4`: 400-630 NA), 334 y 335 (`nsxl3`, `nsxl4`: 400-630) y 327 y 328 (`nsxs3`, `nsxs4`: 100-250); cada malla la comparten los equipos cuyo `m3d` la nombra. El Compact INS40-80 se dibuja con las cotas del catálogo LVPED213024 porque su STEP no está en la descarga pública. Lo que no tiene malla se dibuja con sus medidas en `js/modelos.js`. Las marcas y textos del frente se dibujan en `js/frentes.js`; las opciones de giro y color del conversor están al inicio de `tools/empacar.cjs`.

## Uso y pruebas

```bash
python3 -m http.server 8123
```

```bash
node test/logica.mjs
```

La plantilla de rótulo puede usar `%{cliente}`, `%{proyecto}`, `%{plano}`, `%{rev}`, `%{rev_desc}`, `%{dibujo}`, `%{diseno}`, `%{reviso}`, `%{aprobo}` y sus fechas `%{f_...}`.

## Controlador OmniCore abierto

El CompactPallet usa el OmniCore V250XT como tablero, con la puerta abierta. El gabinete sale del STEP de ABB (`tools/gabinete_omnicore.py`) y las vistas interiores del plano de circuitos (`tools/omni_vistas.py`). Ambos resultados (`modelos/`, `img/`) son material del fabricante y no van al repositorio.

El cableado de fábrica (alimentación, distribución de 24 V, accionamiento, motores, red, consola, lámpara, ventiladores, tierras y puentes de la parada de emergencia) se dibuja en `arnes()` de `js/modelos.js`, según el plano de circuitos; el recorrido es de referencia. Los bornes de seguridad X14 y X15 de la placa K5 se pueden cablear. Las placas laterales internas se dibujan abatidas a cada lado, con dos rieles DIN cada una; su tamaño (300 × 480 mm) es aproximado.
