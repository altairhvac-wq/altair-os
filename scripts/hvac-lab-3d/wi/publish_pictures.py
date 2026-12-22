"""
Turns the walk-in's renders into the Lab's pictures: each view at 1760 x 1600, a 3520 x 3200 copy for zooming in, a
176 x 160 thumbnail, the evaporator's iced and frozen-drain pictures, and the Lab home's card (the box with its unit,
640 x 524). Copies the projection data next to the points generator.
  python -I scripts/hvac-lab-3d/wi/publish_pictures.py <renders dir>
"""
import json, os, shutil, sys
from PIL import Image
OUT = "public/marketing/hvac-lab/wi"
DATA = "shared/lib/hvac-lab/wi/data"
os.makedirs(OUT, exist_ok=True); os.makedirs(DATA, exist_ok=True)
src = sys.argv[1]
for f in ("points-wi.json", "world-wi.json"):
    shutil.copy(os.path.join(src, f), os.path.join(DATA, f))
pngs = {f[:-4]: os.path.join(src, f) for f in os.listdir(src) if f.endswith(".png")}
for name, path in sorted(pngs.items()):
    im = Image.open(path).convert("RGB")
    im.resize((3520, 3200), Image.LANCZOS).save(f"{OUT}/{name}-3520.webp", quality=80, method=6)
    im.resize((1760, 1600), Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=82, method=6)
    if "-" not in name: im.resize((176, 160), Image.LANCZOS).save(f"{OUT}/{name}-thumb.webp", quality=80, method=6)
    print("picture", name)
u = Image.open(pngs["box"]).convert("RGB")
W, H = u.size
box = (int(0.08 * W), int(0.02 * H), int(0.08 * W) + int(0.84 * W), int(0.02 * H) + int(0.84 * W / 1.2214))
u.crop(box).resize((640, 524), Image.LANCZOS).save("public/marketing/hvac-lab/unit-wi.webp", quality=82, method=6)
print("card", box)
