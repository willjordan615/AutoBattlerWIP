"""Pack rig-constrained character art in an isolated directory. Never overwrites runtime assets."""
import argparse, hashlib, io, json, re
from pathlib import Path
from PIL import Image
import cairosvg
ROOT=Path(__file__).resolve().parents[2]
def gitsha(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def pack(recipe,out):
    require(recipe.get('schema')==1,'Unknown recipe version')
    out.mkdir(parents=True,exist_ok=True)
    rows=[]; seen=set()
    for asset in recipe['assets']:
        name=asset['path']
        require(re.fullmatch(r'armory-[a-z0-9-]+\.(webp|png)',name) and name not in seen,'Invalid or repeated atlas')
        seen.add(name)
        original=(ROOT/'assets/art'/name).read_bytes()
        require(gitsha(original)==asset['sourceSha'],'Stale source '+name)
        base=Image.open(io.BytesIO(original)).convert('RGBA')
        require(list(base.size)==asset['size'],'Atlas dimensions changed')
        result=base.copy(); occupied=Image.new('L',base.size); cells=[]
        for layer in asset['layers']:
            directory=ROOT/'scripts/art'
            src=(directory/layer['source']).resolve()
            require(src.is_relative_to(directory.resolve()),'Unsafe source path')
            sw,sh=layer['canvas']
            require(0<sw<=base.width and 0<sh<=base.height,'Bad source canvas')
            if src.suffix=='.svg':
                strip=Image.open(io.BytesIO(cairosvg.svg2png(url=str(src),output_width=sw*4,output_height=sh*4))).convert('RGBA').resize((sw,sh),Image.Resampling.LANCZOS)
            elif src.suffix=='.png':
                strip=Image.open(src).convert('RGBA')
                require(strip.size==(sw,sh),'Source canvas mismatch')
            else: raise ValueError('Unsupported source')
            for rect in layer['rects']:
                x,y,w,h=rect
                require(all(isinstance(v,int) for v in rect) and min(x,y)>=0 and min(w,h)>0 and x+w<=sw and y+h<=sh,'Invalid cell')
                box=(x,y,x+w,y+h)
                require(not occupied.crop(box).getbbox(),'Overlapping cells')
                crop=strip.crop(box); before=base.crop(box)
                old=before.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
                new=crop.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
                require(old and new,'Empty cell')
                # Original silhouettes are diagnostic evidence, not a fit contract.
                # Keep actual packed cells intact; art quality is judged in the assembled renderer.
                delta=[b-a for a,b in zip(old,new)]
                old_area=sum(v>=128 for v in before.getchannel('A').getdata())
                new_area=sum(v>=128 for v in crop.getchannel('A').getdata())
                diagnostics=[]
                if max(map(abs,delta))>max(4,round(max(w,h)*.12)):
                    diagnostics.append('substantial-silhouette-change')
                if new_area<old_area*.65 or new_area>old_area*1.45:
                    diagnostics.append('substantial-coverage-change')
                if new[0]==0 or new[1]==0 or new[2]==w or new[3]==h:
                    diagnostics.append('opaque-art-touches-cell-edge')
                result.paste(crop,(x,y)); occupied.paste(255,box)
                cells.append(dict(rect=rect,oldBounds=old,newBounds=new,boundsDelta=delta,oldArea=old_area,newArea=new_area,diagnostics=diagnostics,source=layer['source']))
        target=out/name
        if target.suffix=='.webp': result.save(target,lossless=True,exact=True,method=6)
        else: result.save(target)
        decoded=Image.open(target).convert('RGBA')
        require(decoded.tobytes()==result.tobytes(),'Codec altered candidate pixels')
        require(all(m or a==b for m,a,b in zip(occupied.getdata(),base.getdata(),decoded.getdata())),'Pixels outside authorized cells changed')
        data=target.read_bytes()
        rows.append(dict(path=name,sourceSha=asset['sourceSha'],gitBlobSha=gitsha(data),sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),size=list(base.size),cells=cells,unchangedOutside=True))
    (out/'manifest.json').write_text(json.dumps(dict(schema=1,assets=rows),indent=2)+'\n')
    return rows
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('recipe',type=Path); p.add_argument('out',type=Path)
    a=p.parse_args(); rows=pack(json.loads(a.recipe.read_text()),a.out)
    print('ARMORY_REMASTER_PACK '+json.dumps([dict(path=r['path'],sha=r['gitBlobSha'],cells=len(r['cells']),advisories=sum(bool(c['diagnostics']) for c in r['cells'])) for r in rows]))
