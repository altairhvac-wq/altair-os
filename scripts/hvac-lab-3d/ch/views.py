"""
The chiller plant's views: where each camera stands, what it looks at, its lens, what to hide, its fill light and
exposure. Shared by build_ch.py (which places the lab's parts to suit them) and shoot_ch.py.
"""
VIEWS = {
    "plant": dict(cam=(3.6, -6.2, 2.7), at=(-1.2, 0.2, 1.3), lens=22, hide=[], fill=None, exposure=0.0),
    "panel": dict(cam=(0.94, -2.45, 1.55), at=(0.94, -1.6, 1.5), lens=34, hide=[], fill=(0.94, -2.2, 2.1), energy=8, exposure=0.0),
    "drive": dict(cam=(1.78, -2.75, 1.25), at=(1.77, -1.15, 1.2), lens=26, hide=["chA_door_r"], fill=(1.6, -2.2, 1.9), energy=20, exposure=0.0),
    "terminals": dict(cam=(1.71, -1.62, 0.66), at=(1.71, -1.17, 0.5), lens=30, hide=["chA_door_r"], fill=(1.7, -1.7, 0.9), energy=6, exposure=0.0),
    "chwPump": dict(cam=(-6.9, -6.0, 1.35), at=(-7.7, -4.75, 0.9), lens=30, hide=[], fill=(-7.0, -5.8, 1.8), energy=30, exposure=0.0),
    "cwPump": dict(cam=(-6.9, 0.45, 1.35), at=(-7.7, 1.7, 0.9), lens=30, hide=[], fill=(-7.0, 0.6, 1.8), energy=30, exposure=0.0),
    "oil": dict(cam=(-0.75, -2.15, 2.55), at=(-0.9, -0.7, 2.15), lens=30, hide=[], fill=(-0.8, -1.9, 2.9), energy=20, exposure=0.0),
    "evap": dict(cam=(-3.7, -2.3, 1.7), at=(-2.1, -0.4, 1.25), lens=26, hide=[], fill=(-3.4, -2.0, 2.2), energy=30, exposure=0.0),
    "switchgear": dict(cam=(5.0, -4.6, 1.5), at=(5.0, -6.3, 1.25), lens=26, hide=[], fill=(5.0, -5.0, 2.2), energy=30, exposure=0.0),
}
