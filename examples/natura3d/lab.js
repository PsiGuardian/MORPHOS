// Test-only adapter; Three.js and all models come from the pinned ARKHE checkout.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {animalAssetProjection,animalMorphologyProjection,deformAnimalBodyPoint} from '../../src/index.js';
const canvas=document.getElementById('scene'),status=document.getElementById('status');
const morphology=new URLSearchParams(location.search).has('morphology');
const poseMode=new URLSearchParams(location.search).get('pose')==='active'?'active':'rest';
try{
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,640,false);renderer.setPixelRatio(1);renderer.setScissorTest(true);
 const gl=renderer.getContext(),loader=new GLTFLoader(),species=['mammoth','wolf','bird','fish'],metrics=[];
 for(const [i,s] of species.entries()){
  const pose=poseMode==='active'?{moving:true,meters:.45,time:.7,action:s==='mammoth'||s==='wolf'?'feed':'move',localized:true,airborne:s==='bird'}:{action:'rest',localized:true,airborne:false};
  const input={species:s,agentId:i+1,growth:morphology&&i%2===1?.65:1,sex:'female',gestationProgress:morphology?.75:null,pose};
  const p=morphology?animalMorphologyProjection(input):animalAssetProjection(input),asset=await loader.loadAsync('/arkhe/assets/models/'+p.asset.file),model=asset.scene;
  let changedVertices=0,bodyMeshes=0;
  if(morphology){
   const body=model.getObjectByName('body');if(!body)throw Error('Missing body node '+s);
   model.updateMatrixWorld(true);
   const protectedNodes=new Set(p.graph.regions.slice(1).map(r=>r.id).concat(['eye right','eye left'])),savedAnchors=new Map();
   model.traverse(n=>{if(protectedNodes.has(n.name))savedAnchors.set(n,n.matrixWorld.clone());});
   const bodyInverse=body.matrixWorld.clone().invert();
   body.traverse(n=>{
    if(!n.isMesh)return;
    for(let q=n;q!==body;q=q.parent)if(protectedNodes.has(q.name))return;
    if(n.isSkinnedMesh||n.geometry.morphAttributes.position?.length)throw Error('Unsupported animated mesh '+s);
    const toBody=bodyInverse.clone().multiply(n.matrixWorld),fromBody=toBody.clone().invert(),geometry=n.geometry.clone(),position=geometry.getAttribute('position');
    for(let k=0;k<position.count;k++){
     const v=new T.Vector3().fromBufferAttribute(position,k).applyMatrix4(toBody),out=deformAnimalBodyPoint(p,v.toArray());
     if(v.distanceTo(new T.Vector3(...out))>1e-8)changedVertices++;
     v.set(...out).applyMatrix4(fromBody);position.setXYZ(k,v.x,v.y,v.z);
    }
    position.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();n.geometry=geometry;
    const tint=p.visual.surface.linearRGBMultiplier,clone=m=>{const out=m.clone();if(out.color)out.color.multiply(new T.Color(...tint));return out;};n.material=Array.isArray(n.material)?n.material.map(clone):clone(n.material);bodyMeshes++;
   });
   model.updateMatrixWorld(true);
   for(const [node,before] of savedAnchors)if(!node.matrixWorld.equals(before))throw Error('Joint anchor changed '+node.name);
   if(changedVertices===0||bodyMeshes===0)throw Error('Body deformation not rendered '+s);
  }
  model.scale.setScalar(p.rootScale);
  for(const [id,angles] of Object.entries(p.localEulerXYZ)){const node=model.getObjectByName(id);if(!node)throw Error('Missing '+s+' '+id);node.rotation.set(...angles,'XYZ');}
  const scene=new T.Scene();scene.background=new T.Color(0x10171b);scene.add(model,new T.HemisphereLight(0xfff3dd,0x596477,2.1));
  const sun=new T.DirectionalLight(0xffffff,2.1);sun.position.set(3,5,4);scene.add(sun);
  model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),r=Math.max(size.x,size.y,size.z)*.9;
  if(!Number.isFinite(r)||r<=0)throw Error('Invalid model bounds');
  const camera=new T.OrthographicCamera(-1.5*r,1.5*r,r,-r,.001,r*20);camera.position.copy(center).add(new T.Vector3(1,.55,1.4).multiplyScalar(r*3));camera.lookAt(center);camera.updateProjectionMatrix();
  const x=(i%2)*480,y=i<2?320:0;renderer.setViewport(x,y,480,320);renderer.setScissor(x,y,480,320);renderer.render(scene,camera);
  const pixels=new Uint8Array(480*320*4);gl.readPixels(x,y,480,320,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  let foreground=0,brown=0;for(let j=0;j<pixels.length;j+=4){const [R,G,B]=[pixels[j],pixels[j+1],pixels[j+2]];if(Math.max(R,G,B)>40)foreground++;if(R>G*1.1&&G>B*1.1&&R>40)brown++;}
  metrics.push({species:s,foreground,brown,meshNodes:Object.keys(p.localEulerXYZ).length,changedVertices,bodyMeshes,rootScale:p.rootScale,gestationModel:p.visual?.gestation.model??null});
 }
 const error=gl.getError(),fits=document.documentElement.scrollWidth<=innerWidth+1;
 status.dataset.smoke=error===0&&fits&&metrics.every(x=>x.foreground>500&&x.foreground<153600)&&metrics[0].brown>200?'pass':'fail';
 status.dataset.morphology=morphology?'2':'1';status.dataset.pose=poseMode;status.dataset.metrics=JSON.stringify(metrics);status.dataset.error=String(error);status.dataset.viewport=String(innerWidth);status.dataset.fits=String(fits);status.textContent='NATURA · '+poseMode+' · '+status.dataset.smoke;
}catch(e){status.dataset.smoke='fail';status.dataset.pose=poseMode;status.textContent=String(e);status.dataset.failure=String(e);}
