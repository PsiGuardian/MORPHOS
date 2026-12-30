import {test} from 'node:test'
import assert from 'node:assert/strict'
import {samplePanel,refinePanel,remeshPanel} from '../src/geometry/panel.js'
import {loadCapability} from '../plugin.js'
test('PANEL · curves, rejection and ABI',async()=>{
 const sample=await loadCapability('geometry.panel.samplePanel')
 assert.equal(sample,samplePanel)
 const ring=sample([[0,0,1,-1],[2,0],[2,2],[0,2]])
 assert.equal(ring.length,32)
 assert.deepEqual(ring[4],[1,-.5])
 for(const p of [[[0,0],[1,1],[0,1],[1,0]],[[1,1],[1,1],[2,2]],[[0,0],[2,0],[1,0]],[[NaN,0],[2,0],[1,1]]])assert.throws(()=>sample(p))
})
test('PANEL · shared diagonal, stable boundary, bounded work',()=>{
 const p=[[0,0],[2,0],[2,2],[0,2]],f=[0,1,2,2,3,0]
 const {vertices,triangles}=refinePanel(p,f,.5)
 assert.deepEqual(vertices,[...p,[1,1]])
 assert.equal(triangles.length,12)
 assert.equal(triangles.filter(i=>i===4).length,4)
 assert.throws(()=>refinePanel(p,f,0))
 assert.throws(()=>refinePanel(p,[0,1,2,3,4,0],1))
})
test('PANEL · symmetric 32 point ring, area and edge incidence',t=>{
 const ring=samplePanel([[0,0],[1,0],[1,1],[0,1]])
 const f=[]
 // Four fans from alternating corners using the diagonal 0..16.
 for(const k of [0,16]){
  for(let i=0;i<7;i++)f.push(k+i,k+i+1,k+9)
  f.push(k+7,k+8,k+9)
  for(let i=9;i<16;i++)f.push(k,k+i,(k+i+1)%32)
 }
 const start=performance.now()
 const {vertices:v,triangles:a}=refinePanel(ring,f,.13)
 for(let i=0;i<50;i++)refinePanel(ring,f,.13)
 t.diagnostic(JSON.stringify({msPerChart:(performance.now()-start)/51,vertices:v.length}))
 let area=0
 const edges=new Map()
 for(let i=0;i<a.length;i+=3){
  const [x,y,z]=a.slice(i,i+3).map(k=>v[k])
  area+=((y[0]-x[0])*(z[1]-x[1])-(y[1]-x[1])*(z[0]-x[0]))/2
  for(let j=0;j<3;j++){
   const k=[a[i+j],a[i+(j+1)%3]].sort().join(':')
   edges.set(k,(edges.get(k)||0)+1)
  }
 }
 assert.equal(area,1)
 assert.equal([...edges.values()].filter(n=>n===1).length,32)
 assert.ok([...edges.values()].every(n=>n<=2))
})

function audit(ring,mesh,winding=1){
 const {vertices:v,triangles:f}=mesh,n=ring.length
 assert.deepEqual(v.slice(0,n),ring)
 assert.equal(f.length,3*(2*v.length-2-n))
 let area=0,expected=0
 const edges=new Map()
 const key=(a,b)=>Math.min(a,b)*8192+Math.max(a,b)
 for(let i=0;i<f.length;i+=3){
  const [a,b,c]=f.slice(i,i+3).map(k=>v[k])
  const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  assert.ok(cross*winding>0)
  area+=cross
  for(let j=0;j<3;j++){
   const k=key(f[i+j],f[i+(j+1)%3])
   edges.set(k,(edges.get(k)??0)+1)
  }
 }
 for(let i=0;i<n;i++){
  const j=(i+1)%n,k=key(i,j)
  expected+=ring[i][0]*ring[j][1]-ring[i][1]*ring[j][0]
  assert.equal(edges.get(k),1)
  edges.delete(k)
 }
 for(const count of edges.values())assert.equal(count,2)
 assert.ok(Math.abs(Math.abs(area)-Math.abs(expected))<=1e-10*Math.abs(expected))
}

test('TEL-01 · constrained concave disk, both windings, deterministic and bounded',async()=>{
 assert.equal(await loadCapability('geometry.panel.remeshPanel'),remeshPanel)
 const ring=[[0,0],[320,0],[320,80],[80,80],[80,260],[0,260]]
 const faces=[0,1,3,1,2,3,0,3,5,3,4,5]
 for(const sign of [1,-1]){
  const input=sign===1?faces:faces.slice().reverse()
  const mesh=remeshPanel(ring,input,17)
  audit(ring,mesh,sign)
  assert.deepEqual(remeshPanel(ring,input,17),mesh)
  assert.ok(mesh.vertices.every(([x,y])=>x<=80||y<=80))
  assert.ok(mesh.vertices.length>remeshPanel(ring,input,34).vertices.length)
  const limited=remeshPanel(ring,input,.001,{maxVertices:32})
  assert.ok(limited.vertices.length<=32)
  audit(ring,limited,sign)
 }
})

test('TEL-02 · regular lattice avoids skinny triangles on a fan',()=>{
 const ring=Array.from({length:64},(_,i)=>[200*Math.cos(Math.PI*i/32),250*Math.sin(Math.PI*i/32)])
 const f=[]
 for(let i=1;i<63;i++)f.push(0,i,i+1)
 const mesh=remeshPanel(ring,f)
 audit(ring,mesh)
 const {vertices:v,triangles:t}=mesh
 for(let i=0;i<t.length;i+=3){
  const [a,b,c]=t.slice(i,i+3).map(k=>v[k])
  const len=(x,y)=>(x[0]-y[0])**2+(x[1]-y[1])**2
  const area2=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  assert.ok(2*Math.sqrt(3)*area2/(len(a,b)+len(b,c)+len(c,a))>.3)
 }
})

test('TEL-02 · rejects invalid input, splits diagonals without cracks',()=>{
 const ring=[[0,0],[200,0],[200,200],[0,200]],f=[0,1,2,0,2,3]
 audit(ring,remeshPanel(ring,f,20))
 assert.throws(()=>remeshPanel(ring,f,0))
 assert.throws(()=>remeshPanel(ring,f,1,{maxVertices:2}))
 assert.throws(()=>remeshPanel(ring,[0,1,2,0,1,2]))
 assert.throws(()=>remeshPanel(ring,[0,1,2,0,3,2]))
 assert.throws(()=>remeshPanel(ring,[0,1,2,2,3,4]))
})
