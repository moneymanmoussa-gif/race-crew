"""Writes src/lib/conditions.ts: usual weather and altitude for every race.

Weather in the US: NOAA daily normals 1991-2020. Elsewhere: averages of the last 20 years of NOAA GHCN-Daily, 7 days either side.
Altitude: AWS Terrain Tiles. All public data. Run: python3 scripts/build-conditions.py CACHE_FOLDER
"""
import csv, datetime, gzip, io, json, math, os, re, struct, sys, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor

CACHE = sys.argv[1]
GHCN = 'https://noaa-ghcn-pds.s3.amazonaws.com/'
NORMALS = 'https://noaa-normals-pds.s3.amazonaws.com/normals-daily/1991-2020/access/'
TILES = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/12/'

def get(name, url):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        try:
            data = urllib.request.urlopen(url, timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code not in (403, 404): raise
            data = b''
        with open(path + '.part%d' % os.getpid(), 'wb') as f: f.write(data)
        os.replace(path + '.part%d' % os.getpid(), path)
    with open(path, 'rb') as f: return f.read()

def pixels(png):
    """Rows of RGB bytes from an 8-bit PNG."""
    at, body = 8, b''
    while at < len(png):
        n, kind = struct.unpack('>I4s', png[at:at + 8]); part = png[at + 8:at + 8 + n]; at += n + 12
        if kind == b'IHDR': w, h, _, color = struct.unpack('>IIBB', part[:10])
        if kind == b'IDAT': body += part
    bpp = {2: 3, 6: 4}[color]; raw = zlib.decompress(body); size = w * bpp; prev = bytearray(size); out = []
    for y in range(h):
        f = raw[y * (size + 1)]; row = bytearray(raw[y * (size + 1) + 1:(y + 1) * (size + 1)])
        for i in range(size):
            a = row[i - bpp] if i >= bpp else 0; b = prev[i]; c = prev[i - bpp] if i >= bpp else 0
            if f == 1: row[i] = (row[i] + a) & 255
            elif f == 2: row[i] = (row[i] + b) & 255
            elif f == 3: row[i] = (row[i] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                row[i] = (row[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        out.append(row); prev = row
    return out, bpp

def altitude(lat, lon):
    n = 4096; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    rows, bpp = pixels(get('t-%d-%d.png' % (x, y), TILES + '%d/%d.png' % (x, y)))
    p = rows[int(y % 1 * 256)][int(x % 1 * 256) * bpp:]
    return p[0] * 256 + p[1] + p[2] / 256 - 32768

stations = {}
for line in get('stations.txt', GHCN + 'ghcnd-stations.txt').decode().splitlines():
    stations[line[:11]] = (float(line[12:20]), float(line[21:30]), float(line[31:37]))
spans = {}
for line in get('inventory.txt', GHCN + 'ghcnd-inventory.txt').decode().splitlines():
    if line[31:35] in ('TMAX', 'TMIN', 'PRCP'): spans.setdefault(line[:11], {})[line[31:35]] = (int(line[36:40]), int(line[41:45]))
good = [s for s, v in spans.items() if len(v) == 3 and all(b >= 2014 and a <= 2008 for a, b in v.values())]

def near(lat, lon, high):
    """Stations close by and at about the same height, best first."""
    found = []
    for s in good:
        a, o, h = stations[s]
        if abs(a - lat) > 1.2 or abs(o - lon) > 2: continue
        km = math.hypot((a - lat) * 111, (o - lon) * 111 * math.cos(math.radians(lat)))
        if km < 90 and abs(h - high) < 700: found.append((km + abs(h - high) / 6, km, h - high, s))
    return sorted(found)[:14]

def us(s, day):
    text = get('n-%s.csv' % s, NORMALS + s + '.csv').decode()
    for r in csv.DictReader(io.StringIO(text)):
        if r['DATE'] == day[5:]:
            try: v = [float(r['DLY-TMIN-NORMAL']), float(r['DLY-TMAX-NORMAL']), float(r['DLY-PRCP-PCTALL-GE001HI'])]
            except (KeyError, ValueError): return None
            return v if min(v) > -90 and max(v) < 130 else None

def world(s, day):
    text = gzip.decompress(get('g-%s.gz' % s, GHCN + 'csv.gz/by_station/' + s + '.csv.gz') or gzip.compress(b'')).decode()
    d = datetime.date.fromisoformat(day); days = {(d + datetime.timedelta(i)).strftime('%m%d') for i in range(-7, 8)}
    v = {'TMIN': [], 'TMAX': [], 'PRCP': []}
    for line in text.splitlines():
        p = line.split(',')
        if len(p) > 5 and p[2] in v and p[1][4:] in days and p[1][:4] >= '2006' and not p[5]: v[p[2]].append(int(p[3]) / 10)
    if min(len(x) for x in v.values()) < 60: return None
    f = lambda x: sum(x) / len(x) * 9 / 5 + 32
    # Some stations only write rain down when it rains, so count against every day they were open
    return [f(v['TMIN']), f(v['TMAX']), 100 * sum(x >= 0.3 for x in v['PRCP']) / max(len(v['PRCP']), len(v['TMAX']))]

# HYROX is indoors, so its weather does not matter.
races = [r for r in map(json.loads, re.findall(r'\{"id".*?\}', open('src/lib/races.ts').read())) if r['type'] != 'hyrox']
# Race weekends use the first day. A pin that only marks a state has no useful weather, one near a city has no altitude.
wide = {'Southern California', 'New Jersey', 'Montana', 'New England', 'Michigan', 'Virginia'}
vague = lambda r: r['city'].startswith('Near ') or r['city'] in ('Palm Beach County, FL', 'Poconos, PA')
races = [r for r in races if r['city'] not in wide]

def one(r):
    high = altitude(r['lat'], r['lon'])
    for _, km, dh, s in near(r['lat'], r['lon'], high):
        v = (us if s.startswith('US') else world)(s, r['start'])
        # Air cools about 3.6 °F for every 1,000 feet up
        warmer = dh * 0.0065 * 1.8
        if v: return r['id'], [round(v[0] + warmer), round(v[1] + warmer), round(v[2]), 0 if vague(r) else max(0, int(round(high * 3.28084, -2)))], round(km), round(dh), s
    return r['id'], None, 0, 0, ''

if __name__ == '__main__':
    with ThreadPoolExecutor(16) as pool: out = list(pool.map(one, races))
    for i, v, km, dh, s in out:
        if not v or km > 45 or abs(dh) > 250: print(i, v, km, 'km', dh, 'm', s)
    body = ''.join("  '%s': [%s],\n" % (i, ', '.join(str(int(x)) for x in v)) for i, v, *_ in out if v)
    head = '''// Generated by scripts/build-conditions.py from NOAA weather records and AWS Terrain Tiles.
/** Usual low and high on race day in °F, chance of a wet day in %, and altitude in feet (0 when the venue is not known). */
export const CONDITIONS: Record<string, [low: number, high: number, wet: number, feet: number]> = {
'''
    open('src/lib/conditions.ts', 'w').write(head + body + '};\n')
    print(sum(1 for x in out if x[1]), 'of', len(races))
