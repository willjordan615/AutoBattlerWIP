import {workerData} from 'node:worker_threads';
import {sealLandscape} from '../../server/extraction-terrain.js';
import {bakeObstacleIndex} from '../../src/engine/baked-obstacle-index.js?v=navmesh1';
import {enableIndexedLines} from '../../src/engine/indexed-lines.js?v=engine-360-r16';

const arena=sealLandscape(workerData.arena);
bakeObstacleIndex(arena);
enableIndexedLines(arena);
await import('../../server/movement-worker.js');
