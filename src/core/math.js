import {fields,vec,requireThat} from './validation.js';
export const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>Math.hypot(...a), unit=a=>{const n=norm(a);requireThat(n>1e-14,'Degenerate vector');return mul(a,1/n);};
export const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function quaternion(q){vec(q,4,-1,1,'quaternion');requireThat(Math.abs(norm(q)-1)<=1e-8,'Quaternion must be normalized');return mul(q,1/norm(q));}
export function matrix(t){fields(t,['position','rotation','scale']);const [x,y,z,w]=quaternion(t.rotation),[a,b,c]=vec(t.scale,3,1e-6,100,'scale'),p=vec(t.position,3,-100,100,'position');return [(1-2*(y*y+z*z))*a,2*(x*y-z*w)*b,2*(x*z+y*w)*c,p[0],2*(x*y+z*w)*a,(1-2*(x*x+z*z))*b,2*(y*z-x*w)*c,p[1],2*(x*z-y*w)*a,2*(y*z+x*w)*b,(1-2*(x*x+y*y))*c,p[2],0,0,0,1];}
export const mm=(a,b)=>Array.from({length:16},(_,i)=>{let r=i>>2,c=i%4;return [0,1,2,3].reduce((s,k)=>s+a[r*4+k]*b[k*4+c],0);});
export const point=(m,p)=>[0,1,2].map(r=>dot(m.slice(r*4,r*4+3),p)+m[r*4+3]);
export const det=m=>dot([m[0],m[1],m[2]],cross([m[4],m[5],m[6]],[m[8],m[9],m[10]]));
export function rigidInverse(m){requireThat(Array.isArray(m)&&m.length===16&&m.every(Number.isFinite)&&m.slice(12).every((v,i)=>v===[0,0,0,1][i]),'Invalid rigid matrix');const a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]];requireThat([a,b,c].every(x=>Math.abs(dot(x,x)-1)<1e-7)&&Math.abs(dot(a,b))+Math.abs(dot(a,c))+Math.abs(dot(b,c))<1e-7&&Math.abs(det(m)-1)<1e-7,'Rigid socket required');const t=[m[3],m[7],m[11]],r=[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,0,0,0,1];for(let i=0;i<3;i++)r[4*i+3]=-dot(r.slice(4*i,4*i+3),t);return r;}
export const transform=(position=[0,0,0],rotation=[0,0,0,1],scale=[1,1,1])=>({position,rotation,scale});
