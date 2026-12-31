import {readVoiceStyle,saveVoiceStyle,voiceStyles} from './armory-voice-style.js?v=voice5';
import {createOrderVoice} from './expedition/order-voice.js?v=voice5';
// The Voice disclosure shares the main Armory accordion; preferences stay per chassis.
export function bindArmoryVoice(root,currentRole,{makeVoice=createOrderVoice,storage=globalThis.localStorage}={}){
 const choices=[...root.querySelectorAll('#armoryVoiceStyle [data-voice-style]')].filter(b=>Object.hasOwn(voiceStyles,b.dataset.voiceStyle));
 const preview=root.querySelector('#armoryVoicePreview'),status=root.querySelector('#armoryVoiceStatus');
 if(!choices.length||!preview||!status)return {update(){},stop(){}};
 const voice=makeVoice();
 let previousRole;
 function message(text=''){status.textContent=text;status.hidden=!text;}
 function update(){
  const role=currentRole();
  if(previousRole!==role){voice.stop();message();previousRole=role;}
  const selected=readVoiceStyle(role,storage);
  for(const button of choices)button.setAttribute('aria-pressed',String(button.dataset.voiceStyle===selected));
 }
 for(const button of choices){
  button.disabled=false;
  button.onclick=()=>{
   voice.clear();
   const saved=saveVoiceStyle(currentRole(),button.dataset.voiceStyle,storage);
   update();message(saved?'':'Voice choice could not be saved.');
  };
 }
 preview.onclick=()=>{voice.clear();message(voice.play(currentRole())?'':'Enable interface sound to preview.');};
 preview.disabled=false;
 update();
 return {update,stop:voice.stop};
}
