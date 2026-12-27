import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareRigidRigRetarget} from '../src/anatomy/rig-retarget.js';
import {matrix,mm,rigidInverse,point} from '../src/core/math.js';
const angle=(axis,a)=>[...axis.map(v=>v*Math.sin(a/2)),Math.cos(a/2)];
const I=[0,0,0,1],p=(id,parentId,position,rotation=I)=>({id,parentId,position,rotation,scale:[1,1,1]});
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],s=[p('root',null,[0,0,0],angle(X,.4)),p('child','root',[0,.4,0],angle(Y,.3))],t=[p('child','root',[.02,.52,0],angle(Z,-.6)),p('root',null,[0,.1,0],angle(Y,.7))];
const close=(a,b,tol=1e-10)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<tol,`${i}: ${v} != ${b[i]}`));};
const rot=q=>matrix({position:[0,0,0],rotation:Array.from(q),scale:[1,1,1]});
test('retarget: source bind maps to target bind with target lengths and scales',()=>{
 const r=prepareRigidRigRetarget(s,t,{translationJoints:['root']});assert.equal(r.jointCount,2);
 for(const a of s){const b=t.find(j=>j.id===a.id);close(r.mapTrack(a.id,'quaternion',a.rotation).values,b.rotation);const q=r.mapTrack(a.id,'position',[...a.position,...a.position]);close(q.constant?q.values:q.values.slice(0,3),b.position);assert.equal(q.constant,a.id!=='root');close(r.mapTrack(a.id,'scale',[1,1,1,1,1,1]).values,b.scale);}
});
test('retarget: world-relative joint rotation is invariant in differing rest frames',()=>{
 const r=prepareRigidRigRetarget(s,t),q0=angle(Z,1.2),q1=angle(X,-.45);
 const sourcePose=mm(rot(q0),rot(q1)),sourceRest=mm(rot(s[0].rotation),rot(s[1].rotation));
 const targetRest=mm(rot(t[1].rotation),rot(t[0].rotation));
 const targetPose=mm(rot(r.mapTrack('root','quaternion',q0).values),rot(r.mapTrack('child','quaternion',q1).values));
 close(mm(targetPose,rigidInverse(targetRest)),mm(sourcePose,rigidInverse(sourceRest)));
});
test('retarget: explicitly movable child translations preserve the rest-relative vector in parent coordinates',()=>{
 const r=prepareRigidRigRetarget(s,t,{translationJoints:['child']});const delta=[.03,-.02,.08],from=s[1].position.map((v,i)=>v+delta[i]);const got=r.mapTrack('child','position',from).values;
 close(point(rot(t[1].rotation),Array.from(got).map((v,i)=>v-t[0].position[i])),point(rot(s[0].rotation),delta));
});
test('retarget: refuses hierarchy mismatch, animated scale and undeclared animated offsets',()=>{
 assert.throws(()=>prepareRigidRigRetarget(s,[p('root',null,[0,0,0]),p('other','root',[0,.5,0])]),/topology/);
 const r=prepareRigidRigRetarget(s,t);
 assert.throws(()=>r.mapTrack('child','position',[0,.41,0]),/animated position/);
 assert.throws(()=>r.mapTrack('root','scale',[1,1,1.01]),/animated scale/);
 assert.throws(()=>r.mapTrack('child','quaternion',[0,0,0,0]),/near unit/);
 assert.throws(()=>r.mapTrack('missing','position',[0,0,0]),/unknown/);
});
test('retarget: fixed channels compact to one exact rest value and input remains immutable',()=>{
 const r=prepareRigidRigRetarget(s,t),values=new Float32Array([...s[1].position,...s[1].position]),copy=values.slice();const q=r.mapTrack('child','position',values);assert.equal(q.constant,true);close(q.values,t[0].position);assert.deepEqual(values,copy);
});
