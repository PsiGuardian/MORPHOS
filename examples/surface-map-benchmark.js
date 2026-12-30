import {surfaceMap} from '../src/geometry/surface-map.js'
const positions=[],triangles=[],samples=[]
for(let y=0;y<=50;y++)for(let x=0;x<=50;x++){
 const i=positions.length/3
 positions.push(x*.02,y*.02,0)
 if(x&&y)triangles.push(i-52,i-51,i,i-52,i,i-1)
}
for(let i=0;i<3800;i++)samples.push((i*73%3800)/3800,(i*113%3800)/3800,.02)
const times=[]
for(let i=0;i<12;i++){
 const start=performance.now()
 const m=surfaceMap({positions,triangles,samples,radius:.07,neighbors:4})
 if(m.truncated||m.pairs.length!==30400)throw Error('incomplete')
 if(i>=2)times.push(performance.now()-start)
}
console.log({medianMs:times.sort((a,b)=>a-b)[5],faces:5000,samples:3800})
