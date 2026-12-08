import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {admitExactConvexCell,projectExactConvexCell} from '../src/geometry/exact-convex.js';
const root=process.env.HYDROS_ROOT;
const hashes={'convex-contact.js':'eb2dc8c0561a3abc45213fa1bac8de1094ad5988','numeric-kernel.js':'c2d545a7936e33734b6c9c9f2309a8efaceeecd3'};
test('CAVITAS native HYDROS pair queries: bridge passage, pillar impact and false solid envelope',{skip:!root},async()=>{
 for(const [p,sha] of Object.entries(hashes)){const b=readFileSync(resolve(root,p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,p);}
 const {convexCollision,convexMassProperties}=await import(pathToFileURL(resolve(root,'convex-contact.js')).href);
 const box=(id,o,s)=>{const h=admitExactConvexCell({version:1,id,materialRef:{id:'stone',revision:1},vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(v=>v.map((x,i)=>o[i]+s[i]*x)),faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]});const p=projectExactConvexCell(h,{maxErrorM:0}),massKg=2,m=convexMassProperties(p.vertices,p.triangles,massKg);return {id,massKg,positionM:m.centreOfMassM,orientation:[1,0,0,0],shape:{kind:'convex',vertices:p.vertices,triangles:p.triangles}};};
 const cells=[box('left',[0,0,0],[1,2,3]),box('right',[3,0,0],[1,2,3]),box('top',[1,0,2],[2,2,1])],envelope=box('envelope',[0,0,0],[4,2,3]);
 const probe=p=>({id:'probe',massKg:1,positionM:p,orientation:[1,0,0,0],shape:{kind:'sphere',radiusM:.25}});
 for(let i=0;i<=16;i++){const p=probe([2,-1+i/4,1]);assert.ok(cells.every(c=>convexCollision(c,p).status==='separated'));}
 const wall=convexCollision(cells[0],probe([.9,1,1])),roof=convexCollision(cells[2],probe([2,1,1.9])),falseHit=convexCollision(envelope,probe([2,1,1]));console.log({wall:wall.status,roof:roof.status,falseHit:falseHit.status});assert.equal(wall.status,'penetrating');assert.equal(roof.status,'penetrating');assert.equal(falseHit.status,'penetrating');
});
