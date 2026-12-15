// Authored pump pose sequence.
export const pump=({ranged,crouch,raised,proud})=>[crouch,{...raised,near:2.05,upperY:1,bodyLift:ranged?6:12},proud];
