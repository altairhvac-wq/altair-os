"""
The air handler's views: where each camera stands, what it looks at, its lens, what to hide, its fill light and
exposure. Shared by build_ah.py (which places the lab's parts to suit them) and shoot_ah.py. The unit runs along y
with its service side facing -x; every close view looks +x at it.
"""
VIEWS = {
    "unit": dict(cam=(-2.2, -3.3, 2.3), at=(2.0, -1.0, 1.0), lens=17, hide=[], fill=None, exposure=0.0),
    "intake": dict(cam=(0.15, -3.45, 2.45), at=(1.65, -3.45, 2.3), lens=22, hide=[], fill=(0.4, -3.4, 2.9), energy=20, exposure=0.0),
    "panel": dict(cam=(0.66, -4.04, 0.68), at=(1.3, -4.04, 0.66), lens=30, hide=[], fill=(0.7, -3.9, 1.1), energy=8, exposure=0.0),
    "mixing": dict(cam=(0.05, -2.65, 1.2), at=(1.38, -2.65, 1.0), lens=20, hide=[], fill=(0.3, -2.6, 1.8), energy=25, exposure=0.0),
    "coils": dict(cam=(-0.25, -1.75, 1.4), at=(1.38, -1.1, 1.05), lens=18, hide=[], fill=(0.0, -1.1, 1.9), energy=30, exposure=0.0),
    "fan": dict(cam=(0.2, 0.25, 1.05), at=(1.6, 0.3, 0.9), lens=20, hide=[], fill=(0.4, 0.2, 1.6), energy=30, exposure=0.0),
    "disc": dict(cam=(0.52, 1.585, 1.37), at=(1.2, 1.6, 1.345), lens=70, hide=[], fill=(0.5, 1.5, 1.6), energy=12, exposure=0.0),
    "drive": dict(cam=(0.7, 0.975, 0.93), at=(1.155, 0.972, 0.85), lens=26, hide=[], fill=(0.45, 1.0, 1.5), energy=12, exposure=0.0),
    "duct": dict(cam=(0.45, 0.68, 2.3), at=(1.77, 0.68, 2.28), lens=24, hide=[], fill=(0.6, 0.6, 2.9), energy=20, exposure=0.0),
}
