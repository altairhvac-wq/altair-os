"""
The chiller plant's views: where each camera stands, what it looks at, its lens, what to hide, its fill light and
exposure. Shared by build_ch.py (which places the lab's parts to suit them) and shoot_ch.py.
"""
VIEWS = {
    "plant": dict(cam=(3.6, -6.2, 2.7), at=(-1.2, 0.2, 1.3), lens=22, hide=[], fill=None, exposure=0.0),
    "panel": dict(cam=(0.94, -2.45, 1.55), at=(0.94, -1.6, 1.5), lens=34, hide=[], fill=(0.94, -2.2, 2.1), energy=8, exposure=0.15),
    "drive": dict(cam=(1.76, -3.0, 1.42), at=(1.75, -1.15, 1.37), lens=23, hide=["chA_door_r"], fill=(1.6, -2.2, 1.9), energy=20, exposure=0.0),
    "terminals": dict(cam=(1.71, -1.85, 0.7), at=(1.71, -1.17, 0.5), lens=32, hide=["chA_door_r"], fill=(1.7, -1.8, 0.95), energy=8, exposure=0.0),
    "chwPump": dict(cam=(-6.7, -6.15, 1.75), at=(-7.95, -4.75, 1.45), lens=26, hide=["pump_chw0__CP_motor_conduit_lid"], fill=(-7.0, -5.8, 1.9), energy=30, exposure=0.0),
    "cwPump": dict(cam=(-6.7, 0.35, 1.75), at=(-7.95, 1.75, 1.45), lens=26, hide=["pump_cw0__CP_motor_conduit_lid"], fill=(-7.0, 0.7, 1.9), energy=30, exposure=0.0),
    "oil": dict(cam=(-0.85, -1.72, 2.28), at=(-0.88, -0.62, 2.22), lens=30, hide=[], fill=(-0.9, -1.6, 2.6), energy=15, exposure=0.0),
    "comp": dict(cam=(-0.45, -3.4, 2.3), at=(-0.45, -0.5, 1.95), lens=26, hide=[], fill=(-0.5, -2.8, 2.9), energy=30, exposure=0.0),
    "evap": dict(cam=(-3.7, -2.3, 1.7), at=(-2.4, -0.2, 1.25), lens=26, hide=[], fill=(-3.4, -2.0, 2.2), energy=30, exposure=0.0),
    # the roof: its own scene (build_tower.py)
    "tower": dict(cam=(-9.6, -7.4, 3.5), at=(-0.85, -0.3, 2.25), lens=50, hide=[], fill=None, exposure=-0.4, scene="tower"),
    "mcc": dict(cam=(4.61, -4.86, 1.3), at=(4.61, -6.55, 1.2), lens=50, hide=["starter_0", "starter_door_0_1", "starter_handle_0_1", "starter_lbl_0", "starter_screen_0", "starter_vent_0_0", "starter_vent_0_1", "starter_warn_0"], fill=(4.2, -5.1, 2.1), energy=16, exposure=-0.12),
}
