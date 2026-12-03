#!/usr/bin/env python3
"""OBJ (+ textures PNG) -> GLB léger pour les vaisseaux/stations (CC-BY 4.0, Viktor Hahn).
Usage: python3 tools/convert_space.py <dossier_extrait> <sortie_models>
Chaque GLB contient : positions, normales, UV, diffuse JPEG (1024 max) et émissive JPEG (512 max)."""
import sys, os, json, struct, io, glob
from PIL import Image

def parse_obj(path):
    v, vt, vn, faces = [], [], [], []
    for ln in open(path, errors='ignore'):
        p = ln.split()
        if not p: continue
        if p[0] == 'v': v.append(tuple(map(float, p[1:4])))
        elif p[0] == 'vt': vt.append((float(p[1]), float(p[2])))
        elif p[0] == 'vn': vn.append(tuple(map(float, p[1:4])))
        elif p[0] == 'f': faces.append([tuple((int(x) if x else 0) for x in (t.split('/') + ['', ''])[:3]) for t in p[1:]])
    pos, nor, uv, idx, cache = [], [], [], [], {}
    def vert(t):
        if t in cache: return cache[t]
        a, b, c = t
        pos.extend(v[a - 1]); uv.extend((vt[b - 1][0], 1 - vt[b - 1][1]) if b else (0, 0)); nor.extend(vn[c - 1] if c else (0, 1, 0))
        cache[t] = len(cache); return cache[t]
    for f in faces:
        for i in range(1, len(f) - 1): idx += [vert(f[0]), vert(f[i]), vert(f[i + 1])]
    return pos, nor, uv, idx

def jpg(path, size, q=82):
    im = Image.open(path).convert('RGB')
    if max(im.size) > size: im.thumbnail((size, size), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q); return b.getvalue()

def glb(obj, diff, emis, out):
    pos, nor, uv, idx = parse_obj(obj)
    n = len(pos) // 3
    mn = [min(pos[i::3]) for i in range(3)]; mx = [max(pos[i::3]) for i in range(3)]
    chunks, views = bytearray(), []
    def add(data):
        while len(chunks) % 4: chunks.append(0)
        views.append({'buffer': 0, 'byteOffset': len(chunks), 'byteLength': len(data)}); chunks.extend(data); return len(views) - 1
    vp = add(struct.pack(f'<{len(pos)}f', *pos)); vn_ = add(struct.pack(f'<{len(nor)}f', *nor))
    vu = add(struct.pack(f'<{len(uv)}f', *uv)); vi = add(struct.pack(f'<{len(idx)}I', *idx))
    acc = [{'bufferView': vp, 'componentType': 5126, 'count': n, 'type': 'VEC3', 'min': mn, 'max': mx},
           {'bufferView': vn_, 'componentType': 5126, 'count': n, 'type': 'VEC3'},
           {'bufferView': vu, 'componentType': 5126, 'count': n, 'type': 'VEC2'},
           {'bufferView': vi, 'componentType': 5125, 'count': len(idx), 'type': 'SCALAR'}]
    images, tex, mat = [], [], {'pbrMetallicRoughness': {'metallicFactor': 0.4, 'roughnessFactor': 0.6}}
    if diff:
        images.append({'bufferView': add(jpg(diff, 1024)), 'mimeType': 'image/jpeg'}); tex.append({'source': 0, 'sampler': 0})
        mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': 0}
    if emis:
        images.append({'bufferView': add(jpg(emis, 512)), 'mimeType': 'image/jpeg'}); tex.append({'source': len(images) - 1, 'sampler': 0})
        mat['emissiveTexture'] = {'index': len(tex) - 1}; mat['emissiveFactor'] = [1, 1, 1]
    g = {'asset': {'version': '2.0', 'generator': 'warplane convert_space.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
         'nodes': [{'mesh': 0, 'name': os.path.basename(out)[:-4]}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
         'materials': [mat], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(chunks)}],
         'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]}
    if images: g['images'], g['textures'] = images, tex
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    while len(chunks) % 4: chunks.append(0)
    total = 12 + 8 + len(js) + 8 + len(chunks)
    with open(out, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total)); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(chunks), 0x004E4942)); f.write(chunks)
    return n, len(idx) // 3, total

def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    for obj in sorted(glob.glob(os.path.join(src, '**', '*.obj'), recursive=True)):
        base = obj[:-4]; stem = os.path.basename(base)
        cands = [base, os.path.join(os.path.dirname(obj), stem.replace('gunboat', 'gun_boat'))]
        pre = next((c for c in cands if os.path.exists(c + '_diffuse.png')), None)
        d = pre + '_diffuse.png' if pre else None
        e = pre + '_emission.png' if pre and os.path.exists(pre + '_emission.png') else None
        r = glb(obj, d, e, os.path.join(dst, stem + '.glb'))
        print(f'{stem:18s} {r[0]:6d} sommets {r[1]:6d} tris {r[2]/1e6:5.2f} Mo' + ('' if d else '  (sans texture!)'))

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
