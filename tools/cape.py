# The maps of the show "rocket": Cape Kennedy three times, each sharper than the last, and the Moon. python3 tools/cape.py [cape|coast|pad|moon]
# Drawn with true distances and directions from launch pad 39A (28.6084 N, 80.6043 W), north up. All of it is in the public domain:
#   cape   1,800 km across, NASA Blue Marble (shaded relief, sea floor), from NASA GIBS
#   coast    150 km across, pad 10 km across: aerial and satellite pictures of today, U.S. Geological Survey, The National Map
#   moon   the whole Moon in colour, and moon-slope: how its ground leans east and north (from the measured heights); Lunar Reconnaissance Orbiter, NASA's Scientific Visualization Studio, "CGI Moon Kit"
import io, math, os, sys, urllib.request
from PIL import Image, ImageChops, ImageFilter, ImageMath
LAT, LON, R, N, CELL = 28.6084, -80.6043, 6371.0, 2048, 32
GIBS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX={a},{l},{b},{r}&WIDTH={w}&HEIGHT={h}&FORMAT=image/jpeg&STYLES='
USGS = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'
KIT = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/'
MAPS = {'cape': (900.0, GIBS, 4096, 3600), 'coast': (75.0, USGS, 11, 0), 'pad': (5.0, USGS, 15, 0)}
def get(url):
    with urllib.request.urlopen(url, timeout=180) as r: return Image.open(io.BytesIO(r.read())).convert('RGB')
def tiles(a, b, l, r, z): # square pictures of 256 points, Mercator; gives one picture and where a place lies in it
    n = 2 ** z; X = lambda lo: (lo + 180) / 360 * n; Y = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n; x0, x1, y0, y1 = int(X(l)), int(X(r)), int(Y(b)), int(Y(a)); im = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1): im.paste(get(USGS.format(z=z, x=x, y=y)), ((x - x0) * 256, (y - y0) * 256))
    return im, lambda la, lo: ((X(lo) - x0) * 256, (Y(la) - y0) * 256)
def ground(px, py, half):
    X, Y = (px / N * 2 - 1) * half, (1 - py / N * 2) * half; c, az, p = math.hypot(X, Y) / R, math.atan2(X, Y), math.radians(LAT)
    la = math.asin(math.sin(p) * math.cos(c) + math.cos(p) * math.sin(c) * math.cos(az)); return math.degrees(la), LON + math.degrees(math.atan2(math.sin(az) * math.sin(c) * math.cos(p), math.cos(c) - math.sin(p) * math.sin(la)))
SEA = (17, 49, 72)
def sea(im, keep): # one colour for the open sea in all three, so that no edge shows where one map ends in the other; places without a picture are sea too
    r, g, b = im.split(); blue = ImageChops.subtract(b, r).point(lambda x: min(255, max(0, (x - 14) * 14))); none = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda x: 255 if x < 9 else 0).filter(ImageFilter.MaxFilter(5))
    m = ImageChops.lighter(blue.filter(ImageFilter.MedianFilter(5)), none).filter(ImageFilter.GaussianBlur(1.2)); calm = Image.blend(im, Image.new('RGB', im.size, SEA), 1 - keep); calm.paste(SEA, mask=none); return Image.composite(calm, im, m)
def save(im, name, q): p = f'public/tex/{name}.webp'; im.save(p, quality=q, method=6); print(name, os.path.getsize(p) // 1024, 'KB')
def slope(): # heights in half metres, 5,760 by 2,880 points; 128 is level, 255 is a slope of 35 in 100
    with urllib.request.urlopen(KIT + 'ldem_16_uint.tif', timeout=300) as r: raw = Image.open(io.BytesIO(r.read())); h = (raw if raw.mode == 'F' else raw.convert('I').convert('F')).resize((3072, 1536), Image.Resampling.BOX)
    step = 2 * math.pi * 1737400 / 3072; wide = Image.new('F', (3074, 1538)); wide.paste(h, (1, 1)); wide.paste(h.crop((3071, 0, 3072, 1536)), (0, 1)); wide.paste(h.crop((0, 0, 1, 1536)), (3073, 1)); wide.paste(h.crop((0, 0, 3072, 1)), (1, 0)); wide.paste(h.crop((0, 1535, 3072, 1536)), (1, 1537)); part = lambda x, y: wide.crop((x, y, x + 3072, y + 1536)); gain = .5 / (2 * step) * 127 / .35
    def lean(a, b, k): return ImageMath.lambda_eval(lambda _: _['convert']((_['a'] - _['b']) * k + 128, 'L'), a=a, b=b)
    return Image.merge('RGB', (lean(part(2, 1), part(0, 1), gain), lean(part(1, 0), part(1, 2), gain), Image.new('L', (3072, 1536), 128)))
want = sys.argv[1:] or [*MAPS, 'moon']
for name in want:
    if name == 'moon': save(get(KIT + 'lroc_color_poles_4k.tif').resize((4096, 2048), Image.Resampling.LANCZOS), 'moon-4k', 72); save(slope(), 'moon-slope', 78); continue
    half, url, W, H = MAPS[name]; g = {(i, j): ground(i, j, half) for i in range(0, N + 1, CELL) for j in range(0, N + 1, CELL)}; las, los = [q[0] for q in g.values()], [q[1] for q in g.values()]; a, b, l, r = min(las), max(las), min(los), max(los)
    if url is USGS: im, spot = tiles(a, b, l, r, W)
    else: im = get(url.format(a=a, b=b, l=l, r=r, w=W, h=H)); spot = lambda la, lo: ((lo - l) / (r - l) * im.size[0], (b - la) / (b - a) * im.size[1])
    at = lambda i, j: spot(*g[i, j])
    mesh = [((i, j, i + CELL, j + CELL), (*at(i, j), *at(i, j + CELL), *at(i + CELL, j + CELL), *at(i + CELL, j))) for i in range(0, N, CELL) for j in range(0, N, CELL)]
    save(sea(im.transform((N, N), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC), .12), f'map-{name}', 72)
