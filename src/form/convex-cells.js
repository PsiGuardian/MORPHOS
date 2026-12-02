// FORM II convex polyhedral candidates. All coordinates in a common metric frame.
import {id,ref,vec,number,requireThat as check} from '../core/validation.js';
import {add,sub,mul,dot,cross,norm,unit,point} from '../core/math.js';
const EPS=1e-9, MAX_VERTICES=512, MAX_FACES=1024, MAX_CELLS=64;
const mean=a=>mul(a.reduce((s,p)=>add(s,p),[0,0,0]),1/a.length);
const close=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(a,b,1e-12);
function faceNormal(v){const a=v[0];let n=[0,0,0];for(let i=1;i<v.length-1;i++)n=add(n,cross(sub(v[i],a),sub(v[i+1],a)));check(norm(n)>1e-15,'FORM convex degenerate face');return unit(n);}
function analyze(c){
 check(c?.version===1&&Array.isArray(c.vertices)&&c.vertices.length>=4&&c.vertices.length<=MAX_VERTICES&&Array.isArray(c.faces)&&c.faces.length>=4&&c.faces.length<=MAX_FACES,'FORM convex cell budget');id(c.id);ref(c.materialRef);
 const v=c.vertices.map(p=>vec(p,3,-100,100,'cell vertex')),center=mean(v),edges=new Map(),used=new Set(),planes=[];let volume=0;
 for(let i=0;i<v.length;i++)for(let j=0;j<i;j++)check(norm(sub(v[i],v[j]))>EPS,'FORM duplicate vertex');
 for(const f of c.faces){
  check(Array.isArray(f)&&f.length>=3&&f.length<=MAX_VERTICES&&new Set(f).size===f.length&&f.every(i=>Number.isSafeInteger(i)&&i>=0&&i<v.length),'FORM face indices');
  const p=f.map(i=>v[i]),n=faceNormal(p),d=dot(n,p[0]);check(p.every(x=>Math.abs(dot(n,x)-d)<=EPS*4)&&v.every(x=>dot(n,x)-d<=EPS*4),'FORM nonconvex or inward face');
  check(dot(n,center)<d-EPS*.01,'FORM flat cell');
  for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length],k=[Math.min(a,b),Math.max(a,b)].join(':');used.add(a);const r=edges.get(k)??[];r.push([a,b]);edges.set(k,r);
   check(p.every(x=>dot(cross(sub(v[b],v[a]),sub(x,v[a])),n)>=-EPS*4*norm(sub(v[b],v[a]))),'FORM nonconvex face polygon');}
  for(let i=1;i<p.length-1;i++)volume+=dot(sub(p[0],center),cross(sub(p[i],center),sub(p[i+1],center)))/6;
  planes.push({normal:n,offsetM:d});
 }
 check(used.size===v.length&&[...edges.values()].every(e=>e.length===2&&e[0][0]===e[1][1]&&e[0][1]===e[1][0]),'FORM cell not closed oriented manifold');
 check(v.length-edges.size+c.faces.length===2&&Number.isFinite(volume)&&volume>1e-15,'FORM invalid cell volume/topology');
 return {volumeM3:volume,planes};
}
export function measureConvexCell(cell){return analyze(cell).volumeM3;}
function build(idValue,materialRef,polygons){
 const vertices=[],faces=[];
 for(const raw of polygons){const f=[];for(const p of raw){let k=vertices.findIndex(x=>norm(sub(p,x))<=EPS);if(k<0){k=vertices.length;vertices.push([...p]);}if(f.at(-1)!==k)f.push(k);}if(f[0]===f.at(-1))f.pop();if(f.length>=3)faces.push(f);}
 const used=[...new Set(faces.flat())].sort((a,b)=>a-b),index=new Map(used.map((k,i)=>[k,i]));
 const cell={version:1,id:idValue,materialRef:structuredClone(materialRef),vertices:used.map(i=>vertices[i]),faces:faces.map(f=>f.map(k=>index.get(k)))};
 analyze(cell);return cell;
}
// Import actual triangles, not the analytic smooth volume of their source primitive.
export function convexCellFromPart(part){
 id(part?.nodeId);ref(part.materialRef);check(Array.isArray(part.positions)&&part.positions.length%3===0&&part.positions.length<=MAX_FACES*9&&Array.isArray(part.indices)&&part.indices.length%3===0&&part.indices.length<=MAX_FACES*3&&Array.isArray(part.matrix)&&part.matrix.length===16&&part.matrix.every(Number.isFinite),'FORM convex part');
 const v=[];for(let i=0;i<part.positions.length;i+=3)v.push(point(part.matrix,vec(part.positions.slice(i,i+3),3,-100,100,'part vertex')));
 const polygons=[];for(let i=0;i<part.indices.length;i+=3){const f=part.indices.slice(i,i+3);check(f.every(k=>Number.isSafeInteger(k)&&k>=0&&k<v.length),'FORM part index');polygons.push(f.map(k=>v[k]));}
 return build(part.nodeId,part.materialRef,polygons);
}
function plane(p){const n=vec(p?.normal,3,-1e6,1e6,'plane normal'),l=norm(n);check(l>1e-12,'FORM zero plane normal');return {normal:mul(n,1/l),offsetM:number(p.offsetM,-1e8,1e8,'plane offset')/l};}
export function splitConvexCell(cell,cut){
 const before=analyze(cell).volumeM3,{normal:n,offsetM:d}=plane(cut),ds=cell.vertices.map(p=>dot(n,p)-d);
 if(Math.max(...ds)<=EPS)return {version:1,negative:structuredClone(cell),positive:null,beforeM3:before,afterM3:before,residualM3:0,physicalEvaluation:'not-performed'};
 if(Math.min(...ds)>=-EPS)return {version:1,negative:null,positive:structuredClone(cell),beforeM3:before,afterM3:before,residualM3:0,physicalEvaluation:'not-performed'};
 // Snap near-plane points consistently; shared intersections use the same edge endpoints.
 const v=cell.vertices.map((p,i)=>Math.abs(ds[i])<=EPS?sub(p,mul(n,ds[i])):[...p]),dist=ds.map(x=>Math.abs(x)<=EPS?0:x),cache=new Map();
 function intersection(a,b){const i=Math.min(a,b),j=Math.max(a,b),k=i+':'+j;if(!cache.has(k)){const t=dist[i]/(dist[i]-dist[j]),q=add(v[i],mul(sub(v[j],v[i]),t));cache.set(k,sub(q,mul(n,dot(n,q)-d)));}return cache.get(k);}
 function side(sign){
  const polygons=[],cap=[];
  const keep=p=>{if(Math.abs(dot(n,p)-d)<=EPS*4&&!cap.some(q=>norm(sub(p,q))<=EPS))cap.push(p);};
  for(const f of cell.faces){const p=[];for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length];if(sign*dist[a]>=0)p.push(v[a]);if(dist[a]*dist[b]<0)p.push(intersection(a,b));}
   if(p.length>=3){polygons.push(p);p.forEach(keep);}
  }
  check(cap.length>=3,'FORM degenerate cut cap');
  const center=mean(cap),out=mul(n,-sign),u=unit(cross(Math.abs(out[0])<.9?[1,0,0]:[0,1,0],out)),w=cross(out,u);
  cap.sort((a,b)=>Math.atan2(dot(sub(a,center),w),dot(sub(a,center),u))-Math.atan2(dot(sub(b,center),w),dot(sub(b,center),u)));
  polygons.push(cap);return build(cell.id+(sign<0?':n':':p'),cell.materialRef,polygons);
 }
 const negative=side(-1),positive=side(1),after=analyze(negative).volumeM3+analyze(positive).volumeM3;
 check(close(before,after),'FORM split volume residual');
 return {version:1,negative,positive,beforeM3:before,afterM3:after,residualM3:after-before,physicalEvaluation:'not-performed'};
}
export function fragmentConvexCell(cell,planes){
 check(Array.isArray(planes)&&planes.length>=1&&planes.length<=16,'FORM fragmentation plane budget');
 const before=analyze(cell).volumeM3;let cells=[structuredClone(cell)];
 for(const p of planes){const next=[];for(const c of cells){const r=splitConvexCell(c,p);if(r.negative)next.push(r.negative);if(r.positive)next.push(r.positive);check(next.length<=MAX_CELLS,'FORM fragmentation cell budget');}cells=next;}
 const after=cells.reduce((s,c)=>s+analyze(c).volumeM3,0);check(close(before,after),'FORM fragmentation residual');return {version:1,cells,beforeM3:before,afterM3:after,residualM3:after-before,physicalEvaluation:'not-performed'};
}
// Subtract a convex cutter represented by outward halfspaces n·x<=d.
// Rejected halfspace pieces form a disjoint-interior partition, not a welded mesh.
export function subtractConvexRegion(cell,halfspaces){
 check(Array.isArray(halfspaces)&&halfspaces.length>=1&&halfspaces.length<=32,'FORM cutter budget');
 const before=analyze(cell).volumeM3;let remainder=structuredClone(cell);const cells=[];
 for(const p of halfspaces){plane(p);if(!remainder)continue;const r=splitConvexCell(remainder,p);if(r.positive)cells.push(r.positive);remainder=r.negative;}
 const keptM3=cells.reduce((s,c)=>s+analyze(c).volumeM3,0),removedM3=remainder?analyze(remainder).volumeM3:0;check(close(before,keptM3+removedM3),'FORM subtraction residual');
 return {version:1,cells,removed:remainder,beforeM3:before,keptM3,removedM3,physicalEvaluation:'not-performed'};
}
// Remap a persistent socket point only when ownership is geometrically unambiguous.
// Orientation is kept for cuts in the same frame; neither contact nor binding is inferred.
export function remapConvexAttachments(cells,attachments){
 check(Array.isArray(cells)&&cells.length<=MAX_CELLS&&Array.isArray(attachments)&&attachments.length<=256,'FORM attachment budget');
 const candidates=cells.map(c=>({id:c.id,planes:analyze(c).planes})),seen=new Set();check(new Set(candidates.map(c=>c.id)).size===candidates.length,'FORM duplicate cell ID');
 return attachments.map(a=>{id(a.id);check(!seen.has(a.id),'FORM duplicate attachment');seen.add(a.id);const positionM=vec(a.positionM,3,-100,100,'attachment point'),owners=candidates.filter(c=>c.planes.every(p=>dot(p.normal,positionM)<=p.offsetM+EPS*4)).map(c=>c.id);
 return {id:a.id,positionM,cellId:owners.length===1?owners[0]:null,candidates:owners,status:owners.length===1?'unique':owners.length===0?'outside':'ambiguous-boundary',physicalEvaluation:'not-performed'};});
}
export function convexCellMesh(cell){
 const volumeM3=analyze(cell).volumeM3,positions=[],normals=[],indices=[];
 for(const f of cell.faces){const v=f.map(i=>cell.vertices[i]),n=faceNormal(v),c=mean(v);for(let i=0;i<v.length;i++){for(const p of [c,v[i],v[(i+1)%v.length]]){indices.push(indices.length);positions.push(...p);normals.push(...n);}}}
 return {version:1,cellId:cell.id,materialRef:structuredClone(cell.materialRef),positions,normals,indices,polyhedralVolumeM3:volumeM3,physicalEvaluation:'not-performed'};
}

