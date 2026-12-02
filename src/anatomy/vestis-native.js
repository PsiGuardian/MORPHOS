// Current native ownership observation, separate from wearing or executed grip.
import {projectNativeStructure} from '../form/native-structure.js';
import {id,requireThat as check} from '../core/validation.js';
import {rigidInverse,mm,point} from '../core/math.js';
export async function observeNativeEquipment({ownerId,itemId,materials,visualPlacement=null},port,registry){
 id(ownerId);id(itemId);if(visualPlacement!==null)rigidInverse(visualPlacement);
 const item=await projectNativeStructure({ownerId,itemId,materials},port,registry);
 if(item.status!=='live-item-projection')return {version:1,status:'unavailable',ownerId,itemId,parts:[],ownership:null,worn:null,carried:null};
 const base={version:1,ownerId,itemId,ownership:'native-current-inventory',worn:null,carried:null,native:item,physicalEvaluation:'not-performed'};
 // Native assemblies have no relative transforms; do not co-locate their parts.
 if(visualPlacement===null||item.kind!=='piece'||item.parts[0].geometry===null)return {...base,status:'owned-unplaced',parts:[],placement:null};
 const p=item.parts[0],parts=p.geometry.parts.map(g=>{const matrix=mm(visualPlacement,g.matrix),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<g.positions.length;i+=3){const x=point(matrix,g.positions.slice(i,i+3));check(x.every(Number.isFinite),'VESTIS visual bounds');x.forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);});}return {...g,matrix,bounds:{min:lo,max:hi},nativeMassG:p.massG};});
 return {...base,status:'projected',parts,placement:'explicit-visual-reference-not-native-wearing',collisionEvaluation:'not-performed'};
}
