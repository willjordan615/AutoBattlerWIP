// Scoped styles for the embedded Armory workbench. Preserve cascade order.
export const ARMORY_SCENE_STYLES=`
 :host{display:block;color:var(--ui-text,var(--paper));font:12px/1.2 system-ui,sans-serif;--rail-width:clamp(150px,47%,380px);--footer-height:68px}
 *,*::before,*::after{box-sizing:border-box}
 main.armory-page,.armory-page .armory-panel{display:block!important;position:relative;width:100%;max-width:none;height:100%;min-height:0;margin:0!important;padding:0!important;overflow:hidden;background:none;border:0;box-shadow:none}
 .armory-page .armory-heading-block{position:absolute;top:0;left:0;right:0;z-index:4;display:flex;align-items:center;gap:5px;padding:3px 5px;height:36px;pointer-events:auto}
 .armory-page .armory-header{display:contents}.armory-page .armory-header h1{font:600 15px/1 var(--heading);margin:0;white-space:nowrap}.armory-page .armory-header p{display:none}
 .armory-page .armory-back{order:3;display:flex;align-items:center;justify-content:center;height:28px;min-height:28px!important;margin:0!important;padding:3px 8px!important;font:600 12px/1 var(--heading)!important;white-space:nowrap}
 .armory-page .armory-mode-tabs{order:2;flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:0!important}
 .armory-page .armory-mode-tabs button{height:28px;min-height:28px!important;padding:2px!important;font:600 12px/1 var(--heading)!important;margin:0!important}
 .armory-catalog-dock{position:absolute;top:40px;right:0;bottom:calc(var(--footer-height) + 4px);width:var(--rail-width);z-index:2;pointer-events:auto;padding:4px;display:flex;flex-direction:column;min-height:0;overflow:hidden}
 .armory-page .armory-selection-top{display:flex;flex-direction:column;gap:4px;min-width:0;min-height:0;margin:0!important;padding:0!important;overflow:auto;scrollbar-width:thin}
 .armory-page .armory-catalog-dock{bottom:auto;max-height:calc(100% - 44px - var(--footer-height));height:auto}
 .armory-group{min-width:0;margin:0}
 .armory-page .armory-group>summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none;min-height:30px;padding:5px 7px;font:600 13px/1.1 var(--heading)}
 .armory-group>summary::-webkit-details-marker{display:none}
 .armory-group>summary::after{content:'▾';font:14px/1 system-ui}
 .armory-group[open]>summary::after{content:'▴'}
 .armory-group[open]>.armory-cycles{padding-top:3px}
 .armory-page .armory-fit-content>.armory-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin:0 0 3px}
 .armory-page .armory-fit-content>.armory-face-tabs{grid-template-columns:repeat(4,minmax(0,1fr))}
 .armory-page .armory-fit-content>.armory-tabs button{min-height:25px!important;height:25px;font:600 11px/1 var(--heading);padding:2px;margin:0}
 .armory-page .armory-fit-toggle[open]{width:min(100%,540px);margin-inline:auto}
 .armory-page .armory-fit-content>.armory-stage{margin-bottom:4px}
 .armory-cycles{display:flex;flex-direction:column;gap:3px;flex:1;min-height:0;overflow:auto;scrollbar-width:thin}
 .armory-cycle[hidden],.armory-tabs [hidden]{display:none!important}
 .armory-cycle{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;gap:2px;min-height:31px;height:34px;flex:none;max-height:48px}
 .armory-page .armory-cycle button{margin:0!important;padding:1px!important;min-width:0;min-height:0!important;max-height:none;height:100%;font:600 18px/1 system-ui!important}
 .armory-page .armory-cycle [data-cycle-select]{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:1px;overflow:hidden}
 .armory-cycle [data-cycle-select] span{font:600 12px/1.1 var(--heading);white-space:nowrap}
 .armory-cycle output{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:10px/1.1 system-ui;color:var(--ui-muted)}
 .armory-cycle [aria-pressed=true] output{color:var(--ui-text)}
 .armory-page .armory-body-picker{display:none!important}
 .armory-page .armory-skin{margin:0!important;padding:0!important;background:none;border:0;min-width:0}
 .armory-page .armory-skin .armory-personal-row{display:block}
 .armory-page .armory-skin .armory-personal-row>span{display:none}
 .armory-page .armory-color-cycle{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;gap:2px;margin:0;min-width:0}
 .armory-page .armory-color-cycle button{min-height:27px!important;height:27px;width:28px;padding:0;margin:0;font-size:17px}
 .armory-page .armory-color-cycle output{min-width:0!important;font-size:10px;gap:2px;white-space:nowrap;overflow:hidden}
 .armory-page .armory-color-cycle output span:first-child{width:12px;height:12px}
 .armory-page .armory-weapon{display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:0}
 .armory-page .armory-weapon button{min-height:25px!important;height:25px;padding:2px;font:600 11px/1 var(--heading)}
 .armory-footer{position:absolute;bottom:0;left:0;right:0;height:var(--footer-height);padding:3px;display:flex;flex-direction:column;gap:3px;pointer-events:auto;background:var(--surface-grain),var(--ui-plate);border:1px solid var(--ui-line);border-radius:6px;box-shadow:var(--ui-panel-depth);z-index:4}
 .armory-page #choices.armory-roles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin:0!important}
 .armory-page #choices.armory-roles>.chassis-choice{height:27px!important;min-height:27px!important;padding:1px!important;justify-content:center;align-items:center;margin:0!important}
 .armory-page #choices.armory-roles>.chassis-choice::before{display:none!important}
 .armory-page #choices.armory-roles>.chassis-choice strong{font:600 12px/1 var(--heading)!important}
 .armory-page .armory-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:0!important;gap:3px}
 .armory-page .armory-actions button,.armory-page .armory-arena-actions button{height:29px;min-height:29px!important;font:600 12px/1 var(--heading)!important;padding:2px!important;margin:0!important}
 .armory-page .armory-preview-column{display:block;position:absolute;left:0;right:0;bottom:calc(var(--footer-height) + 4px);top:auto;z-index:3;width:auto;max-width:none;padding:0;overflow:visible;pointer-events:none}
 .armory-page .armory-fit-toggle{position:relative;width:min(100%,400px);margin:auto;pointer-events:none}
 .armory-page .armory-fit-toggle>summary{width:max-content;max-width:100%;margin:auto;cursor:pointer;list-style:none;padding:5px 14px;pointer-events:auto;font:600 12px/1.1 var(--heading);white-space:nowrap}
 .armory-page .armory-fit-toggle>summary::-webkit-details-marker{display:none}
 .armory-page .armory-fit-toggle:not([open]){width:calc(100% - var(--rail-width) - 4px);margin-left:0}
 .armory-page .armory-fit-toggle[open]{pointer-events:auto}
 .armory-page .armory-fit-toggle[open]>summary{width:100%;text-align:center}
 .armory-fit-content{max-height:var(--fit-max,210px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:4px}
 .armory-page #preview,.armory-page #arenaCosmeticPreview{display:none!important}
 .armory-page .armory-stage{background:none;border:0;box-shadow:none;padding:0;overflow:visible}
 .armory-page .armory-fit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5px;align-items:center;padding:0}
 .armory-page .armory-figure{justify-content:center;gap:5px}
 .armory-page .armory-nudge{padding:3px}.armory-page .armory-nudge h2{font-size:12px;margin:0}.armory-page .armory-nudge strong{font-size:10px;min-height:0}
 .armory-page .armory-nudge output{margin:2px 0;font-size:10px}.armory-page .armory-dpad{grid-template-rows:repeat(3,25px);gap:2px}
 .armory-page .armory-dpad button{height:25px;min-height:25px!important;font-size:16px;padding:0}
 .armory-page .armory-nudge select{min-height:25px!important;font-size:10px;padding:2px}.armory-page .armory-nudge label{margin:2px 0}
 .armory-page .armory-piece-scale{margin:0;max-width:none;grid-template-columns:29px minmax(0,1fr) 29px}
 .armory-page .armory-piece-scale button{min-height:29px!important;height:29px}
 .armory-page .armory-team{padding:3px 0;gap:4px}.armory-page .armory-team>span{font-size:10px}
 .armory-page .armory-swatches{gap:3px}.armory-page .armory-swatches button{width:20px;min-height:20px!important;height:20px}
 .armory-page .armory-status{min-height:0;font-size:10px;line-height:1.1;margin:2px 0}
 .armory-page .armory-personal{margin:2px 0;padding:2px;font-size:11px}.armory-page .armory-personal-row{gap:3px}
 .armory-page .armory-selection-bottom{display:block;min-width:0;margin:0;padding:0}
 .armory-page .armory-gear{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;max-height:none;overflow:visible}
 .armory-page .armory-gear .armory-item{min-height:48px;padding:2px;gap:2px}.armory-page .armory-item canvas,.armory-page .armory-empty{max-width:30px}
 .armory-page .armory-item span:not(.armory-empty){font-size:10px}
 .armory-page .armory-page-nav button{min-height:26px!important;height:26px;width:32px;padding:0}
 .armory-page .armory-browse-tools input,.armory-page .armory-browse-tools button,.armory-page .armory-browse-info button{min-width:0;min-height:27px!important;height:27px;font-size:10px;padding:2px}
 .armory-page .option-group{margin:3px 0;padding:0}.armory-page .option-group>summary{font-size:11px;padding:4px}
 .armory-page .option-content select,.armory-page .option-content button{min-height:27px!important;padding:3px;font-size:11px}
 .armory-page .armory-arena-panel{position:absolute;bottom:0;left:0;right:0;height:var(--arena-controls-height,38%);display:block;padding:5px;overflow:auto;overscroll-behavior:contain;pointer-events:auto}
 .armory-page .armory-arena-preview{position:static}.armory-page .armory-arena-stage{display:none}
 .armory-page .armory-arena-field{gap:2px;font-size:11px}.armory-page .armory-arena-field select{min-height:29px!important;padding:3px;font-size:11px}
 .armory-page .armory-arena-fields{gap:4px;margin:3px 0}
 .armory-page .armory-arena-note,.armory-page .armory-arena-equipped{font-size:10px;margin:3px 0}
 @media(orientation:landscape) and (min-width:500px){
  :host{--rail-width:clamp(250px,46%,440px);--footer-height:35px}
  .armory-footer{flex-direction:row;align-items:center}.armory-footer>#choices,.armory-footer>.armory-actions{flex:1;min-width:0}
  .armory-cycles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:34px}
  .armory-cycle{max-height:none;grid-template-columns:24px minmax(0,1fr) 24px}
  .armory-page .armory-arena-panel{top:40px;left:auto;right:0;bottom:0;width:var(--rail-width);height:auto}
  .armory-page .armory-fit-toggle{margin-left:0;width:min(calc(100% - var(--rail-width) - 5px),400px)}
 }
 @media(max-width:350px){.armory-cycle{grid-template-columns:23px minmax(0,1fr) 23px}.armory-cycle [data-cycle-select] span{font-size:11px}.armory-cycle output{font-size:9px}.armory-page .armory-gear{grid-template-columns:repeat(3,minmax(0,1fr))}}
 /* Shallow fitting tray. Preserve the stage's shared materials and put all
    secondary tools behind an explicit disclosure. */
 .armory-page .armory-fit-toggle[open]{width:min(100%,360px);margin-inline:auto}
 .armory-page .armory-fit-toggle[open]>summary{min-height:24px;padding:3px 8px;line-height:1}
 .armory-page .armory-fit-content{padding:3px;max-height:var(--fit-max,210px)}
 .armory-adjust-controls{display:grid;grid-template-columns:minmax(0,1fr) 82px;gap:6px;align-items:center}
 .armory-adjust-settings{display:flex;flex-direction:column;gap:3px;min-width:0}
 .armory-adjust-line{display:grid;grid-template-columns:minmax(0,1fr) 65px;gap:3px}
 .armory-page .armory-adjust-line select{height:25px;min-height:25px!important;padding:1px 3px;margin:0;font:11px/1 system-ui;min-width:0;width:100%}
 .armory-page .armory-adjust-controls .armory-piece-scale{display:grid;grid-template-columns:27px minmax(0,1fr) 27px;gap:3px;max-width:none;width:100%;margin:0}
 .armory-page .armory-adjust-controls .armory-piece-scale button{height:25px;min-height:25px!important;width:27px;margin:0;padding:0;font:600 17px/1 system-ui}
 .armory-adjust-controls .armory-piece-scale span{display:none}
 .armory-adjust-controls .armory-piece-scale output{font-size:12px;line-height:1}
 .armory-adjust-info{display:flex;gap:4px;justify-content:space-between;min-width:0;color:var(--ui-muted);font:10px/1.2 system-ui}
 .armory-adjust-info strong{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:400}
 .armory-adjust-info output{white-space:nowrap;margin:0}
 .armory-page .armory-adjust-controls .armory-dpad{display:grid;grid-template-columns:repeat(3,26px);grid-template-rows:repeat(3,24px);gap:2px;margin:0;width:82px}
 .armory-page .armory-adjust-controls .armory-dpad button{height:24px;min-height:24px!important;width:26px;min-width:0;margin:0;padding:0;font:600 15px/1 system-ui}
 .armory-page .armory-adjust-more{margin:2px 0 0;padding:0;border:0}
 .armory-page .armory-adjust-more>summary{min-height:18px;padding:2px 5px;font:10px/1.1 system-ui}
 .armory-page .armory-adjust-more[open] .armory-selection-bottom{display:block}
 @media(orientation:landscape) and (min-width:500px){.armory-page .armory-fit-toggle[open]{width:min(100%,360px);margin-inline:auto}}
 /* Floating fitting controls, not a panel. Use the same surface treatment
    as the main menu on individual controls, leaving the arena unobstructed. */
 .armory-menu-workbench.armory-page .armory-fit-toggle[open]{width:min(calc(100% - 8px),248px);margin-inline:auto;background:none!important;border:0!important;box-shadow:none!important;padding:0}
 .armory-menu-workbench.armory-page .armory-fit-toggle[open]>summary{width:max-content;min-height:24px;padding:3px 12px;margin:0 auto 3px}
 .armory-menu-workbench.armory-page .armory-fit-content{background:none!important;border:0!important;box-shadow:none!important;padding:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 .armory-adjust-controls{grid-template-columns:minmax(0,1fr) 82px;gap:6px;align-items:center}
 .armory-adjust-line{display:block}
 .armory-adjust-selection{display:grid;grid-template-columns:26px minmax(0,1fr) 26px;gap:2px;align-items:center}
 .armory-menu-workbench.armory-page .armory-adjust-selection button{height:26px;min-height:26px!important;padding:0;margin:0;font:600 18px/1 system-ui}
 .armory-adjust-selection output,.armory-adjust-controls .armory-piece-scale>div{display:flex;justify-content:center;align-items:center;min-height:25px;background:var(--surface-grain),var(--ui-control);border:1px solid var(--ui-line);border-radius:4px;box-shadow:var(--ui-bevel);color:var(--ui-text);font:600 11px/1 var(--heading);white-space:nowrap;min-width:0}
 .armory-adjust-controls .armory-piece-scale output{color:var(--ui-text)}
 .armory-adjust-info{display:none}
 .armory-menu-workbench.armory-page .armory-adjust-more{background:none!important;box-shadow:none!important;margin:2px 0 0}
 .armory-menu-workbench.armory-page .armory-adjust-more>summary{width:max-content;min-height:18px;margin:auto;padding:2px 6px}
 .armory-menu-workbench.armory-page .armory-adjust-more[open]{background:var(--surface-grain),var(--ui-plate)!important;border:1px solid var(--ui-line);padding:4px;max-height:none;overflow:visible}
 [hidden]{display:none!important}
 `;
