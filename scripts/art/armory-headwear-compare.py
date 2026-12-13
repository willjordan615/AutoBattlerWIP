"""Compare actual matched renderer PNGs; no art reconstruction."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, sys
before, after, out = map(Path,sys.argv[1:4])
out.mkdir(parents=True,exist_ok=True)
ids=[f"head-{i:02}" for i in range(1,17)]+["outer-01","outer-02"]
modes=["bare","beard","walk","attack","mirror","adjusted"]
expected={f"{i}-{m}.png" for i in ids for m in modes}|{"control-bare-head.png"}
assert {p.name for p in before.glob("*.png")}==expected
assert {p.name for p in after.glob("*.png")}==expected
def load(root,name):
    im=Image.open(root/name).convert("RGB")
    assert im.size==(448,320)
    return im
assert load(before,"control-bare-head.png").tobytes()==load(after,"control-bare-head.png").tobytes(),"Bare-head control changed"
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",18)
small=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",14)
rows=[]
for item in ids:
    board=Image.new("RGB",(928,42+len(modes)*350),"#332d26")
    d=ImageDraw.Draw(board);d.text((8,8),item+" — production / corrected",font=font,fill="#ffffff")
    for k,mode in enumerate(modes):
        name=item+"-"+mode+".png";a=load(before,name);b=load(after,name)
        y=42+k*350;d.text((8,y),mode,font=small,fill="#ffffff");d.text((472,y),"corrected",font=small,fill="#ffffff")
        board.paste(a,(8,y+24));board.paste(b,(472,y+24))
        rows.append({"id":item,"mode":mode,"changed":a.tobytes()!=b.tobytes()})
    board.save(out/(item+".png"))
# Compact phone-friendly sheets: full actual armory pose plus original gameplay-sized tile.
for mode in ["bare","beard"]:
    for batch in range(3):
        subset=ids[batch*6:batch*6+6]
        board=Image.new("RGB",(928,55+len(subset)*350),"#332d26");d=ImageDraw.Draw(board)
        d.text((8,8),"Production — "+mode,font=font,fill="#ffffff");d.text((472,8),"Corrected — "+mode,font=font,fill="#ffffff")
        for k,item in enumerate(subset):
            y=55+k*350;name=item+"-"+mode+".png";d.text((8,y),item,font=small,fill="#ffffff")
            board.paste(load(before,name),(8,y+24));board.paste(load(after,name),(472,y+24))
        board.save(out/f"catalog-{mode}-{batch+1}.png")
(out/"report.json").write_text(json.dumps({"matched":len(rows),"changed":sum(r["changed"] for r in rows),"bareHeadUnchanged":True,"rows":rows},indent=2))
print("HEADWEAR_COMPARISON",len(rows),"matched;",sum(r["changed"] for r in rows),"changed; bare head identical")

# Compact headshots for direct review: crop the actual idle render, no redraw.
for mode in ["bare","beard"]:
    board=Image.new("RGB",(800,45+len(ids)//2*207),"#26221e"); draw=ImageDraw.Draw(board)
    draw.text((12,12),"HEADWEAR FIT / "+("WITH BEARD" if mode=="beard" else "WITHOUT BEARD"),font=font,fill="#ffffff")
    for index,item in enumerate(ids):
        x=(index%2)*400; y=45+(index//2)*207
        draw.text((x+10,y+5),item,font=font,fill="#ffffff")
        for j,root in enumerate([before,after]):
            image=load(root,item+"-"+mode+".png").crop((60,24,256,212)).resize((180,173),Image.Resampling.LANCZOS)
            tx=x+10+j*195;ty=y+31;board.paste(image,(tx,ty));draw.text((tx+4,ty+3),["BEFORE","AFTER"][j],font=small,fill="#ffffff")
    board.save(out/("headshots-"+mode+".png"))
