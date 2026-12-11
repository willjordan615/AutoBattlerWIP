"""Data-only arena packing, computational previews and exact-byte handoff.
Usage: python arena-pack.py pack|preview|handoff BUNDLE
BUNDLE contains candidates/, pack-recipe.json, arena-manifest.json, layout-review.json.
No generation, runtime edits, or network access. Python: Pillow, NumPy.
"""
import argparse, base64, hashlib, json, math, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageColor
R=Image.Resampling.LANCZOS
ID=re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
def read(p): return json.loads(p.read_text())
def write(p,x): p.write_text(json.dumps(x,indent=2)+'\n')
def ident(s):
    if not isinstance(s,str) or not ID.fullmatch(s): raise ValueError(f'Invalid ID: {s}')
    return s
def digest(b): return dict(bytes=len(b),sha256=hashlib.sha256(b).hexdigest(),git_blob_sha1=hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest())
def seam(im,b=10):
    a=np.array(im.convert('RGB'),dtype=float)
    if not 1<=b<=min(a.shape[:2])//2: raise ValueError('Invalid seam width')
    for axis in (1,0):
        x=np.swapaxes(a,0,axis);mean=(x[0]+x[-1])/2
        for j in range(b):
            q=.5*(1+math.cos(math.pi*j/b));x[j]=x[j]*(1-q)+mean*q;x[-1-j]=x[-1-j]*(1-q)+mean*q
        a=np.swapaxes(x,0,axis)
    return Image.fromarray(np.uint8(np.clip(a,0,255)))
def field(im,size,tile_width,stagger=.5,variation=.07):
    # Cached full-field derivative. Only source pixels, periodic rows and broad tonal variation.
    # Use stagger only on materials whose joints remain credible. Review at phone scale.
    w,h=size;tw=int(tile_width);th=max(1,round(tw*im.height/im.width));tile=np.array(im.convert('RGB').resize((tw,th),R));y,x=np.indices((h,w));row=y//th
    a=tile[y%th,(x+(row%2*round(stagger*tw)))%tw].astype(float)
    tone=1+variation*(.55*np.sin(x/w*math.pi*2+.7)+.45*np.cos(y/h*math.pi*2-1.1))
    return Image.fromarray(np.uint8(np.clip(a*tone[:,:,None],0,255)))
def transform(im,o):
    kind=o['op'];a=im.getchannel('A') if im.mode=='RGBA' else None
    if kind=='brightness':
        out=ImageEnhance.Brightness(im.convert('RGB')).enhance(o['factor'])
        if a is not None:out.putalpha(a)
        return out
    if kind=='crop':return im.crop(tuple(o['box']))
    if kind=='resize':return im.resize(tuple(o['size']),R)
    if kind=='rotate':
        if o['degrees'] not in (90,180,270):raise ValueError('Only right-angle rotation supported')
        return im.rotate(o['degrees'],expand=True)
    if kind=='thumbnail':
        im=im.copy();im.thumbnail(tuple(o['size']),R);return im
    if kind=='seam':return seam(im,o.get('width',10))
    if kind=='floor-field':return field(im,tuple(o['size']),o['tileWidth'],o.get('stagger',.5),o.get('variation',.07))
    if kind=='dim-warm-region':
        a=np.array(im.convert('RGBA'),dtype=float);h,w=a.shape[:2];y,x=np.indices((h,w));x0,y0,x1,y1=o['region'];r,g,b=a[:,:,0],a[:,:,1],a[:,:,2];mask=(x>=x0*w)&(x<x1*w)&(y>=y0*h)&(y<y1*h)&(r>100)&(r>b*1.8)&(g>b*1.35);a[:,:,:3]*=1-o.get('strength',.58)*(np.clip((r-100)/100,0,1)*mask)[:,:,None];return Image.fromarray(a.astype('uint8'))
    raise ValueError('Unsupported operation '+kind)
def pack(p):
    recipe=read(p/'pack-recipe.json');out=p/'assets';out.mkdir(exist_ok=True);records=[];seen=set()
    for d in recipe['derivatives']:
        id=ident(d['id']);src=ident(d['source']);
        if id in seen:raise ValueError('Duplicate derivative '+id)
        seen.add(id);im=Image.open(p/'candidates'/(src+'.png')).convert('RGBA')
        for op in d.get('ops',[]):im=transform(im,op)
        file=out/(id+'.webp');im.save(file,'WEBP',quality=d.get('quality',87),method=6,exact=True)
        records.append(dict(id=id,source=src,ops=d.get('ops',[]),file=file.name,dimensions=list(im.size),**digest(file.read_bytes())))
    write(p/'packed-index.json',records);return records

def handoff(p):
    m=read(p/'arena-manifest.json');id=ident(m['id']);directory=m['assetDirectory']
    if directory!='arena-skins/'+id and not(id=='glassmire' and directory=='glassmire'):raise ValueError('Invalid asset directory')
    records=[];lines=[]
    for key,file in m['assets'].items():
        ident(key)
        if file!=key+'.webp':raise ValueError('Asset filename mismatch')
        q=p/'assets'/file;b=q.read_bytes()
        with Image.open(q) as im:
            if im.format!='WEBP':raise ValueError('Wrong format '+file)
            im.load();dims=list(im.size)
        rec=dict(id=key,path='assets/art/'+directory+'/'+file,dimensions=dims,**digest(b));records.append(rec);lines.append(json.dumps({**rec,'base64':base64.b64encode(b).decode('ascii')},separators=(',',':')))
    write(p/'delivery-manifest.json',dict(collection=id,assets=records,bytes=sum(r['bytes'] for r in records),decodedBytes=sum(r['dimensions'][0]*r['dimensions'][1]*4 for r in records)))
    (p/'byte-transfer.jsonl').write_text('\n'.join(lines)+'\n');(p/('arena-skin-'+id+'.js')).write_text('// Data-only collection manifest.\nexport default '+json.dumps(m,indent=2)+';\n')
    print(f'{len(records)} exact-byte assets; {sum(r["bytes"] for r in records)} bytes')
    return records

