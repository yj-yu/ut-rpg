"""data/raw 의 OSM과 고도 타일로 게임 지도 campus.json 을 만든다.
python3 tools/build_campus.py   (먼저 tools/fetch_osm.py)

좌표: 원점(site.json origin) 기준 미터, x = 동쪽(+), z = 남쪽(+). 높이는 해발 m(게임은 BASE를 빼서 쓴다).
출력 스키마는 관악 RPG(gwanak-rpg)의 campus.json 과 같다:
  origin [lon,lat], bounds [x0,z0,x1,z1], hm {n, v[n*n] 북서→동쪽, 줄은 남쪽으로},
  b 건물 [{n 이름, en 영어, d 건물 번호(E3, N1), fl 층, h 높이m, hs 높이 출처, p 바닥 다각형, c 중심, k 종류, in 캠퍼스 안?, mat, col, rcol}],
  r 길 [{t highway, n, p, tu 터널}], a 면 [{t, n, p}], poi [{t, n, en, c}], campus [다각형...], attr 출처 표기."""
import json, math, re, glob, os, collections
import xml.etree.ElementTree as ET
from PIL import Image
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'data', 'raw')
CFG = json.load(open(os.path.join(ROOT, 'tools', 'site.json')))
LON0, LAT0 = CFG['origin']; W, S, E, N = CFG['bbox']
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
def P(lon, lat): return [round((lon - LON0) * KX, 1), round(-(lat - LAT0) * KY, 1)]

nodes = {}; ways = {}; rels = {}
for fn in sorted(glob.glob(os.path.join(RAW, 'osm', 't*.osm'))) + glob.glob(os.path.join(RAW, 'campus*.osm')):
    r = ET.parse(fn).getroot()
    for n in r.iter('node'):
        nodes[n.get('id')] = (float(n.get('lon')), float(n.get('lat')), {t.get('k'): t.get('v') for t in n.findall('tag')})
    for w in r.iter('way'):
        ways[w.get('id')] = ([nd.get('ref') for nd in w.findall('nd')], {t.get('k'): t.get('v') for t in w.findall('tag')})
    for rl in r.iter('relation'):
        rels[rl.get('id')] = ([(m.get('type'), m.get('ref'), m.get('role')) for m in rl.findall('member')], {t.get('k'): t.get('v') for t in rl.findall('tag')})
print('osm', len(nodes), len(ways), len(rels))
def coords(ids): return [nodes[i][:2] for i in ids if i in nodes]
def rings(rel):
    segs = [ways[ref][0][:] for t, ref, role in rel[0] if t == 'way' and role in ('outer', '') and ref in ways]
    out = []
    while segs:
        cur = segs.pop(0); changed = True
        while cur[0] != cur[-1] and changed:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == cur[-1]: cur += s[1:]; segs.pop(i); changed = True; break
                if s[-1] == cur[-1]: cur += s[::-1][1:]; segs.pop(i); changed = True; break
                if s[-1] == cur[0]: cur = s + cur[1:]; segs.pop(i); changed = True; break
                if s[0] == cur[0]: cur = s[::-1] + cur[1:]; segs.pop(i); changed = True; break
        if len(cur) > 3: out.append(cur)
    return out

# ── 고도: Terrarium z15 타일을 쌍선형 보간
tiles = {}
for f in glob.glob(os.path.join(RAW, 'dem', '*.png')):
    z, x, y = map(int, re.findall(r'(\d+)-(\d+)-(\d+)', os.path.basename(f))[0])
    a = np.asarray(Image.open(f).convert('RGB')).astype(float)
    tiles[(x, y)] = a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
def elev(lon, lat):
    n = 2 ** 15; fx = (lon + 180) / 360 * n; fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    tx, ty = int(fx), int(fy); px = (fx - tx) * 256; py = (fy - ty) * 256
    t = tiles[(tx, ty)]; i, j = min(254, int(py)), min(254, int(px)); u, v = px - int(px), py - int(py)
    return t[i, j] * (1 - u) * (1 - v) + t[i, j + 1] * u * (1 - v) + t[i + 1, j] * (1 - u) * v + t[i + 1, j + 1] * u * v
