// Bounded visual correction; no force, textile simulation or inventory change.
import {clearEquipmentVertices} from './vestis-clearance.js';
import {inspectEquipmentBodySurface,inspectEquipmentLayers} from './vestis-triangles.js';
import {point,identity,norm,sub,add,mul,unit} from '../core/math.js';
import {integer,number,vec,requireThat as check} from '../core/validation.js';
function refine(part){
 const positions=[];for(let i=0;i<part.positions.length;i+=3)positions.push(...point(part.matrix,part.positions.slice(i,i+3)));
 const indices=[],mid=new Map();
 function midpoint(a,b){const k=[Math.min(a,b),Math.max(a,b)].join(':');if(!mid.has(k)){mid.set(k,positions.length/3);positions.push(...mul(add(positions.slice(a*3,a*3+3),positions.slice(b*3,b*3+3)),.5));}return mid.get(k);}
 for(let i=0;i<part.indices.length;i+=3){const [a,b,c]=part.indices.slice(i,i+3);check([a,b,c].every(k=>Number.isSafeInteger(k)&&k>=0&&3*k<part.positions.length),'VESTIS refinement indices');const x=midpoint(a,b),y=midpoint(b,c),z=midpoint(c,a);indices.push(a,x,z,x,b,y,z,y,c,x,y,z);}
 check(positions.length<=150000&&indices.length<=150000,'VESTIS refinement budget');return {...part,positions,indices,matrix:identity(),normals:[],analyticVolumeM3:null,volumeM3:null};
}
export function refineEquipmentClearance(equipment,bodyFrame,{bodyPartIds,clearanceM=.005,maxDisplacementM=.08,iterations=6,subdivisions=1,maxPairChecks=1000000,maxHits=10000}={}){
 integer(subdivisions,0,2,'VESTIS refinement steps');
 check(equipment?.status==='projected'&&Array.isArray(equipment.parts),'VESTIS projected equipment');
 const inspect=e=>inspectEquipmentBodySurface(e,bodyFrame,{bodyPartIds,maxPairChecks,maxHits});
 const before=inspect(equipment);let mesh=structuredClone(equipment);
 for(let i=0;i<subdivisions;i++)mesh={...mesh,parts:mesh.parts.map(refine)};
 // Each midpoint is inserted once per indexed edge. Existing seam vertices retain their IDs.
 const corrected=clearEquipmentVertices(mesh,bodyFrame,{bodyPartIds,clearanceM,maxDisplacementM,iterations});
 const after=inspect(corrected);
 const status=after.pairs.length===0&&corrected.clearance.unresolvedVertices===0?'no-intersections-detected':'unresolved';
 return {...corrected,correction:{version:1,status,subdivisions,beforePairs:before.pairs.length,afterPairs:after.pairs.length,unresolvedVertices:corrected.clearance.unresolvedVertices,maximumVertexDisplacementM:corrected.clearance.maxDisplacementM,physicalEvaluation:'not-performed',containmentEvaluation:'not-performed'},collisionEvaluation:'not-certified'};
}
// Explicit visual offset search for one outer layer. No direction or displacement is inferred from biology.
// Rigid translations preserve seams and all distances. Never claim physical attachment after moving a layer.
export function separateVisualEquipmentLayers(innerLayers,outer,{direction,maxDisplacementM=.05,steps=10,maxPairChecks=1000000,maxHits=10000}={}){
 check(Array.isArray(innerLayers)&&innerLayers.length>=1&&innerLayers.length<=8&&innerLayers.every(e=>e?.status==='projected')&&outer?.status==='projected','VESTIS projected layers');
 const axis=unit(vec(direction,3,-1,1,'VESTIS separation direction'));number(maxDisplacementM,0,.5,'VESTIS separation distance');integer(steps,1,32,'VESTIS separation steps');
 const evaluate=e=>innerLayers.map(i=>inspectEquipmentLayers(i,e,{maxPairChecks,maxHits})),base=evaluate(outer);
 const sum=r=>r.reduce((n,x)=>n+x.pairs.length,0);
 let best=structuredClone(outer),hits=sum(base),distance=0;
 for(let i=1;i<=steps&&hits>0;i++){const d=maxDisplacementM*i/steps,offset=mul(axis,d),candidate={...outer,parts:outer.parts.map(p=>{const matrix=[...p.matrix];for(let j=0;j<3;j++)matrix[4*j+3]+=offset[j];const bounds=p.bounds?{min:add(p.bounds.min,offset),max:add(p.bounds.max,offset)}:undefined;return {...p,matrix,...(bounds?{bounds}:{})};})};const count=sum(evaluate(candidate));if(count<hits){best=structuredClone(candidate);hits=count;distance=d;}}
 return {...best,layerCorrection:{version:1,status:hits===0?'no-intersections-detected':'unresolved',beforePairs:sum(base),afterPairs:hits,offsetM:mul(axis,distance),physicalEvaluation:'not-performed',containmentEvaluation:'not-performed',attachmentPreservation:distance===0?'unchanged':'not-certified'},collisionEvaluation:'not-certified'};
}
