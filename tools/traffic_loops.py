"""campus.json 의 차도(residential, unclassified, service)에서 차가 도는 고리 길을 찾는다.
python3 tools/traffic_loops.py  → 후보 고리를 길이, 캠퍼스 안 비율과 함께 출력(JSON). uos-traffic.js 에 옮겨 쓴다.
고리의 각 점은 같은 길 다각선 위에 함께 있는 꼭짓점이어야 한다(vehicles.js makeRoute 규칙)."""
import json, math, heapq, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, 'campus.json')))
TYPES = set(sys.argv[1].split(',')) if len(sys.argv) > 1 else {'residential', 'unclassified', 'service'}
S = [r for r in D['r'] if r['t'] in TYPES and not r.get('tu')]
cnt = {}
for r in S:
    for i, p in enumerate(r['p']):
        k = tuple(p); cnt[k] = cnt.get(k, 0) + (2 if i in (0, len(r['p']) - 1) else 1)
J = {k for k, c in cnt.items() if c >= 2}
G = {}
for si, r in enumerate(S):
    idx = [i for i, p in enumerate(r['p']) if tuple(p) in J]
    for a, b in zip(idx, idx[1:]):
        u, v = tuple(r['p'][a]), tuple(r['p'][b])
        if u == v: continue
        L = sum(math.dist(r['p'][i], r['p'][i + 1]) for i in range(a, b))
        G.setdefault(u, {})[v] = min(L, G.get(u, {}).get(v, 1e9)); G.setdefault(v, {})[u] = G[u][v]
def pip(x, z, poly):
    ins = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi: ins = not ins
        j = i
    return ins
camp = D['campus'][0]
def sp(s, t, ban):
    dist = {s: 0}; prev = {}; q = [(0, s)]
    while q:
        d, u = heapq.heappop(q)
        if u == t: break
        if d > dist[u]: continue
        for v, w in G[u].items():
            if (u, v) == ban or (v, u) == ban: continue
            if d + w < dist.get(v, 1e18): dist[v] = d + w; prev[v] = u; heapq.heappush(q, (d + w, v))
    if t not in dist: return None
    path = [t]
    while path[-1] != s: path.append(prev[path[-1]])
    return path[::-1], dist[t]
seen = set(); out = []
for u in G:
    for v in G[u]:
        if u > v: continue
        r = sp(v, u, (u, v))
        if not r: continue
        path, L = r; L += G[u][v]
        cyc = [u] + path  # u, v, ..., u
        key = frozenset(cyc)
        if key in seen: continue
        seen.add(key)
        inside = sum(pip(p[0], p[1], camp) for p in cyc[:-1]) / (len(cyc) - 1)
        out.append({'len': round(L), 'inside': round(inside, 2), 'n': len(cyc), 'loop': [list(p) for p in cyc]})
out.sort(key=lambda o: (-o['inside'], o['len']))
json.dump(out, sys.stdout, ensure_ascii=False)
