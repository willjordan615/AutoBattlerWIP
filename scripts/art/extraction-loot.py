"""Original cel-shaded 48px Extraction loot sprites, in manifest order."""
from PIL import Image, ImageDraw
from pathlib import Path

S = 48
atlas = Image.new("RGBA", (6*S, 4*S))
ink = "#35252c"
gold = ("#b86c29", "#f5c34e", "#fff0a0")
silver = ("#637b8d", "#c6dbe2", "#ffffff")
jade = ("#267b68", "#72d69c", "#d6ffb7")
ruby = ("#a13552", "#ed6d66", "#ffd8ad")
amber = ("#9a492e", "#f49339", "#ffe095")
ivory = ("#ad8c65", "#f3d5a1", "#fff2c9")
violet = ("#7351a6", "#bd91f0", "#f3d7ff")
def make(i, painter):
    im = Image.new("RGBA", (96,96)); d = ImageDraw.Draw(im)
    def poly(p,c):
        q=[(x*2,y*2) for x,y in p];d.polygon(q,fill=c);d.line(q+[q[0]],fill=ink,width=5,joint="curve")
    def oval(box,c):
        d.ellipse(tuple(n*2 for n in box),fill=c,outline=ink,width=5)
    def line(p,c,w=2):
        d.line([(x*2,y*2) for x,y in p],fill=c,width=w*2,joint="curve")
    def gem(c):
        poly([(24,4),(40,15),(37,34),(24,43),(11,34),(8,15)],c[1])
        poly([(24,4),(40,15),(24,21),(8,15)],c[2])
        poly([(24,21),(40,15),(37,34),(24,43)],c[0])
    def ring(c):
        oval((5,7,43,43),c[0]);oval((10,7,38,35),c[1]);oval((17,14,31,28),"#513b39")
        line([(14,15),(20,10),(30,11)],c[2])
    def crown(c):
        poly([(5,12),(16,21),(24,5),(32,21),(43,12),(38,35),(10,35)],c[1])
        poly([(10,29),(38,29),(38,39),(10,39)],c[0])
        line([(12,31),(36,31)],c[2]);oval((20,23,28,31),ruby[1])
    painter(poly,oval,line,gem,ring,crown)
    atlas.paste(im.resize((S,S),Image.Resampling.LANCZOS),((i%6)*S,(i//6)*S))

def clasp(p,o,l,g,r,c): r(amber);p([(21,12),(28,12),(28,36),(21,36)],gold[1])
def comb(p,o,l,g,r,c):
    p([(7,10),(41,10),(41,24),(7,24)],ivory[1])
    for x in range(9,40,6):p([(x,23),(x+4,23),(x+4,38),(x,40)],ivory[0])
def cup(p,o,l,g,r,c):
    o((26,13,43,33),silver[0]);p([(8,12),(32,12),(29,36),(13,36)],silver[1]);o((7,8,33,19),silver[0]);l([(13,21),(15,31)],silver[2])
def key(p,o,l,g,r,c):
    o((6,5,26,25),gold[1]);o((12,11,20,19),"#5a382e");p([(20,20),(25,16),(41,32),(36,37),(31,32),(27,36),(23,32),(27,28)],gold[0])
def brooch(p,o,l,g,r,c): o((6,7,42,41),gold[0]);g(ruby)
def chip(p,o,l,g,r,c): g(silver)
def pin(p,o,l,g,r,c): p([(9,36),(34,9),(39,13),(14,40)],silver[1]);o((26,4,44,22),silver[2])
def idol(p,o,l,g,r,c):
    p([(14,7),(34,7),(39,21),(32,26),(37,41),(11,41),(16,26),(9,21)],amber[0]);o((17,10,31,25),amber[1]);l([(20,16),(28,16)],ivory[1])
def bead(p,o,l,g,r,c): o((6,6,42,42),amber[1]);o((17,16,31,30),amber[0]);l([(11,18),(17,10),(27,9)],amber[2])
def seal(p,o,l,g,r,c): o((5,5,43,43),gold[0]);o((10,10,38,38),amber[1]);p([(24,13),(28,20),(35,24),(28,28),(24,35),(20,28),(13,24),(20,20)],gold[2])
def rook(p,o,l,g,r,c):
    p([(9,7),(15,7),(15,13),(21,13),(21,7),(27,7),(27,13),(33,13),(33,7),(39,7),(37,21),(30,24),(33,35),(39,39),(39,43),(9,43),(9,39),(15,35),(18,24),(11,21)],ivory[1]);l([(13,38),(35,38)],ivory[2])
def scarab(p,o,l,g,r,c):
    for y in (16,23,30):l([(6,y-3),(15,y),(33,y),(42,y-3)],ink,4)
    o((11,10,37,42),amber[1]);o((17,4,31,18),gold[0]);l([(24,19),(24,39)],ink);l([(17,21),(15,31)],gold[2])
def astrolabe(p,o,l,g,r,c):
    r(silver);l([(24,8),(24,38)],gold[1]);l([(12,32),(35,16)],silver[2]);o((20,20,28,28),gold[1])
def locket(p,o,l,g,r,c):
    o((17,3,31,15),gold[0]);o((7,12,41,43),gold[1]);p([(24,20),(29,17),(35,24),(24,36),(13,24),(19,17)],ruby[1])
def rose(p,o,l,g,r,c):
    l([(24,24),(22,43)],jade[0],5);p([(23,35),(36,26),(34,39)],jade[1])
    for x,y in [(15,16),(24,10),(33,16),(24,24)]:o((x-8,y-8,x+8,y+8),violet[1])
    o((19,14,29,24),violet[2])
def dial(p,o,l,g,r,c):
    o((5,5,43,43),silver[0]);o((10,10,38,38),violet[0]);p([(30,12),(19,17),(16,26),(23,34),(33,31),(26,25),(24,18)],ivory[2])
def fox(p,o,l,g,r,c):
    p([(7,5),(20,13),(28,13),(41,5),(39,26),(24,43),(9,26)],jade[1]);p([(10,24),(24,38),(38,24),(24,29)],jade[2]);l([(15,22),(19,24)],ink);l([(29,24),(33,22)],ink)
def signet(p,o,l,g,r,c):
    r(gold);p([(12,5),(36,5),(40,17),(34,27),(14,27),(8,17)],ruby[1]);l([(13,12),(33,9)],ruby[2])
def potion(p,o,l,g,r,c):
    p([(18,8),(30,8),(30,18),(39,28),(37,40),(11,40),(9,28),(18,18)],jade[1]);p([(16,4),(32,4),(32,12),(16,12)],ivory[0]);l([(14,28),(16,35)],jade[2]);l([(20,28),(28,28)],ivory[2],3);l([(24,24),(24,32)],ivory[2],3)
def glove(p,o,l,g,r,c):
    p([(11,41),(7,28),(7,20),(12,17),(15,24),(15,9),(21,6),(25,9),(29,6),(34,10),(40,11),(40,25),(34,33),(34,41)],silver[1]);p([(11,31),(34,31),(34,41),(11,41)],silver[0]);l([(17,14),(34,14)],silver[2])
def boot(p,o,l,g,r,c):
    p([(17,5),(36,5),(35,24),(30,29),(40,34),(40,41),(8,41),(7,34),(17,27)],amber[0]);p([(17,5),(36,5),(36,13),(17,13)],gold[1]);l([(20,19),(31,19)],ivory[1]);l([(18,24),(30,24)],ivory[1])
for i,fn in enumerate([clasp,comb,cup,key,brooch,chip,pin,idol,bead,seal,rook,scarab,astrolabe,locket,rose,dial,fox,signet,potion,glove,boot,
    lambda p,o,l,g,r,c:c(gold),lambda p,o,l,g,r,c:c(amber)]):make(i,fn)
path=Path("assets/art/extraction-loot.webp")
atlas.save(path,"WEBP",quality=82,method=6)
print(path,atlas.size,path.stat().st_size)
