// Epoch selects the geography. The independent map seed varies its details.
const standard=[[14,9],[41,16],[10,37],[43,43],[16,54]];
const control={anchors:standard,rows:[7,23,42,59],flood:4,woods:.36,cover:.085,crops:10};
export const profiles={
 Riverlands:control,
 Farmland:{...control,rows:[6,19,32,45,60],flood:2,cover:.045,crops:18,
  anchors:[[10,10],[42,15],[13,30],[40,46],[9,54]]},
 Blackwood:{...control,rows:[9,29,49,62],woods:.49,cover:.16,crops:5,
  anchors:[[12,13],[45,13],[10,44],[44,36],[14,55]]},
 Floodplain:{...control,rows:[7,33,58],flood:6,cover:.06,crops:7,
  anchors:[[10,10],[43,18],[9,34],[44,44],[10,54]]},
 'Fallen Borough':{...control,rows:[9,25,37,51,62],cover:.105,crops:4,
  anchors:[[14,21],[40,20],[12,33],[40,36],[14,45]]},
 Borderlands:{...control,rows:[5,18,49,62],flood:3,cover:.07,crops:6,
  anchors:[[11,7],[45,11],[7,32],[46,44],[8,55]]}
};
export const rotation=Object.keys(profiles);
export const archetypeAt=epoch=>rotation[epoch%rotation.length];
