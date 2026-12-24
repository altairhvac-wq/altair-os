"""
Cuts the OFF pictures (lockout, 2026-12-24) into the small patches the Lab lays over a picture when its switch is off,
and the lock and tag. Pull-outs and the rooftop's handle are renders (pre_off.py, post_rt.py, lock_tag.py); a plain
toggle, rocker or dial is moved in the published picture itself.
  python scripts/hvac-lab-3d/off/publish_off.py <renders dir>
Prints each patch's box as fractions of its picture (x, y, w, h): shared/lib/hvac-lab/switchPictures.ts.
"""
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
src = sys.argv[1]; LAB = "public/marketing/hvac-lab"; OUT = f"{LAB}/off"; os.makedirs(OUT, exist_ok=True)
W, H = 3520, 3200


def save(name, im, box, feather=14, size=1.0):
    """The box of a full picture, its edges faded so no seam shows."""
    x0, y0, x1, y1 = [round(v) for v in box]
    p = im.crop((x0, y0, x1, y1)).convert("RGB"); w, h = p.size
    a = Image.new("L", (w, h), 0); ImageDraw.Draw(a).rectangle((feather, feather, w - feather - 1, h - feather - 1), fill=255)
    p.putalpha(a.filter(ImageFilter.GaussianBlur(feather / 2.5)))
    if size != 1.0: p = p.resize((round(w * size), round(h * size)), Image.LANCZOS)
    p.save(f"{OUT}/{name}.webp", quality=84, method=6)
    print(f'{name}: x: {x0 / W:.4f}, y: {y0 / H:.4f}, w: {(x1 - x0) / W:.4f}, h: {(y1 - y0) / H:.4f}', p.size, os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB")


for u in ("ac", "hp", "ms", "gp"):
    f = f"{src}/{u}/disconnect.png"
    if os.path.exists(f): save(f"{u}-disconnect", Image.open(f), (0.28 * W, 0.15 * H, 0.77 * W, 0.85 * H), size=0.62)

for n in ("roof-off", "roof-on"):
    f = f"{src}/rt/{n}.png"
    if os.path.exists(f):
        p = Image.open(f).convert("RGB"); w, h = p.size; a = Image.new("L", (w, h), 0)
        ImageDraw.Draw(a).rectangle((20, 20, w - 21, h - 21), fill=255); p.putalpha(a.filter(ImageFilter.GaussianBlur(8)))
        p.resize((w * 3 // 4, h * 3 // 4), Image.LANCZOS).save(f"{OUT}/rt-{n}.webp", quality=84, method=6); print(n, p.size)


def pic(p): return Image.open(f"{LAB}/{p}-3520.webp").convert("RGB")


def shift(im, part, dx, dy, along="x"):
    """Moves a part by (dx, dy), filling where it was from the surface on both sides of it."""
    x0, y0, x1, y1 = part; o = im.copy(); bit = im.crop(part); px = o.load()
    if along == "x":
        for y in range(y0, y1):
            a, b = px[x0 - 3, y], px[x1 + 3, y]
            for x in range(x0, x1): t = (x - x0) / (x1 - x0); px[x, y] = tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))
    else:
        for x in range(x0, x1):
            a, b = px[x, y0 - 3], px[x, y1 + 3]
            for y in range(y0, y1): t = (y - y0) / (y1 - y0); px[x, y] = tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))
    m = Image.new("L", bit.size, 0); ImageDraw.Draw(m).rectangle((3, 3, bit.size[0] - 4, bit.size[1] - 4), fill=255)
    o.paste(bit, (x0 + dx, y0 + dy), m.filter(ImageFilter.GaussianBlur(1.5)))
    return o


# the furnace's toggle: its plate turned end for end
f = pic("power"); b = (990, 1459, 1156, 1752); g = f.copy()
g.paste(f.crop(b).transpose(Image.FLIP_TOP_BOTTOM), b[:2]); save("furnace-power", g, (b[0] - 12, b[1] - 12, b[2] + 12, b[3] + 12), 8)
b = (1664, 1384, 1846, 1784); g = shift(pic("bo/switch"), b, 0, 96); save("bo-switch", g, (b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 130))
b = (2174, 1136, 2232, 1264); g = shift(pic("wi/panel"), b, 46, 0, "x"); save("wi-panel", g, (b[0] - 20, b[1] - 20, b[2] + 64, b[3] + 20), 8)
b = (1450, 950, 1518, 1046); g = shift(pic("ch/drive"), b, 0, 70); save("ch-drive", g, (b[0] - 24, b[1] - 24, b[2] + 24, b[3] + 90), 8)
# the air handler's rotary: its dial a quarter turn back, from I to 0
f = pic("ah/disc"); cx, cy, r = 1746, 962, 172; g = f.copy(); d = f.crop((cx - r, cy - r, cx + r, cy + r)); m = Image.new("L", d.size, 0)
ImageDraw.Draw(m).ellipse((2, 2, 2 * r - 3, 2 * r - 3), fill=255); g.paste(d.rotate(90, Image.BICUBIC), (cx - r, cy - r), m.filter(ImageFilter.GaussianBlur(2)))
save("ah-disc", g, (cx - r - 20, cy - r - 20, cx + r + 20, cy + r + 20))

for n in ("lock", "lock-clip"):
    f = f"{src}/lock/{n}.png"
    if os.path.exists(f): Image.open(f).resize((400, 1040), Image.LANCZOS).save(f"{OUT}/{n}.webp", quality=86, method=6)
