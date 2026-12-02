import sys, struct, json, math, os
sys.path.insert(0, os.path.dirname(__file__))
import fbx
src, outdir = sys.argv[1], sys.argv[2]
t = fbx.parse(src)
top = {n[0]: n for n in t}
obj = top['Objects'][2]
cons = [c[1] for c in top['Connections'][2]]
by_id = {}
for k in obj:
    by_id[k[1][0]] = k
def props(n):
    out = {}
    for k in n[2]:
        if k[0] == 'Properties70':
            for p in k[2]:
                out[p[1][0]] = p[1][4:]
    return out
# connections
parent = {}; geom_of = {}; mats_of = {}; tex_of = {}
for c in cons:
    typ, a, b = c[0], c[1], c[2]
    ka, kb = by_id.get(a), by_id.get(b)
    if not ka: continue
    if ka[0] == 'Model' and kb and kb[0] == 'Model': parent[a] = b
    if ka[0] == 'Geometry' and kb and kb[0] == 'Model': geom_of[b] = a
    if ka[0] == 'Material' and kb and kb[0] == 'Model': mats_of.setdefault(b, []).append(a)
    if ka[0] == 'Texture' and kb and kb[0] == 'Material' and typ == 'OP':
        if len(c) > 3 and c[3] in ('DiffuseColor', 'Maya|baseColor'): tex_of[b] = a
        elif b not in tex_of: tex_of[b] = a
