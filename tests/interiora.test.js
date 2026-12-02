import test from 'node:test';
import assert from 'node:assert/strict';
import {proposeCompartments,proposeInteriora,compareInteriora} from '../src/index.js';
function fixture(revision=1,solid=.006,liquid=.003){
 const porosity=.4,volume=solid/(1-porosity)+Math.max(0,liquid-(solid/(1-porosity)-solid));
 const slot={id:'stock',kind:'bulk',positionM:[0,0,0],materialStocks:[],geometryModel:'reduced-column-volume',solidM3:solid,liquidM3:liquid,volumeM3:volume,capacityM3:1,porosity};
 return {worldId:'world',expectedRevision:revision,graph:{version:1,regions:[{id:'trunk',attachment:'trunk'}]},bindings:[{regionId:'trunk',attachmentId:'trunk',slotId:'stock',aspect:[2,1,1]}],observation:{schemaVersion:5,domain:'physical-world',revision,physicalTimeS:0,gravityMps2:[0,-9.81,0],bodies:[],slots:[slot],links:[],assemblies:[],grips:[],joints:[],actors:[],contacts:{status:'not-requested',points:[]},balances:{},unavailable:{}}};
}
test('C01 and C02 preserve reduced volume and partition without overlapping interiors',()=>{
 const input=fixture(),before=structuredClone(input),p=proposeCompartments(input),r=proposeInteriora(input).roots[0];
 assert.deepEqual(input,before);assert.ok(Math.abs(r.volumeM3-p.compartments[0].occupiedBulkM3)<1e-12);
 assert.ok(Math.abs(r.children.reduce((s,c)=>s+c.volumeM3,0)-r.volumeM3)<1e-12);
 for(const c of r.children){if(!c.geometry)continue;const v=c.geometry.maxM.reduce((n,x,i)=>n*(x-c.geometry.minM[i]),1);assert.ok(Math.abs(v-c.volumeM3)<1e-12);}
 for(let i=0;i<r.children.length;i++)for(let j=i+1;j<r.children.length;j++){const a=r.children[i].geometry,b=r.children[j].geometry;if(a&&b)assert.ok(a.maxM.some((x,k)=>x<=b.minM[k]||b.maxM[k]<=a.minM[k]));}
 assert.ok(r.interfaces.every(x=>x.flowM3ps===null&&x.pressurePa===null));
});
test('growth retains identifiers; stale revision and silent stock migration rejected',()=>{
 const a=proposeInteriora(fixture()),b=proposeInteriora(fixture(2,.012,.006));
 assert.deepEqual(a.roots[0].children.map(c=>c.id),b.roots[0].children.map(c=>c.id));
 assert.ok(compareInteriora(a,b).retained[0].deltaM3>0);assert.throws(()=>compareInteriora(b,a),/revision/);
 const changed=structuredClone(b);changed.roots[0].slotId='other';assert.throws(()=>compareInteriora(a,changed),/migration/);
});
test('unknown gas volume is not invented; inconsistent volume refused',()=>{
 const a=fixture();a.observation.slots[0].geometryModel='gas-volume-not-modeled';assert.equal(proposeInteriora(a).roots[0].geometry,null);
 const b=fixture();b.observation.slots[0].volumeM3=.5;assert.throws(()=>proposeCompartments(b),/partition/);
});
