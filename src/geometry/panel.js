// PANEL v1 · sampled quadratic outlines and bounded refinement of an
// already triangulated disk. Chart coordinates are in caller units.
function check(ok,message){if(!ok)throw new RangeError(message)}
export function panelPoint(points,i,t){
 const [x,y,a,b]=points[i], [u,v]=points[(i+1)%points.length]
 const s=1-t
 return a===undefined?[x*s+u*t,y*s+v*t]:[x*s*s+2*s*t*a+u*t*t,y*s*s+2*s*t*b+v*t*t]
}
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
function overlap(a,b,c,d){
 for(let k=0;k<2;k++){
  if(Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k]))return false
 }
 return orient(a,b,c)*orient(a,b,d)<=0&&orient(c,d,a)*orient(c,d,b)<=0
}
export function samplePanel(points,steps=8){
 check(Array.isArray(points)&&points.length>=3&&points.length<=64,'panel.points')
 check(Number.isInteger(steps)&&steps>0&&steps<=32,'panel.steps')
 for(const p of points)check(Array.isArray(p)&&(p.length===2||p.length===4)&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6),'panel.coordinate')
 const path=points.flatMap((_,i)=>Array.from({length:steps},(_,j)=>panelPoint(points,i,j/steps)))
 let area=0
 const n=path.length
 for(let i=0;i<n;i++){
  const a=path[i],b=path[(i+1)%n],c=path[(i+2)%n]
  check(a[0]!==b[0]||a[1]!==b[1],'panel.zero')
  check(orient(a,b,c)!==0||(a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1])<0,'panel.fold')
  area+=a[0]*b[1]-a[1]*b[0]
  for(let j=i+2;j<n;j++){
   if(i===0&&j===n-1)continue
   check(!overlap(a,b,path[j],path[(j+1)%n]),'panel.crossing')
  }
 }
 check(Math.abs(area)>1e-10,'panel.area')
 return path
}

// All incident triangles split a given long edge at the same vertex.
// Outline edges remain intact so paired charts retain identical indexing.
export function refinePanel(outline,indices,maxLength){
 const n=outline.length
 check(n>=3&&n<=2048&&Number.isFinite(maxLength)&&maxLength>0,'panel.budget')
 const vertices=Array.from(outline,p=>{
  check(Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6),'panel.vertex')
  return p.slice()
 })
 check(indices.length===(n-2)*3,'panel.triangulation')
 // Never force refinement below a locked segment's own scale.
 for(let i=0;i<n;i++){
  const a=vertices[i],b=vertices[(i+1)%n]
  maxLength=Math.max(maxLength,Math.hypot(a[0]-b[0],a[1]-b[1]))
 }
 const stack=Array.from(indices),triangles=[],midpoints=new Map()
 for(const i of stack)check(Number.isInteger(i)&&i>=0&&i<n,'panel.index')
 while(stack.length){
  const c=stack.pop(),b=stack.pop(),a=stack.pop(),face=[a,b,c]
  let best=-1,length=maxLength*maxLength
  for(let i=0;i<3;i++){
   const j=face[i],k=face[(i+1)%3],gap=Math.abs(j-k)
   if(j<n&&k<n&&(gap===1||gap===n-1))continue
   const x=vertices[j],y=vertices[k],d=(x[0]-y[0])**2+(x[1]-y[1])**2
   if(d>length){best=i;length=d}
  }
  if(best<0){triangles.push(a,b,c);continue}
  const j=face[best],k=face[(best+1)%3],opposite=face[(best+2)%3]
  const key=Math.min(j,k)*16384+Math.max(j,k)
  if(!midpoints.has(key)){
   check(vertices.length<8192,'panel.limit')
   midpoints.set(key,vertices.length)
   vertices.push(vertices[j].map((x,i)=>(x+vertices[k][i])/2))
  }
  const mid=midpoints.get(key)
  stack.push(j,mid,opposite,mid,k,opposite)
 }
 return {vertices,triangles}
}

// PANEL v2. Constrain the external cycle, then improve internal diagonals.
// Every half-edge is an index in a flat CCW triangle buffer.
const nextEdge=e=>e%3===2?e-2:e+1
const prevEdge=e=>e%3===0?e+2:e-1
const dotAt=(a,b,c)=>(a[0]-c[0])*(b[0]-c[0])+(a[1]-c[1])*(b[1]-c[1])

