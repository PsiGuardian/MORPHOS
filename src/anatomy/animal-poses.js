// Rigid segmented animal posing. Pure geometry/kinematics; no species decisions or time advance.
export function animalPose({species,moving=false,meters=0,time=0,id=0,action='rest',airborne=false,localized=false}){
 if(!['mammoth','wolf','bird','fish'].includes(species)||![meters,time,id].every(Number.isFinite))throw Error('Invalid animal pose');
 const feeding=action==='feed'||action==='drink';
 const w=moving?Math.sin(meters*2*Math.PI/(species==='mammoth'?1.8:.95))*.30:0;
 return Object.freeze({legs:Object.freeze([w,-w,-w,w]),head:feeding?.15:0,trunk:feeding?.23:.07*Math.sin(time*1.8+id),tailZ:.12*Math.sin(time*2+id),wing:(localized?airborne:moving||action==='move')?Math.sin(time*7+id)*.65:0,tailY:moving?.45*Math.sin(time*9+id):.12*Math.sin(time*3+id)});
}
