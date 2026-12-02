import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {animalAssetProjection} from '../src/index.js';
const root=process.env.ARKHE_ROOT;
function parseGLB(b){
 assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const size=b.readUInt32LE(12);assert.equal(b.toString('ascii',16,20),'JSON');assert.ok(20+size+8<=b.length);
 const doc=JSON.parse(b.toString('utf8',20,20+size));const offset=20+size;assert.equal(b.toString('ascii',offset+4,offset+8),'BIN\0');assert.equal(offset+8+b.readUInt32LE(offset),b.length);return doc;
}
test('NATURA actual ARKHE historical assets, named joints and brown mammoth coat',async t=>{
 if(!root){if(process.env.REQUIRE_ARKHE==='1')throw Error('ARKHE_ROOT required');t.skip('ARKHE_ROOT not configured');return;}
 for(const species of ['mammoth','bird','fish','wolf']){
  const p=animalAssetProjection({species,agentId:1,pose:{action:'feed',moving:true,meters:.3,time:1}}),b=await readFile(resolve(root,'web/assets/models',p.asset.file));
  const sha=createHash('sha256').update(b).digest('hex');assert.equal(sha,p.asset.sha256,species+' asset drift: review geometry before changing pin');
  const g=parseGLB(b),names=new Set(g.nodes.map(n=>n.name));
  for(const name of Object.keys(p.localEulerXYZ))assert.ok(names.has(name),species+' missing '+name);
  for(const r of p.graph.regions)assert.ok(names.has(species==='fish'&&r.id==='head'?'eye right':r.id),species+' missing region '+r.id);
  if(species==='mammoth'){
   const fur=g.materials.find(m=>m.name==='mammothFur'),cards=g.materials.find(m=>m.name==='furCards'),rgb=fur?.pbrMetallicRoughness?.baseColorFactor;
   assert.ok(rgb&&rgb[0]>rgb[1]&&rgb[1]>rgb[2]&&rgb[0]<.6,'historical brown base coat');
   assert.equal(cards?.alphaMode,'MASK');assert.ok(cards?.doubleSided);
   for(const m of [fur,cards]){const tex=g.textures[m.pbrMetallicRoughness.baseColorTexture.index],image=g.images[tex.source],view=g.bufferViews[image.bufferView];assert.equal(image.mimeType,'image/png');assert.ok(view.byteLength>0);}
  }
  t.diagnostic(JSON.stringify({species,asset:p.asset.file,sha256:sha,bytes:b.length,animatedNodes:Object.keys(p.localEulerXYZ),materials:g.materials.length}));
 }
});
