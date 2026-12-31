# Recorta del plano de ABB (3HAC074000-008) la cara interior de la puerta, el fondo del gabinete y el frente de cada equipo.
# Uso: python3 -I tools/omni_vistas.py plano.pdf img/   (necesita pdftocairo, pdftoppm, Pillow y Playwright para node). Las imágenes son de ABB: img/ no va al repositorio.
import sys, subprocess, tempfile, os, re, math
from PIL import Image, ImageDraw
pdf, sal = sys.argv[1], sys.argv[2]
Image.MAX_IMAGE_PIXELS = None
JS = """const {chromium}=require('playwright');(async()=>{const [a,b]=process.argv.slice(1),n=require('fs').readFileSync;
const br=await chromium.launch(),p=await br.newPage({viewport:{width:1191,height:842},deviceScaleFactor:300/72});
await p.setContent('<style>body{margin:0}svg{display:block;width:1191px;height:842px}</style>'+n(a,'utf8').replace(/<\\?xml[^>]*>/,''),{timeout:0});await p.screenshot({path:b,timeout:0});await br.close();})();"""
def pagina(n, t):  # la página sin las líneas de llamada de los rótulos (trazos rectos de 0,7 pt)
    svg, png = os.path.join(t, f'{n}.svg'), os.path.join(t, f'{n}.png')
    subprocess.run(['pdftocairo', '-svg', '-f', str(n), '-l', str(n), pdf, svg], check=True)
    def llamada(m):
        d = re.search(r' d="\s*M ([\d.-]+) ([\d.-]+) L ([\d.-]+) ([\d.-]+)\s*"', m[0])
        if d and re.search(r'stroke-width="(0.708661|1.41732)"', m[0]):
            x, y, a, b = map(float, d.groups())
            if math.hypot(a - x, b - y) > 30: return ''
        return m[0]
    s = open(svg).read(); open(svg, 'w').write(re.sub(r'<path [^>]*/>', llamada, s))
    subprocess.run(['node', '-e', JS, svg, png], check=True)
    return Image.open(png).convert('L')
with tempfile.TemporaryDirectory() as t:
    inte, puer = pagina(14, t), pagina(15, t)
k = puer.width / 2296  # las coordenadas de abajo se midieron sobre una vista de 2296 px de ancho
box = lambda im, c: im.crop(tuple(round(v * k) for v in c))
def tinte(im, papel):  # el blanco del plano pasa a color chapa
    return Image.merge('RGB', [im.point(lambda v, c=c: round(v / 255 * c)) for c in papel])
def borrar(im, *zonas):
    d = ImageDraw.Draw(im)
    for z in zonas: d.rectangle([round(v * k) for v in z], fill=255)
# puerta: se borran los equipos que la app pone como piezas y los opcionales, cuyo lugar queda libre
borrar(puer, (584, 379, 778, 524), (586, 426, 1126, 483), (932, 356, 1117, 549), (606, 733, 727, 957), (747, 728, 1002, 948))
tinte(box(puer, (378, 197, 1263, 1288)), (214, 217, 214)).save(os.path.join(sal, 'omni-puerta.png'), optimize=True)
borrar(inte, (756, 436, 912, 532))
tinte(box(inte, (319, 322, 966, 1196)), (205, 208, 206)).save(os.path.join(sal, 'omni-interior.png'), optimize=True)
tinte(box(inte, (319, 1011, 966, 1196)), (205, 208, 206)).save(os.path.join(sal, 'omni-fip.png'), optimize=True)
if True:
    fino = puer; k = fino.width / 2296
    for nom, c, col in [('pc', (1696, 790, 2006, 1056), (226, 228, 226)), ('dsqc1042', (680, 383, 724, 520), (231, 196, 45)), ('dsqc1030', (636, 383, 680, 520), (222, 224, 222)), ('x102', (588, 396, 622, 510), (222, 224, 222)), ('dsqc2000', (938, 359, 1112, 547), (222, 224, 222)), ('dsqc1035', (646, 735, 686, 955), (222, 224, 222)), ('dsqc1041', (686, 735, 725, 955), (222, 224, 222))]:
        tinte(box(fino, c), col).save(os.path.join(sal, f'omni-{nom}.png'), optimize=True)
