# Manifest format

`canvas` and `atlas` are [width,height]. `anchor` is the foot/base coordinate in the local canvas. `parts` maps names to {crop, cell, dest, pivot, tint}. Crop uses [left,top,right,bottom] in actual input pixels. Cell uses [x,y,w,h] in the output atlas and must not overlap another cell. Dest uses [x,y,w,h] in the local canvas, indicating tight visible part bounds, not the entire cell. Pivot is a point in that same local coordinate system. Tint is boolean metadata for runtime selective recoloring. Draw_order lists each part exactly once, back to front. Quality controls lossy color compression; alpha is preserved. Optional alpha_threshold (default 8) cleans faint stray pixels.

The script emits the packed WebP, a .rig.json containing actual tight source rectangles and a .preview.png containing the assembled idle pose without procedural props or bases.

## Examples

The original downloadable skill included a high-resolution component sheet and `example-rogue.json` for its left half (1774 × 887 input). This repository retains the manifest but intentionally omits that large source image to avoid duplicating development art.

The repository also includes `example-existing-atlas.json`, adapted to the existing shipped duelist atlas. From the repository root, run:

```sh
python .agents/skills/illustrated-paperdoll/scripts/pack_atlas.py assets/art/rogue-duelist.webp .agents/skills/illustrated-paperdoll/references/example-existing-atlas.json /tmp/paperdoll-example/rogue.webp
```

This is a smoke test of extraction and reassembly, not a replacement for the production texture. Existing packed cells can touch crop boundaries; inspect the warnings and output. The offline script is not a game runtime dependency. For fresh source art, use measured high-resolution crops instead of the already packed cells.
