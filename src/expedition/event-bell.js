// A quiet original bell cue, only after a trusted gesture and while a local
// server-provided bell direction is audible. No audio download or new loop.
import {loadSettings} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
export function createBellCue(){
 const prefs=loadSettings();let context,last=-Infinity;
 const enabled=()=>prefs.soundEnabled&&prefs.combatVolume>0;
 function unlock(){
  if(!enabled())return;
  try{
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!Audio)return;
   context??=new Audio();
   if(context.state!=='running')context.resume().catch(()=>{});
  }catch{}
 }
 function receive(sounds){
  if(!enabled()||context?.state!=='running'||document.hidden||!sounds.some(s=>s.kind==='bell'))return;
  const now=context.currentTime;
  if(now-last<4.5)return;
  last=now;
  const level=.16*prefs.combatVolume/100;
  try{
   for(const [freq,amp,decay] of [[392,1,1.25],[981,.32,.78],[1568,.09,.42]]){
    const tone=context.createOscillator(),gain=context.createGain();
    tone.type='sine';tone.frequency.value=freq;
    gain.gain.setValueAtTime(level*amp,now);gain.gain.exponentialRampToValueAtTime(.0001,now+decay);
    tone.connect(gain);gain.connect(context.destination);
    tone.start(now);tone.stop(now+decay+.03);
    tone.onended=()=>{tone.disconnect();gain.disconnect();};
   }
  }catch{}
 }
 return {unlock,receive};
}
