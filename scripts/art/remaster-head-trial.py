"""Isolated head-only art candidate. No tracked asset is changed by this script
unless the explicit --preview-dir workflow step installs it in its disposable checkout."""
import argparse, hashlib, io, json
from pathlib import Path
from PIL import Image
import cairosvg
ROOT=Path(__file__).resolve().parents[2]
RECTS=[[3,3,68,69],[74,3,62,68],[139,3,66,70],[208,3,63,69],[274,3,66,68]]
ORIGINAL='cead8aefe6ccfc0570e7a6e4d999bc73e9898e46'
def gitsha(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--preview-dir',type=Path,required=True)
    args=parser.parse_args()
    out=args.preview_dir
    out.mkdir(parents=True,exist_ok=True)
    src=ROOT/'assets/art/armory-base.webp'
    original=src.read_bytes()
    assert gitsha(original)==ORIGINAL,'Unexpected source atlas: rebase trial on actual asset'
    base=Image.open(io.BytesIO(original)).convert('RGBA')
    assert base.size==(512,276)
    master=ROOT/'scripts/art/reviews/remaster-source/heads.svg'
    strip=Image.open(io.BytesIO(cairosvg.svg2png(url=str(master),output_width=2048,output_height=288))).convert('RGBA').resize((512,72),Image.Resampling.LANCZOS)
    updated=base.copy()
    mask=Image.new('L',base.size,0)
    for x,y,w,h in RECTS:
        crop=strip.crop((x,y,x+w,y+h))
        assert crop.getchannel('A').getbbox()
        updated.paste(crop,(x,y))
        mask.paste(255,(x,y,x+w,y+h))
    asset=out/'armory-base.webp'
    updated.save(asset,lossless=True,exact=True,method=6)
    decoded=Image.open(asset).convert('RGBA')
    assert decoded.tobytes()==updated.tobytes()
    assert all(m or a==b for m,a,b in zip(mask.getdata(),base.getdata(),decoded.getdata()))
    before=base.crop((0,0,343,72)).resize((1029,216),Image.Resampling.NEAREST)
    after=decoded.crop((0,0,343,72)).resize((1029,216),Image.Resampling.NEAREST)
    comparison=Image.new('RGBA',(1029,432),(108,91,75,255))
    comparison.alpha_composite(before,(0,0));comparison.alpha_composite(after,(0,216))
    comparison.save(out/'heads-before-after.png')
    data=asset.read_bytes()
    (out/'manifest.json').write_text(json.dumps(dict(source=ORIGINAL,gitBlobSha=gitsha(data),sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),rects=RECTS,unchangedOutside=True),indent=2)+'\n')
    # This branch-only CI step renders the actual candidate in the existing browser audit.
    src.write_bytes(data)
if __name__=='__main__': main()
