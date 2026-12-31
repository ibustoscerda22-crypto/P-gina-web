# Deja el STEP oficial del OmniCore V250XT (ya triangulado) como gabinete de la app: cuerpo y puerta, con el interior en x 0..620, y 0..720.
# Uso: python3 -I tools/gabinete_omnicore.py mallas.json modelos/omnicore.json   (mallas.json = [{p, i}] en mm, ejes del STEP)
import json, sys, base64, array
M = json.load(open(sys.argv[1]))
def parte(n, color):
    m = M[n]; p = m['p']
    q = array.array('h', (round((v + (310, -192, 153)[k % 3]) * 20) for k, v in enumerate(p)))
    return {'c': color, 'p': base64.b64encode(q.tobytes()).decode(), 'i': base64.b64encode(array.array('I', m['i']).tobytes()).decode()}
json.dump({'k': 20, 'cuerpo': [parte(3, '#dfe1de'), parte(0, '#22252a'), parte(1, '#22252a')], 'puerta': [parte(2, '#e4e6e3')]}, open(sys.argv[2], 'w'), separators=(',', ':'))
