"""site.json 의 overrides_osm(OSM way id → {n, en, k, d, fl})을 campus.json 에 바로 적용한다.
python3 tools/apply_names.py   (build_campus.py 가 끝에서 부른다. 건물 순서와 개수는 바꾸지 않는다)
이름은 공개 지도(카카오맵 건물 표기, 학교 캠퍼스맵)로 확인한 것만 적는다. fl 을 주면 높이도 층에 맞춘다.

site.json 의 add_buildings 는 OSM 에 윤곽이 아예 없는 건물을 덧붙인다:
  [{"id": "dg-yb", "n": "영빈관", "en": "Guest House", "fl": 2, "ll": [[위도, 경도], ...], "k"?, "d"?, "bt"?, "in"?}]
ll 은 공개 지도와 항공사진을 보고 손으로 잡은 대략의 윤곽(몇 m 오차)이다. 덧붙인 건물은 'man' 에 id, osm 에 'm-'+id(저장 키)를 달고
목록 맨 끝에 붙인다. 다시 돌리면 이전 것을 지우고 새로 붙여 기존 건물 번호(저장 키)는 그대로다."""
import json, os, re, math
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'campus.json')
CFG = json.load(open(os.path.join(ROOT, 'tools', 'site.json')))
OVO = CFG.get('overrides_osm', {})
ADD = CFG.get('add_buildings', [])
D = json.load(open(P))
KIND = CFG.get('kinds') or []
def kind(name, old):
    for k, rx in KIND:
        if re.search(rx, name or '', re.I): return k
    return old if old in ('dorm', 'food', 'library', 'club', 'admin', 'lab') else 'lecture'
n = 0
for b in D['b']:
    o = OVO.get(str(b.get('osm')))
    if not o: continue
    b.pop('gen', None)
    if 'n' in o and 'k' not in o: b['k'] = kind(o['n'] + ' ' + o.get('en', ''), b.get('k'))
    b.update(o)
    if 'fl' in o and 'h' not in o: b['h'] = round(o['fl'] * 3.8 + 1.2, 1)
    b['hs'] = 'override'; n += 1

def pip(x, z, poly):
    ins = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi: ins = not ins
        j = i
    return ins
D['b'] = [b for b in D['b'] if not b.get('man')]
if ADD:
    LON0, LAT0 = D['origin']
    KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
    cb = D.get('campus') or []
    for a in ADD:
        pts = [[round((lo - LON0) * KX, 1), round(-(la - LAT0) * KY, 1)] for la, lo in a['ll']]
        A = sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts))) / 2
        cx = sum((pts[i - 1][0] + pts[i][0]) * (pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]) for i in range(len(pts))) / (6 * A)
        cz = sum((pts[i - 1][1] + pts[i][1]) * (pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]) for i in range(len(pts))) / (6 * A)
        ins = a['in'] if 'in' in a else (any(pip(cx, cz, r) for r in cb) if cb else True)
        name = a.get('n') or ''
        fl = int(a.get('fl') or 4)
        b = {'n': name, 'fl': fl, 'h': a.get('h') or round(fl * 3.8 + 1.2, 1), 'hs': 'override', 'p': pts,
             'c': [round(cx, 1), round(cz, 1)], 'k': a.get('k') or kind(name + ' ' + a.get('en', ''), 'lecture'), 'in': ins, 'man': a['id'], 'osm': 'm-' + a['id']}
        for key in ('en', 'd', 'bt', 'rs'):
            if a.get(key): b[key] = a[key]
        D['b'].append(b)
open(P, 'w').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')))
print('overrides_osm applied', n, 'added', len(ADD))