print('models with parent model:', len(parent))
# matrix helpers
def mm(a, b): return [[sum(a[i][k]*b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def ident(): return [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]
def rotx(a): c,s=math.cos(a),math.sin(a); return [[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]]
def roty(a): c,s=math.cos(a),math.sin(a); return [[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]]
def rotz(a): c,s=math.cos(a),math.sin(a); return [[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]]
def eul(v):  # XYZ order: R = Rz*Ry*Rx
    x,y,z=[math.radians(q) for q in v]
    return mm(rotz(z), mm(roty(y), rotx(x)))
def local(n):
    p = props(n)
    T = p.get('Lcl Translation', [0,0,0]); R = p.get('Lcl Rotation', [0,0,0]); S_ = p.get('Lcl Scaling', [1,1,1])
    pre = p.get('PreRotation', [0,0,0])
    m = ident(); m[0][3], m[1][3], m[2][3] = T
    m = mm(m, eul(pre)); m = mm(m, eul(R))
    sm = ident(); sm[0][0], sm[1][1], sm[2][2] = S_
    return mm(m, sm)
cache = {}
def world(mid):
    if mid in cache: return cache[mid]
    m = local(by_id[mid])
    if mid in parent: m = mm(world(parent[mid]), m)
    cache[mid] = m; return m
def xf(m, v): return (m[0][0]*v[0]+m[0][1]*v[1]+m[0][2]*v[2]+m[0][3], m[1][0]*v[0]+m[1][1]*v[1]+m[1][2]*v[2]+m[1][3], m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2]+m[2][3])
def xn(m, v):
    r = (m[0][0]*v[0]+m[0][1]*v[1]+m[0][2]*v[2], m[1][0]*v[0]+m[1][1]*v[1]+m[1][2]*v[2], m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2])
    l = math.sqrt(sum(q*q for q in r)) or 1
    return (r[0]/l, r[1]/l, r[2]/l)
def child(n, name):
    for k in n[2]:
        if k[0] == name: return k
# materials info
mat_info = {}
for mid, k in by_id.items():
    if k[0] != 'Material': continue
    p = props(k)
    col = p.get('DiffuseColor') or p.get('Diffuse') or [0.7,0.7,0.7]
    op = p.get('Opacity', [1.0])[0] if 'Opacity' in p else (1 - p['TransparencyFactor'][0] if 'TransparencyFactor' in p else 1.0)
    tex = None
    if mid in tex_of:
        fn = child(by_id[tex_of[mid]], 'RelativeFilename')
        tex = os.path.basename(fn[1][0].replace('\\', '/')) if fn else None
    mat_info[mid] = dict(name=k[1][1].split('\x00')[0], color=[float(c) for c in col[:3]], opacity=float(op), tex=tex)
# build per-material buffers
buckets = {}   # key (mat id) -> lists
allmin = [1e9]*3; allmax = [-1e9]*3
for mid, k in by_id.items():
    if k[0] != 'Model' or mid not in geom_of: continue
    g = by_id[geom_of[mid]]
    verts = child(g, 'Vertices')[1][0]; pvi = child(g, 'PolygonVertexIndex')[1][0]
    nrm = child(g, 'LayerElementNormal'); uvn = child(g, 'LayerElementUV'); mtn = child(g, 'LayerElementMaterial')
    N = None; Nmap = None
    if nrm:
        N = child(nrm, 'Normals')[1][0]; Nmap = child(nrm, 'MappingInformationType')[1][0]
        Nref = child(nrm, 'ReferenceInformationType')[1][0]
        Nidx = child(nrm, 'NormalsIndex')[1][0] if child(nrm, 'NormalsIndex') else None
    UV = UVi = None
    if uvn:
        UV = child(uvn, 'UV')[1][0]; UVi = child(uvn, 'UVIndex')[1][0] if child(uvn, 'UVIndex') else None
    Mi = child(mtn, 'Materials')[1][0] if mtn else [0]
    Mmap = child(mtn, 'MappingInformationType')[1][0] if mtn else 'AllSame'
    W = world(mid)
    mlist = mats_of.get(mid, [])
    # polygons
    poly = []; cur = []
    for i, idx in enumerate(pvi):
        if idx < 0: cur.append((i, ~idx)); poly.append(cur); cur = []
        else: cur.append((i, idx))
    for pi, pl in enumerate(poly):
        mslot = Mi[0] if Mmap == 'AllSame' else Mi[pi]
        mat = mlist[mslot] if mslot < len(mlist) else (mlist[0] if mlist else None)
        b = buckets.setdefault(mat, dict(p=[], n=[], u=[]))
        for j in range(1, len(pl)-1):
            for (pv, vi) in (pl[0], pl[j], pl[j+1]):
                v = (verts[vi*3], verts[vi*3+1], verts[vi*3+2])
                w = xf(W, v)
                if N is not None:
                    ni = pv if Nmap == 'ByPolygonVertex' else vi
                    if Nidx is not None and Nref != 'Direct': ni = Nidx[ni]
                    n = xn(W, (N[ni*3], N[ni*3+1], N[ni*3+2]))
                else: n = (0, 1, 0)
                if UV is not None:
                    ui = UVi[pv] if UVi is not None else pv
                    u = (UV[ui*2], UV[ui*2+1])
                else: u = (0, 0)
                b['p'].append(w); b['n'].append(n); b['u'].append(u)
                for a in range(3):
                    allmin[a] = min(allmin[a], w[a]); allmax[a] = max(allmax[a], w[a])
print('bbox', [round(x,2) for x in allmin], [round(x,2) for x in allmax])
tot = sum(len(b['p']) for b in buckets.values())
print('total verts (unrolled)', tot)
meta = []
pos = bytearray(); nor = bytearray(); uvs = bytearray()
off = 0
for mat, b in buckets.items():
    mi = mat_info.get(mat, dict(name='none', color=[.7,.7,.7], opacity=1, tex=None))
    n = len(b['p'])
    for p in b['p']: pos += struct.pack('<3f', *p)
    for q in b['n']: nor += struct.pack('<3b', *[int(round(c*127)) for c in q]) + b'\0'
    for u in b['u']: uvs += struct.pack('<2f', u[0], 1-u[1])
    meta.append(dict(name=mi['name'], color=mi['color'], opacity=mi['opacity'], tex=mi['tex'], start=off, count=n))
    off += n
    print(mi['name'], mi['tex'], round(mi['opacity'],2), n)
os.makedirs(outdir, exist_ok=True)
open(os.path.join(outdir, 'mig23.bin'), 'wb').write(bytes(pos) + bytes(nor) + bytes(uvs))
json.dump(dict(total=off, bbox=[allmin, allmax], parts=meta), open(os.path.join(outdir, 'mig23.json'), 'w'))
