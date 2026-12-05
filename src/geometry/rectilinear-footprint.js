// A moving rectangular footprint on an infinite aligned planar lattice.
// Geometric measures only: no force, material, time or simulation authority.
const requireValue=(ok,msg)=>{if(!ok)throw RangeError('MORPHOS footprint: '+msg);};
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e6;
const size=x=>finite(x)&&x>=1e-4&&x<=1e4;
const overlap=(lo,hi,a,b)=>Math.max(0,Math.min(hi,b)-Math.max(lo,a));
function footprintBounds({startM,endM,lateralM,lengthM,widthM,grid,maxCells=4096}={}){
 requireValue([startM,endM,lateralM,grid?.originLongM,grid?.originCrossM].every(finite)&&[lengthM,widthM,grid?.cellLengthM,grid?.cellWidthM].every(size),'coordinates or dimensions');
 requireValue(Number.isInteger(maxCells)&&maxCells>0&&maxCells<=4096,'cell budget');
 const d=Math.abs(endM-startM),direction=Math.sign(endM-startM);
 const h=lengthM/2,w=widthM/2,dx=grid.cellLengthM,dy=grid.cellWidthM;
 const start=startM-grid.originLongM,end=start+direction*d,lat=lateralM-grid.originCrossM;
 const lo=Math.floor((Math.min(start,end)-h)/dx),hi=Math.ceil((Math.max(start,end)+h)/dx)-1;
 const jlo=Math.floor((lat-w)/dy),jhi=Math.ceil((lat+w)/dy)-1;
 const candidates=(hi-lo+1)*(jhi-jlo+1);
 requireValue(Number.isSafeInteger(candidates)&&candidates<=maxCells,'cell budget exceeded');
 return {d,direction,h,w,dx,dy,start,end,lat,lo,hi,jlo,jhi,candidates};
}
export function projectRectilinearFootprint(input={}){
 const {lengthM,widthM}=input,{d,direction,h,w,dx,dy,start,lat,lo,hi,jlo,jhi,candidates}=footprintBounds(input);
 requireValue(d>=1e-6,'positive travel distance');
 const contacts=[];
 for(let i=lo;i<=hi;i++){
  const a=direction*(i*dx-start),b=direction*((i+1)*dx-start),left=Math.min(a,b),right=Math.max(a,b);
  const enter=Math.max(0,left-h),exit=Math.min(d,right+h);
  if(exit<=enter)continue;
  // Longitudinal overlap is continuous and piecewise linear in travel distance.
  const breaks=[enter,...[left-h,left+h,right-h,right+h].filter(s=>s>enter&&s<exit),exit].sort((a,b)=>a-b);
  const at=s=>overlap(s-h,s+h,left,right);
  let integral=0,peak=at(enter),prev=peak;
  for(let k=1;k<breaks.length;k++){const next=at(breaks[k]);integral+=(prev+next)*(breaks[k]-breaks[k-1])/2;peak=Math.max(peak,next);prev=next;}
  if(integral<=0)continue;
  const sweptLong=overlap(-h,d+h,left,right);
  for(let j=jlo;j<=jhi;j++){
   const cross=overlap(-w,w,j*dy-lat,(j+1)*dy-lat);
   if(cross<=0)continue;
   contacts.push({i,j,enterDistanceM:enter,exitDistanceM:exit,areaDistanceM3:integral*cross,peakAreaM2:peak*cross,sweptAreaM2:sweptLong*cross});
  }
 }
 contacts.sort((a,b)=>a.enterDistanceM-b.enterDistanceM||direction*(a.i-b.i)||a.j-b.j);
 const areaDistanceM3=contacts.reduce((s,c)=>s+c.areaDistanceM3,0),sweptAreaM2=contacts.reduce((s,c)=>s+c.sweptAreaM2,0);
 const expectedAreaDistanceM3=lengthM*widthM*d,expectedSweptAreaM2=(lengthM+d)*widthM;
 return {version:1,distanceM:d,direction,footprintAreaM2:lengthM*widthM,candidates,contacts,areaDistanceM3,sweptAreaM2,areaDistanceResidualM3:areaDistanceM3-expectedAreaDistanceM3,sweptAreaResidualM2:sweptAreaM2-expectedSweptAreaM2,model:'exact piecewise-linear overlap integral in real arithmetic; floating residual reported; no contact force or deformation'};
}

// Stationary contact geometry, using the same lattice and overlap primitive.
export function sampleRectilinearFootprint({centerM,...input}={}){
 const {h,w,dx,dy,start,lat,lo,hi,jlo,jhi,candidates}=footprintBounds({...input,startM:centerM,endM:centerM});
 const cells=[];let areaM2=0;
 for(let i=lo;i<=hi;i++){
  const long=overlap(-h,h,i*dx-start,(i+1)*dx-start);if(long<=0)continue;
  for(let j=jlo;j<=jhi;j++){
   const cross=overlap(-w,w,j*dy-lat,(j+1)*dy-lat);if(cross<=0)continue;
   const area=long*cross;cells.push({i,j,areaM2:area});areaM2+=area;
  }
 }
 const footprintAreaM2=input.lengthM*input.widthM;
 return {version:1,footprintAreaM2,areaM2,areaResidualM2:areaM2-footprintAreaM2,candidates,cells};
}
