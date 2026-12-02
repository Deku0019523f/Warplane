#!/usr/bin/env python3
"""Minimal 7z extractor (LZMA/LZMA2 only, no encryption). Usage: un7z.py archive outdir"""
import sys, struct, lzma, os, zlib

def rd_num(b, p):
    first = b[p]; p += 1
    mask = 0x80; val = 0
    for i in range(8):
        if first & mask == 0:
            hi = first & (mask - 1)
            val += hi << (8 * i)
            return val, p
        val |= b[p] << (8 * i); p += 1
        mask >>= 1
    return val, p

def bitvec(b, p, n):
    out = []; mask = 0; cur = 0
    for i in range(n):
        if mask == 0:
            cur = b[p]; p += 1; mask = 0x80
        out.append(bool(cur & mask)); mask >>= 1
    return out, p

def alldef(b, p, n):
    ad = b[p]; p += 1
    if ad: return [True]*n, p
    return bitvec(b, p, n)

def streams_info(b, p):
    pack_pos = 0; pack_sizes = []; folders = []; unpack_sizes = []; digests = {}
    sub_counts = None; sub_sizes = None
    while True:
        t = b[p]; p += 1
        if t == 0: break
        if t == 6:  # PackInfo
            pack_pos, p = rd_num(b, p)
            n, p = rd_num(b, p)
            while True:
                t2 = b[p]; p += 1
                if t2 == 0: break
                if t2 == 9:
                    for _ in range(n):
                        s, p = rd_num(b, p); pack_sizes.append(s)
                elif t2 == 10:
                    d, p = alldef(b, p, n)
                    for x in d:
                        if x: p += 4
        elif t == 7:  # UnpackInfo
            assert b[p] == 0x0B; p += 1
            nf, p = rd_num(b, p)
            assert b[p] == 0; p += 1
            for _ in range(nf):
                nc, p = rd_num(b, p)
                coders = []; tot_out = 0; tot_in = 0
                for _ in range(nc):
                    flag = b[p]; p += 1
                    idsz = flag & 0xF
                    cid = bytes(b[p:p+idsz]); p += idsz
                    nin = nout = 1
                    if flag & 0x10:
                        nin, p = rd_num(b, p); nout, p = rd_num(b, p)
                    props = b''
                    if flag & 0x20:
                        ps, p = rd_num(b, p); props = bytes(b[p:p+ps]); p += ps
                    coders.append((cid, nin, nout, props)); tot_in += nin; tot_out += nout
                npk = tot_in - (tot_out - 1)
                bind = []
                for _ in range(tot_out - 1):
                    a, p = rd_num(b, p); c, p = rd_num(b, p); bind.append((a, c))
                pk = []
                if npk > 1:
                    for _ in range(npk):
                        x, p = rd_num(b, p); pk.append(x)
                folders.append((coders, bind, pk, tot_out))
            assert b[p] == 0x0C; p += 1
            for f in folders:
                sizes = []
                for _ in range(f[3]):
                    s, p = rd_num(b, p); sizes.append(s)
                unpack_sizes.append(sizes)
            while True:
                t2 = b[p]; p += 1
                if t2 == 0: break
                if t2 == 0x0A:
                    d, p = alldef(b, p, nf)
                    for x in d:
                        if x: p += 4
        elif t == 8:  # SubStreamsInfo
            sub_counts = [1]*len(folders)
            while True:
                t2 = b[p]; p += 1
                if t2 == 0: break
                if t2 == 0x0D:
                    for i in range(len(folders)):
                        c, p = rd_num(b, p); sub_counts[i] = c
                elif t2 == 9:
                    sub_sizes = []
                    for i, f in enumerate(folders):
                        tot = unpack_sizes[i][-1] if True else 0
                        # main output size is the unbound out stream; assume last
                        acc = 0
                        for _ in range(sub_counts[i] - 1):
                            s, p = rd_num(b, p); sub_sizes.append(s); acc += s
                        if sub_counts[i] > 0:
                            sub_sizes.append(main_size(f, unpack_sizes[i]) - acc)
                elif t2 == 0x0A:
                    n = sum(c for c in sub_counts)
                    d, p = alldef(b, p, n)
                    for x in d:
                        if x: p += 4
                else:
                    raise Exception('substream type %d' % t2)
            if sub_sizes is None:
                sub_sizes = []
                for i, f in enumerate(folders):
                    if sub_counts[i] == 1:
                        sub_sizes.append(main_size(f, unpack_sizes[i]))
        else:
            raise Exception('unknown streams type %d' % t)
    if sub_counts is None:
        sub_counts = [1]*len(folders)
        sub_sizes = [main_size(f, unpack_sizes[i]) for i, f in enumerate(folders)]
    return dict(pack_pos=pack_pos, pack_sizes=pack_sizes, folders=folders,
                unpack_sizes=unpack_sizes, sub_counts=sub_counts, sub_sizes=sub_sizes), p

