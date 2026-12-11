// Data-only arena presentation manifest, Stage C staging candidate.
export default {
  "schema": 1,
  "id": "infernal-foundry",
  "label": "Infernal Foundry",
  "assetDirectory": "arena-skins/infernal-foundry",
  "assets": {
    "floor-castiron": "floor-castiron.webp",
    "floor-basalt": "floor-basalt.webp",
    "floor-steel": "floor-steel.webp",
    "floor-firebrick": "floor-firebrick.webp",
    "wall-furnace-bay": "wall-furnace-bay.webp",
    "bay-gear": "bay-gear.webp",
    "wall-blank-wide": "wall-blank-wide.webp",
    "pillar-gear-wide": "pillar-gear-wide.webp",
    "edge-horizontal": "edge-horizontal.webp",
    "edge-vertical": "edge-vertical.webp",
    "edge-corner": "edge-corner.webp",
    "face-iron": "face-iron.webp",
    "face-steel": "face-steel.webp",
    "face-stone": "face-stone.webp",
    "face-brick": "face-brick.webp",
    "cap-iron": "cap-iron.webp",
    "cap-stone": "cap-stone.webp",
    "brazier": "brazier.webp",
    "lantern": "lantern.webp",
    "chain-drape": "chain-drape.webp",
    "chain-hook": "chain-hook.webp",
    "banner-flame": "banner-flame.webp",
    "banner-gear": "banner-gear.webp",
    "pouring-ladle": "pouring-ladle.webp",
    "crucible": "crucible.webp",
    "bellows": "bellows.webp",
    "gear": "gear.webp",
    "valve": "valve.webp",
    "pipes": "pipes.webp",
    "bell": "bell.webp",
    "furnace-grate": "furnace-grate.webp",
    "ore-cart": "ore-cart.webp",
    "anvil": "anvil.webp",
    "molten-ore": "molten-ore.webp"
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
        "castiron",
        "basalt",
        "steel",
        "firebrick"
      ],
      "default": "castiron"
    },
    "wall": {
      "label": "Rear wall",
      "values": [
        "furnace",
        "gear"
      ],
      "default": "furnace"
    },
    "obstacle": {
      "label": "Obstacle face",
      "values": [
        "iron",
        "steel",
        "stone",
        "brick"
      ],
      "default": "iron"
    },
    "light": {
      "label": "Light fixtures",
      "values": [
        "brazier",
        "lantern",
        "none"
      ],
      "default": "brazier"
    },
    "hanging": {
      "label": "Hanging accents",
      "values": [
        "chain-drape",
        "chain-hook",
        "bell",
        "none"
      ],
      "default": "chain-hook"
    },
    "banner": {
      "label": "Banner",
      "values": [
        "banner-flame",
        "banner-gear",
        "none"
      ],
      "default": "banner-flame"
    },
    "workpiece": {
      "label": "Molten workpiece",
      "values": [
        "crucible",
        "pouring-ladle",
        "molten-ore",
        "none"
      ],
      "default": "crucible"
    },
    "machine": {
      "label": "Mechanical ornament",
      "values": [
        "bellows",
        "gear",
        "valve",
        "pipes",
        "anvil",
        "ore-cart",
        "furnace-grate",
        "none"
      ],
      "default": "bellows"
    }
  },
  "floor": {
    "castiron": {
      "mode": "tile",
      "asset": "floor-castiron",
      "rect": [
        20,
        20,
        680,
        480
      ],
      "tileWidth": 240
    },
    "basalt": {
      "mode": "tile",
      "asset": "floor-basalt",
      "rect": [
        20,
        20,
        680,
        480
      ],
      "tileWidth": 240
    },
    "steel": {
      "mode": "tile",
      "asset": "floor-steel",
      "rect": [
        20,
        20,
        680,
        480
      ],
      "tileWidth": 240
    },
    "firebrick": {
      "mode": "tile",
      "asset": "floor-firebrick",
      "rect": [
        20,
        20,
        680,
        480
      ],
      "tileWidth": 240
    }
  },
  "wall": {
    "furnace": {
      "mode": "parts",
      "parts": [
        {
          "mode": "image",
          "asset": "wall-furnace-bay",
          "rect": [
            0,
            -112,
            144,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "wall-furnace-bay",
          "rect": [
            144,
            -112,
            144,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "wall-furnace-bay",
          "rect": [
            288,
            -112,
            144,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "wall-furnace-bay",
          "rect": [
            432,
            -112,
            144,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "wall-furnace-bay",
          "rect": [
            576,
            -112,
            144,
            112
          ]
        }
      ]
    },
    "gear": {
      "mode": "parts",
      "parts": [
        {
          "mode": "image",
          "asset": "wall-blank-wide",
          "rect": [
            0,
            -112,
            288,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "bay-gear",
          "rect": [
            288,
            -112,
            144,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "wall-blank-wide",
          "rect": [
            432,
            -112,
            288,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "pillar-gear-wide",
          "rect": [
            0,
            -112,
            43,
            112
          ]
        },
        {
          "mode": "image",
          "asset": "pillar-gear-wide",
          "rect": [
            677,
            -112,
            43,
            112
          ]
        }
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
        "tileWidth": 40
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
        "tileWidth": 40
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
    "surface": "face-iron",
    "tileWidth": 64,
    "top": "cap-iron",
    "topCrop": [
      0,
      0,
      1,
      1
    ],
    "insets": {
      "iron": "face-iron",
      "steel": "face-steel",
      "stone": "face-stone",
      "brick": "face-brick"
    },
    "insetCrop": [
      0.04,
      0.14,
      0.92,
      0.72
    ],
    "trim": "face-iron",
    "color": "#4f3830",
    "stroke": "#251b17",
    "shade": "30,20,15"
  },
  "placements": [
    {
      "slot": "light",
      "x": 79,
      "bottom": -9,
      "height": 94
    },
    {
      "slot": "light",
      "x": 641,
      "bottom": -9,
      "height": 94
    },
    {
      "slot": "hanging",
      "x": 194,
      "bottom": -18,
      "height": 90
    },
    {
      "slot": "banner",
      "x": 399,
      "bottom": -4,
      "height": 101
    },
    {
      "slot": "workpiece",
      "x": 520,
      "bottom": -3,
      "height": 79
    },
    {
      "slot": "machine",
      "x": 288,
      "bottom": -3,
      "height": 54
    }
  ],
  "props": {
    "brazier": {
      "motion": {
        "kind": "hanging",
        "amplitude": 3.3,
        "reactivity": 1.4
      },
      "light": {
        "anchor": [
          0.51,
          0.68
        ],
        "color": "#ff9a42",
        "wallRadius": [
          85,
          62
        ],
        "floorRadius": [
          100,
          72
        ],
        "wallAlpha": 0.62,
        "floorAlpha": 0.29,
        "coreRadius": 13,
        "coreAlpha": 0.56
      }
    },
    "lantern": {
      "motion": {
        "kind": "hanging",
        "amplitude": 1.2,
        "reactivity": 0.5
      },
      "light": {
        "anchor": [
          0.27,
          0.68
        ],
        "color": "#ffbc62",
        "wallRadius": [
          85,
          62
        ],
        "floorRadius": [
          100,
          72
        ],
        "wallAlpha": 0.62,
        "floorAlpha": 0.29,
        "coreRadius": 13,
        "coreAlpha": 0.56
      }
    },
    "chain-drape": {
      "motion": {
        "kind": "hanging",
        "amplitude": 2.3,
        "reactivity": 1.3
      }
    },
    "chain-hook": {
      "motion": {
        "kind": "hanging",
        "amplitude": 5.5,
        "reactivity": 2.2
      }
    },
    "banner-flame": {
      "motion": {
        "kind": "hanging",
        "amplitude": 5.8,
        "reactivity": 3.8
      }
    },
    "banner-gear": {
      "motion": {
        "kind": "hanging",
        "amplitude": 5.1,
        "reactivity": 3.2
      }
    },
    "pouring-ladle": {
      "motion": {
        "kind": "hanging",
        "amplitude": 2,
        "reactivity": 0.5
      },
      "light": {
        "anchor": [
          0.61,
          0.57
        ],
        "color": "#ff9a42",
        "wallRadius": [
          65,
          52
        ],
        "floorRadius": [
          78,
          58
        ],
        "wallAlpha": 0.48,
        "floorAlpha": 0.22,
        "coreRadius": 11,
        "coreAlpha": 0.56
      },
      "reflect": {
        "anchor": [
          0.67,
          0.7
        ],
        "color": "#ffc568",
        "radius": 9,
        "alpha": 0.5
      }
    },
    "crucible": {
      "light": {
        "anchor": [
          0.5,
          0.37
        ],
        "color": "#ff9a42",
        "wallRadius": [
          75,
          52
        ],
        "floorRadius": [
          90,
          60
        ],
        "wallAlpha": 0.53,
        "floorAlpha": 0.25,
        "coreRadius": 12,
        "coreAlpha": 0.56
      },
      "reflect": {
        "anchor": [
          0.5,
          0.36
        ],
        "color": "#ffc568",
        "radius": 9,
        "alpha": 0.5
      }
    },
    "bellows": {},
    "gear": {
      "reflect": {
        "anchor": [
          0.5,
          0.5
        ],
        "color": "#d98e48",
        "radius": 5,
        "alpha": 0.25
      }
    },
    "valve": {},
    "pipes": {},
    "bell": {
      "motion": {
        "kind": "hanging",
        "amplitude": 3.7,
        "reactivity": 1.4
      }
    },
    "furnace-grate": {
      "light": {
        "anchor": [
          0.5,
          0.72
        ],
        "color": "#ff9a42",
        "wallRadius": [
          70,
          52
        ],
        "floorRadius": [
          82,
          62
        ],
        "wallAlpha": 0.52,
        "floorAlpha": 0.24,
        "coreRadius": 12,
        "coreAlpha": 0.56
      }
    },
    "ore-cart": {
      "reflect": {
        "anchor": [
          0.54,
          0.19
        ],
        "color": "#ffc568",
        "radius": 9,
        "alpha": 0.5
      }
    },
    "anvil": {},
    "molten-ore": {
      "reflect": {
        "anchor": [
          0.53,
          0.52
        ],
        "color": "#ffc568",
        "radius": 9,
        "alpha": 0.5
      },
      "light": {
        "anchor": [
          0.53,
          0.52
        ],
        "color": "#ff9a42",
        "wallRadius": [
          44,
          40
        ],
        "floorRadius": [
          55,
          40
        ],
        "wallAlpha": 0.25,
        "floorAlpha": 0.13,
        "coreRadius": 8,
        "coreAlpha": 0.35
      }
    }
  },
  "ambient": {
    "color": "#ff9145",
    "count": 13,
    "highCount": 21,
    "alpha": 0.36,
    "bounds": [
      20,
      -102,
      680,
      110
    ]
  }
};
