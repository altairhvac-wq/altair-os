"""
Turns the chiller plant's renders into the Lab's pictures: each view at 1760 x 1600, a 3520 x 3200 copy for zooming in, a
176 x 160 thumbnail, and the Lab home's card (the plant room, 640 x 524). Copies the projection data next to the points generator.
  python -I scripts/hvac-lab-3d/ch/publish_pictures.py <renders dir> [<renders dir> ...]   (later dirs win)
"""
import json, os, shutil, sys
from PIL import Image
OUT = "public/marketing/hvac-lab/ch/v2"   # a new folder when pictures change: browsers keep these a day
DATA = "shared/lib/hvac-lab/ch/data"
os.makedirs(OUT, exist_ok=True); os.makedirs(DATA, exist_ok=True)
# Several render folders may be given; later ones win (a re-render of a few views over a full run).
pngs, data = {}, {}
# Start from what is already published, so a re-render of a few views keeps every other view's points.
if os.path.exists(os.path.join(DATA, "points-ch.json")):
    data["points"] = json.load(open(os.path.join(DATA, "points-ch.json")))
    data["world"] = json.load(open(os.path.join(DATA, "world-ch.json")))
for src in sys.argv[1:]:
    for f in os.listdir(src):
        if f.endswith(".png"): pngs[f[:-4]] = os.path.join(src, f)
    pts = json.load(open(os.path.join(src, "points-ch.json")))
    wld = json.load(open(os.path.join(src, "world-ch.json")))
    data.setdefault("points", {}).update(pts)
    base = data.setdefault("world", {"views": {}, "points": {}})
    base.update({k: v for k, v in wld.items() if k not in ("views", "points")})
    base["views"].update(wld["views"]); base["points"].update(wld["points"])
json.dump(data["points"], open(os.path.join(DATA, "points-ch.json"), "w"), indent=1)
json.dump(data["world"], open(os.path.join(DATA, "world-ch.json"), "w"), indent=1)
for name, path in sorted(pngs.items()):
    im = Image.open(path).convert("RGB")
    im.resize((3520, 3200), Image.LANCZOS).save(f"{OUT}/{name}-3520.webp", quality=80, method=6)
    im.resize((1760, 1600), Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=82, method=6)
    if "-" not in name: im.resize((176, 160), Image.LANCZOS).save(f"{OUT}/{name}-thumb.webp", quality=80, method=6)
    print("picture", name)
# The Lab home's card comes from the plant picture; a batch without it leaves the card as it is.
if "plant" in pngs:
    u = Image.open(pngs["plant"]).convert("RGB")
    W, H = u.size
    box = (int(0.06 * W), int(0.12 * H), int(0.06 * W) + int(0.88 * W), int(0.12 * H) + int(0.88 * W / 1.2214))
    u.crop(box).resize((640, 524), Image.LANCZOS).save("public/marketing/hvac-lab/unit-ch.webp", quality=82, method=6)
    print("card", box)