x0, z0 = P(W, N); x1, z1 = P(E, S)
G = CFG.get('grid', 160)
HA = np.array([[elev(W + (E - W) * c / G, N + (S - N) * r / G) for c in range(G + 1)] for r in range(G + 1)])
# Terrarium 타일에는 가끔 구멍(-100m 같은 튀는 값)이 있다: 3x3 중앙값과 15m 넘게 다르면 중앙값으로
pad = np.pad(HA, 1, mode='edge'); med = np.median(np.stack([pad[i:i + G + 1, j:j + G + 1] for i in range(3) for j in range(3)]), axis=0)
spk = np.abs(HA - med) > 15; HA[spk] = med[spk]; print('dem spikes fixed', int(spk.sum()))

# 바다: site.json "sea": true 는 해안선 왼쪽이 땅(해양대식, campus.json sea 는 0/1 문자열), {floor..} 는 해안선 오른쪽이 바다(목포해양대식, sea 는 설정 그대로)
# 바다(site.json "sea"): OSM 해안선(natural=coastline, 진행 방향 왼쪽이 땅)에서 가장 가까운 선분의 어느 쪽인지로 땅과 바다를 가른다.
# 바다 칸은 해저 -3m, 땅 칸은 최소 1.2m(고도 타일의 해안 번짐을 막음). 게임은 해수면 0 높이에 물 판을 깐다.
sea_mask = None
if CFG.get('sea') is True:
    segs = []
    for wid, (ids, tags) in ways.items():
        if tags.get('natural') == 'coastline':
            cs = coords(ids)
            segs += [(cs[i], cs[i + 1]) for i in range(len(cs) - 1)]
    kx = math.cos(math.radians(LAT0))
    def is_sea(lon, lat):
        best = 1e18; side = 0
        for (ax, ay), (bx, by) in segs:
            dx, dy = (bx - ax) * kx, by - ay; px, py = (lon - ax) * kx, lat - ay
            l2 = dx * dx + dy * dy or 1e-18; t = max(0, min(1, (px * dx + py * dy) / l2))
            ex, ey = px - dx * t, py - dy * t; d = ex * ex + ey * ey
            if d < best - 1e-16: best = d; side = dx * py - dy * px
            elif abs(d - best) <= 1e-16 and abs(dx * py - dy * px) > abs(side): side = dx * py - dy * px
        return side < 0, math.sqrt(best)  # 바다인가, 해안선까지 거리(경위도, 경도는 kx 곱함)
    cells = [[is_sea(W + (E - W) * c / G, N + (S - N) * r / G) for c in range(G + 1)] for r in range(G + 1)]
    sea_mask = np.array([[q[0] for q in row] for row in cells]); cdm = np.array([[q[1] for q in row] for row in cells]) * KY  # 미터
    causeway = np.zeros(HA.shape, bool)
    # 바다 위를 지나는 차도(아치섬 진입 방파제 길 같은 둑길)는 땅으로: 길 중심에서 14m 안 바다 칸을 2.5m 둑으로
    for wid, (ids, tags) in ways.items():
        if tags.get('highway') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street', 'pedestrian', 'footway') and tags.get('bridge') != 'yes':
            cs = coords(ids)
            for (ax, ay), (bx, by) in zip(cs, cs[1:]):
                L = math.hypot((bx - ax) * KX, (by - ay) * KY); k = max(1, int(L / 3))
                for i in range(k + 1):
                    lon = ax + (bx - ax) * i / k; lat = ay + (by - ay) * i / k
                    c = (lon - W) / (E - W) * G; r = (N - lat) / (N - S) * G
                    rad = 14 / ((E - W) * KX / G)
                    for rr in range(int(r - rad), int(r + rad) + 2):
                        for cc in range(int(c - rad), int(c + rad) + 2):
                            if 0 <= rr <= G and 0 <= cc <= G and math.hypot(rr - r, cc - c) <= rad and sea_mask[rr, cc]:
                                sea_mask[rr, cc] = False; HA[rr, cc] = 2.5; causeway[rr, cc] = True
    HA = np.where(sea_mask, -3.0, np.maximum(HA, 1.2))
    # 해안 다듬기(아래 dict 판과 같은 생각): 해안선 1.6칸 안 꼭짓점은 '수면 0 + 기울기 x 부호 거리'로. 땅은 낮추기만, 둑길은 그대로
    if segs and CFG.get('sea_smooth', True):
        cell = (x1 - x0) / G; k = CFG.get('shore_slope', 0.15); sd = np.where(sea_mask, -cdm, cdm); near = (cdm < 1.6 * cell) & ~causeway
        want = np.maximum(k * sd, -3.0); HA[near & sea_mask] = want[near & sea_mask]; ln = near & ~sea_mask; HA[ln] = np.minimum(HA[ln], want[ln])
        print('shore smoothed', int(near.sum()))
    print('sea cells', int(sea_mask.sum()), 'of', sea_mask.size, 'coast segs', len(segs))
