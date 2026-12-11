// Data-only presentation manifest. No renderer or simulation code.
export default {
  "schema": 1,
  "id": "glassmire",
  "label": "Glassmire Conservatory",
  "assetDirectory": "glassmire",
  "assets": {
    "floor-limestone": "floor-limestone.webp",
    "floor-moonstone": "floor-moonstone.webp",
    "floor-warmstone": "floor-warmstone.webp",
    "wall-glasshouse": "wall-glasshouse.webp",
    "wall-moonvine": "wall-moonvine.webp",
    "perimeter": "perimeter.webp",
    "jade-banner": "jade-banner.webp",
    "ivy-sconce": "ivy-sconce.webp",
    "globe-lantern": "globe-lantern.webp",
    "hanging-wisteria": "hanging-wisteria.webp",
    "white-lily-urn": "white-lily-urn.webp",
    "violet-planter": "violet-planter.webp",
    "lily-planter": "lily-planter.webp",
    "orchid-cloche": "orchid-cloche.webp",
    "greenhouse-cloche": "greenhouse-cloche.webp",
    "sandstone": "sandstone.webp",
    "obstacle-jade-square": "obstacle-jade-square.webp",
    "face-pillar-block": "face-pillar-block.webp",
    "face-pillar-stone": "face-pillar-stone.webp",
    "face-pillar-lotus": "face-pillar-lotus.webp"
  },
  "slots": {
    "floor": {
      "label": "Floor material",
      "values": [
        "limestone",
        "moonstone",
        "warmstone"
      ],
      "default": "limestone"
    },
    "wall": {
      "label": "Rear wall",
      "values": [
        "glasshouse",
        "moonvine"
      ],
      "default": "glasshouse"
    },
    "light": {
      "label": "Lanterns",
      "values": [
        "ivy-sconce",
        "globe-lantern",
        "none"
      ],
      "default": "ivy-sconce"
    },
    "cloth": {
      "label": "Hanging accent",
      "values": [
        "jade-banner",
        "hanging-wisteria",
        "none"
      ],
      "default": "jade-banner"
    },
    "plant": {
      "label": "Planter",
      "values": [
        "white-lily-urn",
        "violet-planter",
        "lily-planter",
        "none"
      ],
      "default": "white-lily-urn"
    },
    "specimen": {
      "label": "Glass specimen",
      "values": [
        "orchid-cloche",
        "greenhouse-cloche",
        "none"
      ],
      "default": "orchid-cloche"
    },
    "obstacle": {
      "label": "Obstacle masonry",
      "values": [
        "stone",
        "lotus"
      ],
      "default": "stone"
    }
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
  "floor": {
    "limestone": {
      "mode": "image",
      "asset": "floor-limestone",
      "rect": [
        20,
        20,
        680,
        480
      ]
    },
    "moonstone": {
      "mode": "image",
      "asset": "floor-moonstone",
      "rect": [
        20,
        20,
        680,
        480
      ]
    },
    "warmstone": {
      "mode": "image",
      "asset": "floor-warmstone",
      "rect": [
        20,
        20,
        680,
        480
      ]
    }
  },
  "wall": {
    "glasshouse": {
      "mode": "image",
      "asset": "wall-glasshouse",
      "rect": [
        0,
        -112,
        720,
        112
      ]
    },
    "moonvine": {
      "mode": "image",
      "asset": "wall-moonvine",
      "rect": [
        0,
        -112,
        720,
        112
      ]
    }
  },
  "perimeter": {
    "mode": "image",
    "asset": "perimeter",
    "rect": [
      0,
      0,
      720,
      520
    ],
    "legacyComposed": true
  },
  "obstacle": {
    "surface": "sandstone",
    "tileWidth": 64,
    "top": "obstacle-jade-square",
    "topCrop": [
      0,
      0,
      1,
      0.82
    ],
    "insets": {
      "stone": "face-pillar-stone",
      "lotus": "face-pillar-lotus"
    },
    "insetCrop": [
      0.18,
      0.22,
      0.64,
      0.6
    ],
    "trim": "face-pillar-block",
    "color": "#655437",
    "stroke": "#615136",
    "shade": "34,28,15"
  },
  "placements": [
    {
      "slot": "light",
      "x": 110,
      "bottom": -25,
      "height": 83
    },
    {
      "slot": "light",
      "x": 610,
      "bottom": -25,
      "height": 83
    },
    {
      "slot": "plant",
      "x": 235,
      "bottom": -6,
      "height": 61
    },
    {
      "slot": "specimen",
      "x": 485,
      "bottom": -6,
      "height": 68
    },
    {
      "slot": "cloth",
      "x": 360,
      "bottom": -12,
      "height": 87
    }
  ],
  "props": {
    "ivy-sconce": {
      "motion": {
        "kind": "hanging",
        "amplitude": 1.4,
        "reactivity": 0
      },
      "light": {
        "anchor": [
          0.43,
          0.57
        ],
        "color": "#ffc66c",
        "wallRadius": [
          95,
          72
        ],
        "wallAlpha": 0.63,
        "floorRadius": [
          112,
          79
        ],
        "floorAlpha": 0.3,
        "coreRadius": 13,
        "coreAlpha": 0.58
      }
    },
    "globe-lantern": {
      "motion": {
        "kind": "hanging",
        "amplitude": 1.4,
        "reactivity": 0
      },
      "light": {
        "anchor": [
          0.53,
          0.55
        ],
        "color": "#ffc66c",
        "wallRadius": [
          95,
          72
        ],
        "wallAlpha": 0.63,
        "floorRadius": [
          112,
          79
        ],
        "floorAlpha": 0.3,
        "coreRadius": 13,
        "coreAlpha": 0.58
      }
    },
    "jade-banner": {
      "motion": {
        "kind": "hanging",
        "amplitude": 5.4,
        "reactivity": 5
      }
    },
    "hanging-wisteria": {
      "motion": {
        "kind": "hanging",
        "amplitude": 6.5,
        "reactivity": 5
      }
    },
    "white-lily-urn": {
      "motion": {
        "kind": "plant",
        "amplitude": 3.1,
        "reactivity": 1.1
      }
    },
    "violet-planter": {
      "motion": {
        "kind": "plant",
        "amplitude": 3.1,
        "reactivity": 1.1
      }
    },
    "lily-planter": {
      "motion": {
        "kind": "plant",
        "amplitude": 3.1,
        "reactivity": 1.1
      }
    },
    "orchid-cloche": {
      "reflect": {
        "anchor": [
          0.43,
          0.39
        ],
        "radius": 8,
        "color": "#c2f2ff",
        "alpha": 0.48
      }
    },
    "greenhouse-cloche": {
      "reflect": {
        "anchor": [
          0.43,
          0.39
        ],
        "radius": 8,
        "color": "#c2f2ff",
        "alpha": 0.48
      }
    }
  },
  "ambient": {
    "color": "#e5e9ab",
    "count": 9,
    "highCount": 14,
    "alpha": 0.26,
    "bounds": [
      20,
      -102,
      680,
      110
    ]
  }
};
