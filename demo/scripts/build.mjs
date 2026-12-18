import {cp,copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,basename} from 'node:path';

const demo=fileURLToPath(new URL('../',import.meta.url));
const out=join(demo,'dist');
await mkdir(out,{recursive:true});
await cp(join(demo,'../public'),out,{recursive:true});
const source=process.env.HEAD||process.env.BRANCH;
if(!process.env.NETLIFY||source==='codex/mesas-3d'||process.env.REVIEW_ID==='3'){
  await cp(join(demo,'public'),out,{recursive:true,filter:path=>basename(path)!=='covers'});
  for(const name of ['table-actions.mjs','web-preview.js']){
    await copyFile(join(demo,'scripts',name),join(out,'mesa',name));
  }
  const page=join(out,'index.html');
  const html=await readFile(page,'utf8');
  await writeFile(page,html.replace('<head>','<head>\n<meta name="ibg-preview" content="mesas-3d">'));
  console.log('Mesas 3D con datos de /api/state y pruebas en esta pestaña');
}
