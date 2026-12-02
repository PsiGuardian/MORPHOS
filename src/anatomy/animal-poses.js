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
