"""The old silhouette must not veto a deliberate redesign; integrity still must."""
import importlib.util,json,tempfile,unittest
from pathlib import Path
from PIL import Image,ImageDraw
spec=importlib.util.spec_from_file_location('remaster',Path(__file__).with_name('armory-remaster-pack.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class PackTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        root=Path(self.temp.name);self.previous=m.ROOT;m.ROOT=root
        self.addCleanup(setattr,m,'ROOT',self.previous)
        (root/'assets/art').mkdir(parents=True);(root/'scripts/art').mkdir(parents=True)
        self.source=root/'assets/art/armory-fixture.webp'
        im=Image.new('RGBA',(64,32));d=ImageDraw.Draw(im);d.rectangle((2,2,29,29),fill=(200,100,50,255));d.rectangle((37,3,60,28),fill=(50,80,100,255))
        im.save(self.source,lossless=True,exact=True)
        im=Image.new('RGBA',(64,32));ImageDraw.Draw(im).rectangle((17,9,27,22),fill=(180,100,80,255))
        im.save(root/'scripts/art/new.png')
        self.out=root/'out'
        self.recipe=dict(schema=1,assets=[dict(path=self.source.name,sourceSha=m.gitsha(self.source.read_bytes()),size=[64,32],layers=[dict(source='new.png',canvas=[64,32],rects=[[0,0,32,32]])])])
    def test_deliberate_reshape_is_advisory(self):
        rows=m.pack(self.recipe,self.out)
        cell=rows[0]['cells'][0]
        self.assertIn('substantial-silhouette-change',cell['diagnostics'])
        self.assertTrue(rows[0]['unchangedOutside'])
        with Image.open(self.source) as a,Image.open(self.out/self.source.name) as b:
            self.assertEqual(a.convert('RGBA').crop((32,0,64,32)).tobytes(),b.convert('RGBA').crop((32,0,64,32)).tobytes())
    def test_overlap_is_fatal(self):
        self.recipe['assets'][0]['layers'][0]['rects'].append([0,0,32,32])
        with self.assertRaisesRegex(ValueError,'Overlapping cells'):m.pack(self.recipe,self.out)
    def test_stale_source_is_fatal(self):
        self.recipe['assets'][0]['sourceSha']='bad'
        with self.assertRaisesRegex(ValueError,'Stale source'):m.pack(self.recipe,self.out)
    def test_empty_cell_is_fatal(self):
        self.recipe['assets'][0]['layers'][0]['rects']=[[32,0,32,32]]
        with self.assertRaisesRegex(ValueError,'Empty cell'):m.pack(self.recipe,self.out)
if __name__=='__main__':unittest.main()
