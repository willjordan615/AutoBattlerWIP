import {readVoiceStyle,saveVoiceStyle,voiceStyles} from './armory-voice-style.js?v=voices1';
import {createOrderVoice} from './expedition/order-voice.js?v=b910-audio';
// Reuses the existing personality disclosure in both Armory hosts.
export function bindArmoryVoice(root,currentRole,status){
 const category=root.querySelector('#emoteCategory');
 if(!category)return {update(){},stop(){}};
 const content=category.parentElement,summary=content.parentElement.querySelector('summary');
 if(summary)summary.textContent='Personality · Voice & emotes';
 const label=document.createElement('label'),select=document.createElement('select'),preview=document.createElement('button');
 label.htmlFor='armoryVoiceStyle';label.textContent='Voice style';
 select.id='armoryVoiceStyle';
 for(const [id,name] of Object.entries(voiceStyles))select.add(new Option(name,id));
 preview.type='button';preview.className='secondary';preview.textContent='Preview voice';
 content.prepend(label,select,preview);
 const voice=createOrderVoice();
 select.onchange=()=>{voice.clear();if(!saveVoiceStyle(currentRole(),select.value)){update();status.textContent='Voice choice could not be saved on this device.';}else status.textContent='Voice choice saved on this device.';};
 preview.onclick=()=>{voice.clear();if(!voice.play(currentRole()))status.textContent='Enable interface sound to preview the voice.';};
 function update(){select.value=readVoiceStyle(currentRole());}
 update();
 return {update,stop:voice.stop};
}

