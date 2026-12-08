// ADMISSIO — rational predicates derived from ORIGO INTERSECTIO (d4c33a16).
// Metric geometry only; no physical material or inventory evaluation.
import {add,sub,mul,cross,point} from '../core/math.js';
import {id,ref,requireThat as check} from '../core/validation.js';
import {primitive} from './primitives.js';
const abs=x=>x<0n?-x:x,gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0n),axes=[0,1,2];
function rational(n,d=1n){check(d!==0n,'zero denominator');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};}
const plus=(a,b)=>rational(a.n*b.d+b.n*a.d,a.d*b.d),minus=(a,b)=>plus(a,{n:-b.n,d:b.d}),times=(a,b)=>rational(a.n*b.n,a.d*b.d);
const buffer=new DataView(new ArrayBuffer(8));
function binary(x){check(typeof x==='number'&&Number.isFinite(x),'finite coordinate required');if(x===0)return rational(0n);buffer.setFloat64(0,x);const bits=buffer.getBigUint64(0),exp=Number((bits>>52n)&2047n),n=((bits&((1n<<52n)-1n))+(exp?1n<<52n:0n))*(bits>>63n?-1n:1n),e=(exp||1)-1075;return e>=0?rational(n<<BigInt(e)):rational(n,1n<<BigInt(-e));}
function homogeneous(n,d=1n){check(d!==0n,'zero homogeneous denominator');if(d<0n){n=mul(n,-1n);d=-d;}const g=[...n,d].reduce(gcd,0n);return {n:n.map(x=>x/g),d:d/g};}
function pack(q){const d=q.reduce((a,b)=>a*b.d,1n);return homogeneous(q.map(x=>x.n*(d/x.d)),d);}
const key=v=>[...v.n,v.d].join(','),diff=(a,b)=>sub(mul(a.n,b.d),mul(b.n,a.d)),evalPlane=(h,v)=>dot(h.n,v.n)-h.h*v.d;
function plane(n,h){const g=[...n,h].reduce(gcd,0n);check(n.some(x=>x!==0n),'zero plane');return {n:n.map(x=>x/g),h:h/g};}
const planeKey=h=>[...h.n,h.h].join(',');
function vertex(a,b,c){const bc=cross(b.n,c.n),ca=cross(c.n,a.n),ab=cross(a.n,b.n),d=dot(a.n,bc);return d?homogeneous(add(add(mul(bc,a.h),mul(ca,b.h)),mul(ab,c.h)),d):null;}
const cmp=(a,b,k)=>{const x=a.n[k]*b.d-b.n[k]*a.d;return x<0n?-1:x>0n?1:0;};
function hull(vertices,indices,normal){const k=axes.reduce((i,j)=>abs(normal[j])>abs(normal[i])?j:i,0),x=(k+1)%3,y=(k+2)%3,ids=indices.slice().sort((i,j)=>cmp(vertices[i],vertices[j],x)||cmp(vertices[i],vertices[j],y));
 const turn=(i,j,l)=>{const a=diff(vertices[j],vertices[i]),b=diff(vertices[l],vertices[i]);return a[x]*b[y]-a[y]*b[x];};
 function chain(list){const out=[];for(const i of list){while(out.length>=2&&turn(out.at(-2),out.at(-1),i)<=0n)out.pop();out.push(i);}return out;}
 const out=chain(ids).slice(0,-1).concat(chain(ids.slice().reverse()).slice(0,-1));return normal[k]<0n?out.reverse():out;
}
function signedVolume(v,faces){let six=rational(0n);for(const f of faces){const a=v[f[0]];for(let i=1;i+1<f.length;i++){const b=v[f[i]],c=v[f[i+1]];six=plus(six,rational(dot(a.n,cross(b.n,c.n)),a.d*b.d*c.d));}}return rational(six.n,6n*six.d);}
function intersect(cells){const map=new Map();for(const c of cells)for(const h of c.planes){const k=planeKey(h);if(!map.has(k))map.set(k,{...h,sources:[]});map.get(k).sources.push(...h.sources);}
 const hs=[...map.values()],vs=new Map();check(hs.length<=32,'exact intersection plane budget');
 for(let i=0;i<hs.length;i++)for(let j=i+1;j<hs.length;j++)for(let k=j+1;k<hs.length;k++){const v=vertex(hs[i],hs[j],hs[k]);if(v&&hs.every(h=>evalPlane(h,v)<=0n))vs.set(key(v),v);}
 const vertices=[...vs.values()],faces=[];for(const h of hs){const ids=vertices.map((v,i)=>evalPlane(h,v)===0n?i:-1).filter(i=>i>=0);if(ids.length>=3){const f=hull(vertices,ids,h.n);if(f.length>=3)faces.push({indices:f,sources:h.sources});}}
 const exactVolumeM3=signedVolume(vertices,faces.map(f=>f.indices));check(exactVolumeM3.n>=0n,'inconsistent exact boundary');const dimension=exactVolumeM3.n>0n?3:faces.length?2:vertices.length>1?1:vertices.length?0:-1;
 return {dimension,exactVolumeM3,vertexKeys:vertices.map(key),faces,physicalEvaluation:'not-performed'};
}
// Admission handles are opaque and immutable; internal planes cannot be altered by callers.
const admitted=new WeakMap();
function admit(cellId,materialRef,v,faces,error){id(cellId);ref(materialRef);check(v.length>=4&&v.length<=64&&new Set(v.map(key)).size===v.length&&faces.length>=4&&faces.length<=128,'exact cell budget or duplicate vertex');
 const planes=new Map(),edges=new Map(),used=new Set();for(const [face,f] of faces.entries()){
  check(Array.isArray(f)&&f.length>=3&&f.length<=64&&new Set(f).size===f.length&&f.every(i=>Number.isSafeInteger(i)&&i>=0&&i<v.length),'invalid exact face');const a=v[f[0]],p=f.map(i=>v[i]);let n;for(let i=1;i+1<p.length;i++){n=cross(diff(p[i],a),diff(p[i+1],a));if(n.some(x=>x!==0n))break;}check(n&&n.some(x=>x!==0n),'degenerate exact face');const h=plane(mul(n,a.d),dot(n,a.n));
  check(p.every(w=>evalPlane(h,w)===0n)&&v.every(w=>evalPlane(h,w)<=0n)&&v.some(w=>evalPlane(h,w)<0n),'nonplanar, nonconvex or inward exact face');
  for(let i=0;i<f.length;i++){const u=f[i],w=f[(i+1)%f.length],k=u<w?u+':'+w:w+':'+u,r=edges.get(k)??{count:0,balance:0};r.count++;r.balance+=u<w?1:-1;edges.set(k,r);used.add(u);check(p.every(q=>dot(n,cross(diff(v[w],v[u]),diff(q,v[u])))>=0n),'nonconvex exact face contour');}
  const k=planeKey(h);if(!planes.has(k))planes.set(k,{...h,sources:[]});planes.get(k).sources.push({cellId,face,materialRef:{...materialRef}});
 }
 check(used.size===v.length&&[...edges.values()].every(r=>r.count===2&&r.balance===0)&&v.length-edges.size+faces.length===2,'invalid closed exact cell');
 check(planes.size<=32,'exact cell plane budget');const cell={id:cellId,planes:[...planes.values()]},poly=intersect([cell]),volume=signedVolume(v,faces);
 check(poly.dimension===3&&volume.n>0n&&poly.exactVolumeM3.n*volume.d===volume.n*poly.exactVolumeM3.d&&poly.vertexKeys.every(k=>v.some(w=>key(w)===k)),'exact cell reconstruction mismatch');
 const handle=Object.freeze({id:cellId,materialRef:Object.freeze({...materialRef}),exactVolumeM3:Object.freeze(volume),maxCoordinateErrorM:Object.freeze(error)});admitted.set(handle,cell);return handle;
}
// Native convex-cell coordinates are taken literally as dyadic rationals.
export function admitExactConvexCell(cell){check(cell?.version===1&&Array.isArray(cell.vertices)&&cell.vertices.length<=64&&Array.isArray(cell.faces),'invalid native convex cell');const v=cell.vertices.map(p=>{check(Array.isArray(p)&&p.length===3,'invalid vertex');return pack(p.map(binary));});return admit(cell.id,cell.materialRef,v,cell.faces,rational(0n));}
// Exact affine image of a declared box, not the hull of its rounded mesh.
export function admitCompiledBox(node,part,{maxErrorM}={}){
 check(node?.kind==='box'&&node.id===part?.nodeId&&Array.isArray(node.sizeM)&&node.sizeM.length===3&&node.sizeM.every(x=>Number.isFinite(x)&&x>0)&&Number.isFinite(maxErrorM)&&maxErrorM>=0,'declared box and error budget required');
 const m=part.matrix;check(Array.isArray(m)&&m.length===16&&m.every(Number.isFinite)&&m.slice(12).every((x,i)=>x===[0,0,0,1][i]),'invalid affine matrix');
 const mesh=primitive(node);check(Array.isArray(part.positions)&&Array.isArray(part.indices)&&part.positions.length===mesh.positions.length&&part.indices.length===mesh.indices.length&&part.positions.every((x,i)=>x===mesh.positions[i])&&part.indices.every((x,i)=>x===mesh.indices[i]),'compiled box mesh mismatch');
 const a=m.map(binary),half=node.sizeM.map(x=>x/2);check(half.every(x=>x>0),'box extent underflow');let error=rational(0n),limit=binary(maxErrorM);
 const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(sign=>{
  const p=sign.map((s,i)=>s*half[i]),q=p.map(binary),rounded=point(m,p),exact=axes.map(i=>q.reduce((s,v,j)=>plus(s,times(a[4*i+j],v)),a[4*i+3]));
  for(let i=0;i<3;i++){const r=minus(exact[i],binary(rounded[i])),e=rational(abs(r.n),r.d);check(e.n*limit.d<=limit.n*e.d,'affine projection error budget');if(e.n*error.d>error.n*e.d)error=e;}return pack(exact);
 });
 const determinant=dot(diff(corners[1],corners[0]),cross(diff(corners[3],corners[0]),diff(corners[4],corners[0])));check(determinant!==0n,'singular affine box');
 const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]].map(f=>determinant<0n?f.slice().reverse():f);
 return admit(node.id,part.materialRef,corners,faces,error);
}
function cells(handles){check(Array.isArray(handles)&&handles.length>=1&&handles.length<=4&&handles.every(h=>admitted.has(h))&&new Set(handles.map(h=>h.id)).size===handles.length,'one to four distinct admitted cells required');return handles.map(h=>admitted.get(h));}
export function intersectExactConvex(handles){return structuredClone(intersect(cells(handles)));}
export function measureExactUnion(handles){const cs=cells(handles);let total=rational(0n);for(let mask=1;mask<2**cs.length;mask++){const subset=cs.filter((_,i)=>mask&(1<<i)),v=intersect(subset).exactVolumeM3;total=subset.length%2?plus(total,v):minus(total,v);}return {exactVolumeM3:total,materials:handles.map(h=>({cellId:h.id,materialRef:{...h.materialRef}})),materialM3:null,physicalEvaluation:'not-performed'};}
