"""site.json 의 overrides_osm(OSM way id → {n, en, k, d, fl})을 campus.json 에 바로 적용한다.
python3 tools/apply_names.py   (build_campus.py 가 끝에서 부른다. 건물 순서와 개수는 바꾸지 않는다)
이름은 공개 지도(카카오맵 건물 표기, 학교 캠퍼스맵)로 확인한 것만 적는다. fl 을 주면 높이도 층에 맞춘다."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'campus.json')
CFG = json.load(open(os.path.join(ROOT, 'tools', 'site.json')))
OVO = CFG.get('overrides_osm', {})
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
open(P, 'w').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')))
print('overrides_osm applied', n)