def main_size(f, sizes):
    coders, bind, pk, tot_out = f
    bound_out = {a for a, c in bind}
    for i in range(tot_out):
        if i not in bound_out: return sizes[i]
    return sizes[-1]

def decode_folder(data, base, si, fi):
    coders, bind, pk, tot_out = si['folders'][fi]
    # pack stream offset
    pidx = sum(len(si['folders'][i][2]) or 1 for i in range(fi))
    off = base + si['pack_pos'] + sum(si['pack_sizes'][:pidx])
    raw = data[off: off + si['pack_sizes'][pidx]]
    out = raw
    # coders listed in order; decode chain: for simple, apply in reverse binding (coder 0 is last)
    # Handle single coder and simple chains (e.g. BCJ + LZMA)
    order = list(range(len(coders)))
    # find chain starting at the coder fed by the pack stream
    cur = raw
    # coder with unbound input = first to run
    bound_in = {c for a, c in bind}
    seq = []
    idx = None
    in_i = 0
    for ci, c in enumerate(coders):
        for k in range(c[1]):
            if in_i not in bound_in:
                idx = ci
            in_i += 1
    seq.append(idx)
    while True:
        # find coder whose input is bound to output of idx
        out_i = sum(coders[j][2] for j in range(idx))
        nxt = None
        for a, c in bind:
            if c == out_i:
                pass
        # bind (inIndex, outIndex): in stream a gets output c
        found = None
        for a, c in bind:
            if c == out_i:
                # which coder owns input a
                acc = 0
                for j, co in enumerate(coders):
                    if acc <= a < acc + co[1]: found = j
                    acc += co[1]
        if found is None: break
        seq.append(found); idx = found
    for ci in seq:
        cid, nin, nout, props = coders[ci]
        if cid == b'\x03\x01\x01':  # LZMA
            filt = [{'id': lzma.FILTER_LZMA1, 'dict_size': struct.unpack('<I', props[1:5])[0],
                     'lc': (props[0] % 9), 'lp': (props[0] // 9) % 5, 'pb': props[0] // 45}]
            d = lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=filt)
            cur = d.decompress(cur)
        elif cid == b'\x21':  # LZMA2
            ds = props[0]
            dict_size = 0xFFFFFFFF if ds == 40 else (2 | (ds & 1)) << (ds // 2 + 11)
            filt = [{'id': lzma.FILTER_LZMA2, 'dict_size': dict_size}]
            d = lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=filt)
            cur = d.decompress(cur)
        elif cid == b'\x00':
            pass
        elif cid in (b'\x03\x03\x01\x03', b'\x04'):  # BCJ x86
            d = lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=[{'id': lzma.FILTER_X86}])
            cur = d.decompress(cur)
        else:
            raise Exception('unsupported coder %s' % cid.hex())
    return cur

def main(path, outdir):
    data = open(path, 'rb').read()
    assert data[:6] == b"7z\xbc\xaf\x27\x1c"
    nho, nhs, nhc = struct.unpack('<QQI', data[12:32])
    hdr = data[32 + nho: 32 + nho + nhs]
    while hdr[0] == 0x17:
        si, _ = streams_info(hdr, 1)
        hdr = decode_folder(data, 32, si, 0)
    assert hdr[0] == 0x01
    p = 1
    si = None; names = []; emptystream = []; emptyfile = []
    while True:
        t = hdr[p]; p += 1
        if t == 0: break
        if t == 2:  # ArchiveProperties
            while hdr[p] != 0:
                p += 1
                sz, p = rd_num(hdr, p); p += sz
            p += 1
        elif t == 3:
            raise Exception('additional streams')
        elif t == 4:
            si, p = streams_info(hdr, p)
        elif t == 5:
            nfiles, p = rd_num(hdr, p)
            while True:
                pt = hdr[p]; p += 1
                if pt == 0: break
                sz, p = rd_num(hdr, p)
                end = p + sz
                if pt == 0x0E:
                    emptystream, _ = bitvec(hdr, p, nfiles)
                elif pt == 0x0F:
                    ne = sum(emptystream)
                    emptyfile, _ = bitvec(hdr, p, ne)
                elif pt == 0x11:
                    ext = hdr[p]
                    s = bytes(hdr[p+1:end])
                    names = s.decode('utf-16-le').split('\x00')[:nfiles]
                p = end
            break
    os.makedirs(outdir, exist_ok=True)
    fi = 0; sub_i = 0; fcount = 0
    # map nonempty files to substreams
    streams = []
    for f in range(len(si['folders'])):
        blob = decode_folder(data, 32, si, f)
        off = 0
        for k in range(si['sub_counts'][f]):
            sz = si['sub_sizes'][sub_i]; sub_i += 1
            streams.append(blob[off:off+sz]); off += sz
    si_iter = iter(streams)
    ei = 0
    for i in range(nfiles):
        name = names[i]
        full = os.path.join(outdir, name)
        if emptystream and emptystream[i]:
            isfile = emptyfile[ei] if emptyfile else False
            ei += 1
            if isfile:
                os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
                open(full, 'wb').close()
            else:
                os.makedirs(full, exist_ok=True)
        else:
            blob = next(si_iter)
            os.makedirs(os.path.dirname(full) or '.', exist_ok=True)
            open(full, 'wb').write(blob)
        print(name)

def streams_info_end(b, p):
    # walk the structure again to find where it ends (mirror of parser but only skipping)
    # simplest approach: parse with a tracking copy
    global _END
    return _walk_end(b, p)

def _walk_end(b, p):
    # Re-implementation that returns position only.
    while True:
        t = b[p]; p += 1
        if t == 0: return p
        if t == 6:
            _, p = rd_num(b, p); n, p = rd_num(b, p)
            while True:
                t2 = b[p]; p += 1
                if t2 == 0: break
                if t2 == 9:
                    for _ in range(n): _, p = rd_num(b, p)
                elif t2 == 10:
                    d, p = alldef(b, p, n)
                    for x in d:
                        if x: p += 4
        elif t == 7:
            p += 1; nf, p = rd_num(b, p); p += 1
            tot_outs = []
            for _ in range(nf):
                nc, p = rd_num(b, p); ti = to = 0
                for _ in range(nc):
                    flag = b[p]; p += 1; p += flag & 0xF
                    nin = nout = 1
                    if flag & 0x10:
                        nin, p = rd_num(b, p); nout, p = rd_num(b, p)
                    if flag & 0x20:
                        ps, p = rd_num(b, p); p += ps
                    ti += nin; to += nout
                npk = ti - (to - 1)
                for _ in range(to - 1):
                    _, p = rd_num(b, p); _, p = rd_num(b, p)
                if npk > 1:
                    for _ in range(npk): _, p = rd_num(b, p)
                tot_outs.append(to)
            p += 1
            for to in tot_outs:
                for _ in range(to): _, p = rd_num(b, p)
            while True:
                t2 = b[p]; p += 1
                if t2 == 0: break
                if t2 == 0x0A:
                    d, p = alldef(b, p, nf)
                    for x in d:
                        if x: p += 4
        elif t == 8:
            # need counts; reuse full parser for substreams
            raise Exception('walk_end: substreams not supported in raw walker')
    return p

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
