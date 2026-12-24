/**
 * Where everything sits on the clamp meter's rendered face (public/marketing/hvac-lab/tools/sc680/face.webp), in percent of
 * the picture (left, top; sizes in percent of its width or height). Written from layout.json by scripts/hvac-lab-3d/tools/sc680.py.
 */
export const SC680 = {
  "mm": {
    "w": 91.5,
    "h": 305.5
  },
  "dial": {
    "at": [
      50.0,
      58.756
    ],
    "r": 24.044,
    "knob": 32.787,
    "positions": [
      "OFF",
      "Hz\n100A~\nV~",
      "Hz\n600A~\nV~",
      "V=\nA=",
      "Hz %",
      "µA=",
      "L1L2\nL1L3",
      "°F°C\nT1-T2",
      "MFD",
      "NCV",
      "·)))\nΩ",
      "W"
    ]
  },
  "lcd": {
    "at": [
      24.863,
      75.777
    ],
    "w": 50.273,
    "h": 10.802
  },
  "keys": {
    "wireless": {
      "at": [
        23.497,
        66.53
      ],
      "w": 14.754,
      "h": 2.782
    },
    "light": {
      "at": [
        61.749,
        66.53
      ],
      "w": 14.754,
      "h": 2.782
    },
    "range": {
      "at": [
        23.497,
        70.295
      ],
      "w": 14.754,
      "h": 2.782
    },
    "hold": {
      "at": [
        61.749,
        70.295
      ],
      "w": 14.754,
      "h": 2.782
    },
    "select": {
      "at": [
        42.35,
        66.53
      ],
      "w": 15.301,
      "h": 6.547
    }
  },
  "jacks": {
    "com": [
      34.699,
      94.926
    ],
    "plus": [
      65.301,
      94.926
    ]
  },
  "leds": {
    "red": [
      45.628,
      49.591
    ],
    "green": [
      54.372,
      49.591
    ],
    "r": 2.186
  }
} as const;
