// VESTIS procedural textile candidates. Geometry is not inventory or a cloth mechanics solve.
import {id,vec,number,integer,requireThat as check} from '../core/validation.js';
import {add,sub,mul,dot,cross,norm,unit,point,identity} from '../core/math.js';
const eps=1e-10;
function finish(positions,indices){
 const normals=new Array(positions.length).fill(0);
 for(let i=0;i<indices.length;i+=3){const f=indices.slice(i,i+3),[a,b,c]=f.map(k=>positions.slice(k*3,k*3+3)),n=cross(sub(b,a),sub(c,a));check(norm(n)>1e-14,'VESTIS degenerate textile triangle');for(const k of f)for(let j=0;j<3;j++)normals[k*3+j]+=n[j];}
 for(let i=0;i<normals.length;i+=3){const n=unit(normals.slice(i,i+3));normals.splice(i,3,...n);}
 return {positions,indices,normals,matrix:identity(),physicalEvaluation:'not-performed'};
}
// Open fibre centreline with a transported cross-section; end caps optional.
export function generateVisualFibre({pathM,radiusM,sides=8,caps=true}={}){
 check(Array.isArray(pathM)&&pathM.length>=2&&pathM.length<=256&&typeof caps==='boolean','VESTIS fibre path');
 const p=pathM.map(v=>vec(v,3,-100,100,'fibre point'));number(radiusM,1e-5,1,'fibre radius');integer(sides,3,32,'fibre sides');
 const edge=p.slice(1).map((v,i)=>sub(v,p[i])),lengthM=edge.reduce((s,v)=>s+norm(v),0);check(edge.every(v=>norm(v)>eps),'VESTIS fibre zero segment');
 const tangents=p.map((_,i)=>i===0?unit(edge[0]):i===p.length-1?unit(edge.at(-1)):unit(add(unit(edge[i-1]),unit(edge[i]))));
 let u=unit(cross(tangents[0],Math.abs(tangents[0][0])<.9?[1,0,0]:[0,1,0]));
 const positions=[],indices=[];
 for(let i=0;i<p.length;i++){
  const t=tangents[i];if(i){const prev=tangents[i-1],axis=cross(prev,t),s=norm(axis),c=dot(prev,t);check(c>-.999999,'VESTIS fibre reversal');if(s>eps){const k=mul(axis,1/s);u=add(add(mul(u,c),mul(cross(k,u),s)),mul(k,dot(k,u)*(1-c)));}u=unit(sub(u,mul(t,dot(u,t))));}
  const v=cross(t,u);for(let j=0;j<sides;j++){const a=j*2*Math.PI/sides;positions.push(...add(p[i],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),radiusM)));}
 }
 for(let i=0;i<p.length-1;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=b+sides,d=a+sides;indices.push(a,b,d,b,c,d);}
 if(caps){const a=positions.length/3,b=a+1;positions.push(...p[0],...p.at(-1));for(let j=0;j<sides;j++){const k=(j+1)%sides;indices.push(a,k,j,b,(p.length-1)*sides+j,(p.length-1)*sides+k);}}
 return {...finish(positions,indices),version:1,lengthM,radiusM,caps,model:'transported-visual-fibre',inventoryCommitted:false,selfIntersectionEvaluation:'not-performed'};
}
// Warp/weft paths with alternating over-under positions. No implicit material synthesis.
export function wovenVisualPatch({widthM,heightM,warpCount,weftCount,radiusM,sides=6}={}){
 number(widthM,.001,10,'patch width');number(heightM,.001,10,'patch height');integer(warpCount,2,32,'warp count');integer(weftCount,2,32,'weft count');number(radiusM,1e-5,.05,'fibre radius');integer(sides,3,16,'fibre sides');
 const dx=widthM/(warpCount-1),dy=heightM/(weftCount-1);check(4*radiusM<Math.min(dx,dy),'VESTIS weave spacing');
 const fibres=[];for(let i=0;i<warpCount;i++){const pathM=Array.from({length:weftCount},(_,j)=>[i*dx-widthM/2,j*dy-heightM/2,((i+j)%2?1:-1)*radiusM*1.1]);fibres.push({id:'warp-'+i,...generateVisualFibre({pathM,radiusM,sides})});}
 for(let j=0;j<weftCount;j++){const pathM=Array.from({length:warpCount},(_,i)=>[i*dx-widthM/2,j*dy-heightM/2,((i+j)%2?-1:1)*radiusM*1.1]);fibres.push({id:'weft-'+j,...generateVisualFibre({pathM,radiusM,sides})});}
 return {version:1,fibres,totalCentrelineM:fibres.reduce((n,f)=>n+f.lengthM,0),model:'visual-over-under-weave',inventoryCommitted:false,physicalEvaluation:'not-performed'};
}
// Stitch explicitly paired boundary vertices. Weld once, before deformation, so both panels share vertices.
export function stitchVisualPanels(panels,seams,{maxGapM=.005}={}){
 check(Array.isArray(panels)&&panels.length>=1&&panels.length<=32&&Array.isArray(seams)&&seams.length<=128,'VESTIS panels');number(maxGapM,0,.1,'seam gap');
 const positions=[],indices=[],byId=new Map(),edges=new Map();
 for(const p of panels){id(p.id);check(!byId.has(p.id)&&Array.isArray(p.verticesM)&&p.verticesM.length>=3&&Array.isArray(p.triangles)&&p.triangles.length>=1,'VESTIS panel');const offset=positions.length/3,n=p.verticesM.length;check(offset+n<=8192&&indices.length/3+p.triangles.length<=16384,'VESTIS panel budget');p.verticesM.forEach(v=>positions.push(...vec(v,3,-100,100,'panel vertex')));byId.set(p.id,{offset,n});
  for(const f of p.triangles){check(Array.isArray(f)&&f.length===3&&new Set(f).size===3&&f.every(k=>Number.isSafeInteger(k)&&k>=0&&k<n),'VESTIS panel face');const g=f.map(k=>k+offset);indices.push(...g);for(let i=0;i<3;i++){const a=g[i],b=g[(i+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');edges.set(key,(edges.get(key)??0)+1);check(edges.get(key)<=2,'VESTIS nonmanifold panel');}}
 }
 const parents=Array.from({length:positions.length/3},(_,i)=>i),root=i=>{while(parents[i]!==i)i=parents[i];return i;},boundary=new Set([...edges].filter(([,n])=>n===1).flatMap(([k])=>k.split(':').map(Number))),claimed=new Set();
 const vertex=(panel,i)=>{const p=byId.get(panel);check(p&&Number.isSafeInteger(i)&&i>=0&&i<p.n,'VESTIS seam vertex');const k=p.offset+i;check(boundary.has(k),'VESTIS seam must use boundary');return k;};
 for(const s of seams){check(s.a!==s.b&&Array.isArray(s.aVertices)&&Array.isArray(s.bVertices)&&s.aVertices.length===s.bVertices.length&&s.aVertices.length>=2,'VESTIS seam correspondence');
  const a=s.aVertices.map(i=>vertex(s.a,i)),b=s.bVertices.map(i=>vertex(s.b,i));
  check(new Set(a).size===a.length&&new Set(b).size===b.length,'VESTIS repeated seam vertex');
  for(const chain of [a,b])for(let i=1;i<chain.length;i++){const k=[Math.min(chain[i-1],chain[i]),Math.max(chain[i-1],chain[i])].join(':');check(edges.get(k)===1&&!claimed.has(k),'VESTIS seam boundary edge');claimed.add(k);}
  for(let i=0;i<a.length;i++){check(norm(sub(positions.slice(a[i]*3,a[i]*3+3),positions.slice(b[i]*3,b[i]*3+3)))<=maxGapM+eps,'VESTIS seam gap exceeded');parents[root(b[i])]=root(a[i]);}
 }
 const groups=new Map();for(let i=0;i<parents.length;i++){const k=root(i),g=groups.get(k)??[];g.push(i);groups.set(k,g);}
 const welded=[],remap=new Map();for(const g of groups.values()){const q=mul(g.reduce((v,i)=>add(v,positions.slice(i*3,i*3+3)),[0,0,0]),1/g.length);for(const i of g){check(norm(sub(q,positions.slice(i*3,i*3+3)))<=maxGapM+eps,'VESTIS transitive seam gap');remap.set(i,welded.length/3);}welded.push(...q);}
 const out=indices.map(i=>remap.get(i)),incidence=new Map(),faces=new Set();for(let i=0;i<out.length;i+=3){const f=out.slice(i,i+3),face=[...f].sort((a,b)=>a-b).join(':');check(new Set(f).size===3&&!faces.has(face),'VESTIS collapsed or duplicate seam face');faces.add(face);for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],k=[Math.min(a,b),Math.max(a,b)].join(':'),e=incidence.get(k)??[];e.push(a<b?1:-1);check(e.length<=2&&(e.length===1||e[0]!==e[1]),'VESTIS nonmanifold or inconsistent seam');incidence.set(k,e);}}
 return {...finish(welded,out),version:1,sourceVertexCount:positions.length/3,weldedVertexCount:welded.length/3,panelVertices:Object.fromEntries([...byId].map(([id,p])=>[id,Array.from({length:p.n},(_,i)=>remap.get(p.offset+i))])),boundaryEdgeCount:[...incidence.values()].filter(e=>e.length===1).length,model:'explicit-welded-visual-panels',inventoryCommitted:false};
}
// Explicit per-vertex weights on body primitive frames. Reference and target are in the same coordinate system.
export function adaptVisualTextile(mesh,referenceFrame,targetFrame,bindings){
 check(Array.isArray(mesh?.positions)&&mesh.positions.length%3===0&&mesh.positions.length<=24576&&Array.isArray(mesh.indices)&&Array.isArray(bindings)&&bindings.length===mesh.positions.length/3,'VESTIS adaptation input');
 const find=(frame,k)=>{const m=frame.instances.find(x=>x.partId===k)?.matrix;check(Array.isArray(m)&&m.length===16&&m.every(Number.isFinite)&&m.slice(12).every((x,i)=>x===[0,0,0,1][i]),'VESTIS body frame');return m;};
 const cache=new Map(),positions=[];
 function get(k){if(!cache.has(k)){const a=find(referenceFrame,k),b=find(targetFrame,k),axes=[0,1,2].map(i=>[a[i],a[i+4],a[i+8]]),ls=axes.map(v=>dot(v,v));check(ls.every(x=>x>1e-12)&&axes.every((v,i)=>axes.every((w,j)=>i===j||Math.abs(dot(v,w))<=1e-8*Math.sqrt(ls[i]*ls[j]))),'VESTIS reference axes');cache.set(k,{a,b,axes,ls});}return cache.get(k);}
 for(let i=0;i<bindings.length;i++){const row=bindings[i];check(Array.isArray(row)&&row.length>=1&&row.length<=4&&new Set(row.map(w=>w.partId)).size===row.length,'VESTIS binding weights');const p=vec(mesh.positions.slice(3*i,3*i+3),3,-100,100,'textile point');let q=[0,0,0],sum=0;for(const w of row){const n=number(w.weight,0,1,'binding weight'),{a,b,axes,ls}=get(w.partId),d=sub(p,[a[3],a[7],a[11]]),local=axes.map((v,j)=>dot(v,d)/ls[j]);q=add(q,mul(point(b,local),n));sum+=n;}check(Math.abs(sum-1)<1e-8,'VESTIS weights must sum to one');positions.push(...q);}
 return {...mesh,...finish(positions,[...mesh.indices]),model:'explicit-visual-morphology-binding',inventoryCommitted:false,physicalVolumeM3:null};
}