# 바닷가 캠퍼스(site.json "sea"): OSM 해안선(natural=coastline, 진행 방향 오른쪽이 바다)으로 바다 칸을 정하고 해저로 낮춘다.
# 고도 타일은 매립지도 바다(0)로 두는 일이 많아 높이만으로는 가르지 않는다
if isinstance(CFG.get('sea'), dict):
    segs = []
    for ids, tg in ways.values():
        if tg.get('natural') == 'coastline':
            cs = coords(ids)
            segs += [(cs[i], cs[i + 1]) for i in range(len(cs) - 1)]
    sea = np.zeros(HA.shape, bool); cdist = np.full(HA.shape, 1e9)  # cdist: 해안선까지 거리(격자 칸)
    if segs:
        A = np.array([[(a[0] - W) / (E - W) * G, (N - a[1]) / (N - S) * G] for a, b in segs]); B = np.array([[(b[0] - W) / (E - W) * G, (N - b[1]) / (N - S) * G] for a, b in segs])
        AB = B - A; L2 = (AB ** 2).sum(1) + 1e-12
        for r in range(G + 1):
            Pp = np.stack([np.arange(G + 1), np.full(G + 1, r)], 1).astype(float)[:, None, :]
            AP = Pp - A[None]; t = np.clip((AP * AB[None]).sum(2) / L2, 0, 1)
            d = ((AP - t[..., None] * AB[None]) ** 2).sum(2)
            inner = (t > 0) & (t < 1); d = d + (~inner) * 1e-6
            k = d.argmin(1); cdist[r] = np.sqrt(d[np.arange(G + 1), k]); cr = AB[k, 0] * AP[np.arange(G + 1), k, 1] - AB[k, 1] * AP[np.arange(G + 1), k, 0]
            sea[r] = (cr > 0) & ((HA[r] <= 1.0) | (d[np.arange(G + 1), k] < 4))  # 화면 좌표(아래가 남쪽)에서 오른쪽. 언덕 위 해안선 사이 중간선 오판은 고도로 거른다
    pad = np.pad(sea.astype(int), 1, mode='edge'); maj = sum(pad[i:i + G + 1, j:j + G + 1] for i in range(3) for j in range(3)) >= 5
    sea = maj
    HA[sea] = CFG['sea'].get('floor', -4); HA[~sea] = np.maximum(HA[~sea], 0.6); print('sea cells', int(sea.sum()))
    # 해안 다듬기: 바다 칸은 해저, 땅 칸은 0.6m로만 두면 지형 삼각형이 수면과 만나는 선이 칸마다 톱니(세모)가 된다.
    # 해안선 가까운 꼭짓점(1.6칸 안)은 높이를 '수면 + 기울기 x 해안선까지 부호 거리'로 두어, 삼각형 안에서 수면과 만나는 자리가 실제 해안선을 따라가게 한다
    if segs and CFG['sea'].get('smooth', True):
        cell = (x1 - x0) / G; sy = CFG['sea'].get('y', -0.6); k = CFG['sea'].get('shore_slope', 0.15)
        sd = np.where(sea, -cdist, cdist) * cell; near = cdist < 1.6
        want = np.maximum(sy + k * sd, CFG['sea'].get('floor', -4))
        HA[near & sea] = want[near & sea]; ln = near & ~sea; HA[ln] = np.minimum(HA[ln], want[ln])  # 땅은 낮추기만(올리면 바닷가 길 밑이 솟는다)
        print('shore smoothed', int(near.sum()))
