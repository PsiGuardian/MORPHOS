// INVENTIO C22 — bounded structural correspondence and geometric assembly hypotheses.
import {describeObservedComposition} from '../form/compositio.js';
import {reconstructObservedForm,transposeObservedGesture} from './mimesis.js';
import {measureConvexCell,convexCellMesh,remapConvexAttachments} from '../form/convex-cells.js';
import {matrix,transform,point,mm,norm,sub,add,mul,quaternion} from '../core/math.js';
import {id,ref,fields,number,integer,vec,canonical} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS INVENTIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
function describe(s){fields(s,['worldId','observation','rootRole','bindings']);return describeObservedComposition(s.worldId,s.observation,{rootRole:s.rootRole,bindings:s.bindings});}
const byRole=d=>new Map(d.parts.map(p=>[p.role,p]));
function edges(d){
 return [...d.joints.map(j=>({a:j.a,b:j.b,type:'joint',kind:j.kind})),...d.links.map(l=>({a:l.a,b:l.b,type:'link',kind:l.broken?'broken':'intact'}))];
}
function edgeSignature(es,rename=x=>x){
 return es.map(e=>canonical([...[rename(e.a),rename(e.b)].sort(order),e.type,e.kind])).sort(order);
}
export function extractInventiveRelations(source){
 const d=describe(source),es=edges(d),parts=byRole(d),seen=new Set(),hierarchy=[];
 // Deterministic spanning forest, with non-tree relations preserved separately.
 for(const root of [d.rootRole,...d.parts.map(p=>p.role)].filter((v,i,a)=>a.indexOf(v)===i)){
  if(seen.has(root))continue;seen.add(root);const queue=[{role:root,parent:null,depth:0}];
  while(queue.length){const n=queue.shift();hierarchy.push(n);
   const neighbors=es.flatMap(e=>e.a===n.role?[e.b]:e.b===n.role?[e.a]:[]).sort(order);
   for(const role of neighbors)if(!seen.has(role)){seen.add(role);queue.push({role,parent:n.role,depth:n.depth+1});}
  }
 }
 const relations=es.map(e=>({...e,separationM:norm(sub(parts.get(e.a).relativePositionM,parts.get(e.b).relativePositionM))}));
 return {version:1,contract:'INV-C22-relations',source:{worldId:d.worldId,physicalRevision:d.physicalRevision},rootRole:d.rootRole,parts:cp(d.parts),hierarchy,relations,joints:cp(d.joints),externalConstraints:d.externalConstraints,functions:null};
}
// Exact labelled-edge graph isomorphism search for small, equal-sized structures.
// Shape classes must agree; dimensionless root-scaled geometry breaks nonidentical ties.
// A tied best match is reported, not silently chosen.
export function matchInventiveStructures(source,target){
 const a=describe(source),b=describe(target),x=byRole(a),y=byRole(b);
 check(x.size===y.size&&x.size>=1&&x.size<=8,'equal-size matching budget (8 parts)');
 const ar=x.get(a.rootRole),br=y.get(b.rootRole),sx=norm(ar.extentM),sy=norm(br.extentM);
 check(sx>0&&sy>0,'root scale');
 const es=edges(a),ts=edgeSignature(edges(b)),roles=a.parts.map(p=>p.role).filter(r=>r!==a.rootRole).sort(order);
 const map=new Map([[a.rootRole,b.rootRole]]),used=new Set([b.rootRole]);let tested=0,feasible=0,best=Infinity,winners=[];
 function score(){
  let c=0;for(const [r,t] of map){
   const p=x.get(r),q=y.get(t);if(p.shape.kind!==q.shape.kind)return null;
   c+=norm(sub(mul(p.extentM,1/sx),mul(q.extentM,1/sy)))+norm(sub(mul(p.relativePositionM,1/sx),mul(q.relativePositionM,1/sy)));
  }return c;
 }
 function visit(i){
  if(i===roles.length){tested++;if(!eq(edgeSignature(es,r=>map.get(r)),ts))return;
   const cost=score();if(cost===null)return;feasible++;
   const entry=[...map].sort(([a],[b])=>order(a,b)).map(([sourceRole,targetRole])=>({sourceRole,targetRole}));
   if(cost<best-1e-10){best=cost;winners=[entry];}else if(Math.abs(cost-best)<=1e-10){winners.push(entry);}
   return;
  }
  const r=roles[i];for(const t of [...y.keys()].sort(order))if(!used.has(t)&&x.get(r).shape.kind===y.get(t).shape.kind){map.set(r,t);used.add(t);visit(i+1);used.delete(t);map.delete(r);}
 }
 visit(0);
 return {version:1,contract:'INV-C22-matching',tested,feasible,bestCost:feasible?best:null,bestMatchCount:winners.length,roleMapping:winners.length===1?winners[0]:null,status:winners.length===1?'unique-model-match':winners.length?'ambiguous':'no-match',homology:null};
}
export function transposeInventiveGesture(source,transitions,channels,target,directions,options={}){
 const match=matchInventiveStructures(source,target);check(match.roleMapping,'unambiguous structural correspondence required');
 const a=describe(source),b=describe(target),roles=new Map(match.roleMapping.map(r=>[r.sourceRole,r.targetRole]));
 check(Array.isArray(directions)&&directions.length===channels.length,'explicit directional conventions');
 const seen=new Set(),mapping=channels.map(c=>{
  const j=a.joints.find(j=>j.sourceId===c.jointId),d=directions.find(d=>d.role===c.role);check(j?.coordinate&&d&&[1,-1].includes(d.direction),'source scalar joint and direction');
  fields(d,['role','direction']);
  const candidates=b.joints.filter(t=>t.kind===j.kind&&t.coordinate?.unit===j.coordinate.unit&&((t.a===roles.get(j.a)&&t.b===roles.get(j.b))||(t.b===roles.get(j.a)&&t.a===roles.get(j.b))));
  check(candidates.length===1&&!seen.has(candidates[0].sourceId),'unambiguous joint correspondence');seen.add(candidates[0].sourceId);
  return {role:c.role,jointId:candidates[0].sourceId,direction:d.direction};
 });
 return {version:1,contract:'INV-C22-gesture',match,transposition:transposeObservedGesture(source,transitions,channels,target,match.roleMapping,mapping,options),physicalExecution:null};
}
// Assemble a tree of selected components by aligning caller-supplied local geometric points.
// Rotations are expressed in the new assembly frame, never inferred from semantics.
function localAnchor(p,v){
 vec(v,3,-100,100,'local anchor');
 if(p.shape.kind==='box')check(v.every((x,i)=>Math.abs(x)<=p.shape.sizeM[i]/2+1e-9),'anchor outside box');
 else if(p.shape.kind==='ellipsoid')check(v.reduce((s,x,i)=>s+(2*x/p.shape.sizeM[i])**2,0)<=1+1e-9,'anchor outside ellipsoid');
 else{
  const c={version:1,id:'anchor-cell',materialRef:{id:'geometric',revision:1},vertices:p.shape.verticesM,faces:p.shape.triangles};
  check(remapConvexAttachments([c],[{id:'anchor',positionM:v}])[0].status==='unique','anchor outside convex cell');
 }
 return v;
}
function aabb(vertices){return [0,1,2].map(i=>[Math.min(...vertices.map(v=>v[i])),Math.max(...vertices.map(v=>v[i]))]);}
export function composeInventiveAssembly(sources,plan,registry){
 fields(plan,['designId','pieces','connections']);id(plan.designId);
 check(Array.isArray(sources)&&sources.length>=1&&sources.length<=8&&Array.isArray(plan.pieces)&&plan.pieces.length>=1&&plan.pieces.length<=16&&Array.isArray(plan.connections)&&plan.connections.length===plan.pieces.length-1,'assembly budget');
 const ds=sources.map(describe),placed=new Map(),components=[],connections=[],requirements=new Map();
 for(const [i,p] of plan.pieces.entries()){
  fields(p,['id','sourceIndex','role','materialRef','scale','rotation']);id(p.id);integer(p.sourceIndex,0,sources.length-1,'source index');id(p.role);ref(p.materialRef);registry.get(p.materialRef);number(p.scale,1e-5,100,'scale');quaternion(p.rotation);check(!placed.has(p.id),'unique piece');
  const src=sources[p.sourceIndex],part=byRole(ds[p.sourceIndex]).get(p.role);check(part,'observed source part');
  const binding=src.bindings.find(b=>b.role===p.role),rot=matrix(transform([0,0,0],p.rotation));
  let position=[0,0,0];
  const parentEdges=plan.connections.filter(c=>c.child===p.id);
  if(i===0)check(parentEdges.length===0,'root connection');
  else{
   check(parentEdges.length===1,'unique parent connection');const c=parentEdges[0];fields(c,['parent','child','parentAnchorM','childAnchorM']);const parent=placed.get(c.parent);check(parent,'parent must precede child');
   const a=point(parent.matrix,mul(localAnchor(parent.part,c.parentAnchorM),parent.scale)),b=point(rot,mul(localAnchor(part,c.childAnchorM),p.scale));
   position=sub(a,b);connections.push({parent:c.parent,child:c.child,positionM:a,kind:'coincident-geometric-points',mechanicalJoint:null});
  }
  const m=matrix(transform(position,p.rotation)),form=reconstructObservedForm({...src,rootRole:p.role,bindings:[binding]},{designId:'piece-'+i,materials:[{role:p.role,materialRef:p.materialRef}],scale:p.scale},registry).components[0];
  let primitive=null,cells=[],vertices=[];
  if(form.primitive){
   primitive={...cp(form.primitive),nodeId:p.id,matrix:mm(m,form.primitive.matrix)};
   for(let j=0;j<primitive.positions.length;j+=3)vertices.push(point(primitive.matrix,primitive.positions.slice(j,j+3)));
  }else{
   cells=form.cells.map((c,j)=>({...cp(c),id:'piece-'+i+'-'+j,vertices:c.vertices.map(v=>point(m,v))}));
   for(const c of cells){measureConvexCell(c);vertices.push(...c.vertices);}
  }
  const box=aabb(vertices),volumeM3=form.representedVolumeM3,k=canonical(p.materialRef);
  const sum=requirements.get(k)??{materialRef:cp(p.materialRef),sumPartVolumeM3:0};sum.sumPartVolumeM3+=volumeM3;requirements.set(k,sum);
  placed.set(p.id,{part,scale:p.scale,matrix:m});
  components.push({id:p.id,provenance:{worldId:src.worldId,physicalRevision:src.observation.revision,role:p.role},positionM:position,rotation:cp(p.rotation),scale:p.scale,primitive,cells,meshes:cells.map(convexCellMesh),aabbM:box,volumeM3});
 }
 const overlaps=[];
 for(let i=0;i<components.length;i++)for(let j=i+1;j<components.length;j++){const a=components[i],b=components[j];if(a.aabbM.every(([lo,hi],k)=>Math.min(hi,b.aabbM[k][1])-Math.max(lo,b.aabbM[k][0])>1e-9))overlaps.push({a:a.id,b:b.id});}
 return {version:1,contract:'INV-C22-assembly',designId:plan.designId,components,connections,materialRequirements:[...requirements.values()],possibleOverlapPairs:overlaps,collisionFree:null,occupiedVolumeM3:null,physicalMassKg:null,physicalAdmission:null,processHypothesis:{operations:[...components.map(p=>({kind:'obtain-or-shape',piece:p.id})),...connections.map(c=>({kind:'join',parent:c.parent,child:c.child}))],tooling:null,workUJ:null,nativeCommands:null},status:'geometric-hypothesis'};
}
// Enumerate a bounded Cartesian product of explicit component alternatives; no hidden templates.
export function generateInventiveAssemblies(sources,{designId,slots,connections,limit=16},registry){
 id(designId);integer(limit,1,16,'candidate limit');check(Array.isArray(slots)&&slots.length>=1&&slots.length<=16,'slot budget');
 const ids=new Set();for(const s of slots){fields(s,['id','choices']);id(s.id);check(!ids.has(s.id)&&Array.isArray(s.choices)&&s.choices.length>=1&&s.choices.length<=8,'slot choices');ids.add(s.id);for(const c of s.choices)fields(c,['sourceIndex','role','materialRef','scale','rotation']);}
 const results=[];let total=1;for(const s of slots)total*=s.choices.length;
 function visit(i,pieces){if(results.length>=limit)return;if(i===slots.length){results.push(composeInventiveAssembly(sources,{designId,pieces,connections},registry));return;}
  for(const c of slots[i].choices){visit(i+1,[...pieces,{id:slots[i].id,...cp(c)}]);if(results.length>=limit)break;}
 }
 visit(0,[]);return {version:1,contract:'INV-C22-search',totalCombinations:total,candidates:results,budgetReached:results.length<total,selection:null};
}
export function verifyInventiveAssembly(sources,plan,registry,record){
 const r=composeInventiveAssembly(sources,plan,registry);check(eq(r,record),'assembly evidence mismatch');return r;
}
