"""Extract independent candidate sprites from a calibrated sheet recipe. Dev only.
Usage: python extract-arena-sheets.py RECIPE.json OUTPUT_DIR
Requires Pillow, NumPy and OpenCV. No runtime dependencies.
"""
import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


def digest(path):
    data = path.read_bytes()
    return dict(sha256=hashlib.sha256(data).hexdigest(),
                git_blob_sha1=hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),
                bytes=len(data), dimensions=list(Image.open(path).size))


def components(im, spec):
    rgba = np.asarray(im.convert('RGBA'))
    rgb = rgba[:, :, :3].astype(np.int16)
    if rgba[:, :, 3].min() < 255:
        foreground = rgba[:, :, 3] > spec.get('alphaThreshold', 8)
    elif spec.get('matte') == 'black':
        foreground = rgb.max(2) > spec.get('blackThreshold', 18)
    else:
        foreground = ((rgb.min(2) < spec['darkThreshold']) |
                      (rgb.max(2)-rgb.min(2) > spec['saturationThreshold']))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(foreground.astype('uint8'), 8)
    parts = [(i, tuple(map(int, s))) for i, s in enumerate(stats) if i and s[4] >= spec.get('minArea', 500)]
    bands = spec.get('rowBands', [])
    parts.sort(key=lambda p: (sum(p[1][1] >= y for y in bands), p[1][0]))
    if len(parts) != len(spec['ids']):
        raise ValueError(f"Expected {len(spec['ids'])} components, found {len(parts)}; recalibrate, do not silently relabel")
    for label, (x, y, w, h, _) in parts:
        pad = spec.get('padding', 3)
        box = (max(0,x-pad), max(0,y-pad), min(im.width,x+w+pad), min(im.height,y+h+pad))
        x0,y0,x1,y1 = box
        patch = rgba[y0:y1,x0:x1].copy()
        mask = (labels[y0:y1,x0:x1] == label).astype('uint8')
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3,3),np.uint8))
        if spec.get('fillInterior', False):
            contours,_ = cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(mask,contours,-1,1,-1)
        else:
            _, ll, ss, _ = cv2.connectedComponentsWithStats(1-mask,8)
            for j,(xx,yy,ww,hh,area) in enumerate(ss):
                if j and xx>0 and yy>0 and xx+ww<mask.shape[1] and yy+hh<mask.shape[0] and area<spec.get('fillHolesBelow',0):
                    mask[ll==j]=1
        patch[:,:,3] = np.minimum(patch[:,:,3],mask*255)
        out = Image.fromarray(patch)
        yield box, out.crop(out.getbbox())


def cells(im, spec):
    cols,rows=spec['grid']
    if cols*rows != len(spec['ids']):
        raise ValueError('Grid count does not match IDs')
    for i in range(cols*rows):
        x,y=i%cols,i//cols
        box=(round(x*im.width/cols),round(y*im.height/rows),round((x+1)*im.width/cols),round((y+1)*im.height/rows))
        yield box,im.crop(box)


def boxes(im, spec):
    for box in spec['boxes']:
        if len(box)!=4 or not (0<=box[0]<box[2]<=im.width and 0<=box[1]<box[3]<=im.height):
            raise ValueError('Invalid crop box')
        out=np.array(im.crop(box).convert('RGBA'))
        if out[:,:,3].min()<255:
            mask=(out[:,:,3]>spec.get('alphaThreshold',8)).astype('uint8')
        elif spec.get('matte','black')=='black':
            mask=(out[:,:,:3].max(2)>spec.get('blackThreshold',8)).astype('uint8')
        else:
            rgb=out[:,:,:3].astype(np.int16)
            mask=((rgb.min(2)<spec['darkThreshold'])|(rgb.max(2)-rgb.min(2)>spec['saturationThreshold'])).astype('uint8')
        mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        if spec.get('fillInterior',True):
            contours,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(mask,[c for c in contours if cv2.contourArea(c)>60],-1,1,-1)
        out[:,:,3]=np.minimum(out[:,:,3],mask*255)
        art=Image.fromarray(out)
        if not art.getbbox():raise ValueError('Empty crop')
        yield box,art.crop(art.getbbox())


def run(recipe_path, output):
    recipe=json.loads(recipe_path.read_text())
    output.mkdir(parents=True,exist_ok=True)
    records=[]; sources={}; seen=set()
    for spec in recipe['sheets']:
        source=recipe_path.parent/spec['file']; im=Image.open(source)
        sources[spec['id']]=digest(source)
        parts=list({'grid':cells,'components':components,'boxes':boxes}[spec['mode']](im,spec))
        if len(parts)!=len(spec['ids']):raise ValueError('Crop count mismatch')
        for id,(box,art) in zip(spec['ids'],parts):
            if not id or Path(id).name!=id or id in seen: raise ValueError(f'Invalid or duplicate ID: {id}')
            seen.add(id); path=output/(id+'.png'); art.save(path)
            records.append(dict(id=id,sheet=spec['id'],source_rect=list(box),file=path.name,**digest(path),status='pending-visual-review'))
    result=dict(sources=sources,assets=records)
    (output/'extraction-manifest.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('recipe',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
    print(f"Extracted {len(run(args.recipe,args.output)['assets'])} candidates; visual review still required")