hm = [round(float(v), 1) for v in HA.flatten()]

# ── 캠퍼스 경계
cb = None
if CFG.get('campus_relation') and str(CFG['campus_relation']) in rels:
    cb = [[P(*c) for c in coords(r)] for r in rings(rels[str(CFG['campus_relation'])])]
elif CFG.get('campus_way') and str(CFG['campus_way']) in ways:
    cb = [[P(*c) for c in coords(ways[str(CFG['campus_way'])][0])]]
elif CFG.get('campus_poly'):  # OSM 에 캠퍼스 경계가 없을 때 site.json 에 손으로 그린 경위도 다각형
    cb = [[P(*c) for c in CFG['campus_poly']]]
if cb is not None:  # 경계에 덧붙일 way(site.json campus_ways_extra)
    cb += [[P(*c) for c in coords(ways[str(w)][0])] for w in CFG.get('campus_ways_extra') or [] if str(w) in ways]
def pip(x, z, poly):
    ins = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi: ins = not ins
        j = i
    return ins
def incampus(x, z): return any(pip(x, z, r) for r in cb) if cb else True

# ── 건물 종류(게임 쓰임새). 학교마다 이 정규식만 고치면 된다
KIND = CFG.get('kinds') or [('dorm', r'생활관|기숙사|dormitory'), ('food', r'식당|카페|cafeteria'), ('library', r'도서관|library'),
        ('club', r'학생회관|체육|강당'), ('admin', r'본관|행정'), ('lab', r'연구|센터|실험')]
def kind(name, tags):
    if tags.get('building') in ('dormitory',): return 'dorm'
    for k, rx in KIND:
        if re.search(rx, name or '', re.I): return k
    return 'lecture'
# 건물 번호: 기본은 KAIST식 뒤붙임(E3, N1-2). 학교마다 site.json 으로 바꾼다
#   ref_rx 뒤에 붙은 번호를 잡는 정규식, ref_fmt 표기 틀({}에 앞 0을 뺀 번호)
#   ref_prefix 앞에 붙은 번호(예: "A1 대학본부", "C9 Dasan Bldg.")를 잡는 정규식
#   ko {번호: 한국어 이름}, ko_by_en {영어 이름: 한국어}, prefer_ko(이름이 영어뿐이면 name:ko), en_from_name(name:en 없으면 영어 name)
REF = re.compile(CFG.get('ref_rx') or r'\s*\(?\s*([NEWS]\d+(?:-\d+)?)\s*\)?\s*$')
REF_FMT = CFG.get('ref_fmt') or '{}'
PRE = re.compile(CFG['ref_prefix']) if CFG.get('ref_prefix') else None
KO = CFG.get('ko', {})
def split_name(tags):
    n = tags.get('name') or ''; d = tags.get('ref')
    m = REF.search(n)
    if m: d = d or (REF_FMT.format(re.sub(r'^0+(?=\d)', '', m.group(1))) if CFG.get('ref_fmt') else m.group(1)); n = n[:m.start()].strip()
    m = PRE and PRE.match(n)
    if m and m.end() < len(n): d = d or m.group(1); n = n[m.end():].strip()
    if d in KO:
        t = re.search(r'\s(\d+|[A-Z])$', n)   # 'Graduate School Dormitory 3' → {n}=3
        n = KO[d].replace('{n}', t.group(1) if t else '').replace('  ', ' ').replace(' 동', '')
    elif n in CFG.get('ko_by_en', {}): n = CFG['ko_by_en'][n]
    elif CFG.get('prefer_ko') and tags.get('name:ko') and not re.search('[가-힣]', n): n = tags['name:ko']
    return n, d

