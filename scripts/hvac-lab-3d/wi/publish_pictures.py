"""
Turns the walk-in's renders into the Lab's pictures: each view at 1760 x 1600, a 3520 x 3200 copy for zooming in, a
176 x 160 thumbnail, the evaporator's iced and frozen-drain pictures, and the Lab home's card (the box with its unit,
640 x 524). Copies the projection data next to the points generator.
  python -I scripts/hvac-lab-3d/wi/publish_pictures.py <renders dir> [<renders dir> ...]   (later dirs win)
"""
import json, os, shutil, sys
from PIL import Image
OUT = "public/marketing/hvac-lab/wi"
DATA = "shared/lib/hvac-lab/wi/data"
os.makedirs(OUT, exist_ok=True); os.makedirs(DATA, exist_ok=True)
# Several render folders may be given; later ones win (a re-render of a few views over a full run).
pngs, data = {}, {}
for src in sys.argv[1:]:
    for f in os.listdir(src):
        if f.endswith(".png"): pngs[f[:-4]] = os.path.join(src, f)
    pts = json.load(open(os.path.join(src, "points-wi.json")))
    wld = json.load(open(os.path.join(src, "world-wi.json")))
    data.setdefault("points", {}).update(pts)
    base = data.setdefault("world", {"views": {}, "points": {}})
    base.update({k: v for k, v in wld.items() if k not in ("views", "points")})
    base["views"].update(wld["views"]); base["points"].update(wld["points"])
json.dump(data["points"], open(os.path.join(DATA, "points-wi.json"), "w"), indent=1)
json.dump(data["world"], open(os.path.join(DATA, "world-wi.json"), "w"), indent=1)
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
