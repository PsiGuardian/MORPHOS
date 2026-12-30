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
