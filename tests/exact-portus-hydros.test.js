import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {admitExactConvexCell,splitExactConvexCell,projectExactConvexCell} from '../src/geometry/exact-convex.js';
const root=process.env.HYDROS_ROOT;
const hashes={'convex-contact.js':'eb2dc8c0561a3abc45213fa1bac8de1094ad5988','convex-world-geometry.js':'dd13e5d82107974ea6885b25745228009f50d783','numeric-kernel.js':'c2d545a7936e33734b6c9c9f2309a8efaceeecd3'};
test('PORTUS native HYDROS: projected convex cells admitted by the actual mechanical geometry backend',{skip:!root},async()=>{
 for(const [p,sha] of Object.entries(hashes)){const b=readFileSync(resolve(root,p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,p);}
 const {prepareConvex}=await import(pathToFileURL(resolve(root,'convex-world-geometry.js')).href);
 const h=admitExactConvexCell({version:1,id:'a',materialRef:{id:'stone',revision:1},vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]});
 const s=splitExactConvexCell(h,{normal:[1,2,3],offsetM:1});
 for(const [handle,volume] of [[h,1],[s.negative,1/36]]){const p=projectExactConvexCell(handle,{maxErrorM:1e-15});assert.equal(p.physicalEvaluation,'not-performed');const g=prepareConvex({massKg:2,shape:{kind:'convex',vertices:p.vertices,triangles:p.triangles}});assert.ok(Math.abs(g.volumeM3-volume)<1e-12);assert.ok(g.inertia.flat().every(Number.isFinite));console.log('HYDROS native:',p.cellId,g.volumeM3,p.vertices.length,p.triangles.length);}
});
