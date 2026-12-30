import {performance} from 'node:perf_hooks'
import {refinePanel,remeshPanel} from '../src/geometry/panel.js'

// A fixed anisotropic contour. Endpoint 0 is also the fan pivot.
const ring=Array.from({length:128},(_,i)=>{
 const t=2*Math.PI*i/128
 return [220*Math.cos(t),300*Math.sin(t)]
})
const fan=[]
for(let i=1;i<ring.length-1;i++)fan.push(0,i,i+1)
function measure(algorithm,step){
 const times=[]
 let mesh
 for(let i=0;i<60;i++){
  const t=performance.now()
  mesh=algorithm(ring,fan,step)
  if(i>=10)times.push(performance.now()-t)
 }
 const {vertices:v,triangles:f}=mesh
 const q=[],dist2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2
 for(let i=0;i<f.length;i+=3){
  const [a,b,c]=f.slice(i,i+3).map(k=>v[k])
  const area2=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
  q.push(2*Math.sqrt(3)*area2/(dist2(a,b)+dist2(b,c)+dist2(c,a)))
 }
 q.sort((a,b)=>a-b)
 times.sort((a,b)=>a-b)
 return {algorithm:algorithm.name,step,vertices:v.length,triangles:q.length,
  minimum:q[0],median:q[Math.floor(q.length/2)],under03:q.filter(x=>x<.3).length,
  medianMs:times[24],p95Ms:times[47]}
}
console.log(JSON.stringify([measure(refinePanel,26),measure(remeshPanel,24)]))
