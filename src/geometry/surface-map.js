// MORPHOS · static correspondence of samples to a directed triangle surface.
// Coordinates are in a common reference frame. No physical response.
const array=a=>Array.isArray(a)||ArrayBuffer.isView(a)&&!(a instanceof DataView)
const valid=(ok,name)=>{if(!ok)throw new RangeError('surfaceMap.'+name)}
const xyz=(a,n)=>array(a)&&a.length<=n*3&&a.length%3===0&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6)
const sq=x=>x*x

// Return squared Euclidean distance. The unconstrained closest point is
// the orthogonal projection. Outside the simplex, test all three edges.
function closest(f,x,y,z,out){
 const dx=x-f.x,dy=y-f.y,dz=z-f.z
 const d=dx*f.nx+dy*f.ny+dz*f.nz
 const u=dx*f.ux+dy*f.uy+dz*f.uz,v=dx*f.vx+dy*f.vy+dz*f.vz
 let b=(u*f.vv-v*f.uv)*f.inv,c=(v*f.uu-u*f.uv)*f.inv
 out[2]=d
 if(b>=0&&c>=0&&b+c<=1){out[0]=b;out[1]=c;return d*d}
 b=Math.min(1,Math.max(0,u/f.uu))
 let err=sq(dx-b*f.ux)+sq(dy-b*f.uy)+sq(dz-b*f.uz)
 out[0]=b;out[1]=0
 c=Math.min(1,Math.max(0,v/f.vv))
 const e=sq(dx-c*f.vx)+sq(dy-c*f.vy)+sq(dz-c*f.vz)
 if(e<err){err=e;out[0]=0;out[1]=c}
 c=Math.min(1,Math.max(0,(v-u+f.uu-f.uv)/f.ww))
 b=1-c
 const g=sq(dx-b*f.ux-c*f.vx)+sq(dy-b*f.uy-c*f.vy)+sq(dz-b*f.uz-c*f.vz)
 if(g<err){err=g;out[0]=b;out[1]=c}
 return err
}
function boxDistance(n,x,y,z){
 return sq(Math.max(n.l-x,0,x-n.r))+sq(Math.max(n.b-y,0,y-n.t))+sq(Math.max(n.a-z,0,z-n.f))
}
function build(faces){
 let l=Infinity,b=l,a=l,r=-l,t=-l,f=-l
 for(const q of faces){
  l=Math.min(l,q.l);b=Math.min(b,q.b);a=Math.min(a,q.a)
  r=Math.max(r,q.r);t=Math.max(t,q.t);f=Math.max(f,q.f)
 }
 const node={l,b,a,r,t,f}
 if(faces.length<=10)node.faces=faces
 else{
  const k=r-l>=t-b&&r-l>=f-a?'cx':t-b>=f-a?'cy':'cz'
  faces.sort((u,v)=>u[k]-v[k]||u.id-v.id)
  const half=faces.length>>1
  node.left=build(faces.slice(0,half));node.right=build(faces.slice(half))
 }
 return node
}

export function surfaceMap({positions:p,triangles:tri,samples:s,normals:n,cosine=0,radius,neighbors=4,maxTests=2000000}){
 valid(xyz(p,131072)&&p.length>=9&&xyz(s,65536),'positions')
 valid(array(tri)&&tri.length%3===0&&tri.length<=262144*3&&tri.every(i=>Number.isInteger(i)&&i>=0&&i<p.length/3),'triangles')
 valid(!n||xyz(n,65536)&&n.length===s.length,'normals')
 valid(Number.isFinite(cosine)&&Math.abs(cosine)<=1&&Number.isFinite(radius)&&radius>0&&radius<=1e6,'query')
 valid(Number.isInteger(neighbors)&&neighbors>=1&&neighbors<=16&&Number.isInteger(maxTests)&&maxTests>0&&maxTests<=16000000,'budget')
 const faces=[]
 for(let j=0;j<tri.length;j+=3){
  const i=tri[j]*3,h=tri[j+1]*3,k=tri[j+2]*3
  const x=p[i],y=p[i+1],z=p[i+2]
  const ux=p[h]-x,uy=p[h+1]-y,uz=p[h+2]-z
  const vx=p[k]-x,vy=p[k+1]-y,vz=p[k+2]-z
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
  const area=nx*nx+ny*ny+nz*nz
  const uu=ux*ux+uy*uy+uz*uz,vv=vx*vx+vy*vy+vz*vz,uv=ux*vx+uy*vy+uz*vz
  if(area<=1e-16*uu*vv)continue
  const invN=1/Math.sqrt(area)
  faces.push({id:j/3,x,y,z,ux,uy,uz,vx,vy,vz,nx:nx*invN,ny:ny*invN,nz:nz*invN,
   uu,uv,vv,inv:1/area,ww:sq(ux-vx)+sq(uy-vy)+sq(uz-vz),
   l:Math.min(x,p[h],p[k]),r:Math.max(x,p[h],p[k]),b:Math.min(y,p[h+1],p[k+1]),t:Math.max(y,p[h+1],p[k+1]),
   a:Math.min(z,p[h+2],p[k+2]),f:Math.max(z,p[h+2],p[k+2]),cx:3*x+ux+vx,cy:3*y+uy+vy,cz:3*z+uz+vz})
 }
 const root=build(faces),size=s.length/3
 const ids=new Uint32Array(neighbors),d2=new Float64Array(neighbors),tmp=new Float64Array(3)
 const pairs=[],weights=new Float64Array(3*size),distance=new Float64Array(size).fill(Infinity)
 const signed=new Float64Array(size),nearest=new Int32Array(size).fill(-1)
 let tests=0,truncated=false,length,x,y,z,limit,slot,threshold
 function visit(node){
  if(truncated||boxDistance(node,x,y,z)>limit)return
  if(!node.faces){
   const a=node.left,b=node.right,first=boxDistance(a,x,y,z)<boxDistance(b,x,y,z)
   visit(first?a:b);visit(first?b:a)
   return
  }
  for(const f of node.faces){
   if(tests>=maxTests){truncated=true;return}
   tests++
   if(n&&f.nx*n[slot]+f.ny*n[slot+1]+f.nz*n[slot+2]<threshold)continue
   if(boxDistance(f,x,y,z)>limit)continue
   const err=closest(f,x,y,z,tmp)
   if(err>limit)continue
   let j=length
   while(j>0&&(d2[j-1]>err||d2[j-1]===err&&ids[j-1]>f.id)){
    if(j<neighbors){ids[j]=ids[j-1];d2[j]=d2[j-1]}
    j--
   }
   if(j===neighbors)continue
   ids[j]=f.id;d2[j]=err
   if(!j){
    weights[slot]=1-tmp[0]-tmp[1];weights[slot+1]=tmp[0];weights[slot+2]=tmp[1]
    signed[slot/3]=tmp[2]
   }
   if(length<neighbors)length++
   if(length===neighbors)limit=d2[length-1]
  }
 }
 for(slot=0;slot<s.length&&!truncated;slot+=3){
  x=s[slot];y=s[slot+1];z=s[slot+2]
  length=0;limit=radius*radius
  if(n)threshold=cosine*Math.hypot(n[slot],n[slot+1],n[slot+2])
  visit(root)
  if(length){
   nearest[slot/3]=ids[0];distance[slot/3]=Math.sqrt(d2[0])
   for(let j=0;j<length;j++)pairs.push(slot/3,ids[j])
  }
 }
 return {pairs:Uint32Array.from(pairs),nearest,weights,signed,distance,tests,truncated,degenerate:tri.length/3-faces.length}
}
