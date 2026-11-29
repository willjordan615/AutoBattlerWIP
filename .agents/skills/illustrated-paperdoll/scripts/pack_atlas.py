#!/usr/bin/env python3
"""Pack explicitly cropped RGBA components into a WebP and inspectable idle rig."""
import argparse
import json
from pathlib import Path
from PIL import Image


def pack(source_path, manifest_path, output_path):
    config = json.loads(Path(manifest_path).read_text())
    source = Image.open(source_path).convert('RGBA')
    if source.getchannel('A').getextrema()[0] == 255:
        raise ValueError('Source has no transparent pixels. Clean background first.')
    atlas = Image.new('RGBA', tuple(config['atlas']))
    preview = Image.new('RGBA', tuple(config['canvas']))
    order = config['draw_order']
    parts = config['parts']
    if len(order) != len(parts) or set(order) != set(parts):
        raise ValueError('draw_order must contain every part exactly once')
    rig = {'atlas': config['atlas'], 'canvas': config['canvas'], 'anchor': config['anchor'], 'draw_order': order, 'parts': {}}
    occupied = []
    threshold = int(config.get('alpha_threshold', 8))
    if not 0 <= threshold < 255:
        raise ValueError('alpha_threshold must be 0..254')
    for name, part in parts.items():
        l, t, r, b = part['crop']
        if not (0 <= l < r <= source.width and 0 <= t < b <= source.height):
            raise ValueError(f'{name}: crop out of bounds')
        for ol, ot, or_, ob in occupied:
            if max(l, ol) < min(r, or_) and max(t, ot) < min(b, ob):
                raise ValueError(f'{name}: overlapping source crops')
        occupied.append((l,t,r,b))
        x, y, w, h = part['cell']
        if not (0 <= x < x+w <= atlas.width and 0 <= y < y+h <= atlas.height and min(w,h) > 2):
            raise ValueError(f'{name}: invalid cell')
        for other in rig['parts'].values():
            ox, oy, ow, oh = other['cell']
            if max(x, ox) < min(x+w, ox+ow) and max(y, oy) < min(y+h, oy+oh):
                raise ValueError(f'{name}: overlapping atlas cells')
        crop = source.crop((l,t,r,b))
        alpha = crop.getchannel('A').point(lambda a: 0 if a <= threshold else a)
        crop.putalpha(alpha)
        bbox = alpha.getbbox()
        if bbox is None:
            raise ValueError(f'{name}: empty crop')
        if bbox[0] == 0 or bbox[1] == 0 or bbox[2] == crop.width or bbox[3] == crop.height:
            print(f'WARNING {name}: visible pixels touch crop boundary; inspect for clipping')
        crop = crop.crop(bbox)
        crop.thumbnail((w-2,h-2), Image.Resampling.LANCZOS)
        sx, sy = x+(w-crop.width)//2, y+(h-crop.height)//2
        atlas.paste(crop, (sx,sy))
        dx,dy,dw,dh = part['dest']
        if min(dw,dh) <= 0:
            raise ValueError(f'{name}: invalid destination')
        rig['parts'][name] = {'source':[sx,sy,crop.width,crop.height], 'cell':part['cell'], 'dest':part['dest'], 'pivot':part['pivot'], 'tint':bool(part.get('tint',False))}
    output = Path(output_path)
    if output.suffix.lower() != '.webp':
        raise ValueError('Output must use .webp extension')
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, 'WEBP', quality=int(config.get('quality',84)), method=6, exact=True, alpha_quality=100)
    # Decode the actual compressed artifact before previewing it.
    with Image.open(output) as check:
        decoded = check.convert('RGBA')
    if decoded.size != atlas.size or decoded.getchannel('A').tobytes() != atlas.getchannel('A').tobytes():
        raise ValueError('WebP roundtrip changed dimensions or alpha')
    for name in order:
        p = rig['parts'][name]
        sx,sy,sw,sh = p['source']
        x,y,w,h = p['dest']
        image = decoded.crop((sx,sy,sx+sw,sy+sh)).resize((w,h), Image.Resampling.LANCZOS)
        preview.alpha_composite(image, (x,y))
    output.with_suffix('.rig.json').write_text(json.dumps(rig, indent=2)+'\n')
    preview.save(output.with_suffix('.preview.png'))
    print(f'{output}: {output.stat().st_size} bytes, {atlas.width} × {atlas.height}, {len(parts)} parts')
    print('Inspect the idle preview, then animate and verify runtime delivery separately.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source')
    parser.add_argument('manifest')
    parser.add_argument('output')
    args = parser.parse_args()
    pack(args.source, args.manifest, args.output)
