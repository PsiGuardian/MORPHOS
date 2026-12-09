// Tangent continuous circular fillets in a two-dimensional plane (SI metres).
// Geometry only. No terrain, vehicle, or physics authority.
import {add,sub,mul,dot,norm,unit} from '../core/math.js';
const requireValue=(ok,msg)=>{if(!ok)throw RangeError('MORPHOS alignment: '+msg);};
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e6;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const perp=a=>[-a[1],a[0]];
const EPS=1e-8;
function prepareAlignment(points){
 requireValue(Array.isArray(points)&&points.length>=2&&points.length<=4096&&points.every(point),'points');
 const p=points.map(v=>v.slice()),lengths=p.slice(1).map((b,i)=>norm(sub(b,p[i])));
 requireValue(lengths.every(l=>l>EPS),'coincident vertices');
 const directions=p.slice(1).map((b,i)=>unit(sub(b,p[i]))),angles=Array(p.length).fill(0),factors=Array(p.length).fill(0),conflicts=[];
 for(let i=1;i<p.length-1;i++){
  const a=directions[i-1],b=directions[i],angle=Math.atan2(cross(a,b),dot(a,b));
  if(Math.abs(angle)<=1e-12)continue;
  if(Math.PI-Math.abs(angle)<=1e-8){conflicts.push({vertex:i,reason:'reversal'});continue;}
  angles[i]=angle;factors[i]=Math.tan(Math.abs(angle)/2);
 }
 return {p,lengths,directions,angles,factors,conflicts};
}
function constructAlignment({p,lengths,directions,angles,factors,conflicts},radii){
 conflicts=conflicts.slice();const turns=Array(p.length).fill(null);
 for(let i=1;i<p.length-1;i++){
  if(!factors[i])continue;const a=directions[i-1],b=directions[i],angle=angles[i],radiusM=radii[i],setback=radiusM*factors[i],start=sub(p[i],mul(a,setback)),end=add(p[i],mul(b,setback)),center=add(start,mul(perp(a),Math.sign(angle)*radiusM));
  turns[i]={start,end,center,angle,setback,tangent:a,radiusM};
 }
 for(let i=0;i<lengths.length;i++){
  const used=(turns[i]?.setback??0)+(turns[i+1]?.setback??0);
  if(used>lengths[i]+EPS)conflicts.push({leg:i,reason:'insufficient-tangent-length',requiredM:used,availableM:lengths[i]});
 }
 if(conflicts.length)return {accepted:false,conflicts};
 const primitives=[];let station=0;
 function line(a,b,tangent){const length=norm(sub(b,a));if(length>EPS){primitives.push({kind:'line',start:a,end:b,tangent,lengthM:length,stationM:station});station+=length;}}
 for(let i=0;i<lengths.length;i++){
  line(turns[i]?.end??p[i],turns[i+1]?.start??p[i+1],directions[i]);
  const t=turns[i+1];if(t){const length=t.radiusM*Math.abs(t.angle);primitives.push({kind:'arc',start:t.start,end:t.end,center:t.center,tangent:t.tangent,radiusM:t.radiusM,sweepRad:t.angle,lengthM:length,stationM:station});station+=length;}
 }
 return {accepted:true,lengthM:station,primitives,model:'planar line and circular arc; tangent continuous, curvature discontinuous'};
}
export function designPlanarAlignment({points,radiusM}={}){
 requireValue(finite(radiusM)&&radiusM>EPS,'radius');const state=prepareAlignment(points);
 return constructAlignment(state,Array(state.p.length).fill(radiusM));
}
/** Choose individual radii within explicit intervals, sharing the existing fillet construction.
 * Minimum radii determine feasibility of tangent lengths. The allocation is deterministic,
 * not a global clearance or vehicle-dynamics optimizer. */
export function designAdaptivePlanarAlignment({points,minRadiiM,preferredRadiiM}={}){
 const s=prepareAlignment(points),n=s.p.length;
 const good=a=>Array.isArray(a)&&a.length===n-2&&a.every(v=>finite(v)&&v>EPS);
 requireValue(good(minRadiiM)&&good(preferredRadiiM)&&minRadiiM.every((v,i)=>v<=preferredRadiiM[i]),'radius intervals at interior vertices');
 const lo=[0,...minRadiiM,0],hi=[0,...preferredRadiiM,0],f=s.factors;
 const baseline=constructAlignment(s,lo);if(!baseline.accepted)return baseline;
 let factor=1;
 for(let i=0;i<s.lengths.length;i++){
  const minimum=lo[i]*f[i]+lo[i+1]*f[i+1],extra=(hi[i]-lo[i])*f[i]+(hi[i+1]-lo[i+1])*f[i+1];
  if(extra>0)factor=Math.min(factor,Math.max(0,(s.lengths[i]-minimum)/extra));
 }
 const radii=lo.map((v,i)=>v+factor*(hi[i]-v));
 // Spend remaining slack locally, in stable vertex order. No hidden relaxation of minima.
 for(let i=1;i<n-1;i++)if(f[i]){
  const a=(s.lengths[i-1]-radii[i-1]*f[i-1])/f[i],b=(s.lengths[i]-radii[i+1]*f[i+1])/f[i];
  radii[i]=Math.max(radii[i],Math.min(hi[i],a,b));
 }
 const result=constructAlignment(s,radii);return {...result,chosenRadiiM:radii.slice(1,-1),commonPreferenceFraction:factor,policy:'bounded local tangent-length allocation; not global clearance'};
}
// Equal arc-length intervals per primitive, including exact junctions and end.
// This samples geometry, not an assertion about continuous collision clearance.
export function samplePlanarAlignment(alignment,maxStepM=1){
 requireValue(alignment?.accepted&&Array.isArray(alignment.primitives)&&alignment.primitives.length>0&&finite(maxStepM)&&maxStepM>0,'accepted alignment or step');
 const out=[];let count=1;for(const e of alignment.primitives){requireValue(finite(e.lengthM)&&e.lengthM>0&&['line','arc'].includes(e.kind),'primitive');count+=Math.ceil(e.lengthM/maxStepM);}
 requireValue(count<=200000,'sample budget');
 for(const e of alignment.primitives){const n=Math.ceil(e.lengthM/maxStepM);for(let i=out.length?1:0;i<=n;i++){
  const t=i/n;let p,tangent;
  if(e.kind==='line'){p=add(e.start,mul(sub(e.end,e.start),t));tangent=e.tangent.slice();}
  else{const a=e.sweepRad*t,c=Math.cos(a),s=Math.sin(a),rotate=([x,y])=>[x*c-y*s,x*s+y*c];p=add(e.center,rotate(sub(e.start,e.center)));tangent=rotate(e.tangent);}
  if(i===n)p=e.end.slice();else if(i===0)p=e.start.slice();
  out.push({stationM:e.stationM+e.lengthM*t,point:p,tangent});
 }}return out;
}
