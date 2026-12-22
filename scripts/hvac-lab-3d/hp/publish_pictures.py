"""
Turns the gas pack's renders into the Lab's pictures: each view at 1760 x 1600, a 3520 x 3200 copy for zooming in, a
176 x 160 thumbnail, the iced outside picture, and the Lab home's card (the outdoor unit, 640 x 524). Copies the
projection data next to the points generator.
  python scripts/hvac-lab-3d/ms/publish_pictures.py <renders dir> [<renders dir> ...]   (later dirs win)
"""
import json, os, shutil, sys
from PIL import Image
OUT = "public/marketing/hvac-lab/hp"
DATA = "shared/lib/hvac-lab/hp/data"
os.makedirs(OUT, exist_ok=True); os.makedirs(DATA, exist_ok=True)
pngs, data = {}, {}
# Start from what is already published, so a re-render of a few views keeps every other view's points.
for f in os.listdir(DATA):
    if f.endswith(".json") and f.startswith(("points-", "world-")):
        data[f] = json.load(open(os.path.join(DATA, f)))
        if f.startswith("world-"): data[f].setdefault("views", {}); data[f].setdefault("points", {})
for d in sys.argv[1:]:
    for f in os.listdir(d):
        if f.endswith(".png"): pngs[f[:-4]] = os.path.join(d, f)
        if f.endswith(".json"):
            j = json.load(open(os.path.join(d, f)))
            if f.startswith("world-"):
                base = data.setdefault(f, {"views": {}, "points": {}}); base.update({k: v for k, v in j.items() if k not in ("views", "points")})
                base["views"].update(j.get("views", {})); base["points"].update(j.get("points", {}))
            else:
                data.setdefault(f, {}).update(j)
for f, j in data.items():
    json.dump(j, open(os.path.join(DATA, f), "w"), indent=1)
for name, path in sorted(pngs.items()):
    im = Image.open(path).convert("RGB")
    im.resize((3520, 3200), Image.LANCZOS).save(f"{OUT}/{name}-3520.webp", quality=80, method=6)
    im.resize((1760, 1600), Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=82, method=6)
    if not name.endswith("-ice"): im.resize((176, 160), Image.LANCZOS).save(f"{OUT}/{name}-thumb.webp", quality=80, method=6)
    print("picture", name)
# The Lab home's card comes from the unit picture; a batch without it leaves the card as it is.
if "unit" in pngs:
    u = Image.open(pngs["unit"]).convert("RGB")
    W, H = u.size
    box = (int(0.18 * W), int(0.22 * H), int(0.86 * W), int(0.22 * H + 0.68 * W / 1.2214))
    u.crop(box).resize((640, 524), Image.LANCZOS).save("public/marketing/hvac-lab/unit-hp.webp", quality=82, method=6)
    print("card", box)
