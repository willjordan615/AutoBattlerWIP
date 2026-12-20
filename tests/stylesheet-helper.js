import {fileURLToPath} from 'node:url';
import {readStaticFile} from '../server/stylesheet.js';

export async function stylesheet(name){
 return (await readStaticFile(fileURLToPath(new URL('../'+name,import.meta.url)))).toString();
}
