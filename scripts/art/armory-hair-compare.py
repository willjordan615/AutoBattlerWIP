from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys,json
before,after,out=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
ids=[f"hair-{i:02}" for i in range(1,18)]
modes=["bare","beard","crown","hat","closed","motion","adjusted"]
expected={f"{i}-{m}.png" for i in ids+["control"] for m in modes}
assert {p.name for p in before.glob("*.png")}==expected
assert {p.name for p in after.glob("*.png")}==expected
def load(root,name):return Image.open(root/name).convert("RGB")
for m in modes:assert load(before,"control-"+m+".png").tobytes()==load(after,"control-"+m+".png").tobytes(),m
for i in ids:assert load(before,i+"-closed.png").tobytes()==load(after,i+"-closed.png").tobytes(),i
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",16)
for mode in modes:
 for batch in range(3):
  subset=ids[batch*6:batch*6+6]
  board=Image.new("RGB",(820,42+((len(subset)+1)//2)*215),"#26221e");d=ImageDraw.Draw(board)
  d.text((8,8),mode.upper()+" | original / fitted",font=font,fill="white")
  for k,i in enumerate(subset):
   x=(k%2)*410;y=42+(k//2)*215
   d.text((x+8,y+4),i,font=font,fill="white")
   for j,root in enumerate([before,after]):
    im=load(root,i+"-"+mode+".png").crop((60,24,256,212)).resize((194,186),Image.Resampling.LANCZOS)
    board.paste(im,(x+5+j*200,y+25))
  board.save(out/f"{mode}-{batch+1}.png")
print("Hair catalog: 126 matched renderer captures; all 7 hairless controls and all 17 closed-helmet controls identical")