// Continuous piecewise-affine shear x'=x+f(y), y'=y, z'=z.
// Splitting at all knots makes the representation exact within the polyhedral model.
export function shearConvexCell(cell,knots,attachments=[]){
 const before=analyze(cell).volumeM3;
 check(Array.isArray(knots)&&knots.length>=2&&knots.length<=18,'FORM shear knot budget');
 const k=knots.map(p=>vec(p,2,-100,100,'shear knot'));
 check(k.every((p,i)=>i===0||p[0]-k[i-1][0]>EPS),'FORM shear knot order');
 const ys=cell.vertices.map(p=>p[1]);check(k[0][0]<=Math.min(...ys)&&k.at(-1)[0]>=Math.max(...ys),'FORM shear knot coverage');
 const map=p=>{let i=k.findIndex(q=>q[0]>=p[1]-EPS);if(i<=0)i=1;if(i<0)i=k.length-1;const a=k[i-1],b=k[i],t=(p[1]-a[0])/(b[0]-a[0]);return [p[0]+a[1]+t*(b[1]-a[1]),p[1],p[2]];};
 const planes=k.slice(1,-1).map(p=>({normal:[0,1,0],offsetM:p[0]}));
 const partition=planes.length?fragmentConvexCell(cell,planes).cells:[structuredClone(cell)];
 const cells=partition.map(c=>{const out={...c,vertices:c.vertices.map(map)};analyze(out);return out;});
 const after=cells.reduce((s,c)=>s+measureConvexCell(c),0);check(close(before,after),'FORM shear volume residual');
 const initial=remapConvexAttachments([cell],attachments);
 const moved=initial.filter(a=>a.status==='unique').map(a=>({id:a.id,positionM:map(a.positionM)}));
 const remapped=new Map(remapConvexAttachments(cells,moved).map(a=>[a.id,{...a,orientation:null}]));
 return {version:1,cells,beforeM3:before,afterM3:after,residualM3:after-before,attachments:initial.map(a=>remapped.get(a.id)??{...a,orientation:null}),model:'continuous-piecewise-affine-shear',physicalEvaluation:'not-performed'};
}
// Ordered, explicitly supplied layers; their geometric fractions are not mass fractions.
export function partitionConvexLaminate(cell,{normal,offsetsM,materials},registry){
 const before=analyze(cell).volumeM3,n=plane({normal,offsetM:0}).normal;
 check(Array.isArray(offsetsM)&&offsetsM.length>=1&&offsetsM.length<=16&&Array.isArray(materials)&&materials.length===offsetsM.length+1&&typeof registry?.get==='function','FORM laminate parameters');
 offsetsM.forEach((v,i)=>{number(v,-200,200,'laminate offset');check(i===0||v-offsetsM[i-1]>EPS,'FORM laminate order');});
 materials.forEach(r=>registry.get(ref(r)));let remaining=structuredClone(cell);const cells=[];
 for(const d of offsetsM){const s=splitConvexCell(remaining,{normal:n,offsetM:d});check(s.negative&&s.positive,'FORM empty laminate layer');cells.push(s.negative);remaining=s.positive;}
 cells.push(remaining);const layers=cells.map((c,i)=>({...c,materialRef:structuredClone(materials[i])})),volumes=layers.map(measureConvexCell),after=volumes.reduce((a,b)=>a+b,0);check(close(before,after),'FORM laminate residual');
 return {version:1,cells:layers,geometricVolumeFractions:volumes.map(v=>v/after),beforeM3:before,afterM3:after,massFractions:null,inventoryCommitted:false,physicalEvaluation:'not-performed'};
}
// Coat an explicitly supplied convex inner cell by subtracting it from an enclosing outer cell.
// Outer material describes the coating candidate, not an actual inventory acquisition.
export function coatConvexCell(inner,outer){
 const a=analyze(inner),b=analyze(outer);check(inner.id!==outer.id&&inner.vertices.every(v=>b.planes.every(p=>dot(p.normal,v)<=p.offsetM+EPS*4)),'FORM coating containment');
 const planes=[];for(const p of a.planes)if(!planes.some(q=>norm(sub(p.normal,q.normal))<=EPS&&Math.abs(p.offsetM-q.offsetM)<=EPS))planes.push(p);
 const shell=subtractConvexRegion(outer,planes);check(shell.removed&&close(shell.removedM3,a.volumeM3)&&shell.keptM3>1e-15,'FORM coating residual or empty shell');
 return {version:1,core:structuredClone(inner),coating:shell.cells,coreM3:a.volumeM3,coatingM3:shell.keptM3,envelopeM3:b.volumeM3,physicalMassKg:null,inventoryCommitted:false,physicalEvaluation:'not-performed'};
}
