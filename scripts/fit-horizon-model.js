import fs from 'node:fs';
import {fit} from './fit-draft-model.js';
import {summarizeHorizon} from './draft-horizon-trials.js';
const [out,...paths]=process.argv.slice(2);
const boards=paths.flatMap(p=>JSON.parse(fs.readFileSync(p,'utf8')).boards);
const models={horizon:fit(boards,{penalty:5,minBoards:5}),immediate:fit(boards.map(b=>({...b,options:b.options.map(o=>({...o,delta:o.immediateDelta}))})),{penalty:5,minBoards:5})};
fs.writeFileSync(out,'// Generated from independent paired draft continuations.\nexport const HORIZON_MODELS='+JSON.stringify(models)+';\n');
console.log('HORIZON_MODELS '+JSON.stringify(models));
console.log('TRAIN_SUMMARY '+JSON.stringify(summarizeHorizon(boards,models)));
