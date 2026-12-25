# Sharp maps of the places where something can hit (src/shows/impact.ts). Picture: NASA Blue Marble (shaded relief, sea floor), public domain, from NASA GIBS.
# Each is drawn with true distances and directions from its middle: 1,800 km across. python3 tools/maps.py [name]
import io, math, os, sys, urllib.request
from PIL import Image
PLACES = {'yucatan': (21.3, -89.5), 'chelyabinsk': (55.15, 61.41), 'tunguska': (60.886, 101.894), 'arizona': (35.027, -111.023), 'sahara': (23.5, 10.0), 'delhi': (28.61, 77.21), 'london': (51.51, -0.13), 'newyork': (40.71, -74.01), 'tokyo': (35.68, 139.69), 'saopaulo': (-23.55, -46.63)}
HALF, N, R, CELL = 900.0, 2048, 6371.0, 32
URL = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX=%f,%f,%f,%f&WIDTH=%d&HEIGHT=%d&FORMAT=image/jpeg&STYLES='
def fetch(a, b, c, d, w, h):
    with urllib.request.urlopen(URL % (a, b, c, d, w, h), timeout=120) as r: return Image.open(io.BytesIO(r.read())).convert('RGB')
def ground(px, py, lat): # a corner of the picture: degrees north, degrees east of the middle
    X, Y = (px / N * 2 - 1) * HALF, (1 - py / N * 2) * HALF; c, az, p = math.hypot(X, Y) / R, math.atan2(X, Y), math.radians(lat)
    la = math.asin(math.sin(p) * math.cos(c) + math.cos(p) * math.sin(c) * math.cos(az)); return math.degrees(la), math.degrees(math.atan2(math.sin(az) * math.sin(c) * math.cos(p), math.cos(c) - math.sin(p) * math.sin(la)))
for name, (lat, lon) in PLACES.items():
    if len(sys.argv) > 1 and sys.argv[1] != name: continue
    g = {(i, j): ground(i, j, lat) for i in range(0, N + 1, CELL) for j in range(0, N + 1, CELL)}; las, los = [q[0] for q in g.values()], [q[1] for q in g.values()]
    a, b, w = max(-89.9, min(las) - .2), min(89.9, max(las) + .2), max(map(abs, los)) + .2; W, H = 4096, 2800; l, r = lon - w, lon + w
    cut = [l] + [k for k in (-180.0, 180.0) if l < k < r] + [r]; im = Image.new('RGB', (W, H)) # past 180 degrees the map is asked for in two parts
    for u, v in zip(cut, cut[1:]):
        s = -360 if u >= 180 else 360 if v <= -180 else 0; x0, x1 = round((u - l) / (r - l) * W), round((v - l) / (r - l) * W); im.paste(fetch(a, u + s, b, v + s, x1 - x0, H), (x0, 0))
    at = lambda i, j: ((g[i, j][1] + w) / (2 * w) * W, (b - g[i, j][0]) / (b - a) * H)
    mesh = [((i, j, i + CELL, j + CELL), (*at(i, j), *at(i, j + CELL), *at(i + CELL, j + CELL), *at(i + CELL, j))) for i in range(0, N, CELL) for j in range(0, N, CELL)]
    out = im.transform((N, N), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC); path = f'public/tex/map-{name}.webp'; out.save(path, quality=74, method=6); print(name, os.path.getsize(path) // 1024, 'KB', round(a, 1), round(b, 1), round(l, 1), round(r, 1), flush=True)
