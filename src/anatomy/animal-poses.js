// Rigid segmented animal posing. Pure geometry/kinematics; no species decisions or time advance.
export function animalPose({species,moving=false,meters=0,time=0,id=0,action='rest',airborne=false,localized=false}){
 if(!['mammoth','wolf','bird','fish'].includes(species)||![meters,time,id].every(Number.isFinite))throw Error('Invalid animal pose');
 const feeding=action==='feed'||action==='drink';
 const w=moving?Math.sin(meters*2*Math.PI/(species==='mammoth'?1.8:.95))*.30:0;
 return Object.freeze({legs:Object.freeze([w,-w,-w,w]),head:feeding?.15:0,trunk:feeding?.23:.07*Math.sin(time*1.8+id),tailZ:.12*Math.sin(time*2+id),wing:(localized?airborne:moving||action==='move')?Math.sin(time*7+id)*.65:0,tailY:moving?.45*Math.sin(time*9+id):.12*Math.sin(time*3+id)});
}

// Shared local Euler rotations (radians) for original named GLB nodes.
// This mapping is also used by ANATOMIA; consumers need not recreate it.
export function animalNodeRotations(options){
 const p=animalPose(options),s=options.species;
 if(s==='mammoth'||s==='wolf')return {head:[p.head,0,0],...Object.fromEntries(p.legs.map((x,i)=>['leg'+i,[x,0,0]])),...(s==='mammoth'?{trunk:[p.trunk,0,0]}:{}),tail:[0,0,p.tailZ]};
 if(s==='bird')return {wing0:[0,0,-p.wing],wing1:[0,0,p.wing]};
 return {tail:[0,p.tailY,0]};
}

// Exact packed counterpart of animalNodeRotations; ordered node names are shared.
// Angles remain a visual preview, not native motion execution.
const NODES=Object.freeze({
 mammoth:Object.freeze(['head','leg0','leg1','leg2','leg3','trunk','tail']),
 wolf:Object.freeze(['head','leg0','leg1','leg2','leg3','tail']),
 bird:Object.freeze(['wing0','wing1']),
 fish:Object.freeze(['tail'])
});
export function animalRotationNodes(species){if(!Object.hasOwn(NODES,species))throw Error('Invalid animal species');return NODES[species];}
export function writeAnimalNodeRotations(options,buffer,offset=0){
 const s=options.species,n=animalRotationNodes(s).length*3;
 if(!(buffer instanceof Float64Array)||!Number.isSafeInteger(offset)||offset<0||offset+n>buffer.length)throw Error('NATURA rotation buffer');
 const p=animalPose(options);if(!p.legs.every(Number.isFinite)||![p.head,p.trunk,p.tailZ,p.wing,p.tailY].every(Number.isFinite))throw Error('NATURA nonfinite pose');buffer.fill(0,offset,offset+n);
 if(s==='mammoth'||s==='wolf'){
  buffer[offset]=p.head;for(let i=0;i<4;i++)buffer[offset+3*(i+1)]=p.legs[i];
  if(s==='mammoth'){buffer[offset+15]=p.trunk;buffer[offset+20]=p.tailZ;}else buffer[offset+17]=p.tailZ;
 }else if(s==='bird'){buffer[offset+2]=-p.wing;buffer[offset+5]=p.wing;}
 else buffer[offset+1]=p.tailY;
 return n;
}
