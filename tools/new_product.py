#!/usr/bin/env python3
"""
STUDIO X – start a new product from the platform base (base/ = STUDIO X OBM 1.0.0).

    python3 tools/new_product.py --word BKM --long "Bakery Manager" --accent "#D9822B"

What it does (all of section 4.2 and 7.2 of kit/PLAYBOOK.md in one go):
  * copies base/ to products/<WORD>/app/
  * renames everything: app name, exe, data/backup folders, backup wrapper, uninstall key,
    test env variables, discovery word, licence prefix, Go module, long name, Gumroad link
  * gives the product its own free port pair (kit/products.json) and moves the test ports with it
  * recolours the purple OBM theme to the new accent colour (CSS, JS, icon script, guides)
  * makes a NEW licence key pair: public key -> app main.go, seed -> PRIVATE/ (never committed)
  * makes the product's private licence generator source in PRIVATE/<WORD>-LicenceGenerator/
  * blanks the Gumroad product ID (the owner sends the new one later)
  * registers the product in kit/products.json and writes products/<WORD>/PRODUCT.md
  * runs safety checks: support email intact, Computer ID salt kept, no seed in products/

It does NOT build the business screens: Claude does that next, following kit/RECIPE.md.
"""
import argparse, colorsys, json, os, re, shutil, sys, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "base"
REG = ROOT / "kit" / "products.json"
GEN_TPL = ROOT / "kit" / "licence-generator-template"
PRIVATE = ROOT / "PRIVATE"
TEXT_EXT = {".go", ".js", ".css", ".html", ".py", ".md", ".mod", ".txt", ".json"}
SUPPORT_EMAIL = "studioxpos@gmail.com"
BASE_ACCENT = "#7c4ddb"
ACCENT = [BASE_ACCENT]   # set in main()


# ---------------------------------------------------------------- colours
def hx(c):
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


def to_hex(rgb):
    return "#" + "".join(f"{max(0, min(255, round(v * 255))):02x}" for v in rgb)


def is_theme(rgb):
    h, l, s = colorsys.rgb_to_hls(*rgb)
    return s > 0.18 and 0.70 <= h <= 0.80 and 0.04 < l < 0.985   # the purple / lilac family only


def make_recolour(accent):
    bh, bl, bs = colorsys.rgb_to_hls(*hx(BASE_ACCENT))
    th, tl, ts = colorsys.rgb_to_hls(*hx(accent))
    dh, sr, dl = th - bh, ts / bs if bs else 1, tl - bl

    def rc(rgb):
        if not is_theme(rgb):
            return None
        h, l, s = colorsys.rgb_to_hls(*rgb)
        # shift hue, scale saturation, move mid-tones toward the new accent's lightness
        w = 1 - abs(l - 0.5) * 2                    # 1 at mid-tones, 0 at very light/dark tints
        return colorsys.hls_to_rgb((h + dh) % 1, min(0.98, max(0.03, l + dl * w)), min(1, s * sr))
    return rc


def recolour_text(txt, rc, python=False):
    def sub_hex(m):
        if m.group(0).lower() == BASE_ACCENT:          # the main accent becomes exactly the owner's colour
            return ACCENT[0].lower() if m.group(0)[1:].islower() else ACCENT[0].upper()
        r = rc(hx(m.group(0)))
        if r is None:
            return m.group(0)
        out = to_hex(r)
        return out.upper() if m.group(0)[1:].isupper() else out

    def sub_rgb(m):  # rgba(42,23,72,.25) and Python tuples (76, 42, 133)
        nums = [float(x) for x in m.group(2).split(",")]
        if max(nums) > 255:
            return m.group(0)
        r = rc(tuple(v / 255 for v in nums))
        if r is None:
            return m.group(0)
        new = [str(round(v * 255)) for v in r]
        sep = ", " if ", " in m.group(2) else ","
        return m.group(1) + sep.join(new) + m.group(3)

    txt = re.sub(r"#[0-9a-fA-F]{6}\b", sub_hex, txt)
    trip = r"(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*)"
    txt = re.sub(r"(rgba?\()" + trip + r"(,|\))", sub_rgb, txt)          # CSS / JS colours
    if python:
        txt = re.sub(r"(\()" + trip + r"(\)|,\s*\d{1,3}\s*\))", sub_rgb, txt)  # Pillow tuples in tools/*.py
    return txt


