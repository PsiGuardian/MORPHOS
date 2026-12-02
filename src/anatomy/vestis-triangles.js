// VESTIS surface diagnostics. Analytic SAT on actual triangles, not a physical collision solver.
import {point,sub,cross,dot,norm,mul} from '../core/math.js';
import {humanUnitMesh} from '../projection/imago3d.js';
import {requireThat as check,integer,number,id} from '../core/validation.js';
const overlap=(a,b,e)=>a.min.every((x,i)=>x<=b.max[i]+e&&b.min[i]<=a.max[i]+e);
const bounds=v=>({min:[0,1,2].map(i=>Math.min(...v.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...v.map(p=>p[i])))});
function triangle(v){
 const edges=v.map((p,i)=>sub(v[(i+1)%3],p)),lengths=edges.map(norm),n=cross(edges[0],edges[1]);
 check(lengths.every(x=>x>1e-12)&&norm(n)>1e-12*Math.max(...lengths)**2,'VESTIS degenerate triangle');
 return {v,edges:edges.map((p,i)=>mul(p,1/lengths[i])),normal:mul(n,1/norm(n)),bounds:bounds(v)};
}
function intersects(a,b,e){
 if(!overlap(a.bounds,b.bounds,e))return false;
 // Face normals and all edge cross products; face-normal cross edge axes
 // additionally distinguish disjoint coplanar triangles.
 const axes=[a.normal,b.normal,...a.edges.map(x=>cross(a.normal,x)),...b.edges.map(x=>cross(b.normal,x))];
 for(const x of a.edges)for(const y of b.edges)axes.push(cross(x,y));
 const origin=a.v[0],av=a.v.map(p=>sub(p,origin)),bv=b.v.map(p=>sub(p,origin));
 for(const n of axes){const len=norm(n);if(len<1e-12)continue;const u=mul(n,1/len),x=av.map(p=>dot(p,u)),y=bv.map(p=>dot(p,u));if(Math.max(...x)+e<Math.min(...y)||Math.max(...y)+e<Math.min(...x))return false;}
 return true;
}
function mesh(part,limit){
 id(part.id);const {positions,indices,matrix}=part;
 check(Array.isArray(positions)&&positions.length>=9&&positions.length%3===0&&positions.length<=150000&&positions.every(Number.isFinite)&&Array.isArray(indices)&&indices.length>=3&&indices.length%3===0&&indices.length/3<=limit&&Array.isArray(matrix)&&matrix.length===16&&matrix.every(Number.isFinite)&&matrix.slice(12).every((x,i)=>x===[0,0,0,1][i]),'VESTIS triangle mesh');
 const vertices=[];for(let i=0;i<positions.length;i+=3){const p=point(matrix,positions.slice(i,i+3));check(p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1000000),'VESTIS triangle coordinates');vertices.push(p);}
 const triangles=[];for(let i=0;i<indices.length;i+=3){const k=indices.slice(i,i+3);check(k.every(x=>Number.isSafeInteger(x)&&x>=0&&x<vertices.length),'VESTIS triangle index');triangles.push({...triangle(k.map(x=>vertices[x])),index:i/3});}
 triangles.sort((a,b)=>a.bounds.min[0]-b.bounds.min[0]||a.index-b.index);return {id:part.id,triangles};
}
export function intersectVisualMeshes(first,second,{toleranceM=1e-8,maxPairChecks=1000000,maxHits=10000}={}){
 number(toleranceM,0,.001,'VESTIS tolerance');integer(maxPairChecks,1,10000000,'VESTIS pair budget');integer(maxHits,1,100000,'VESTIS hit budget');
 const list=a=>{check(Array.isArray(a)&&a.length<=256,'VESTIS mesh list');const seen=new Set();let remaining=50000;return a.map(p=>{check(!seen.has(p.id),'VESTIS duplicate mesh');seen.add(p.id);const m=mesh(p,remaining);remaining-=m.triangles.length;return m;});};
 const a=list(first),b=list(second),pairs=[];let pairChecks=0,narrowChecks=0;
 for(const x of a)for(const y of b)for(const t of x.triangles)for(const s of y.triangles){
  if(++pairChecks>maxPairChecks)throw Error('VESTIS triangle pair budget exceeded');
  if(s.bounds.min[0]>t.bounds.max[0]+toleranceM)break;
  if(!overlap(t.bounds,s.bounds,toleranceM))continue;narrowChecks++;
  if(intersects(t,s,toleranceM)){check(pairs.length<maxHits,'VESTIS triangle hit budget exceeded');pairs.push({firstPart:x.id,firstTriangle:t.index,secondPart:y.id,secondTriangle:s.index});}
 }
 return {version:1,pairs,pairChecks,narrowChecks,toleranceM,method:'triangle-SAT-inclusive-contact-with-tolerance',physicalEvaluation:'not-performed',containmentEvaluation:'not-performed'};
}
function equipmentMeshes(e){check(e?.status==='projected'&&Array.isArray(e.parts),'VESTIS projected acquisition required');return e.parts.map(p=>({id:p.nodeId,positions:p.positions,indices:p.indices,matrix:p.matrix}));}
export function inspectEquipmentBodySurface(equipment,frame,{bodyPartIds,...options}={}){
 check(Array.isArray(bodyPartIds)&&bodyPartIds.length>0&&new Set(bodyPartIds).size===bodyPartIds.length,'VESTIS explicit body parts');
 const parts=bodyPartIds.map(k=>{const p=frame.instances.find(i=>i.partId===k);check(p,'VESTIS body part not rendered');const [kind,lod]=p.meshKey.split(':'),m=humanUnitMesh(kind,lod);return {id:k,positions:m.positions,indices:m.indices,matrix:p.matrix};});
 return intersectVisualMeshes(equipmentMeshes(equipment),parts,options);
}
export function inspectEquipmentLayers(first,second,options){return intersectVisualMeshes(equipmentMeshes(first),equipmentMeshes(second),options);}
