import assert from 'node:assert/strict';

// A menu DOM can exist before the loading screen has made it interactive.
// Keep the real boot flow under test and report why it did not reach readiness.
export async function navigateToReadyMenu(page,url,{artifact,ticker=false,reload=false}={}){
 const errors=[],failedRequests=[],httpErrors=[];
 const onError=error=>errors.push(String(error));
 const onFailed=request=>{
  const path=new URL(request.url()).pathname;
  failedRequests.push({path,error:request.failure()?.errorText});
 };
 const onResponse=response=>{if(response.status()>=400)httpErrors.push({path:new URL(response.url()).pathname,status:response.status()});};
 page.on('response',onResponse);
 page.on('pageerror',onError);
 page.on('requestfailed',onFailed);
 try{
  if(reload)await page.reload({waitUntil:'domcontentloaded'});else await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
   const splash=document.querySelector('#bootSplash'),retry=document.querySelector('#bootSplashRetry');
   return !!splash&&(splash.hidden||!!retry&&!retry.hidden);
  },null,{timeout:35000});
  assert.equal(await page.locator('#bootSplash').isHidden(),true,'Loading screen entered retry state');
  await page.locator('#layout[data-phase=mode] #arena').waitFor({state:'visible',timeout:30000});
  await page.waitForFunction(()=>!document.querySelector('main')?.inert&&Number(document.querySelector('#arena')?.dataset.renderedTick)>0,null,{timeout:30000});
  if(ticker)await page.waitForFunction(()=>document.querySelector('#achievementTicker')?.clientWidth>0,null,{timeout:30000});
 }catch(error){
  const state=await page.evaluate(()=>{
   const layout=document.querySelector('#layout'),arena=document.querySelector('#arena'),ticker=document.querySelector('#achievementTicker'),root=document.querySelector('#recognitionMenu');
   return {readyState:document.readyState,phase:layout?.dataset.phase,booting:document.documentElement.dataset.booting,bootPending:globalThis.rabbleBoot?.pending,bootStatus:document.querySelector('#bootSplashStatus')?.textContent,bootProgress:document.querySelector('#bootBar')?.getAttribute('aria-valuenow'),mainInert:document.querySelector('main')?.inert,arenaParent:arena?.parentElement?.id,arenaWidth:arena?.clientWidth,arenaHeight:arena?.clientHeight,renderedTick:arena?.dataset.renderedTick,tickerWidth:ticker?.clientWidth,recognitionHidden:root?.hidden,visibility:document.visibilityState};
  }).catch(e=>({evaluationError:String(e)}));
  console.error('MENU_READINESS_FAILURE '+JSON.stringify({state,errors,failedRequests,httpErrors}));
  if(artifact)await page.screenshot({path:artifact}).catch(()=>{});
  throw error;
 }finally{
  page.off('response',onResponse);
  page.off('pageerror',onError);
  page.off('requestfailed',onFailed);
 }
}
