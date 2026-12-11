// Data-only collection manifest.
export default {
  "schema": 1,
  "id": "kagi-fort",
  "label": "Kagi Fort",
  "assetDirectory": "arena-skins/kagi-fort",
  "assets": {
    "floor-cedar": "floor-cedar.webp",
    "floor-earth": "floor-earth.webp",
    "floor-flagstone": "floor-flagstone.webp",
    "wall-dojo": "wall-dojo.webp",
    "wall-fort": "wall-fort.webp",
    "edge-horizontal": "edge-horizontal.webp",
    "edge-vertical": "edge-vertical.webp",
    "edge-corner": "edge-corner.webp",
    "face-wood": "face-wood.webp",
    "face-plaster": "face-plaster.webp",
    "face-jade": "face-jade.webp",
    "face-stone": "face-stone.webp",
    "cap-stone": "cap-stone.webp",
    "stone-lantern": "stone-lantern.webp",
    "wind-chime": "wind-chime.webp",
    "noren": "noren.webp",
    "red-banner": "red-banner.webp",
    "bonsai": "bonsai.webp",
    "water-basin": "water-basin.webp"
  },
  "geometry": {
    "field": [
      720,
      520
    ],
    "headroom": 112,
    "playable": [
      20,
      20,
      680,
      480
    ]
  },
  "slots": {
    "floor": {
      "label": "Floor material",
      "values": [
        "cedar",
        "earth",
        "flagstone"
      ],
      "default": "cedar"
    },
    "wall": {
      "label": "Rear wall",
      "values": [
        "dojo",
        "fort"
      ],
      "default": "dojo"
    },
    "obstacle": {
      "label": "Obstacle face",
      "values": [
        "wood",
        "plaster",
        "jade",
        "stone"
      ],
      "default": "wood"
    },
    "light": {
      "label": "Lantern",
      "values": [
        "stone-lantern",
        "none"
      ],
      "default": "stone-lantern"
    },
    "chime": {
      "label": "Hanging chime",
      "values": [
        "wind-chime",
        "none"
      ],
      "default": "wind-chime"
    },
    "cloth": {
      "label": "Cloth",
      "values": [
        "noren",
        "red-banner",
        "none"
      ],
      "default": "noren"
    },
    "plant": {
      "label": "Planter",
      "values": [
        "bonsai",
        "none"
      ],
      "default": "bonsai"
    },
    "water": {
      "label": "Water feature",
      "values": [
        "water-basin",
        "none"
      ],
      "default": "water-basin"
    }
  },
  "floor": {
    "cedar": {
      "mode": "image",
      "asset": "floor-cedar",
      "rect": [
        20,
        20,
        680,
        480
      ]
    },
    "earth": {
      "mode": "image",
      "asset": "floor-earth",
      "rect": [
        20,
        20,
        680,
        480
      ]
    },
    "flagstone": {
      "mode": "image",
      "asset": "floor-flagstone",
      "rect": [
        20,
        20,
        680,
        480
      ]
    }
  },
  "wall": {
    "dojo": {
      "mode": "image",
      "asset": "wall-dojo",
      "rect": [
        0,
        -112,
        720,
        112
      ]
    },
    "fort": {
      "mode": "image",
      "asset": "wall-fort",
      "rect": [
        0,
        -112,
        720,
        112
      ]
    }
  },
  "perimeter": {
    "mode": "parts",
    "parts": [
      {
        "mode": "tile",
        "asset": "edge-horizontal",
        "rect": [
          20,
          0,
          680,
          20
        ],
        "tileWidth": 42
      },
      {
        "mode": "tile",
        "asset": "edge-horizontal",
        "rect": [
          20,
          500,
          680,
          20
        ],
        "tileWidth": 42
      },
      {
        "mode": "tile",
        "asset": "edge-vertical",
        "rect": [
          0,
          20,
          20,
          480
        ],
        "tileWidth": 20
      },
      {
        "mode": "tile",
        "asset": "edge-vertical",
        "rect": [
          700,
          20,
          20,
          480
        ],
        "tileWidth": 20
      },
      {
        "mode": "image",
        "asset": "edge-corner",
        "rect": [
          0,
          0,
          20,
          20
        ]
      },
      {
        "mode": "image",
        "asset": "edge-corner",
        "rect": [
          0,
          500,
          20,
          20
        ]
      },
      {
        "mode": "image",
        "asset": "edge-corner",
        "rect": [
          700,
          0,
          20,
          20
        ]
      },
      {
        "mode": "image",
        "asset": "edge-corner",
        "rect": [
          700,
          500,
          20,
          20
        ]
      }
    ]
  },
  "obstacle": {
    "surface": "face-wood",
    "tileWidth": 64,
    "top": "cap-stone",
    "topCrop": [
      0.01,
      0.03,
      0.98,
      0.85
    ],
    "insets": {
      "wood": "face-wood",
      "plaster": "face-plaster",
      "jade": "face-jade",
      "stone": "face-stone"
    },
    "insetCrop": [
      0.07,
      0.22,
      0.86,
      0.56
    ],
    "trim": "face-wood",
    "color": "#65412b",
    "stroke": "#342219",
    "shade": "32,23,16"
  },
  "placements": [
    {
      "slot": "light",
      "x": 58,
      "bottom": -3,
      "height": 78
    },
    {
      "slot": "light",
      "x": 662,
      "bottom": -3,
      "height": 78
    },
    {
      "slot": "chime",
      "x": 189,
      "bottom": -17,
      "height": 83
    },
    {
      "slot": "cloth",
      "x": 360,
      "bottom": -7,
      "height": 88
    },
    {
      "slot": "plant",
      "x": 259,
      "bottom": -3,
      "height": 58
    },
    {
      "slot": "water",
      "x": 520,
      "bottom": -3,
      "height": 65
    }
  ],
  "props": {
    "stone-lantern": {
      "light": {
        "anchor": [
          0.5,
          0.43
        ],
        "color": "#ffc76e",
        "wallRadius": [
          80,
          60
        ],
        "wallAlpha": 0.48,
        "floorRadius": [
          94,
          65
        ],
        "floorAlpha": 0.23,
        "coreRadius": 10,
        "coreAlpha": 0.42
      }
    },
    "wind-chime": {
      "motion": {
        "kind": "hanging",
        "amplitude": 3.8,
        "reactivity": 1.7
      },
      "reflect": {
        "anchor": [
          0.67,
          0.43
        ],
        "color": "#cbe5ff",
        "radius": 5,
        "alpha": 0.35
      }
    },
    "noren": {
      "motion": {
        "kind": "hanging",
        "amplitude": 4.2,
        "reactivity": 3.0
      }
    },
    "red-banner": {
      "motion": {
        "kind": "hanging",
        "amplitude": 5.2,
        "reactivity": 3.4
      }
    },
    "bonsai": {
      "motion": {
        "kind": "plant",
        "amplitude": 2.4,
        "reactivity": 1.1
      }
    },
    "water-basin": {
      "reflect": {
        "anchor": [
          0.45,
          0.46
        ],
        "color": "#9bdbed",
        "radius": 7,
        "alpha": 0.35
      }
    }
  },
  "ambient": {
    "color": "#f2cf94",
    "count": 7,
    "highCount": 12,
    "alpha": 0.19,
    "bounds": [
      20,
      -102,
      680,
      105
    ]
  }
};
