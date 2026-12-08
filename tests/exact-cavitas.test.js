import test from 'node:test';
import assert from 'node:assert/strict';
import {admitExactConvexCell as admit,admitDecodedConvexMesh as mesh,buildExactBoundary as boundary,observeExactSegment as segment,projectExactBoundary as project} from '../src/geometry/exact-convex.js';
const materialRef={id:'stone',revision:1};
const box=(id,o=[0,0,0],s=[1,1,1])=>({version:1,id,materialRef,vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(v=>v.map((x,i)=>o[i]+s[i]*x)),faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]});
const q=(n,d=1n)=>({n,d}),interval=(lo,hi)=>({lo,hi});
const bridge=()=>[box('left',[0,0,0],[1,2,3]),box('right',[3,0,0],[1,2,3]),box('top',[1,0,2],[2,2,1])].map(admit);
test('CAVITAS bridge: exact passage and occupied cross-section, no envelope filling',()=>{
 const b=boundary(bridge());assert.deepEqual(b.exactVolumeM3,q(16n));const pass=segment(b,[2,-1,1],[2,3,1]);assert.deepEqual(pass.occupied,[]);assert.deepEqual(pass.free,[{lo:q(0n),hi:q(1n),includeLo:true,includeHi:true}]);
 const cross=segment(b,[-1,1,1],[5,1,1]);assert.deepEqual(cross.occupied,[interval(q(1n,6n),q(1n,3n)),interval(q(2n,3n),q(5n,6n))]);assert.deepEqual(cross.free[1],{lo:q(1n,3n),hi:q(2n,3n),includeLo:false,includeHi:false});
 const roof=segment(b,[-1,1,2.5],[5,1,2.5]);assert.deepEqual(roof.occupied,[interval(q(1n,6n),q(5n,6n))]);assert.equal(roof.cellIntervals.length,3);
});
test('CAVITAS closed cavity, point, tangent and boundary segment',()=>{
 const b=boundary([box('floor',[0,0,0],[3,3,1]),box('roof',[0,0,2],[3,3,1]),box('front',[0,0,1],[3,1,1]),box('back',[0,2,1],[3,1,1]),box('left',[0,1,1]),box('right',[2,1,1])].map(admit));assert.deepEqual(b.exactVolumeM3,q(26n));
 const r=segment(b,[1.5,1.5,-1],[1.5,1.5,4]);assert.deepEqual(r.occupied,[interval(q(1n,5n),q(2n,5n)),interval(q(3n,5n),q(4n,5n))]);assert.equal(segment(b,[1.5,1.5,1.5],[1.5,1.5,1.5]).free.length,1);
 const c=boundary([admit(box('a'))]);assert.deepEqual(segment(c,[-1,1,0],[1,-1,0]).occupied,[interval(q(1n,2n),q(1n,2n))]);assert.deepEqual(segment(c,[0,0,0],[1,0,0]).occupied,[interval(q(0n),q(1n))]);assert.equal(segment(c,[0,0,0],[0,0,0]).free.length,0);
});
test('CAVITAS decoded mesh: exact seam welding, face provenance and rejection of concavity',()=>{
 const c=box('a'),ts=c.faces.flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]]),positions=Float32Array.from(ts.flatMap(t=>t.flatMap(i=>c.vertices[i]))),indices=Uint16Array.from({length:36},(_,i)=>i),h=mesh({id:'a',materialRef,positions,indices});assert.deepEqual(h.exactVolumeM3,q(1n));assert.deepEqual(boundary([h]).faces.map(f=>f.sources[0].face).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
 assert.throws(()=>mesh({id:'a',materialRef,positions,indices:indices.slice(3)}));const bad=positions.slice();bad[0]=.01;assert.throws(()=>mesh({id:'a',materialRef,positions:bad,indices}));
 const concave=project(boundary(bridge()),{maxErrorM:0});assert.throws(()=>mesh({id:'bridge',materialRef,positions:concave.positions,indices:concave.indices}),/nonconvex or inward/);
});
test('CAVITAS update: private boundary state and exact interval union with overlapping cells',()=>{
 const hs=[admit(box('a')),admit(box('b',[.5,0,0]))],a=boundary(hs),p=[-1,.5,.5],r=[3,.5,.5];assert.deepEqual(segment(a,p,r).occupied,[interval(q(1n,4n),q(5n,8n))]);a.faces.length=0;const b=boundary([hs[0],admit(box('b',[2,0,0]))],a);assert.deepEqual(segment(b,p,r).occupied,[interval(q(1n,4n),q(1n,2n)),interval(q(3n,4n),q(1n))]);assert.equal(segment(b,p,r).revision,1);assert.throws(()=>segment({...b},p,r));
});
test('CAVITAS persistent rational BVH: refit, exact candidates, no-op and large coordinates',()=>{
 const hs=Array.from({length:64},(_,i)=>admit(box('c'+i,[i*3,0,0]))),a=boundary(hs),p=[188,.5,.5],r=[192,.5,.5];assert.equal(a.work.bvhRebuilt,127);assert.equal(segment(a,p,r).work.candidates,1);const next=hs.map((h,i)=>i===63?admit(box('c63',[190,0,0])):h),b=boundary(next,a);assert.equal(b.work.bvhRebuilt,7);assert.deepEqual(b.faces,boundary(next).faces);assert.deepEqual(segment(a,p,r).occupied,[interval(q(1n,4n),q(1n,2n))]);assert.deepEqual(segment(b,p,r).occupied,[interval(q(1n,2n),q(3n,4n))]);assert.equal(boundary(next,b).work.bvhRebuilt,0);
 const c=boundary([admit(box('far',[2**40,0,0]))]);assert.deepEqual(segment(c,[2**40-1,.5,.5],[2**40+2,.5,.5]).occupied,[interval(q(1n,3n),q(2n,3n))]);
});
