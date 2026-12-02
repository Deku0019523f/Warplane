#!/usr/bin/env python3
"""Reconstruit assets/ (modèles + textures optimisés pour le web) depuis les archives d'origine.

Usage : python3 tools/build_assets.py DOSSIER_ARCHIVES [DOSSIER_SORTIE=assets]

DOSSIER_ARCHIVES doit contenir :
  module.zip.001, module.zip.002      (MiG-23 : source/mig23mld.7z + textures/)
  FSW1_Corvid.zip.001/.002/.003       (optionnel, licence : ne pas redistribuer)
  Aircraft_Bomb.zip                   (GBU-12)
  HPJ_Cannon.fbx + Tex_HPJ.png        (canon)
Les noms peuvent être préfixés (ex. 8f062b20-module.zip.001). Dépendance : Pillow.
"""
import glob, io, json, math, os, shutil, struct, subprocess, sys, tempfile, zipfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def find(src, pattern):
    r = sorted(glob.glob(os.path.join(src, '*' + pattern)))
    return r


def cat_parts(parts, dest):
    with open(dest, 'wb') as o:
        for p in parts:
            o.write(open(p, 'rb').read())


def build_mig(src, out, tmp):
    parts = find(src, 'module.zip.0*')
    if not parts:
        print('MiG-23 : archives absentes, ignoré'); return
    z = os.path.join(tmp, 'module.zip'); cat_parts(parts, z)
    mod = os.path.join(tmp, 'mod'); zipfile.ZipFile(z).extractall(mod)
    mig = os.path.join(tmp, 'mig')
    subprocess.check_call([sys.executable, '-I', os.path.join(HERE, 'un7z.py'), os.path.join(mod, 'source', 'mig23mld.7z'), mig], stdout=subprocess.DEVNULL)
    raw = os.path.join(tmp, 'mig_raw')
    subprocess.check_call([sys.executable, '-I', os.path.join(HERE, 'convert_mig.py'), os.path.join(mig, 'mig23mld.FBX'), raw], stdout=subprocess.DEVNULL)
    meta = json.load(open(os.path.join(raw, 'mig23.json'))); T = meta['total']
    d = open(os.path.join(raw, 'mig23.bin'), 'rb').read()
    P = struct.unpack('<%df' % (T * 3), d[:T * 12]); N = d[T * 12:T * 16]; U = d[T * 16:T * 24]
    # pièces parasites (hors fuselage) écartées, recentrage, échelle 16,8 m
    keep = []
    for i in range(0, T, 3):
        cz = sum(P[(i + k) * 3 + 2] for k in range(3)) / 3
        keep.append(-3.0 <= cz <= 1.7)
    mn = [1e9] * 3; mx = [-1e9] * 3
    for t, k in enumerate(keep):
        if k:
            for j in range(3):
                for a in range(3):
                    v = P[(t * 3 + j) * 3 + a]; mn[a] = min(mn[a], v); mx[a] = max(mx[a], v)
    cx = [(mn[a] + mx[a]) / 2 for a in range(3)]; s = 16.8 / (mx[2] - mn[2])
    parts_o = []; pos = bytearray(); nor = bytearray(); uv = bytearray(); off = 0
    for pt in meta['parts']:
        idx = [i for i in range(pt['start'] // 3, (pt['start'] + pt['count']) // 3) if keep[i]]
        if not idx: continue
        for t in idx:
            for k in range(3):
                v = t * 3 + k
                pos += struct.pack('<3f', *[(P[v * 3 + a] - cx[a]) * s for a in range(3)])
                nor += N[v * 4:v * 4 + 4]; uv += U[v * 8:v * 8 + 8]
        tex = pt['tex'].replace('.png', '.jpg') if pt['tex'] else None
        parts_o.append(dict(name=pt['name'], color=pt['color'], opacity=pt['opacity'], tex=tex, start=off, count=len(idx) * 3))
        off += len(idx) * 3
    os.makedirs(os.path.join(out, 'models'), exist_ok=True); os.makedirs(os.path.join(out, 'textures'), exist_ok=True)
    open(os.path.join(out, 'models', 'mig23.bin'), 'wb').write(bytes(pos) + bytes(nor) + bytes(uv))
    json.dump(dict(total=off, length=16.8, parts=parts_o), open(os.path.join(out, 'models', 'mig23.json'), 'w'), separators=(',', ':'))
    for p in parts_o:
        if p['tex']:
            im = Image.open(os.path.join(mig, 'textures', p['tex'].replace('.jpg', '.png'))).convert('RGB')
            im.thumbnail((1024, 1024)); im.save(os.path.join(out, 'textures', p['tex']), quality=82)
    print('MiG-23 : %d sommets' % off)


def build_corvid(src, out, tmp):
    parts = find(src, 'FSW1_Corvid.zip.0*')
    if not parts:
        print('Corvid : archives absentes, ignoré'); return
    z = os.path.join(tmp, 'corvid.zip'); cat_parts(parts, z)
    cdir = os.path.join(tmp, 'corvid'); zipfile.ZipFile(z).extractall(cdir)
    g = glob.glob(os.path.join(cdir, '**', 'FSW1_Corvid.glb'), recursive=True)[0]
    d = open(g, 'rb').read()
    jl = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + jl])
    o = 20 + jl; bl = struct.unpack('<I', d[o:o + 4])[0]; binb = d[o + 8:o + 8 + bl]
    bvs = j['bufferViews']; newimg = {}
    sizes = {'FSW1_Corvid_BaseColor': 2048, 'FSW1_Corvid_Normal': 1024, 'FSW1_Corvid_ORM': 1024, 'FSW1_Corvid_Emissive': 1024}
    for im in j['images']:
        bv = bvs[im['bufferView']]; off = bv.get('byteOffset', 0)
        img = Image.open(io.BytesIO(binb[off:off + bv['byteLength']])).convert('RGB')
        sz = sizes[im['name']]; img = img.resize((sz, sz), Image.LANCZOS)
        b = io.BytesIO(); img.save(b, 'JPEG', quality=84 if 'Base' in im['name'] else 80)
        newimg[im['bufferView']] = b.getvalue(); im['mimeType'] = 'image/jpeg'
    buf = bytearray()
    for i, bv in enumerate(bvs):
        data = newimg.get(i) or binb[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        while len(buf) % 4: buf.append(0)
        bv['byteOffset'] = len(buf); bv['byteLength'] = len(data); buf += data
    while len(buf) % 4: buf.append(0)
    j['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    glb = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    os.makedirs(os.path.join(out, 'models'), exist_ok=True)
    open(os.path.join(out, 'models', 'corvid.glb'), 'wb').write(glb)
    print('Corvid : %.1f Mo' % (len(glb) / 1e6))


def build_bomb(src, out, tmp):
    zs = find(src, 'Aircraft_Bomb.zip')
    if not zs:
        print('Bombe : archive absente, ignorée'); return
    bdir = os.path.join(tmp, 'bomb'); zipfile.ZipFile(zs[0]).extractall(bdir)
    root = glob.glob(os.path.join(bdir, '*'))[0]
    j = json.load(open(os.path.join(root, 'GBU-12 Paveway.gltf')))
    for m in j['materials']: m['pbrMetallicRoughness'].pop('metallicRoughnessTexture', None)
    for k in ('images', 'textures', 'samplers'): j.pop(k, None)
    j['buffers'][0]['uri'] = 'bomb.bin'
    os.makedirs(os.path.join(out, 'models'), exist_ok=True)
    json.dump(j, open(os.path.join(out, 'models', 'bomb.gltf'), 'w'))
    shutil.copy(os.path.join(root, 'GBU-12 Paveway.bin'), os.path.join(out, 'models', 'bomb.bin'))
    print('Bombe : ok')


def build_cannon(src, out, tmp):
    fbxs = find(src, 'HPJ_Cannon.fbx'); texs = find(src, 'Tex_HPJ.png') or find(src, 'image.png')
    if not fbxs:
        print('Canon : FBX absent, ignoré'); return
    sys.argv = ['x', fbxs[0], os.path.join(tmp, 'xx')]
    ns = {'__file__': os.path.join(HERE, 'convert_mig.py')}
    exec(open(os.path.join(HERE, 'convert_mig.py')).read().split('# build per-material buffers')[0], ns)
    by_id, world, xf, xn, child, geom_of = ns['by_id'], ns['world'], ns['xf'], ns['xn'], ns['child'], ns['geom_of']
    names = {k[1][1].split('\x00')[0]: mid for mid, k in by_id.items() if k[0] == 'Model'}
    order = ['Stand', 'rotate z', '(bug ao) rotate x']
    origins = {n: xf(world(names[n]), (0, 0, 0)) for n in order}
    parts = []; pos = bytearray(); nor = bytearray(); uv = bytearray(); off = 0; K = 0.01
    for n in order:
        mid = names[n]; g = by_id[geom_of[mid]]
        verts = child(g, 'Vertices')[1][0]; pvi = child(g, 'PolygonVertexIndex')[1][0]
        nrm = child(g, 'LayerElementNormal'); uvn = child(g, 'LayerElementUV')
        N = child(nrm, 'Normals')[1][0]; Nmap = child(nrm, 'MappingInformationType')[1][0]
        UV = child(uvn, 'UV')[1][0]; UVi = child(uvn, 'UVIndex')[1][0] if child(uvn, 'UVIndex') else None
        W = world(mid); piv = origins[n] if n != 'Stand' else (0, 0, 0)
        poly = []; cur = []
        for i, idx in enumerate(pvi):
            if idx < 0: cur.append((i, ~idx)); poly.append(cur); cur = []
            else: cur.append((i, idx))
        c = 0
        for pl in poly:
            for jj in range(1, len(pl) - 1):
                for (pv, vi) in (pl[0], pl[jj], pl[jj + 1]):
                    w = xf(W, (verts[vi * 3], verts[vi * 3 + 1], verts[vi * 3 + 2]))
                    pos += struct.pack('<3f', *[(w[a] - piv[a]) * K for a in range(3)])
                    ni = pv if Nmap == 'ByPolygonVertex' else vi
                    nn = xn(W, (N[ni * 3], N[ni * 3 + 1], N[ni * 3 + 2]))
                    nor += struct.pack('<3b', *[int(round(q * 127)) for q in nn]) + b'\0'
                    ui = UVi[pv] if UVi is not None else pv
                    uv += struct.pack('<2f', UV[ui * 2], 1 - UV[ui * 2 + 1]); c += 1
        parts.append(dict(name=n, start=off, count=c, pivot=[q * K for q in origins[n]] if n != 'Stand' else [0, 0, 0])); off += c
    parts[2]['pivot'] = [parts[2]['pivot'][a] - parts[1]['pivot'][a] for a in range(3)]
    os.makedirs(os.path.join(out, 'models'), exist_ok=True); os.makedirs(os.path.join(out, 'textures'), exist_ok=True)
    open(os.path.join(out, 'models', 'cannon.bin'), 'wb').write(bytes(pos) + bytes(nor) + bytes(uv))
    json.dump(dict(total=off, parts=parts), open(os.path.join(out, 'models', 'cannon.json'), 'w'), separators=(',', ':'))
    if texs:
        Image.open(texs[0]).convert('L').resize((1024, 1024)).save(os.path.join(out, 'textures', 'cannon_ao.jpg'), quality=85)
    print('Canon : %d sommets' % off)


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'assets')
    with tempfile.TemporaryDirectory() as tmp:
        for fn in (build_mig, build_corvid, build_bomb, build_cannon):
            fn(src, out, tmp)
    print('Terminé →', os.path.abspath(out))


if __name__ == '__main__':
    main()
