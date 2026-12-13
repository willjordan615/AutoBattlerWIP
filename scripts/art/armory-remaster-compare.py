"""Assemble matched real-renderer shots. Never generate or retouch artwork."""
import argparse,json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
def main():
    p=argparse.ArgumentParser()
    p.add_argument('before',type=Path);p.add_argument('after',type=Path);p.add_argument('out',type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    old={x.name:x for x in a.before.glob('*.png')};new={x.name:x for x in a.after.glob('*.png')}
    if old.keys()!=new.keys() or len(old)!=64:raise ValueError('Unmatched screenshot set')
    try:
        title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',24)
        font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
    except OSError:title=font=ImageFont.load_default()
    groups=['knight','archer','wizard','rogue','exposed','hair-and-beard','deep-skin','porcelain-skin']
    poses=['idle','walk-a','walk-b','windup','release','recovery','dash','roll'];counts=[]
    for group in groups:
        board=Image.new('RGB',(928,84+350*len(poses)),'#332d26');d=ImageDraw.Draw(board)
        d.text((16,12),group.replace('-',' ').title()+' — shared rig',font=title,fill='#f6e7ce')
        d.text((16,52),'Before',font=font,fill='#f6e7ce');d.text((480,52),'Candidate',font=font,fill='#f6e7ce')
        for i,pose in enumerate(poses):
            key=group+'-'+pose+'.png'
            left=Image.open(old[key]).convert('RGB');right=Image.open(new[key]).convert('RGB')
            if left.size!=(448,320) or right.size!=left.size:raise ValueError('Shot dimensions changed')
            y=84+i*350;d.text((16,y),pose,font=font,fill='#f6e7ce')
            board.paste(left,(8,y+24));board.paste(right,(472,y+24))
            counts.append(dict(shot=key,changed=left.tobytes()!=right.tobytes()))
        board.save(a.out/(group+'.png'))
    overview=Image.new('RGB',(896,48+4*350),'#332d26');d=ImageDraw.Draw(overview)
    d.text((12,12),'Before / Candidate — identical live renderer',font=title,fill='#f6e7ce')
    for i,group in enumerate(groups):
        x=(i%2)*448;y=48+(i//2)*350;d.text((x+8,y),group,font=font,fill='#f6e7ce')
        for j,source in enumerate([old,new]):
            d.text((x+j*224+8,y+25),['Before','After'][j],font=font,fill='#f6e7ce')
            im=Image.open(source[group+'-idle.png']).convert('RGB')
            overview.paste(im.crop((0,0,320,320)).resize((216,216),Image.Resampling.LANCZOS),(x+j*224+4,y+50))
            overview.paste(im.crop((320,85,448,229)).resize((72,81),Image.Resampling.LANCZOS),(x+j*224+76,y+266))
    overview.save(a.out/'overview.png')
    if not any(r['changed'] for r in counts):raise ValueError('No artwork changes reached renderer')
    (a.out/'comparison.json').write_text(json.dumps(dict(shots=counts,changed=sum(r['changed'] for r in counts)),indent=2)+'\n')
    print('ARMORY_REMASTER_COMPARE '+json.dumps(dict(pairs=len(counts),changed=sum(r['changed'] for r in counts))))
if __name__=='__main__':main()
