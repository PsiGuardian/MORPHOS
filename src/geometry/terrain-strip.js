// Sampled strip geometry, in local [station,height,offset] metres or supplied planar frames.
const requireValue=(ok,msg)=>{if(!ok)throw new RangeError('MORPHOS terrain strip: '+msg);};
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e6;
const ordered=a=>Array.isArray(a)&&a.length>=2&&a.every((x,i)=>finite(x)&&(i===0||x>a[i-1]));
function tie(row,offsets,edge,dir,h,slope){
 const d=h-row[edge];
 if(d===0)return {offsetM:offsets[edge],heightM:h,kind:'level'};
 const kind=d>0?'fill':'cut',sign=d>0?1:-1;
 let prev=edge,delta=d;
 for(let j=edge+dir;j>=0&&j<offsets.length;j+=dir){
  const y=h-sign*slope*Math.abs(offsets[j]-offsets[edge]),next=y-row[j];
  if(sign*next<=0){const t=delta/(delta-next),offsetM=offsets[prev]+t*(offsets[j]-offsets[prev]);return {offsetM,heightM:row[prev]+t*(row[j]-row[prev]),kind};}
  prev=j;delta=next;
 }
 return null;
}
export function designTerrainStrip({stations,offsets,terrain,grade,leftEdgeIndex,rightEdgeIndex,cutSlope,fillSlope,frames=null}={}){
 requireValue(ordered(stations)&&ordered(offsets)&&stations.length<=4096&&offsets.length<=129&&stations.length*offsets.length<=200000&&Array.isArray(terrain)&&terrain.length===stations.length&&terrain.every(r=>Array.isArray(r)&&r.length===offsets.length&&r.every(finite))&&Array.isArray(grade)&&grade.length===stations.length&&grade.every(finite),'samples');
 requireValue(Number.isInteger(leftEdgeIndex)&&Number.isInteger(rightEdgeIndex)&&leftEdgeIndex>0&&rightEdgeIndex>leftEdgeIndex&&rightEdgeIndex<offsets.length-1&&[cutSlope,fillSlope].every(s=>finite(s)&&s>0&&s<=10),'edges or slopes');
 const profiles=stations.map((_,i)=>({offsets,terrain:terrain[i],leftEdgeIndex,rightEdgeIndex,leftHeightM:grade[i],rightHeightM:grade[i]}));
 return buildTerrainStrip(stations,profiles,cutSlope,fillSlope,frames);
}
/** Variable sections with independent edge elevations and sample offsets; same tie/welding kernel. */
export function designVariableTerrainStrip({stations,profiles,cutSlope,fillSlope,frames=null}={}){
 requireValue(ordered(stations)&&stations.length<=4096&&Array.isArray(profiles)&&profiles.length===stations.length&&[cutSlope,fillSlope].every(s=>finite(s)&&s>0&&s<=10),'stations or slopes');
 let count=0;
 for(const p of profiles){requireValue(p&&ordered(p.offsets)&&p.offsets.length<=129&&Array.isArray(p.terrain)&&p.terrain.length===p.offsets.length&&p.terrain.every(finite)&&finite(p.leftHeightM)&&finite(p.rightHeightM),'section profile');
  requireValue(Number.isInteger(p.leftEdgeIndex)&&Number.isInteger(p.rightEdgeIndex)&&p.leftEdgeIndex>0&&p.rightEdgeIndex>p.leftEdgeIndex&&p.rightEdgeIndex<p.offsets.length-1,'section edges');count+=p.offsets.length;requireValue(count<=200000,'section sample budget');}
 return buildTerrainStrip(stations,profiles,cutSlope,fillSlope,frames);
}
function buildTerrainStrip(stations,profiles,cutSlope,fillSlope,frames){
 if(frames!==null){requireValue(Array.isArray(frames)&&frames.length===stations.length&&Array.from(frames).every((f,i)=>f&&f.stationM===stations[i]&&Array.isArray(f.point)&&f.point.length===2&&f.point.every(finite)&&Array.isArray(f.tangent)&&f.tangent.length===2&&f.tangent.every(finite)&&Math.abs(Math.hypot(...f.tangent)-1)<1e-8),'planar frames');}
 const sections=[],unresolved=[];
 for(let i=0;i<stations.length;i++){
  const {offsets,terrain:row,leftEdgeIndex,rightEdgeIndex,leftHeightM:h,rightHeightM:k}=profiles[i],l=tie(row,offsets,leftEdgeIndex,-1,h,h>=row[leftEdgeIndex]?fillSlope:cutSlope),r=tie(row,offsets,rightEdgeIndex,1,k,k>=row[rightEdgeIndex]?fillSlope:cutSlope);
  if(!l)unresolved.push({stationIndex:i,side:'left'});if(!r)unresolved.push({stationIndex:i,side:'right'});
  sections.push({stationM:stations[i],left:l,right:r});
 }
 if(unresolved.length)return {accepted:false,reason:'outside-sampled-emprise',unresolved,sections};
 const positions=[],indices=[],rows=[];
 for(let i=0;i<stations.length;i++){
  const {left,right}=sections[i],x=stations[i],{offsets,leftEdgeIndex,rightEdgeIndex,leftHeightM,rightHeightM}=profiles[i],points=[[x,left.heightM,left.offsetM],[x,leftHeightM,offsets[leftEdgeIndex]],[x,rightHeightM,offsets[rightEdgeIndex]],[x,right.heightM,right.offsetM]],ids=[];
  for(let p of points){if(frames){const {point,tangent}=frames[i];p=[point[0]-tangent[1]*p[2],p[1],point[1]+tangent[0]*p[2]];}const last=ids.at(-1);if(last!==undefined&&p.every((v,k)=>v===positions[last*3+k]))ids.push(last);else{ids.push(positions.length/3);positions.push(...p);}}rows.push(ids);
 }
 let foldedTriangles=0;
 const tri=(a,b,c)=>{if(a===b||b===c||a===c)return;
  if(frames){const ax=positions[3*a],az=positions[3*a+2],bx=positions[3*b],bz=positions[3*b+2],cx=positions[3*c],cz=positions[3*c+2];if((bz-az)*(cx-ax)-(bx-ax)*(cz-az)<=1e-10){foldedTriangles++;return;}}
  indices.push(a,b,c);
 };
 for(let i=1;i<rows.length;i++)for(let j=1;j<4;j++){const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j-1],d=rows[i][j];tri(a,b,c);tri(d,c,b);}
 if(foldedTriangles)return {accepted:false,reason:'folded-section',foldedTriangles,sections};
 return {accepted:true,sections,positions,indices,model:frames?'sampled planar framed strip; local winding only, no global overlap or physical admission':'sampled straight strip; no physical admission or end joints'};
}
