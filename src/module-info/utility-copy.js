
export const details={
 "utility:coordinated":"While at least one other teammate is alive, gain 10% HP, damage, movement speed, attack frequency and reach. On losing the last teammate, the bonus expires and current HP scales to preserve its percentage. Defense and physical size unchanged. Allies prefer loose formation when not productively engaged. Unique per fighter; uses one utility slot.",
 'utility:dash':'Burst toward a favorable engagement position or escape concentrated pressure. Base cooldown: 5 seconds. A protected burst can cross damaging or lethal ground but must land safely and cannot cross solid walls.',
 'utility:dodge':'When an incoming projectile or committed melee swing threatens this fighter, roll sideways toward a safer position and briefly evade attacks. Base cooldown: 5 seconds; may interrupt an unfinished attack windup. Protected transit avoids ground damage and lethal terrain; landing must be safe.',
 'utility:backstep':'React to a predicted incoming hit by retreating to a safer position. No direct-attack invulnerability; may interrupt an unfinished attack. Protected transit avoids ground damage and lethal terrain; landing must be safe. Base cooldown: 5.5 seconds.',
 'utility:flank':'Reposition to gain attack access or a meaningful side angle. A successful landing grants one bonus attack without resetting the normal attack clock. Base cooldown: 6 seconds.',
 'utility:intercept':'Dash into an attack threatening an ally: brace during melee windup or intercept an incoming projectile. Negate the direct damage from the triggering hit to this fighter. Pierce can still reach the ally. Minimum movement budget 64 units, scaled by speed; necessary melee displacement costs twice its distance, increased by Resolve and bracing resistance. Base cooldown 4s; two copies or Pathfinder reduce it to 3s, both to 2.5s. Two copies increase movement budget by 50%.',
};
export const summaries={
 "utility:coordinated":"+10% general stats while an ally lives · unique",
 'utility:dash':'Pursuit or escape burst · 5s cooldown',
 'utility:dodge':'Reactive sideways dodge · brief evasion · 5s cooldown',
 'utility:backstep':'Reactive retreat · 5.5s cooldown',
 'utility:flank':'Reposition + bonus attack · 6s cooldown',
 'utility:intercept':'Interpose and block a hit for an ally · shared push budget · 4s cooldown',
};
