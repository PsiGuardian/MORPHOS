import test from 'node:test'
import assert from 'node:assert/strict'
import {surfaceMap} from '../src/geometry/surface-map.js'
const options={positions:[0,0,0,1,0,0,1,1,0,0,1,0],triangles:[0,1,2,0,2,3],samples:[.8,.2,.1,.2,.8,-.4,1.3,1.4,0,5,0,0],radius:.8}
test('surface map · signed distance, nearest vertex and barycentrics',()=>{
 const r=surfaceMap(options)
 assert.deepEqual([...r.nearest],[0,1,0,-1])
 assert.equal(r.distance[3],Infinity)
 assert.ok(Math.abs(r.distance[2]-.5)<1e-12)
 assert.deepEqual([...r.signed],[.1,-.4,0,0])
 for(let i=0;i<2;i++)for(let d=0;d<2;d++){
  let p=0
  for(let k=0;k<3;k++)p+=r.weights[3*i+k]*options.positions[3*options.triangles[3*r.nearest[i]+k]+d]
  assert.ok(Math.abs(p-options.samples[3*i+d])<1e-12)
 }
})
test('surface map · winding, exclusions, tie break, degenerate and budgets',()=>{
 const data={...options,samples:[.5,.5,.1],normals:[0,0,1],triangles:[0,2,1,1,1,1,0,2,3,0,1,2]}
 const m=surfaceMap(data)
 assert.equal(m.degenerate,1)
 assert.deepEqual([...m.pairs],[0,2,0,3])
 assert.equal(surfaceMap({...data,maxTests:1}).truncated,true)
 assert.equal(surfaceMap({...data,neighbors:1}).pairs.length,2)
 for(const patch of [{triangles:[0,1,9]},{positions:[NaN,1,2]},{radius:0},{neighbors:200},{samples:[0]}])assert.throws(()=>surfaceMap({...data,...patch}),RangeError)
})
test('surface map · nearest search matches exhaustive distances on 100 disjoint sheets',()=>{
 const positions=[],triangles=[],samples=[]
 for(let i=0;i<100;i++){
  const z=i*.25
  positions.push(0,0,z,1,0,z,0,1,z);triangles.push(i*3,i*3+1,i*3+2)
  samples.push(.1,.3,z+.045)
 }
 const r=surfaceMap({positions,triangles,samples,neighbors:1,radius:.4})
 assert.equal(r.truncated,false)
 assert.ok(r.tests<3000)
 for(let i=0;i<100;i++){
  assert.equal(r.nearest[i],i)
  assert.ok(Math.abs(r.distance[i]-.045)<1e-12)
 }
})
