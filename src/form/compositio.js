// COMPOSITIO C20-F: generic observed geometry, explicit roles and candidate FORM designs.
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {compileShape} from '../geometry/compiler.js';
import {transform,matrix,rigidInverse,point,sub,norm} from '../core/math.js';
import {id,ref,fields,vec,canonical,integer,number} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS COMPOSITIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const sort=a=>[...a].sort((a,b)=>order(a.role,b.role));
const multiply=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
function unitQ(q){const n=norm(q);check(n>0&&Number.isFinite(n),'orientation');return q.map(x=>x/n);}
export function describeObservedComposition(worldId,observation,{rootRole,bindings}){
 id(rootRole);check(observation?.schemaVersion===5&&Array.isArray(bindings)&&bindings.length>=1&&bindings.length<=127,'composition scope');
 const p=projectPhysicalWorld(worldId,observation),roles=new Map(),used=new Set();
 for(const b of bindings){fields(b,['role','bodyId']);id(b.role);id(b.bodyId);check(!roles.has(b.role)&&!used.has(b.bodyId),'unique role/body');const x=p.bodies.find(r=>r.native.id===b.bodyId);check(x,'observed body');roles.set(b.role,x);used.add(b.bodyId);}
 const root=roles.get(rootRole)?.geometry;check(root,'root role');const q=root.orientationXYZW,inv=rigidInverse(matrix(transform(root.positionM,q))),qi=[-q[0],-q[1],-q[2],q[3]];
 const byBody=new Map([...roles].map(([r,b])=>[b.native.id,r]));
 const parts=sort([...roles].map(([role,b])=>{
  const g=b.geometry,relativePositionM=point(inv,g.positionM),orientationXYZW=unitQ(multiply(qi,g.orientationXYZW));
  const shape=g.kind==='convex'?{kind:'convex',verticesM:cp(g.verticesM),triangles:cp(g.triangles),volumeM3:g.polyhedralVolumeM3}:{kind:g.kind,sizeM:cp(g.sizeM),volumeM3:g.sizeM.reduce((a,b)=>a*b,1)*(g.kind==='ellipsoid'?Math.PI/6:1)};
  const extentM=shape.sizeM??[0,1,2].map(i=>Math.max(...shape.verticesM.map(v=>v[i]))-Math.min(...shape.verticesM.map(v=>v[i])));
  return {role,shape,extentM,relativePositionM,orientationXYZW,observedMassKg:b.native.massKg};
 }));
 const jointRows=p.joints.map(x=>x.native).filter(j=>used.has(j.a)&&used.has(j.b));
 const joints=jointRows.map(j=>({sourceId:j.id,a:byBody.get(j.a),b:byBody.get(j.b),kind:j.kind,anchorALocalM:cp(j.anchorALocalM),anchorBLocalM:cp(j.anchorBLocalM),coordinate:j.kind==='hinge'?{unit:'rad',value:j.angleRad,min:j.min,max:j.max}:j.kind==='slider'?{unit:'m',value:j.displacementM,min:j.min,max:j.max}:null})).sort((a,b)=>order(a.sourceId,b.sourceId));
 const links=p.links.map(x=>x.native).filter(l=>used.has(l.a)&&used.has(l.b)).map(l=>({a:byBody.get(l.a),b:byBody.get(l.b),broken:l.broken}));
 return {version:1,contract:'C20-observed-composition',worldId,physicalRevision:p.revision,rootRole,parts,joints,links,externalConstraints:p.joints.filter(j=>used.has(j.native.a)!==used.has(j.native.b)).length+p.links.filter(l=>used.has(l.native.a)!==used.has(l.native.b)).length,physicalAuthority:'HYDROS'};
}
function descriptor(d){check(d?.version===1&&d.contract==='C20-observed-composition'&&Array.isArray(d.parts)&&d.parts.length>=1&&d.parts.length<=127,'descriptor contract');return d;}
function topology(d){const m=new Map();for(const j of d.joints){const k=canonical(['joint',...[j.a,j.b].sort(order),j.kind]);m.set(k,(m.get(k)??0)+1);}for(const l of d.links){const k=canonical(['link',...[l.a,l.b].sort(order),l.broken]);m.set(k,(m.get(k)??0)+1);}return m;}
export function compareObservedCompositions(a,b){
 descriptor(a);descriptor(b);check(a.rootRole===b.rootRole,'common root role');
 const x=new Map(a.parts.map(p=>[p.role,p])),y=new Map(b.parts.map(p=>[p.role,p])),ta=topology(a),tb=topology(b);
 check(x.size===a.parts.length&&y.size===b.parts.length,'unique parts');
 const matched=[...x.keys()].filter(k=>y.has(k)).sort(order).map(role=>{
  const p=x.get(role),q=y.get(role),cos=Math.min(1,Math.abs(p.orientationXYZW.reduce((s,v,i)=>s+v*q.orientationXYZW[i],0)));
  return {role,shapeKindEqual:p.shape.kind===q.shape.kind,extentDistanceM:norm(sub(p.extentM,q.extentM)),positionDistanceM:norm(sub(p.relativePositionM,q.relativePositionM)),orientationDistanceRad:2*Math.acos(cos),volumeDifferenceM3:q.shape.volumeM3-p.shape.volumeM3};
 });
 return {version:1,contract:'C20-comparison',matched,removed:[...x.keys()].filter(k=>!y.has(k)).sort(order),added:[...y.keys()].filter(k=>!x.has(k)).sort(order),topologyDistance:[...new Set([...ta.keys(),...tb.keys()])].reduce((s,k)=>s+Math.abs((ta.get(k)??0)-(tb.get(k)??0)),0),functionalEquivalence:null};
}
// Compile a candidate through FORM/GENESIS. Convex polyhedra stay in the descriptor;
// do not silently substitute bounding boxes or copy native masses/material authority.
export function compileCompositionHypothesis(d,{designId,materials,scale=1},registry){
 descriptor(d);id(designId);number(scale,1e-5,100,'hypothesis scale');
 check(Array.isArray(materials)&&materials.length===d.parts.length,'explicit visual material mapping');
 const map=new Map();for(const m of materials){fields(m,['role','materialRef']);id(m.role);ref(m.materialRef);check(!map.has(m.role),'material role duplicate');map.set(m.role,m.materialRef);}
 const nodes=[{id:'composition-root',kind:'group',transform:transform()}];
 const roleNodes=[];
 for(const [i,p] of d.parts.entries()){
  check(['box','ellipsoid'].includes(p.shape.kind),'convex hypothesis requires dedicated FORM cell mapping');
  check(map.has(p.role),'missing material role');const nodeId='component-'+i;roleNodes.push({role:p.role,nodeId});
  nodes.push({id:nodeId,parentId:'composition-root',kind:p.shape.kind,sizeM:p.shape.sizeM.map(x=>x*scale),materialRef:cp(map.get(p.role)),transform:transform(p.relativePositionM.map(x=>x*scale),p.orientationXYZW)});
 }
 const design={schemaVersion:1,designId,revision:1,status:'candidate',rootNodeId:'composition-root',nodes,joints:[],sockets:[]};
 const geometry=compileShape(design,registry);
 return {version:1,contract:'C20-form-hypothesis',source:{worldId:d.worldId,physicalRevision:d.physicalRevision},roleNodes,design,geometry,proposedConnections:cp(d.joints.map(j=>({a:j.a,b:j.b,kind:j.kind,anchorALocalM:j.anchorALocalM.map(x=>x*scale),anchorBLocalM:j.anchorBLocalM.map(x=>x*scale)}))),physicalAdmission:null,materialFunding:null,status:'geometric-candidate'};
}
