// Own consent controls, anonymous analytics and first-use notice; no match mutations.
import {performanceTelemetry,performancePreference,setPerformancePreference} from './performance-telemetry.js?v=2026-12-18-movement-efficiency-6114';
import {telemetryPreference,setTelemetryPreference,telemetryNoticeSeen,completeTelemetryNotice,isTelemetryKey} from '../telemetry-preferences.js?v=2026-12-18-movement-efficiency-6114';
import {analyticsPreference,createPlayAnalytics} from '../play-analytics.js?v=2026-12-18-movement-efficiency-6114';
export function createGameTelemetry({$,getActivity,getOnline,scenePending,isArmoryBusy,discoverQuick,syncWake}){
 const analytics=createPlayAnalytics();
 const draftStatsPreference=()=>telemetryPreference('draft');
 const draftConsent=$('draftStatsConsent'),performanceConsent=$('performanceConsent'),consent=$('playtestConsent');
 let telemetryUIReady=false,telemetryNoticeDismissed=false;
 function refreshTelemetryPreferences(){
  draftConsent.checked=draftStatsPreference();performanceConsent.checked=performancePreference();consent.checked=analyticsPreference();
  analytics.enable(consent.checked);performanceTelemetry.enable(performanceConsent.checked);
 }
 draftConsent.onchange=()=>{setTelemetryPreference('draft',draftConsent.checked);refreshTelemetryPreferences();};
 performanceConsent.onchange=()=>{setPerformancePreference(performanceConsent.checked);refreshTelemetryPreferences();};
 consent.onchange=()=>{setTelemetryPreference('playtime',consent.checked);refreshTelemetryPreferences();syncAnalytics();};
 function disableBetaStatistics(){completeTelemetryNotice({disableAll:true});refreshTelemetryPreferences();}
 function finishTelemetryNotice(disableAll){
  telemetryNoticeDismissed=true;completeTelemetryNotice({disableAll});refreshTelemetryPreferences();syncAnalytics();
  const dialog=$('betaStatisticsNotice');if(dialog.open)dialog.close();if(getActivity().view==='mode'&&!getOnline())discoverQuick();
 }
 function maybeShowTelemetryNotice(){
  if(globalThis.rabbleBoot?.pending||!telemetryUIReady||telemetryNoticeDismissed||telemetryNoticeSeen()||getActivity().view!=='mode'||getOnline()||scenePending()||isArmoryBusy())return;
  const dialog=$('betaStatisticsNotice');if(dialog&&!dialog.open&&!$('tutorialInvite').open)dialog.showModal();
 }
 $('betaStatisticsContinue').onclick=()=>finishTelemetryNotice(false);
 $('betaStatisticsDecline').onclick=()=>finishTelemetryNotice(true);
 $('disableBetaStatistics').onclick=disableBetaStatistics;
 $('betaStatisticsNotice').addEventListener('cancel',event=>{event.preventDefault();finishTelemetryNotice(true);});
 $('betaStatisticsNotice').addEventListener('close',()=>{if(!telemetryNoticeSeen()&&!telemetryNoticeDismissed)finishTelemetryNotice(true);});
 globalThis.addEventListener?.('storage',e=>{if(isTelemetryKey(e.key)){refreshTelemetryPreferences();syncAnalytics();if(telemetryNoticeSeen()&&$('betaStatisticsNotice').open){$('betaStatisticsNotice').close();if(getActivity().view==='mode'&&!getOnline())discoverQuick();}}});
 refreshTelemetryPreferences();
 document.addEventListener?.('visibilitychange',()=>analytics.visibility());
 globalThis.addEventListener?.('pagehide',()=>analytics.flush());
 if(typeof window!=='undefined'){setInterval(()=>analytics.flush(),60000);}
 function syncAnalytics(){syncWake();const {mode,view,match,localSeat}=getActivity();analytics.update({phase:mode==='tutorial'?'mode':view,mode,playing:mode!=='tutorial'&&!!match&&match.players[localSeat]?.hp>0&&(view==='draft'||view==='results'||view==='fight')});}
 return {analytics,draftStatsPreference,maybeShowTelemetryNotice,syncAnalytics,setReady:value=>{telemetryUIReady=value;}};
}