bs = []
def addb(ringids, tags, wid=None):
    cs = coords(ringids)
    if len(cs) < 3: return
    pts = [P(*c) for c in cs]
    if pts[0] == pts[-1]: pts = pts[:-1]
    cx = sum(q[0] for q in pts) / len(pts); cz = sum(q[1] for q in pts) / len(pts)
    if not (x0 < cx < x1 and z0 < cz < z1): return
    n, d = split_name(tags)
    try: lv = float(tags.get('building:levels'))
    except Exception: lv = None
    try: h = float(re.sub('[^0-9.]', '', tags.get('height', '')) or 'x')
    except Exception: h = None
    area = abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2
    ins = incampus(cx, cz); k = kind(n + ' ' + (tags.get('name:en') or ''), tags)
    bk = tags.get('building')
    dflt = {'dorm': 6, 'food': 2, 'club': 3}.get(k, 4) if ins else 3
    if area < 200: dflt = 2
    if bk in ('house', 'detached', 'shed', 'garage', 'kiosk', 'toilets', 'roof', 'container'): dflt = 1
    if bk == 'apartments': dflt = 15
    if h: fl = lv or max(1, round(h / 3.7)); hs = 'height'
    elif lv: fl = lv; h = fl * 3.8 + 1.2; hs = 'levels'
    else: fl = dflt; h = fl * 3.7 + 1; hs = 'default'
    en = tags.get('name:en') or (tags.get('name') if CFG.get('en_from_name') and tags.get('name') and not re.search('[가-힣]', tags['name']) else None)
    if en:
        en = REF.sub('', en).strip()
        if PRE: en = PRE.sub('', en).strip()
        en = en.replace('＆', '&') or None
    bs.append({'n': n, 'd': d, 'en': en, 'fl': int(fl), 'h': round(h, 1), 'hs': hs, 'p': pts,
               'c': [round(cx, 1), round(cz, 1)], 'k': k, 'in': ins, 'mat': tags.get('building:material'),
               'col': tags.get('building:colour'), 'rcol': tags.get('roof:colour'), 'osm': int(wid) if wid else None,
               'bt': tags['building'] if tags.get('building') not in (None, 'yes') else None, 'rs': tags.get('roof:shape') if tags.get('roof:shape') not in (None, 'flat') else None})  # 외벽, 지붕 고르기(campus-facades.js)
for wid, (ids, tags) in ways.items():
    if 'building' in tags and tags['building'] != 'no' and ids[0] == ids[-1]: addb(ids, tags, wid)
    # OSM 에 건물 윤곽 없이 시설 면만 있는 곳(site.json area_buildings 이름)은 그 면을 건물로 세운다
    elif tags.get('name') in CFG.get('area_buildings', []) and ids[0] == ids[-1]: addb(ids, tags, wid)
# OSM에 건물이 아니라 면(pitch 등)으로만 그려진 실제 건물: site.json as_buildings {way id: 덧붙일 태그}
for wid, extra in CFG.get('as_buildings', {}).items():
    if wid in ways: addb(ways[wid][0], {**ways[wid][1], 'building': 'yes', **extra}, wid)
for rid, rel in rels.items():
    t = rel[1]
    if 'building' in t and t.get('type') == 'multipolygon':
        rr = rings(rel)
        if rr: addb(rr[0], t)
# 학교별 손질(site.json overrides): 이름으로 층, 높이, 색, 영어 이름을 바로잡는다
OV = CFG.get('overrides', {})
for b in bs:
    o = OV.get(b['n']) or OV.get(str(b['osm']))  # 이름 또는 OSM way id
    if not o: continue
    if 'fl' in o and 'h' not in o: b['h'] = round(o['fl'] * 3.8 + 1.2, 1)
    b.update(o); b['hs'] = 'override'
# 같은 건물이 여러 타일에 겹쳐 들어온 것 제거(같은 way)
seen = set(); out_b = []
for b in bs:
    key = b['osm'] or tuple(b['c'])
    if key in seen: continue
    seen.add(key); out_b.append(b)
# 안정된 순서: 저장 파일이 건물 번호(인덱스)를 쓰므로 osm id 순으로 고정
out_b.sort(key=lambda b: (b['osm'] or 0, b['c']))

