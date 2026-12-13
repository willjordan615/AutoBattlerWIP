"""Pack audited crops into original atlases, losslessly; never overwrite source."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image
def digest(data): return hashlib.sha256(data).hexdigest()
def gitsha(data): return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
def pack(source, bundle):
    rows=json.loads((bundle/'crops.json').read_text())
    atlases={}
    for row in rows:
        x,y,w,h=row['rect']
        for kind,entry in row['files'].items():
            name=entry['name']
            if Path(name).name!=name or not name.startswith('armory-'): raise ValueError('Invalid atlas path')
            orig=source/name
            if digest(orig.read_bytes())!=entry['sha256']: raise ValueError('Stale source '+name)
            if name not in atlases:
                im=Image.open(orig).convert('RGBA')
                atlases[name]=(im,im.copy(),[])
            im,out,regions=atlases[name]
            if x<0 or y<0 or w<=0 or h<=0 or x+w>im.width or y+h>im.height: raise ValueError('Crop outside atlas')
            if any(x<a+c and a<x+w and y<b+d and b<y+h for a,b,c,d in regions): raise ValueError('Overlapping edits')
            path=bundle/entry['crop']
            crop=Image.open(path).convert('RGBA')
            if crop.size!=(w,h): raise ValueError('Wrong crop dimensions')
            out.paste(crop,(x,y));regions.append((x,y,w,h))
    target=bundle/'assets'/'art';target.mkdir(parents=True,exist_ok=True)
    manifest=[]
    for name,(im,out,regions) in atlases.items():
        path=target/name
        if path.suffix=='.webp': out.save(path,lossless=True,exact=True,method=6)
        else: out.save(path)
        decoded=Image.open(path).convert('RGBA')
        if decoded.tobytes()!=out.tobytes(): raise ValueError('Lossless encoding verification failed '+name)
        a,b=im.load(),decoded.load()
        for y in range(im.height):
            for x in range(im.width):
                if not any(i<=x<i+w and j<=y<j+h for i,j,w,h in regions) and a[x,y]!=b[x,y]: raise ValueError('Unedited pixel changed '+name)
        data=path.read_bytes()
        manifest.append(dict(path='assets/art/'+name,bytes=len(data),sha256=digest(data),gitBlobSha=gitsha(data),regions=regions))
    (bundle/'pixel-delivery.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print('PIXEL_PACK '+json.dumps({'atlases':len(manifest),'lossless':True,'outsideUnchanged':True}))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path);parser.add_argument('bundle',type=Path)
    args=parser.parse_args();pack(args.source,args.bundle)
