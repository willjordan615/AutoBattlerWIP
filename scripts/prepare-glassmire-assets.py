# Batch source-pixel preparation, no generation. Requires the Stage B archive layout.
from pathlib import Path
from PIL import Image
import hashlib,json,sys
ROOT=Path(__file__).resolve().parents[1]; STAGE=Path(sys.argv[1]); A=ROOT/'assets/art/glassmire'; A.mkdir(parents=True,exist_ok=True)
ref=STAGE/'glassmire-refinement'/'refine.py'; original=ref.read_text(); scope={'__file__':str(ref)}; exec(original.split('for k,L in enumerate(M[\'layouts\']):')[0],scope)
# All source pixels and recipes come from the reviewed batch.
S=scope['S']; px=scope['px']; grade=scope['grade']; asset=scope['asset']; fit=scope['fit']; paste=scope['paste']; rail_strip=scope['rail_strip']; import numpy as np
records=[]
def save(id,im,origin,quality=84):
 p=A/(id+'.webp'); im.save(p,'WEBP',quality=quality,method=6,alpha_quality=100); raw=p.read_bytes(); records.append({'id':id,'file':'assets/art/glassmire/'+p.name,'dimensions':list(im.size),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'git_blob_sha1':hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest(),'sources':origin}); return p
for i,id in enumerate(['floor-limestone','floor-moonstone','floor-warmstone']):
 save(id,scope['ground'](i).convert('RGB').resize((1020,720),Image.Resampling.LANCZOS),['jade-ceramic','limestone','moss-limestone'])
frame=Image.new('RGBA',(1440,1264));scope['perimeter'](frame,0);frame=frame.crop((0,224,1440,1264));frame.paste((0,0,0,0),(40,40,1400,1000));save('perimeter',frame.resize((1080,780),Image.Resampling.LANCZOS),['glass-rail-a','glass-rail-b','obstacle-jade-square','hanging-wisteria','violet-planter','white-lily-urn'])
# Keep architecture and independently selectable props separate.
for theme in ['glasshouse','moonvine']:
 back=Image.new('RGBA',(1440,224),'#35423a')
 for bx in [0,360]:
  a=grade(asset(theme+'-wall'),1.04,.88,('#3c554b',.035)); w,h=a.size; tw=w/h*110; paste(back,fit(a,tw,110,'stretch'),bx+(360-tw)/2,1)
 for x in [14,360,706]:
  a=asset(theme+'-pier'); ht=112; wd=ht*a.width/a.height; paste(back,fit(grade(a,.86,.86),wd,ht,'stretch'),x-wd/2,0)
 rail_strip(back,'stone-rail-a',0,103,720,9,bright=.85,step=58)
 y=np.arange(back.height)[:,None]/S; sh=.14*np.exp(-y/9)+.23*np.exp(-(112-y)/5); ar=np.array(back,float); ar[:,:,:3]*=1-sh[:,:,None]; back=Image.fromarray(np.uint8(ar))
 save('wall-'+theme,back.convert('RGB').resize((1080,168),Image.Resampling.LANCZOS),[theme+'-wall',theme+'-pier','stone-rail-a'])
props=['jade-banner','ivy-sconce','hanging-wisteria','white-lily-urn','globe-lantern','violet-planter','orchid-cloche','lily-planter','greenhouse-cloche']
for id in props:
 a=grade(asset(id),.93,1,('#ad9b72',.035));a.thumbnail((256,256),Image.Resampling.LANCZOS);save(id,a,[id])
for id in ['sandstone','obstacle-jade-square','face-pillar-lotus','face-pillar-stone','face-pillar-block']:
 a=asset(id);a.thumbnail((256,256),Image.Resampling.LANCZOS);save(id,a,[id])
manifest={'collection':'glassmire-conservatory','source_stage':'B refined','status':'staging-only','geometry':{'width':720,'height':520,'headroom':112,'playable':[20,20,680,480]},'assets':records,'source_selection':sorted({a for l in json.loads((ref.parent/'refinement-manifest.json').read_text())['layouts'] for a in l['refinement']['assets']})};(A/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print('Derived',len(records),'independent assets,',sum(r['bytes'] for r in records),'bytes')