rs = []; ar = []; po = []
AREA_KEYS = ('leisure', 'natural', 'landuse', 'amenity', 'water', 'waterway')
for wid, (ids, tags) in ways.items():
    if 'highway' in tags:
        cs = coords(ids)
        if len(cs) < 2: continue
        rs.append({'t': tags['highway'], 'n': tags.get('name'), 'p': [P(*c) for c in cs],
                   'tu': 1 if tags.get('tunnel') in ('yes', 'building_passage') else 0})
    elif tags.get('waterway') in ('stream', 'river', 'canal', 'ditch'):
        cs = coords(ids)
        if len(cs) >= 2: rs.append({'t': 'waterway', 'n': tags.get('name'), 'p': [P(*c) for c in cs], 'tu': 0})
    elif ids[0] == ids[-1] and 'building' not in tags and wid not in CFG.get('as_buildings', {}) and any(k in tags for k in AREA_KEYS):
        t = tags.get('leisure') or tags.get('natural') or tags.get('landuse') or tags.get('amenity') or ('water' if 'water' in tags else None)
        if t: ar.append({'t': t, 'n': tags.get('name'), 'p': [P(*c) for c in coords(ids)[:-1]]})
for rid, rel in rels.items():
    t = rel[1]
    if t.get('type') == 'multipolygon' and 'building' not in t and any(k in t for k in AREA_KEYS):
        for r in rings(rel):
            ar.append({'t': t.get('leisure') or t.get('natural') or t.get('landuse') or t.get('amenity'), 'n': t.get('name'), 'p': [P(*c) for c in coords(r)[:-1]]})
rs.sort(key=lambda r: (r['t'], r['p'][0])); ar.sort(key=lambda a: (a['t'] or '', a['p'][0] if a['p'] else [0, 0]))
for nid, (lon, lat, tags) in nodes.items():
    if not tags: continue
    t = tags.get('amenity') or tags.get('highway') or tags.get('shop') or tags.get('tourism') or tags.get('public_transport') or tags.get('leisure')
    if not t or not (W < lon < E and S < lat < N): continue
    po.append({'t': t, 'n': tags.get('name'), 'en': tags.get('name:en'), 'c': P(lon, lat)})
po.sort(key=lambda p: (p['t'], p['c']))
out = {'site': CFG['name'], 'site_en': CFG.get('name_en'), 'origin': [LON0, LAT0], 'bounds': [x0, z0, x1, z1],
       'hm': {'n': G + 1, 'v': hm}, 'sea': (''.join('1' if v else '0' for v in sea_mask.flatten()) if sea_mask is not None else CFG.get('sea') if isinstance(CFG.get('sea'), dict) else None), 'b': out_b, 'r': rs, 'a': ar, 'poi': po, 'campus': cb,
       'attr': 'Map data © OpenStreetMap contributors (ODbL 1.0). Elevation: Mapzen Terrain Tiles on AWS (SRTM/NASA and others).'}
def compact(v):
    if isinstance(v, float) and v != 0 and v.is_integer(): return int(v)
    if isinstance(v, list): return [compact(x) for x in v]
    if isinstance(v, dict): return {k: compact(x) for k, x in v.items() if x is not None}
    return v
json.dump(compact(out), open(os.path.join(ROOT, 'campus.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('buildings', len(out_b), 'in campus', sum(b['in'] for b in out_b), 'named', sum(1 for b in out_b if b['n']), 'numbered', sum(1 for b in out_b if b['d']))
print('roads', len(rs), 'areas', len(ar), 'poi', len(po), 'bounds', [x0, z0, x1, z1], 'elev', min(hm), max(hm))
print(collections.Counter(b['k'] for b in out_b if b['in']))
print('size', os.path.getsize(os.path.join(ROOT, 'campus.json')))

# OSM에 이름이 없거나 틀린 건물은 site.json overrides_osm(OSM way id → {n, en, k, d, fl})으로 덧붙인다
if (CFG.get('overrides_osm') or CFG.get('add_buildings')) and os.path.exists(os.path.join(ROOT, 'tools', 'apply_names.py')):
    import runpy; runpy.run_path(os.path.join(ROOT, 'tools', 'apply_names.py'))