export function remeshPanel(outline,indices,spacing=24,{maxVertices=4096}={}){
 const n=outline.length
 check(n>=3&&n<=2048&&Number.isInteger(maxVertices)&&maxVertices>=n&&maxVertices<=8192,'panel.limit')
 check(Number.isFinite(spacing)&&spacing>0&&indices.length===3*(n-2),'panel.budget')
 const v=Array.from(outline,p=>{
  check(Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6),'panel.vertex')
  return p.slice()
 })
 const f=Array.from(indices),twin=[],queue=[],open=new Map()
 const link=(a,b)=>{twin[a]=b;if(b>=0)twin[b]=a}
 for(const i of f)check(Number.isInteger(i)&&i>=0&&i<n,'panel.index')
 const ccw=orient(v[f[0]],v[f[1]],v[f[2]])>0
 for(let i=0;i<f.length;i+=3){
  if(!ccw)[f[i],f[i+1]]=[f[i+1],f[i]]
  check(orient(v[f[i]],v[f[i+1]],v[f[i+2]])>0,'panel.winding')
 }
 const edgeId=(i,j)=>i*n+j
 for(let e=0;e<f.length;e++){
  const i=f[e],j=f[nextEdge(e)],key=edgeId(i,j),back=edgeId(j,i)
  if(open.has(back)){
   link(e,open.get(back));open.delete(back);queue.push(e)
  }else{
   check(!open.has(key),'panel.incidence')
   open.set(key,e);twin[e]=-1
  }
 }
 check(open.size===n,'panel.boundary')
 const forward=open.has(edgeId(0,1))
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  check(open.has(forward?edgeId(i,j):edgeId(j,i)),'panel.boundary')
  x0=Math.min(x0,v[i][0]);y0=Math.min(y0,v[i][1])
  x1=Math.max(x1,v[i][0]);y1=Math.max(y1,v[i][1])
 }

 // Flip a convex quad only if the two opposite angles exceed pi.
 // The relative tolerance leaves nearly cocircular configurations unchanged.
 let work=0
 function improve(){
  while(queue.length){
   const e=queue.pop(),o=twin[e]
   if(o<0)continue
   const j=nextEdge(e),k=prevEdge(e),r=nextEdge(o),s=prevEdge(o)
   const a=f[e],b=f[o],c=f[k],d=f[s],A=v[a],B=v[b],C=v[c],D=v[d]
   const u=dotAt(A,B,C)*orient(B,A,D),w=dotAt(A,B,D)*orient(A,B,C)
   if(u+w>=-1e-11*(Math.abs(u)+Math.abs(w)))continue
   if(orient(C,D,B)<=0||orient(D,C,A)<=0)continue
   check(++work<=maxVertices*64,'panel.work')
   const ja=twin[j],ka=twin[k],ra=twin[r],sa=twin[s]
   f[e]=c;f[j]=d;f[k]=b
   f[o]=d;f[r]=c;f[s]=a
   link(j,sa);link(k,ja);link(r,ka);link(s,ra)
   queue.push(j,k,r,s)
  }
 }
 improve()
 let cursor=0
 function locate(p){
  let base=cursor
  // Walk from the last insertion. A concavity can interrupt that walk.
  walk:for(let steps=0;steps<64;steps++){
   for(let e=base;e<base+3;e++){
    if(orient(v[f[e]],v[f[nextEdge(e)]],p)>=0)continue
    if(twin[e]<0)break walk
    base=twin[e]-twin[e]%3
    continue walk
   }
   return base
  }
  for(let i=0;i<f.length;i+=3){
   const a=v[f[i]],b=v[f[i+1]],c=v[f[i+2]]
   if(orient(a,b,p)>=0&&orient(b,c,p)>=0&&orient(c,a,p)>=0)return i
  }
  return -1
 }
 function insert(x,y,clearance,neighbors=v.length){
  const p=[x,y],rr=clearance*clearance
  for(let i=0;i<n;i++){
   const a=v[i],b=v[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1]
   const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
   if((x-a[0]-t*dx)**2+(y-a[1]-t*dy)**2<rr)return
  }
  for(let i=n;i<neighbors;i++)if((v[i][0]-x)**2+(v[i][1]-y)**2<rr)return
  const base=locate(p)
  if(base<0)return
  // Split both incident faces for an insertion on a shared edge.
  let edges=[base,base+1,base+2],targets=[base,f.length,f.length+3]
  for(const e of edges)if(orient(v[f[e]],v[f[nextEdge(e)]],p)===0){
   const o=twin[e]
   if(o<0)return
   edges=[nextEdge(e),prevEdge(e),nextEdge(o),prevEdge(o)]
   targets=[base,o-o%3,f.length,f.length+3]
   break
  }
  const boundary=edges.map(e=>f[e]),links=edges.map(e=>twin[e]),point=v.length
  v.push(p);cursor=base
  for(let i=0;i<edges.length;i++){
   const e=targets[i],j=(i+1)%edges.length
   f[e]=boundary[i];f[e+1]=boundary[j];f[e+2]=point
   link(e,links[i]);link(e+1,targets[j]+2)
   queue.push(e)
  }
  improve()
 }
 // A fine row follows short locked segments. Elsewhere a staggered lattice
 // avoids multiplying triangles along all the original long diagonals.
 const width=x1-x0,height=y1-y0
 const h=Math.max(spacing,Math.sqrt(1.35*width*height/(maxVertices-n)),Math.max(width,height)/maxVertices)
 for(let i=0;i<n&&v.length<maxVertices;i++){
  const a=v[i],b=v[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  if(length>.66*h)continue
  const depth=Math.max(.36*h,length),scale=(forward?depth:-depth)/length
  insert((a[0]+b[0])/2-dy*scale,(a[1]+b[1])/2+dx*scale,.72*depth)
 }
 // Lattice sites are already farther apart than the clearance. Only
 // the previously seeded fine row can compete with the regular grid.
 const rows=Math.floor(height/(h*Math.sqrt(.75))),stripLimit=v.length
 for(let j=0;j<rows&&v.length<maxVertices;j++){
  const y=y0+(j+.5)*height/rows
  for(let k=0;k<width/h&&v.length<maxVertices;k++){
   const x=x0+(k+.5+.5*(j%2))*h
   if(x<x1)insert(x,y,.58*h,stripLimit)
  }
 }
 if(!ccw)for(let i=0;i<f.length;i+=3)[f[i],f[i+1]]=[f[i+1],f[i]]
 return {vertices:v,triangles:f}
}
