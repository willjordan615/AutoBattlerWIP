// First-paint loading overlay. No simulated progress: only completed startup work
// moves the authored full-bar layer. The minimum hold is presentation-only.
(function(){
 const root=document.documentElement, splash=document.getElementById('bootSplash');
 if(!splash)return;
 const bar=document.getElementById('bootBar'), status=document.getElementById('bootSplashStatus'), retry=document.getElementById('bootSplashRetry');
 const main=document.querySelector('main');
 const MIN_MS=1200, FADE_MS=240, TIMEOUT_MS=30000;
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 let pending=true, started=false, failed=false, shownAt=performance.now(), watchdog;
 if(main)main.inert=true;
 const progress=value=>{
  const n=Math.max(0,Math.min(100,Math.round(value)));
  bar.style.setProperty('--boot-fill',n+'%');
  bar.setAttribute('aria-valuenow',String(n));
 };
 const fail=()=>{
  if(!pending||failed)return;
  failed=true;clearTimeout(watchdog);
  status.textContent='Some game assets could not load. Please retry.';
  retry.hidden=false;
 };
 retry.addEventListener('click',()=>location.reload());
 const decode=async id=>{
  const image=document.getElementById(id);
  try{if(image.decode)await image.decode();else if(!image.complete)await new Promise((resolve,reject)=>{image.addEventListener('load',resolve,{once:true});image.addEventListener('error',reject,{once:true});});return image.naturalWidth>0;}catch{return false;}
 };
 const artReady=Promise.all(['bootTitle','bootEmpty','bootFull'].map(decode)).then(results=>{shownAt=performance.now();return results.every(Boolean);});
 watchdog=setTimeout(fail,TIMEOUT_MS);
 // A network or module failure cannot silently reveal an incomplete menu.
 globalThis.addEventListener('error',event=>{if(event.target?.tagName==='SCRIPT'&&event.target.src?.includes('/src/game.js'))fail();},true);
 globalThis.rabbleBoot={
  get pending(){return pending;},
  async start(tasks,prepare,redraw,complete){
   if(started||failed)return;
   started=true;
   const work=[()=>artReady,...tasks];
   const total=work.length+2;let done=0;
   const mark=()=>{done++;if(!failed)progress(done/total*100);};
   try{
    await Promise.all(work.map(async run=>{const ok=await run();if(ok===false)throw Error('Startup asset failed');mark();}));
    if(failed)return;
    if(await prepare()===false)throw Error('Graphics preparation failed');mark();
    if(failed)return;
    redraw();
    await delay(Math.max(0,MIN_MS-(performance.now()-shownAt)));
    if(failed)return;
    mark();status.textContent='Ready';
    // Give the final filled bar a paint before removing the overlay.
    const reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if(!reduced)await delay(160);
    if(failed)return;
    clearTimeout(watchdog);
    root.dataset.booting='revealing';
    if(!reduced)await delay(FADE_MS);
    delete root.dataset.booting;splash.hidden=true;
    if(main)main.inert=false;
    pending=false;
    complete?.();
   }catch{fail();}
  }
 };
})();
