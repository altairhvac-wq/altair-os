"""
Turns the air handler's renders into the Lab's pictures: each view at 1760 x 1600, a 3520 x 3200 copy for zooming in, a
176 x 160 thumbnail, and the Lab home's card (the unit, 640 x 524). Copies the projection data next to the points generator.
  python -I scripts/hvac-lab-3d/ah/publish_pictures.py <renders dir> [<renders dir> ...]   (later dirs win)
"""
import json, os, shutil, sys
from PIL import Image
OUT = "public/marketing/hvac-lab/ah"
DATA = "shared/lib/hvac-lab/ah/data"
os.makedirs(OUT, exist_ok=True); os.makedirs(DATA, exist_ok=True)
# Several render folders may be given; later ones win (a re-render of a few views over a full run).
pngs, data = {}, {}
# Start from what is already published, so a re-render of a few views keeps every other view's points.
if os.path.exists(os.path.join(DATA, "points-ah.json")):
    data["points"] = json.load(open(os.path.join(DATA, "points-ah.json")))
    data["world"] = json.load(open(os.path.join(DATA, "world-ah.json")))
for src in sys.argv[1:]:
    for f in os.listdir(src):
        if f.endswith(".png"): pngs[f[:-4]] = os.path.join(src, f)
    pts = json.load(open(os.path.join(src, "points-ah.json")))
    wld = json.load(open(os.path.join(src, "world-ah.json")))
    data.setdefault("points", {}).update(pts)
    base = data.setdefault("world", {"views": {}, "points": {}})
    base.update({k: v for k, v in wld.items() if k not in ("views", "points")})
    base["views"].update(wld["views"]); base["points"].update(wld["points"])
json.dump(data["points"], open(os.path.join(DATA, "points-ah.json"), "w"), indent=1)
json.dump(data["world"], open(os.path.join(DATA, "world-ah.json"), "w"), indent=1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from points_spec import PICTURE_REV  # noqa: E402
for name, path in sorted(pngs.items()):
    im = Image.open(path).convert("RGB")
    # under the revision's name (what points.ts points to), and the plain name for anything older that still uses it
    for nm in (f"{name}-{PICTURE_REV}", name):
        im.resize((3520, 3200), Image.LANCZOS).save(f"{OUT}/{nm}-3520.webp", quality=80, method=6)
        im.resize((1760, 1600), Image.LANCZOS).save(f"{OUT}/{nm}.webp", quality=82, method=6)
    if "-" not in name: im.resize((176, 160), Image.LANCZOS).save(f"{OUT}/{name}-thumb.webp", quality=80, method=6)
    print("picture", name)
# Every view under this revision's name: the ones not re-rendered this time are copied from what is published.
for f in sorted(os.listdir(OUT)):
    for suffix in (".webp", "-3520.webp"):
        if f.endswith(suffix) and "-r" not in f and "thumb" not in f:
            base = f[: -len(suffix)]
            if base.endswith("-3520"):
                continue
            target = f"{OUT}/{base}-{PICTURE_REV}{suffix}"
            if not os.path.exists(target):
                shutil.copyfile(f"{OUT}/{f}", target)
# The Lab home's card comes from the unit picture; a batch without it leaves the card as it is.
if "unit" in pngs:
    u = Image.open(pngs["unit"]).convert("RGB")
    W, H = u.size
    box = (int(0.06 * W), int(0.12 * H), int(0.06 * W) + int(0.88 * W), int(0.12 * H) + int(0.88 * W / 1.2214))
    u.crop(box).resize((640, 524), Image.LANCZOS).save("public/marketing/hvac-lab/unit-ah.webp", quality=82, method=6)
    print("card", box)
