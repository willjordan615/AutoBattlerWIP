import {readFile} from 'node:fs/promises';
import {basename,dirname,resolve} from 'node:path';

export const stylesheetEntries=['style.css','presentation.css','game-shell.css','interface-polish.css'];

// Static hosts use the native imports. Railway joins the same ordered sources
// on a cache miss, before the existing ETag and compression steps.
export async function readStaticFile(file){
 if(!stylesheetEntries.includes(basename(file)))return readFile(file);
 const manifest=await readFile(file,'utf8');
 const group=basename(file,'.css');
 const parts=await Promise.all(manifest.trim().split(/\r?\n/).map(async line=>{
  const match=/^@import "\.\/styles\/([a-z-]+)\/([a-z-]+\.css)";$/.exec(line);
  if(!match||match[1]!==group)throw Error('Invalid stylesheet import in '+file+': '+line);
  const source=await readFile(resolve(dirname(file),'styles',group,match[2]),'utf8');
  return source.replaceAll('url("../../assets/','url("./assets/');
 }));
 return Buffer.from(parts.join(''));
}
