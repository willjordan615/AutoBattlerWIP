import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/boot-splash.js',import.meta.url),'utf8');
function fixture(){
 let now=0,serial=0,fill='0%',value='0',reloads=0;
 const timers=new Map(), root={dataset:{booting:'loading'}}, splash={hidden:false}, main={inert:false}, status={textContent:''},retry={hidden:true,addEventListener(){}};
 const bar={style:{setProperty(k,v){fill=v;}},setAttribute(k,v){value=v;}};
 const im={decode:async()=>{},naturalWidth:10};
 const ids={bootSplash:splash,bootBar:bar,bootSplashStatus:status,bootSplashRetry:retry,bootTitle:im,bootEmpty:im,bootFull:im};
 const ctx={document:{documentElement:root,getElementById:id=>ids[id],querySelector:()=>main},performance:{now:()=>now},setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,at:now+ms});return id;},clearTimeout:id=>timers.delete(id),addEventListener(){},matchMedia:()=>({matches:true}),location:{reload(){reloads++;}}};
 vm.runInNewContext(source,ctx);
 const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
 return {ctx,root,splash,main,status,retry,get value(){return Number(value);},get fill(){return fill;},flush,async advance(ms){now+=ms;for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn();}await flush();}};
}
test('startup waits for real work, minimum hold, and redraw before reveal',async()=>{
 const f=fixture();let finish,redraw=0,complete=0;
 const asset=new Promise(r=>finish=r);
 const startup=f.ctx.rabbleBoot.start([()=>asset],async()=>true,()=>redraw++,()=>complete++);
 await f.flush();assert.equal(f.main.inert,true);assert.equal(f.splash.hidden,false);assert.ok(f.value>0&&f.value<100);
 await f.advance(600);assert.equal(redraw,0);
 finish(true);await f.flush();assert.equal(redraw,1);assert.equal(f.splash.hidden,false);
 await f.advance(599);assert.equal(f.splash.hidden,false);
 await f.advance(1);await startup;assert.equal(f.value,100);assert.equal(f.fill,'100%');assert.equal(f.splash.hidden,true);assert.equal(f.main.inert,false);assert.equal(f.ctx.rabbleBoot.pending,false);assert.equal(complete,1);
});
test('failed startup leaves splash in place and offers retry',async()=>{
 const f=fixture();await f.ctx.rabbleBoot.start([async()=>false],async()=>true,()=>assert.fail('redraw'),()=>assert.fail('complete'));
 assert.equal(f.retry.hidden,false);assert.equal(f.splash.hidden,false);assert.equal(f.main.inert,true);assert.equal(f.ctx.rabbleBoot.pending,true);
});
test('watchdog offers recovery for an unfinished module or asset',async()=>{
 const f=fixture();await f.advance(30000);assert.equal(f.retry.hidden,false);assert.equal(f.splash.hidden,false);
});
test('startup shell has versioned graphics and approved artwork paths',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const server=readFileSync(new URL('../server/static-delivery.js',import.meta.url),'utf8');
 const splash=html.indexOf('id="bootSplash"'),main=html.search(/<main\b/);
 assert.ok(splash>=0&&main>splash);
 assert.equal((html.match(/loader\/title\.webp\?v=splash-2/g)||[]).length,2);
 assert.ok(html.includes('title.webp?v=splash-2" width="1448" height="1086"'));
 for(const name of ['empty','full'])assert.ok(html.includes('loader/'+name+'.webp?v=splash-1'));
 assert.ok(server.includes('loader\\/(?:title|empty|full)'));
 for(const name of ['fill','fill-left','fill-middle','fill-right'])assert.equal(existsSync(new URL('../assets/art/loader/'+name+'.webp',import.meta.url)),false,'retired splash layer '+name);
});
