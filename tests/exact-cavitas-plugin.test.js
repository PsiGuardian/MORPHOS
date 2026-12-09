import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,copyFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {manifest} from '../plugin.js';
const root=fileURLToPath(new URL('../',import.meta.url));
test('CAVITAS selective ABI: decoded mesh and segment queries in isolated profile',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'morphos-cavitas-'));
 try{
  const symbols=['admitDecodedConvexMesh','buildExactBoundary','observeExactSegment'];const rows=symbols.map(s=>manifest.capabilities.find(r=>r.id==='geometry.'+s));assert.ok(rows.every(Boolean));
  const files=new Set(['plugin.js',...rows.flatMap(r=>[r.module,...r.dependencies])]);assert.equal(files.size,6);assert.ok(files.has('src/geometry/exact-rational.js'));await writeFile(join(dir,'package.json'),JSON.stringify({type:'module'}));
  for(const file of files){assert.ok(manifest.vendorFiles.includes(file));const dest=join(dir,file);await mkdir(dirname(dest),{recursive:true});await copyFile(join(root,file),dest);}
  const plugin=await import(pathToFileURL(join(dir,'plugin.js')).href),[admit,boundary,segment]=await Promise.all(rows.map(r=>plugin.loadCapability(r.id)));
  const h=admit({id:'tet',materialRef:{id:'stone',revision:1},positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]});assert.deepEqual(segment(boundary([h]),[-1,0,0],[2,0,0]).occupied,[{lo:{n:1n,d:3n},hi:{n:2n,d:3n}}]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