def preview(p):
    m=read(p/'arena-manifest.json');layouts=read(p/'layout-review.json');out=p/'previews';out.mkdir(exist_ok=True)
    ims={k:Image.open(p/'assets'/v).convert('RGBA') for k,v in m['assets'].items()};S=2
    def box(r):x,y,w,h=r;return round(x*S),round((y+112)*S),max(1,round(w*S)),max(1,round(h*S))
    def crop(im,r):x,y,w,h=r;return im.crop((round(x*im.width),round(y*im.height),round((x+w)*im.width),round((y+h)*im.height)))
    def paint(c,l):
        if l['mode']=='parts':
            for part in l['parts']:paint(c,part)
            return
        im=ims[l['asset']];x,y,w,h=box(l['rect'])
        if 'crop' in l:im=crop(im,l['crop'])
        if l['mode']=='image':c.alpha_composite(im.resize((w,h),R),(x,y));return
        tw=round(l['tileWidth']*S);th=max(1,round(tw*im.height/im.width));tile=im.resize((tw,th),R);patch=Image.new('RGBA',(w,h))
        for yy in range(0,h,th):
            for xx in range(0,w,tw):patch.alpha_composite(tile,(xx,yy))
        c.alpha_composite(patch,(x,y))
    def layer(c,id,r,**kw):paint(c,dict(mode='image',asset=id,rect=r,**kw))
    def glow(c,x,y,rx,ry,col,alpha,clip):
        w,h=c.size;yy,xx=np.ogrid[:h,:w];d=np.sqrt(((xx-x*S)/(rx*S))**2+((yy-(y+112)*S)/(ry*S))**2);a=np.interp(d,[0,.25,.58,1],[1,.7,.24,0])*alpha;mask=np.zeros((h,w));cx,cy,cw,ch=box(clip);mask[max(0,cy):min(h,cy+ch),max(0,cx):min(w,cx+cw)]=1;arr=np.zeros((h,w,4),dtype=np.uint8);arr[:,:,:3]=ImageColor.getrgb(col);arr[:,:,3]=np.uint8(a*mask*255);c.alpha_composite(Image.fromarray(arr))
    defaults={k:v['default'] for k,v in m['slots'].items()};phone=[]
    for j,l in enumerate(layouts):
        s={**defaults,**l['selection']};c=Image.new('RGBA',(1440,1264),'#222222');paint(c,m['wall'][s['wall']]);paint(c,m['floor'][s['floor']]);paint(c,m['perimeter']);props=[]
        for a in m['placements']:
            key=s[a['slot']]
            if key=='none':continue
            im=ims[key];h=a['height'];w=h*im.width/im.height;x=a['x']-w/2;y=a['bottom']-h;v=m['props'][key];props.append((key,[x,y,w,h],v))
            if v.get('light'):
                q=v['light'];ax,ay=q['anchor'];gx=x+w*ax;gy=y+h*ay;glow(c,gx,gy,*q['wallRadius'],q['color'],q['wallAlpha'],[0,-112,720,112]);glow(c,gx,23,*q['floorRadius'],q['color'],q['floorAlpha'],[20,20,680,480])
        v=m['obstacle']
        for o in l['obstacles']:
            x,y,w,h=[o[k] for k in ('x','y','w','h')] if isinstance(o,dict) else o;rise=max(8,min(14,min(w,h)*.27));H=(h+rise)*.72;D=h+rise-H;top=y-rise;tb=top+D;b=y+h
            paint(c,dict(mode='tile',asset=v['surface'],rect=[x,tb,w,H],tileWidth=v['tileWidth']));layer(c,v['top'],[x,top,w,D],crop=v['topCrop']);id=v['insets'][s['obstacle']];im=crop(ims[id],v['insetCrop']);cw=w*.82;ch=min(cw*im.height/im.width,H-12)
            if ch>10:layer(c,id,[x+(w-cw)/2,tb+(H-ch)/2,cw,ch],crop=v['insetCrop'])
            for yy,cp in [(tb,[0,0,1,.17]),(b-5,[0,.84,1,.16])]:layer(c,v['trim'],[x,yy,w,5],crop=cp)
            ImageDraw.Draw(c).rectangle((round(x*S),round((top+112)*S),round((x+w)*S)-1,round((b+112)*S)-1),outline=v['stroke'],width=S)
        for id,r,v in props:
            layer(c,id,r)
            if v.get('light'):
                q=v['light'];x,y,w,h=r;ax,ay=q['anchor'];glow(c,x+w*ax,y+h*ay,q['coreRadius'],q['coreRadius'],q['color'],q['coreAlpha'],[0,-112,720,112])
        c.convert('RGB').save(out/f'layout-{j}.png');phone.append(c.convert('RGB').resize((380,334),R))
    if phone:
        sheet=Image.new('RGB',(380*len(phone),334));[sheet.paste(im,(i*380,0)) for i,im in enumerate(phone)];sheet.save(out/'phone-comparison.png')
    print('Computational previews only; real renderer, animation, and terrain remain Stage C checks.')
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('command',choices=['pack','preview','handoff']);ap.add_argument('bundle',type=Path);a=ap.parse_args();globals()[a.command](a.bundle)