# ---------------------------------------------------------------- licence keys
def new_keypair():
    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        from cryptography.hazmat.primitives import serialization
    except ImportError:
        sys.exit("Needs the 'cryptography' package: pip install cryptography --break-system-packages")
    seed = os.urandom(32)
    pub = Ed25519PrivateKey.from_private_bytes(seed).public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    return seed.hex(), pub.hex()


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--word", required=True, help="logo word, 2-4 capital letters, e.g. BKM")
    ap.add_argument("--long", required=True, help='long name, e.g. "Pharmacy Manager"')
    ap.add_argument("--accent", required=True, help="app accent colour in HEX, e.g. #0E9F6E")
    ap.add_argument("--port", type=int, help="app port (default: next free in kit/products.json)")
    ap.add_argument("--force", action="store_true", help="overwrite products/<WORD> if it exists")
    a = ap.parse_args()

    word = a.word.upper()
    low = word.lower()
    if not re.fullmatch(r"[A-Z]{2,4}", word):
        sys.exit("--word must be 2 to 4 letters, like BKM")
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", a.accent):
        sys.exit("--accent must be a HEX colour like #0E9F6E")

    reg = json.loads(REG.read_text())
    taken_words = {p["word"] for p in reg["products"]}
    if word in taken_words and not a.force:
        sys.exit(f"{word} is already in kit/products.json. Pick another word (or --force to rebuild it).")
    taken_ports = set()
    for p in reg["products"]:
        for k in ("port", "lanPort"):
            if p.get(k):
                taken_ports.add(p[k])
    taken_ports |= set(reg.get("reservedPorts", []))
    port = a.port or reg["nextPort"]
    while port in taken_ports or port + 1 in taken_ports:
        port += 20
    if port in taken_ports or port + 1 in taken_ports:
        sys.exit(f"Port {port} is taken.")

    out = ROOT / "products" / word
    app = out / "app"
    if out.exists():
        if not a.force:
            sys.exit(f"products/{word} already exists (use --force to replace it).")
        shutil.rmtree(out)
    shutil.copytree(BASE, app)

    # ------------------------------------------------ renames (order matters: specific first)
    pairs = [
        ("STUDIO X OBM", f"STUDIO X {word}"),
        ("StudioXOBM", f"StudioX{word}"),
        ("STUDIO-X-OBM", f"STUDIO-X-{word}"),
        ("studiox-obm", f"studiox-{low}"),
        ("studio-x-obm", f"studio-x-{low}"),
        ("studioxobm", f"studiox{low}"),
        ("SXOBM", f"SX{word}"),
        ("sxobm", f"sx{low}"),
        ("Online Business Manager", a.long),
        ("t_obm", f"t_{low}"),
        ("/obm/", f"/{low}/"),
    ]
    ports = {"47242": port, "47243": port + 1, "47252": port + 6, "47262": port + 8}
    rc = make_recolour(a.accent)
    ACCENT[0] = a.accent
    for f in app.rglob("*"):
        if not f.is_file() or f.suffix not in TEXT_EXT:
            continue
        t = f.read_text(encoding="utf-8")
        o = t
        for x, y in pairs:
            t = t.replace(x, y)
        t = re.sub(r"\bOBM\b", word, t)
        t = re.sub(r"\bobm\b", low, t)
        for x, y in ports.items():
            t = re.sub(rf"\b{x}\b", str(y), t)
        if f.suffix in {".css", ".js", ".html", ".py"}:
            t = recolour_text(t, rc, python=f.suffix == ".py")
        if t != o:
            f.write_text(t, encoding="utf-8")
    for f in list(app.rglob("*t_obm*")):
        f.rename(f.with_name(f.name.replace("t_obm", f"t_{low}")))

    # ------------------------------------------------ Gumroad: blank until the owner sends the new ID
    g = app / "gumroad.go"
    t = g.read_text()
    t = re.sub(r'gumroadMainProductID\s*=\s*"[^"]*"', 'gumroadMainProductID    = ""', t)
    g.write_text(t)

    # ------------------------------------------------ new licence key pair
    seed, pub = new_keypair()
    m = app / "main.go"
    t = m.read_text()
    t, n = re.subn(r'const licPubHex = "[0-9a-f]{64}"', f'const licPubHex = "{pub}"', t)
    if n != 1:
        sys.exit("Could not find licPubHex in main.go")
    m.write_text(t)

    gen = PRIVATE / f"{word}-LicenceGenerator"
    if gen.exists():
        shutil.rmtree(gen)
    shutil.copytree(GEN_TPL, gen)
    for f in gen.rglob("*"):
        if f.is_file() and f.suffix in TEXT_EXT:
            t = f.read_text()
            t = t.replace("STUDIO X OBM", f"STUDIO X {word}").replace("SXOBM1|", f"SX{word}1|").replace("obmkeygen", f"{low}keygen")
            f.write_text(t)
    (gen / "seed.go").write_text(
        "package main\n\n// PRIVATE: the signing seed of STUDIO X " + word +
        " licence keys. Never share this file or the program built from it.\n"
        f'const seedHex = "{seed}"\n')
    (gen / "PUBLIC-KEY.txt").write_text(pub + "\n")
    # the generator's lic/lic.go must sign exactly what the app checks
    shutil.copy(app / "lic" / "lic.go", gen / "lic" / "lic.go")

    import subprocess
    subprocess.run(["gofmt", "-w", "."], cwd=app, check=False)
    # placeholder icon in the new colours (the real new logo comes from the 3-concept step)
    r1 = subprocess.run([sys.executable, "tools/mkicon.py", "web", str(out / "icon-placeholder-preview.png")], cwd=app)
    r2 = subprocess.run([sys.executable, "tools/mksyso.py", "web/icon.ico", "rsrc_windows_amd64.syso", "1.0.0"], cwd=app)
    if r1.returncode or r2.returncode:
        print("Note: icon files were not remade (Pillow missing?) – run tools/mkicon.py and tools/mksyso.py later.")

    # ------------------------------------------------ safety checks
    problems = []
    alltext = "\n".join(f.read_text(errors="ignore") for f in app.rglob("*") if f.is_file() and f.suffix in TEXT_EXT)
    if SUPPORT_EMAIL not in alltext:
        problems.append("support email missing")
    if re.search(r"studiox[a-z]{2,4}@gmail", alltext.replace(SUPPORT_EMAIL, "")):
        problems.append("a wrong support email appeared (the old OBM mix-up)")
    if "SXPOS|machine|" not in (app / "lic" / "lic.go").read_text():
        problems.append("Computer ID salt SXPOS|machine| was changed")
    if f'"SX{word}1|"' not in (app / "lic" / "lic.go").read_text():
        problems.append("licence prefix not renamed")
    if seed in alltext:
        problems.append("SEED FOUND IN APP SOURCE")
    left = sorted({str(f.relative_to(app)) for f in app.rglob("*") if f.is_file() and f.suffix in TEXT_EXT
                   and re.search(r"\bOBM\b|SXOBM|StudioXOBM", f.read_text(errors="ignore"))})
    if left:
        problems.append("OBM names left in: " + ", ".join(left))
    if problems:
        sys.exit("STOPPED – " + "; ".join(problems))

    # ------------------------------------------------ register + product notes
    today = datetime.date.today().isoformat()
    reg["products"] = [p for p in reg["products"] if p["word"] != word]
    reg["products"].append({"word": word, "name": f"STUDIO X {word}", "long": a.long, "port": port,
                            "lanPort": port + 1, "accent": a.accent.upper(), "started": today,
                            "status": "in progress", "folder": f"products/{word}",
                            "gumroad": f"https://studioxpos.gumroad.com/l/{word}"})
    reg["nextPort"] = max(reg["nextPort"], port + 20)
    REG.write_text(json.dumps(reg, indent=2) + "\n")

    (out / "PRODUCT.md").write_text(f"""# STUDIO X {word} – {a.long}

Started {today} with `tools/new_product.py` from the platform base (STUDIO X OBM 1.0.0).
This file grows into the product's own handover (kit/PLAYBOOK.md section 12, item 4).

| Setting | Value |
|---|---|
| App name / exe | STUDIO X {word} / StudioX{word}.exe |
| Setup file | StudioX{word}-Setup.exe |
| Data folder | %APPDATA%\\STUDIO X {word} |
| Backups | Documents\\STUDIO X {word} Backups (`StudioX{word}_….json.gz`, wrapper `"studiox-{low}"`) |
| Ports | app {port}, multi-computer TCP+UDP {port + 1}, discovery word `SX{word}-FIND` |
| Test env variables | `SX{word}_*` |
| Licence prefix | `SX{word}1|` (Computer ID salt `SXPOS|machine|` kept) |
| Licence public key | `{pub}` |
| Private generator | `PRIVATE/{word}-LicenceGenerator/` – never committed, delivered only as the PRIVATE zip |
| Gumroad product ID | **not set yet** – `gumroad.go` → `gumroadMainProductID` |
| Gumroad page | https://studioxpos.gumroad.com/l/{word} (check with the owner) |
| Accent colour | {a.accent.upper()} |

## Decisions
- (write each answer from the owner here)

## Still to do
- Business screens, data lists, demo data, tests (kit/RECIPE.md)
- Logo: 3 concepts → owner picks → `tools/mkicon.py`
- Gumroad product ID, test purchase, stress test, marketing, guides
""")

    print(f"""
OK – STUDIO X {word} ({a.long}) started in products/{word}/app
  ports        : {port} / {port + 1}
  accent       : {a.accent.upper()}
  public key   : {pub}
  private gen  : PRIVATE/{word}-LicenceGenerator  (NOT in git – deliver as StudioX-{word}-LicenceGenerator-PRIVATE.zip)
Next: build the business screens (kit/RECIPE.md).""")


if __name__ == "__main__":
    main()
