// Each fighter commits on arrival. Preferences remain editable during the countdown.
export const exitSeconds=30;
export const exitTimeLeft=progress=>Math.max(0,Math.ceil(exitSeconds-progress-1e-8));
export const allowedDuringExit=action=>['Activity','Stance','Priority','Default','Relation','Inherit','Extract'].includes(action);
