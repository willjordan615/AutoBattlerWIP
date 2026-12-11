from pathlib import Path
import re,base64,json,posixpath,mimetypes
root=Path(__file__).resolve().parents[1];entry='src/browser/glassmire-review.js';pattern=re.compile(r"(['\"])(\.\.?/[^'\"\n]+?\.js(?:\?[^'\"\n]*)?)\1")
modules={}; pending=[entry]
def uri(data,mime):return 'data:'+mime+';base64,'+base64.b64encode(data).decode()
while pending:
 path=pending.pop()
 if path in modules:continue
 source=(root/path).read_text()
 def rewrite(m):
  q,rel=m.groups(); target=posixpath.normpath(posixpath.join(posixpath.dirname(path),rel.split('?')[0]));pending.append(target);return q+'@stage/'+target+q
 source=pattern.sub(rewrite,source)
 if path=='src/armory-renderer.js':source=re.sub(r"new URL\('\.\./assets/art/'\+name\+'\?v=[^']+',import\.meta\.url\)\.href",'globalThis.__glassmireLocalArt(name)',source)
 if path=='src/browser/glassmire-skin.js':source=source.replace("new URL('../../assets/art/glassmire/'+id+'.webp?v='+VERSION,import.meta.url).href","globalThis.__glassmireLocalArt('glassmire/'+id+'.webp')")
 if path=='src/browser/menu-spike-art.js':source=source.replace('new URL(SRC,import.meta.url).href',"globalThis.__glassmireLocalArt('courtyard-spike.webp')")
 if 'import.meta.url' in source:print('Other meta.url:',path)
 modules[path]=source
art={p.relative_to(root/'assets/art').as_posix():uri(p.read_bytes(),mimetypes.guess_type(p)[0] or 'application/octet-stream') for p in (root/'assets/art').rglob('*') if p.suffix in ['.webp','.png','.svg']}
imports={f'@stage/{p}':uri(s.encode(),'text/javascript') for p,s in modules.items()}
html=(root/'glassmire-review.html').read_text().replace('<a href="./index.html">Full staging game</a>','<span>Portable review · local artwork</span>')
html=re.sub(r'<script type="module" src="[^"]+"></script>',lambda m:'<script>globalThis.__glassmireLocalArt=(name)=>('+json.dumps(art,separators=(',',':'))+')[name];</script><script type="importmap">'+json.dumps({'imports':imports},separators=(',',':'))+'</script><script type="module">import "@stage/'+entry+'";</script>',html)
# Build both a portable review artifact and local QA input.
out=root.parent/'glassmire-playable-review.html';out.write_text(html);print('portable review',len(modules),'actual modules,',len(art),'images,',out.stat().st_size,'bytes')
