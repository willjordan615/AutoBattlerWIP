// Exact approved raster badges; numerals are live text, never baked into the art.
export function medalFor(placement){return placement===1?'gold':placement===2?'silver':placement===3?'bronze':'participant';}
export function championMedal(doc,placement,{wins=null,played=null,eventId=null,className=''}={}){
 const medal=medalFor(placement),label=(eventId?eventId+' · ':'')+(placement?'#'+placement+' · ':'')+medal+(Number.isInteger(wins)?' · '+wins+' wins'+(Number.isInteger(played)?' of '+played:''):'');
 const badge=doc.createElement('span');badge.className='champion-medallion'+(className?' '+className:'');badge.dataset.medal=medal;badge.title=label;badge.setAttribute('role','img');badge.setAttribute('aria-label',label);
 const img=doc.createElement('img');img.src=new URL('../../assets/art/champions-medals/'+medal+'.webp',import.meta.url).href;img.alt='';img.width=128;img.height=128;img.draggable=false;badge.append(img);
 if(Number.isInteger(wins)){const number=doc.createElement('span');number.className='champion-medallion-number';number.textContent=String(wins);number.setAttribute('aria-hidden','true');badge.append(number);}
 return badge;
}
