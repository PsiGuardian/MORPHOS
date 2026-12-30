import {test} from 'node:test'
import assert from 'node:assert/strict'
import {samplePanel,refinePanel} from '../src/geometry/panel.js'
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
