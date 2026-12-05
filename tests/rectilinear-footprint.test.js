import test from 'node:test';
import assert from 'node:assert/strict';
import {projectRectilinearFootprint as project} from '../src/geometry/rectilinear-footprint.js';
import {loadCapability} from '../plugin.js';
const base={startM:.5,endM:1.5,lateralM:.5,lengthM:1,widthM:1,grid:{originLongM:0,originCrossM:0,cellLengthM:1,cellWidthM:1}};
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const map=r=>new Map(r.contacts.map(c=>[`${c.i}:${c.j}`,c.areaDistanceM3]));
test('two cells: analytic triangle integrals and union, no boundary-only cells',()=>{
 const r=project(base);assert.equal(r.contacts.length,2);for(const [i,c] of r.contacts.entries()){assert.equal(c.i,i);assert.equal(c.j,0);near(c.areaDistanceM3,.5);near(c.sweptAreaM2,1);near(c.peakAreaM2,1);near(c.enterDistanceM,0);near(c.exitDistanceM,1);}near(r.areaDistanceResidualM3,0);near(r.sweptAreaResidualM2,0);
});
test('integrated measure conserves area times distance across asymmetry and reverse',()=>{
 for(const cellLengthM of [.1,.4,1])for(const cellWidthM of [.13,.5,1.2])for(const lengthM of [.15,.3,1])for(const widthM of [.12,.4,1]){
  const b={...base,startM:-1.17,endM:2.08,lateralM:-.26,lengthM,widthM,grid:{...base.grid,cellLengthM,cellWidthM}},r=project(b),rev=project({...b,startM:b.endM,endM:b.startM});
  near(r.areaDistanceResidualM3,0);near(r.sweptAreaResidualM2,0);const other=map(rev);assert.equal(r.contacts.length,rev.contacts.length);for(const c of r.contacts){near(c.areaDistanceM3,other.get(`${c.i}:${c.j}`));assert.ok(c.areaDistanceM3>0&&c.exitDistanceM>c.enterDistanceM&&c.peakAreaM2<=cellLengthM*cellWidthM+1e-10);}
 }
});
test('split travel at arbitrary intermediate centers: per-cell integral additive, no dependence on frame rate',()=>{
 const b={...base,startM:-.9,endM:4.7,lateralM:.13,lengthM:.31,widthM:.23,grid:{...base.grid,cellLengthM:.17,cellWidthM:.19}},whole=map(project(b)),sums=new Map();const cuts=[b.startM,-.24,.11,1.87,2.01,b.endM];for(let i=1;i<cuts.length;i++)for(const [key,value] of map(project({...b,startM:cuts[i-1],endM:cuts[i]})))sums.set(key,(sums.get(key)??0)+value);assert.equal(sums.size,whole.size);for(const [key,value] of whole)near(sums.get(key),value);
});
test('translation with grid origin, bounded candidate work, selective capability',async()=>{
 const b={...base,startM:-.25,endM:3.75,lateralM:.12,lengthM:.31,widthM:.25,grid:{...base.grid,cellLengthM:.12,cellWidthM:.17}},a=project(b),shift=800000,r=project({...b,startM:b.startM+shift,endM:b.endM+shift,lateralM:b.lateralM-shift,grid:{...b.grid,originLongM:shift,originCrossM:-shift}});const other=map(r);for(const c of a.contacts)near(c.areaDistanceM3,other.get(`${c.i}:${c.j}`),1e-8);assert.equal(a.candidates,r.candidates);assert.throws(()=>project({...base,endM:10000}),/budget/);assert.throws(()=>project({...base,maxCells:1}),/budget/);assert.throws(()=>project({...base,endM:.5}),/positive travel/);assert.throws(()=>project({...base,widthM:NaN}),/dimensions/);assert.equal(await loadCapability('geometry.projectRectilinearFootprint'),project);
});
test('stationary footprint: exact boundary, negative grid and area conservation',async()=>{
 const {sampleRectilinearFootprint:sample}=await import('../src/geometry/rectilinear-footprint.js');
 const grid={originLongM:0,originCrossM:0,cellLengthM:1,cellWidthM:1};const a=sample({centerM:.5,lateralM:.5,lengthM:1,widthM:1,grid});assert.deepEqual(a.cells,[{i:0,j:0,areaM2:1}]);
 const b=sample({centerM:0,lateralM:0,lengthM:1,widthM:1,grid});assert.equal(b.cells.length,4);for(const c of b.cells)near(c.areaM2,.25);near(b.areaResidualM2,0);
 for(const centerM of [-3.35,-.18,.19,4.2]){const r=sample({centerM,lateralM:-.26,lengthM:.31,widthM:.2,grid:{...grid,cellLengthM:.17,cellWidthM:.19}});near(r.areaResidualM2,0);assert.ok(r.cells.length<=r.candidates);}
 assert.throws(()=>sample({centerM:0,lateralM:0,lengthM:10,widthM:10,grid,maxCells:1}),/budget/);assert.equal(await loadCapability('geometry.sampleRectilinearFootprint'),sample);
});
