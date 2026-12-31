import {readVoiceStyle,saveVoiceStyle,voiceStyles} from './armory-voice-style.js?v=voice5';
import {createOrderVoice} from './expedition/order-voice.js?v=voice5';
// The voice picker is a primary Armory control, independent of fitting and emotes.
export function bindArmoryVoice(root,currentRole,{makeVoice=createOrderVoice,storage=globalThis.localStorage}={}){
 const select=root.querySelector('#armoryVoiceStyle'),preview=root.querySelector('#armoryVoicePreview'),status=root.querySelector('#armoryVoiceStatus');
 if(!select||!preview||!status)return {update(){},stop(){}};
 for(const [id,name] of Object.entries(voiceStyles))select.add(new Option(id==='auto'?'Auto':name,id));
 const voice=makeVoice();
 let previousRole;
 function message(text=''){status.textContent=text;status.hidden=!text;}
 function update(){
  const role=currentRole();
  if(previousRole!==role){voice.stop();message();previousRole=role;}
  select.value=readVoiceStyle(role,storage);
 }
 select.onchange=()=>{
  voice.clear();
  if(!saveVoiceStyle(currentRole(),select.value,storage)){update();message('Voice choice could not be saved.');}
  else message();
 };
 preview.onclick=()=>{voice.clear();message(voice.play(currentRole())?'':'Enable interface sound to preview.');};
 select.disabled=preview.disabled=false;
 update();
 return {update,stop:voice.stop};
}
