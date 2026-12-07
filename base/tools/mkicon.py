# Draws the STUDIO X OBM icon (logo.png 512, icon.png 256, icon.ico multi-size).
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
S = 1024
WORD = 'OBM'
def draw(size_hint):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    # background: rounded square, royal purple gradient
    bg = Image.new('RGBA', (S, S))
    g = ImageDraw.Draw(bg)
    for y in range(S):
        t = y / S
        c = tuple(int(a + (b - a) * t) for a, b in zip((76, 42, 133), (36, 18, 63)))
        g.line([(0, y), (S, y)], fill=c + (255,))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([24, 24, S - 24, S - 24], radius=210, fill=255)
    im.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(im)
    small = size_hint < 48
    w = 150 if small else 118
    top, bot = (230, 800) if small else (190, 640)
    l, r = 250, S - 250
    # the X: one white stroke, one lilac stroke
    d.line([(l, top), (r, bot)], fill=(255, 255, 255, 255), width=w)
    d.line([(r, top), (l, bot)], fill=(183, 156, 255, 255), width=w)
    for (x, y), col in (((l, top), (255,)*3), ((r, bot), (255,)*3), ((r, top), (183, 156, 255)), ((l, bot), (183, 156, 255))):
        d.ellipse([x - w/2, y - w/2, x + w/2, y + w/2], fill=col + (255,))
    # redraw the white stroke centre on top so it reads as crossing over
    d.line([(l + 120, top + 120*(bot-top)/(r-l)), (r - 120, bot - 120*(bot-top)/(r-l))], fill=(255, 255, 255, 255), width=w)
    if not small:
        f = ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', 150)
        tw = d.textlength(WORD, font=f)
        d.text(((S - tw) / 2, 700), WORD, font=f, fill=(255, 255, 255, 235))
    return im
out = sys.argv[1]
big = draw(256)
big.resize((512, 512), Image.LANCZOS).save(out + '/logo.png')
big.resize((256, 256), Image.LANCZOS).save(out + '/icon.png')
small = draw(16)
imgs = [ (small if s < 48 else big).resize((s, s), Image.LANCZOS) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256) ]
imgs[-1].save(out + '/icon.ico', sizes=[(i.width, i.height) for i in imgs], append_images=imgs[:-1])
prev = Image.new('RGBA', (700, 280), (243, 245, 247, 255))
x = 10
for s in (16, 24, 32, 48, 64, 128, 256):
    im = (small if s < 48 else big).resize((s, s), Image.LANCZOS)
    prev.paste(im, (x, 10), im); x += s + 14
prev.save(sys.argv[2])
