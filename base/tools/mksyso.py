#!/usr/bin/env python3
"""Builds rsrc_windows_amd64.syso: embeds the program icon (from an .ico) and version info into the Windows exe."""
import struct, sys

def read_ico(path):
    b = open(path, 'rb').read()
    _, typ, n = struct.unpack_from('<HHH', b, 0)
    assert typ == 1
    imgs = []
    for i in range(n):
        w, h, cc, res, planes, bpp, size, off = struct.unpack_from('<BBBBHHII', b, 6 + 16 * i)
        data = b[off:off + size]
        if data[:4] == b'\x89PNG' and (w or 256) < 256: data = png_to_dib(data)
        imgs.append(dict(w=w, h=h, cc=cc, planes=planes or 1, bpp=bpp or 32, data=data))
    return imgs

def png_to_dib(png):
    # classic 32-bit icon bitmap (BGRA, bottom-up) + AND mask, for maximum Windows compatibility
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert('RGBA'); w, h = im.size
    px = im.load()
    rows = b''.join(bytes(c for x in range(w) for c in (px[x, y][2], px[x, y][1], px[x, y][0], px[x, y][3])) for y in range(h - 1, -1, -1))
    mrow = ((w + 31) // 32) * 4
    mask = bytearray(mrow * h)
    for yy, y in enumerate(range(h - 1, -1, -1)):
        for x in range(w):
            if px[x, y][3] == 0: mask[yy * mrow + x // 8] |= 0x80 >> (x % 8)
    hdr = struct.pack('<IiiHHIIiiII', 40, w, h * 2, 1, 32, 0, len(rows) + len(mask), 0, 0, 0, 0)
    return hdr + rows + bytes(mask)

def utf16z(s): return s.encode('utf-16-le') + b'\0\0'
def pad4(b): return b + b'\0' * ((4 - len(b) % 4) % 4)

def version_res(ver, fields):
    def block(key, value=b'', vtype=1, children=b'', wvlen=None):
        hdr_key = utf16z(key)
        body = pad4(struct.pack('<HHH', 0, 0, 0) + hdr_key)  # placeholder header
        val = value
        wl = wvlen if wvlen is not None else (len(value) // 2 if vtype == 1 else len(value))
        out = pad4(struct.pack('<HHH', 0, wl, vtype) + hdr_key) + pad4(val) + children
        return struct.pack('<H', len(out)) + out[2:]
    v = [int(x) for x in ver.split('.')] + [0]
    ms, ls = (v[0] << 16) | v[1], (v[2] << 16) | v[3]
    ffi = struct.pack('<13I', 0xFEEF04BD, 0x00010000, ms, ls, ms, ls, 0x3F, 0, 0x40004, 1, 0, 0, 0)
    strings = b''.join(block(k, utf16z(val), 1) for k, val in fields.items())
    table = block('040904b0', b'', 1, strings, 0)
    sfi = block('StringFileInfo', b'', 1, table, 0)
    var = block('Translation', struct.pack('<HH', 0x0409, 1200), 0)
    vfi = block('VarFileInfo', b'', 1, var, 0)
    return block('VS_VERSION_INFO', ffi, 0, sfi + vfi, len(ffi))

def build(ico, out, ver, fields):
    imgs = read_ico(ico)
    # resources: type -> [(id, data)]
    group = struct.pack('<HHH', 0, 1, len(imgs)) + b''.join(
        struct.pack('<BBBBHHIH', im['w'], im['h'], im['cc'], 0, im['planes'], im['bpp'], len(im['data']), i + 1) for i, im in enumerate(imgs))
    types = [(3, [(i + 1, im['data']) for i, im in enumerate(imgs)]), (14, [(1, group)]), (16, [(1, version_res(ver, fields))])]
    # layout: root dir, type dirs, lang dirs, data entries, then data
    def dirsize(n): return 16 + 8 * n
    off = dirsize(len(types))
    type_off = []
    for t, items in types: type_off.append(off); off += dirsize(len(items))
    lang_off = []
    for t, items in types:
        lo = []
        for _ in items: lo.append(off); off += dirsize(1)
        lang_off.append(lo)
    de_off = []
    for t, items in types:
        do = []
        for _ in items: do.append(off); off += 16
        de_off.append(do)
    data_off = []
    for t, items in types:
        dd = []
        for _, d in items:
            off = (off + 7) & ~7; dd.append(off); off += len(d)
        data_off.append(dd)
    sec = bytearray(off)
    def put_dir(at, entries):  # entries: [(id, offset, isdir)]
        struct.pack_into('<IIHHHH', sec, at, 0, 0, 0, 0, 0, len(entries))
        for k, (i, o, isdir) in enumerate(entries):
            struct.pack_into('<II', sec, at + 16 + 8 * k, i, o | (0x80000000 if isdir else 0))
    put_dir(0, [(t, type_off[k], True) for k, (t, _) in enumerate(types)])
    relocs = []
    for k, (t, items) in enumerate(types):
        put_dir(type_off[k], [(i, lang_off[k][j], True) for j, (i, _) in enumerate(items)])
        for j, (i, d) in enumerate(items):
            put_dir(lang_off[k][j], [(0x0409, de_off[k][j], False)])
            struct.pack_into('<IIII', sec, de_off[k][j], data_off[k][j], len(d), 0, 0)
            relocs.append(de_off[k][j])
            sec[data_off[k][j]:data_off[k][j] + len(d)] = d
    raw = bytes(sec)
    hdr_size = 20 + 40
    ptr_raw = hdr_size
    ptr_rel = ptr_raw + len(raw)
    ptr_sym = ptr_rel + 10 * len(relocs)
    fh = struct.pack('<HHIIIHH', 0x8664, 1, 0, ptr_sym, 1, 0, 0)
    sh = struct.pack('<8sIIIIIIHHI', b'.rsrc', 0, 0, len(raw), ptr_raw, ptr_rel, 0, len(relocs), 0, 0x40000040)
    rel = b''.join(struct.pack('<IIH', r, 0, 3) for r in relocs)   # IMAGE_REL_AMD64_ADDR32NB
    sym = struct.pack('<8sIhHBB', b'.rsrc', 0, 1, 0, 3, 0)
    open(out, 'wb').write(fh + sh + raw + rel + sym + struct.pack('<I', 4))

if __name__ == '__main__':
    ico, out, ver = sys.argv[1], sys.argv[2], sys.argv[3]
    build(ico, out, ver, {'CompanyName':'STUDIO X', 'FileDescription':'STUDIO X OBM Setup', 'FileVersion':ver, 'ProductName':'STUDIO X OBM',
                          'ProductVersion':ver, 'LegalCopyright':'© 2026 STUDIO X', 'OriginalFilename':'StudioXOBM-Setup.exe', 'InternalName':'StudioXOBM'})
