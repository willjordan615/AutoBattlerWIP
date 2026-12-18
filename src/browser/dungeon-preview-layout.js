// Public preview is a presentation of the same diagnostic controller.
// Move existing nodes rather than replacing inputs or duplicating handlers.
export function arrangeDungeonPreview(root,{canvas,zoom,stress,execution,benchmarkLabel}){
 const $=id=>root.querySelector('#'+id),main=root.querySelector('main'),controls=main.querySelector('.controls');
 main.dataset.dungeonPreview='true';
 const style=document.createElement('style');
 style.textContent=`
 main[data-dungeon-preview]{--dp-border:#806f4e;--dp-ink:#e9dfc7;--dp-muted:#b5b3a7;display:flex;flex-direction:column;gap:7px;max-width:760px;width:100%;min-height:0;padding:8px;color:var(--dp-ink);font-family:system-ui,sans-serif}
 main[data-dungeon-preview] header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0}
 main[data-dungeon-preview] h1{font-family:Georgia,serif;font-size:1.3rem;color:var(--dp-ink);line-height:1.2}
 main[data-dungeon-preview] header a{font-size:.85rem;color:#e0c68e;text-decoration:none;border:1px solid var(--dp-border);border-radius:6px;padding:8px 10px;white-space:nowrap}
 main[data-dungeon-preview] canvas{display:block;width:auto;max-width:100%;height:auto;max-height:46dvh;align-self:center;object-fit:contain;border:1px solid var(--dp-border);border-radius:7px;background:#19263a}
 main[data-dungeon-preview] #scaleMetrics{background:#202b30;border:1px solid #4b514a;border-radius:6px;padding:7px 9px;color:#e9dfc7;font-size:.76rem;line-height:1.5;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
 main[data-dungeon-preview] #status{font-size:.78rem;font-weight:600;color:#d9c38b}
 main[data-dungeon-preview] .preview-zoom{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px}
 main[data-dungeon-preview] .preview-zoom input{width:100%;min-width:0;accent-color:#c9ad76;touch-action:pan-y}
 main[data-dungeon-preview] button,main[data-dungeon-preview] select{font:inherit;font-size:.84rem;min-height:38px;padding:7px 9px;color:var(--dp-ink);background:linear-gradient(#303d43,#202c32);border:1px solid var(--dp-border);border-radius:6px}
 main[data-dungeon-preview] button:active{background:#514a37}
 main[data-dungeon-preview] button:disabled{opacity:.45}
 main[data-dungeon-preview] .preview-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px}
 main[data-dungeon-preview] #stressDemo{grid-column:1/-1;border-color:#c5aa72;font-weight:650}
 main[data-dungeon-preview] .preview-population{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center}
 main[data-dungeon-preview] .preview-population label{display:flex;align-items:center;gap:6px;font-size:.8rem;min-width:0}
 main[data-dungeon-preview] .preview-population select{min-width:0;width:100%}
 main[data-dungeon-preview] details{border-top:1px solid #424b49;padding:4px 0}
 main[data-dungeon-preview] summary{cursor:pointer;color:#d2bf94;font-size:.82rem;padding:7px 0}
 main[data-dungeon-preview] details .controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-items:start}
 main[data-dungeon-preview] details .controls label{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:.76rem;min-width:0}
 main[data-dungeon-preview] details .controls select{max-width:100%}
 main[data-dungeon-preview] #party{gap:5px}
 main[data-dungeon-preview] #party span{background:#263137;font-size:.75rem}
 main[data-dungeon-preview] #description,main[data-dungeon-preview] #telemetry{font-size:.75rem;color:var(--dp-muted);line-height:1.4}
 @media(orientation:landscape) and (max-height:550px){
 main[data-dungeon-preview]{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(210px,1fr);align-items:start;max-width:none}
 main[data-dungeon-preview]{gap:4px;padding:4px}
 main[data-dungeon-preview] button,main[data-dungeon-preview] select{min-height:30px;padding:4px 6px;font-size:.75rem}
 main[data-dungeon-preview] #scaleMetrics{padding:4px 6px;font-size:.69rem;line-height:1.25}
 main[data-dungeon-preview] header{grid-column:1/-1}
 main[data-dungeon-preview] canvas{grid-column:1;grid-row:2/8;max-height:68dvh;justify-self:center}
 main[data-dungeon-preview] #scaleMetrics,main[data-dungeon-preview] #status,main[data-dungeon-preview] .preview-zoom,main[data-dungeon-preview] .preview-actions,main[data-dungeon-preview] .preview-population,main[data-dungeon-preview] details,main[data-dungeon-preview] #rewards{grid-column:2}
 }`;
 main.prepend(style);
 const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
 const metrics=$('scaleMetrics');metrics.setAttribute('aria-label','Live performance and population');metrics.textContent='Starting live simulation…';
 const zoomRow=make('div','preview-zoom'),oldZoom=zoom.parentElement;
 const overview=make('button'),follow=make('button');
 overview.type=follow.type='button';overview.textContent='Overview';follow.textContent='Follow';
 const go=value=>{zoom.value=String(value);zoom.dispatchEvent(new Event('input',{bubbles:true}));};
 overview.onclick=()=>go(0);follow.onclick=()=>go(100);
 zoomRow.append(overview,zoom,follow);oldZoom.remove();
 // Set the label before reparenting: the detached action row is not queryable from root yet.
 const actions=make('div','preview-actions'),restart=$('restart');restart.textContent='Restart';actions.append($('pause'),restart,stress);
 const population=make('div','preview-population'),world=$('worldPreset'),worldLabel=world.closest('label');
 for(const option of world.options){const match=option.value.match(/^benchmark(\d+)$/);if(match)option.textContent=Number(match[1]).toLocaleString('en-US')+' actors';}
 worldLabel.firstChild.textContent='Population ';$('jump').textContent='Start';population.append(worldLabel,$('jump'));if(benchmarkLabel){benchmarkLabel.style.gridColumn='1/-1';population.prepend(benchmarkLabel);}
 const party=make('details'),partyTitle=make('summary');partyTitle.textContent='Party & expedition';party.append(partyTitle,$('description'),$('party'),$('telemetry'));
 const advanced=make('details'),advancedTitle=make('summary');advancedTitle.textContent='Advanced settings';advanced.id='previewAdvanced';advanced.append(advancedTitle,controls);
 // Camera mode is still synchronized with the slider for existing diagnostics.
 // Keep all inputs addressable by the original controller.
 main.append(metrics,canvas,zoomRow,$('status'),actions,population,$('rewards'),party,advanced);
}
