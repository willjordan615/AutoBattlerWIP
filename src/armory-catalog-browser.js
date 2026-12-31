import {WEAPON_SKINS} from './armory-weapon-cosmetics.js?v=b3-626';
// Equipment catalog filtering, pagination and persisted favorites.
import {FACE_ITEMS} from './armory-face-data.js?v=hardware-fit-643';
import {ARMORY} from './armory-data.js?v=hardware-fit-643';

export function createArmoryCatalogBrowser({$,getSlot,selected,lifetime,onFailure}){
 const favoriteKey='autobattler.armory.favorites.v1';
 const knownFavorites=new Set([...ARMORY.items,...FACE_ITEMS,...WEAPON_SKINS].map(item=>item.slot+':'+item.id));
 let favorites=new Set();
 try{const saved=JSON.parse(localStorage.getItem(favoriteKey)||'[]');if(Array.isArray(saved))favorites=new Set(saved.filter(id=>knownFavorites.has(id)));}catch{}
 const favoriteId=id=>getSlot()+':'+id;
 let gearPage=0;
 const wideCatalog=globalThis.matchMedia?.('(min-width:1200px)');
 const narrowCatalog=globalThis.matchMedia?.('(max-width:350px)');
 function filterGear(resetPage=false){
  if(resetPage)gearPage=0;
  const query=$('gearSearch').value.trim().toLowerCase(),only=$('favoritesOnly').getAttribute('aria-pressed')==='true';
  const tiles=Array.from($('gear').children),matches=[];
  for(const b of tiles){const liked=favorites.has(favoriteId(b.dataset.item));b.classList.toggle('is-favorite',liked);b.hidden=!!(query&&!b.dataset.name.includes(query)||only&&!liked);if(!b.hidden)matches.push(b);}
  const pageSize=wideCatalog?.matches?6:narrowCatalog?.matches?3:4;
  const pageCount=Math.max(1,Math.ceil(matches.length/pageSize));
  gearPage=Math.min(Math.max(0,gearPage),pageCount-1);
  for(const [i,b] of matches.entries())b.hidden=i<gearPage*pageSize||i>=(gearPage+1)*pageSize;
  $('gearCount').textContent=matches.length+' of '+tiles.length+' pieces';$('gearEmpty').hidden=matches.length!==0;
  $('gearPages').hidden=pageCount<=1;
  $('gearPageLabel').textContent=(gearPage+1)+' / '+pageCount;
  $('gearPrev').disabled=gearPage===0;$('gearNext').disabled=gearPage+1>=pageCount;
 }
 function markGear(){
  for(const b of $('gear').children)b.setAttribute('aria-pressed',String(b.dataset.item===selected()));
  const id=selected(),liked=!!id&&favorites.has(favoriteId(id)),star=$('favoritePiece');star.disabled=!id;star.setAttribute('aria-pressed',String(liked));star.textContent=liked?'★ Favorited':'☆ Favorite equipped';filterGear();
 }
 $('gearSearch').disabled=$('favoritesOnly').disabled=false;
 $('gearSearch').oninput=()=>filterGear(true);
 $('gearPrev').onclick=()=>{gearPage--;filterGear();};
 $('gearNext').onclick=()=>{gearPage++;filterGear();};
 for(const media of [wideCatalog,narrowCatalog])media?.addEventListener?.('change',()=>filterGear(true),{signal:lifetime.signal});
 $('favoritesOnly').onclick=()=>{const b=$('favoritesOnly');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));filterGear(true);};
 $('favoritePiece').onclick=()=>{const id=selected();if(!id||!knownFavorites.has(favoriteId(id)))return;const key=favoriteId(id);if(favorites.has(key))favorites.delete(key);else favorites.add(key);try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]));}catch{onFailure();}markGear();};
 return {filterGear,markGear,resetPage(){gearPage=0;}};
}
