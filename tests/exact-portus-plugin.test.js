import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,copyFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {manifest} from '../plugin.js';
const root=fileURLToPath(new URL('../',import.meta.url));
test('PORTUS selective ABI: isolated profile loads only exact geometry dependencies',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'morphos-portus-'));
 try{
  const symbols=['admitExactConvexCell','diagnoseExactConvexCell','splitExactConvexCell','projectExactConvexCell'];
  const rows=symbols.map(s=>manifest.capabilities.find(r=>r.id==='geometry.'+s));assert.ok(rows.every(Boolean));
  const files=new Set(['plugin.js',...rows.flatMap(r=>[r.module,...r.dependencies])]);assert.equal(files.size,6);assert.ok(files.has('src/geometry/exact-rational.js'));
  await writeFile(join(dir,'package.json'),JSON.stringify({type:'module'}));
  for(const file of files){assert.ok(manifest.vendorFiles.includes(file));const dest=join(dir,file);await mkdir(dirname(dest),{recursive:true});await copyFile(join(root,file),dest);}
  const plugin=await import(pathToFileURL(join(dir,'plugin.js')).href),loaded=await Promise.all(rows.map(r=>plugin.loadCapability(r.id)));assert.ok(loaded.every(fn=>typeof fn==='function'));
  const [admit,diagnose,split,project]=loaded,c={version:1,id:'tet',materialRef:{id:'stone',revision:1},vertices:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],faces:[[0,2,1],[0,1,3],[0,3,2],[1,2,3]]},h=admit(c);
  assert.equal(diagnose(c).admission,'admitted');const b=split(h,{normal:[1,0,0],offsetM:.5});assert.deepEqual(b.afterM3,{n:1n,d:6n});assert.equal(project(h,{maxErrorM:0}).triangles.length,4);assert.equal(await plugin.loadCapability(rows[1].id),diagnose);
 }finally{await rm(dir,{recursive:true,force:true});}
});
