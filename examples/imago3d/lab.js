import {humanIdentityProfile,projectPhysiognomia,humanActionPose,compileHuman3D,humanLODTransition,humanUnitMesh,human3DInstances,stitchVisualPanels,adaptVisualTextile,point,identity,transform,matrix,mm} from '../../src/index.js';
const $=id=>document.getElementById(id),canvas=$('scene'),status=$('status'),gl=canvas.getContext('webgl2',{antialias:true});
const smoke=new URLSearchParams(window.location.search).has('smoke');
if(!gl)status.textContent='WebGL2 indisponible sur ce navigateur.';
else{
 const vs=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 aPosition;
 layout(location=1) in vec3 aNormal;
 layout(location=2) in mat4 aModel;
 layout(location=6) in vec3 aColor;
 uniform mat4 uViewProjection;
 out vec3 vNormal; out vec3 vColor;
 void main(){gl_Position=uViewProjection*aModel*vec4(aPosition,1.0);vNormal=normalize(transpose(inverse(mat3(aModel)))*aNormal);vColor=aColor;}`;
 const fs=`#version 300 es
 precision highp float;
 in vec3 vNormal;in vec3 vColor;out vec4 outColor;uniform vec2 uFadeRange;
 void main(){ivec2 cell=ivec2(gl_FragCoord.xy)%4;int ranks[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);float rank=(float(ranks[cell.y*4+cell.x])+.5)/16.0;if(rank<uFadeRange.x||rank>=uFadeRange.y)discard;float l=.35+.65*max(dot(normalize(vNormal),normalize(vec3(.4,.8,.7))),0.0);outColor=vec4(vColor*l,1.0);}`;
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(.09,.12,.13,1);
 const viewProjectionLocation=gl.getUniformLocation(program,'uViewProjection'),cache=new Map(),fadeLocation=gl.getUniformLocation(program,'uFadeRange');
 const column=m=>Array.from({length:16},(_,i)=>m[(i%4)*4+Math.floor(i/4)]);
 function gpu(key){
  if(cache.has(key))return cache.get(key);
  const [kind,lod]=key.split(':'),mesh=humanUnitMesh(kind,lod),vao=gl.createVertexArray();gl.bindVertexArray(vao);
  for(const [loc,values] of [[0,mesh.positions],[1,mesh.normals]]){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);}
  const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.indices),gl.STATIC_DRAW);
  const instance=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,instance);
  for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,76,i*16);gl.vertexAttribDivisor(2+i,1);}
  gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,3,gl.FLOAT,false,76,64);gl.vertexAttribDivisor(6,1);
  const item={vao,instance,count:mesh.indices.length};cache.set(key,item);return item;
 }
 const source=(agentId,sex,stage,growth)=>({agentId,sex,stage,growth,visualAlgorithm:2});
 const profiles=[humanIdentityProfile(source(27,'male','adult',1)),humanIdentityProfile(source(27,'female','adult',1)),humanIdentityProfile(source(28,'female','juvenile',.6)),projectPhysiognomia(source(29,'female','adult',1),{version:1,gestationProgress:.8})];
 const vestis=new URLSearchParams(location.search).has('vestis');
 const reference=vestis?human3DInstances(profiles[0],humanActionPose(profiles[0]),{lod:'near'}):null;
 let textile=null,bindings=null;
 if(vestis){const torso=reference.instances.find(p=>p.partId==='torso').matrix,n=16;
  const panels=[0,1].map(k=>{const verticesM=[],triangles=[];for(const y of [-.42,.42])for(let i=0;i<=n;i++){const t=Math.PI*(k+i/n);verticesM.push(point(torso,[.59*Math.cos(t),y,.59*Math.sin(t)]));}for(let i=0;i<n;i++){const a=i,b=i+1,c=i+n+1,d=c+1;triangles.push([a,c,b],[b,c,d]);}return {id:'panel-'+k,verticesM,triangles};});
  textile=stitchVisualPanels(panels,[{a:'panel-0',b:'panel-1',aVertices:[n,2*n+1],bVertices:[0,n+1]},{a:'panel-0',b:'panel-1',aVertices:[0,n+1],bVertices:[n,2*n+1]}],{maxGapM:1e-8});bindings=Array.from({length:textile.weldedVertexCount},()=>[{partId:'torso',weight:1}]);
 }
 const textileGPU=new Map();
 function drawTextile(i,mesh){let g=textileGPU.get(i);if(!g){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buffers=[0,1].map(loc=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);return b;});const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.indices),gl.STATIC_DRAW);const instance=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,instance);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([...column(identity()),.95,.12,.87]),gl.STATIC_DRAW);for(let n=0;n<4;n++){gl.enableVertexAttribArray(2+n);gl.vertexAttribPointer(2+n,4,gl.FLOAT,false,76,n*16);gl.vertexAttribDivisor(2+n,1);}gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,3,gl.FLOAT,false,76,64);gl.vertexAttribDivisor(6,1);g={vao,buffers,count:mesh.indices.length};textileGPU.set(i,g);}
  gl.bindVertexArray(g.vao);for(const [k,v] of [mesh.positions,mesh.normals].entries()){gl.bindBuffer(gl.ARRAY_BUFFER,g.buffers[k]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);}gl.uniform2f(fadeLocation,0,1);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,1);
 }
 const rigs=profiles.map(compileHuman3D),buffers=rigs.map(r=>new Float64Array(r.layout('near').matrixCount*16));
 let current=$('lod').value,transition=null;const duration=350;
 function render(t){
  const angle=Number($('orbit').value)*Math.PI/180,q=[0,Math.sin(angle/2),0,Math.cos(angle/2)],lod=$('lod').value,action=$('action').value;
  const aspect=canvas.width/canvas.height,half=1.65;
  const projection=[1/(half*aspect),0,0,0,0,1/half,0,0,0,0,-.1,0,0,0,0,1];
  gl.uniformMatrix4fv(viewProjectionLocation,false,new Float32Array(column(mm(projection,matrix(transform([0,-.86,0]))))));
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(transition&&t-transition.start>=duration){current=transition.to;transition=null;}
  if(!transition&&current!==lod)transition={from:current,to:lod,start:t};
  const params=new URLSearchParams(window.location.search),target=params.get('transition'),fixedFraction=Number(params.get('mix')??.5);
  const blend=smoke&&['near','mid','far'].includes(target)&&target!==lod&&Number.isFinite(fixedFraction)&&fixedFraction>=0&&fixedFraction<=1?{from:lod,to:target,fraction:fixedFraction}:transition?{from:transition.from,to:transition.to,fraction:Math.max(0,Math.min(1,(t-transition.start)/duration))}:{from:current,to:current,fraction:1};
  const groups=new Map(),textiles=[];let total=0;
  profiles.forEach((p,i)=>{const pose=humanActionPose(p,{action,distance:$('animate').checked?t*.001:0,phase:$('animate').checked?(t*.001)%1:0}),world=matrix(transform([(i-1.5)*1.12,0,0],q));
   if(vestis)textiles.push(adaptVisualTextile(textile,reference,human3DInstances(p,pose,{lod:'near',world}),bindings));
   const rig=rigs[i],buffer=buffers[i];rig.write(pose,{lod:'near',world,buffer});let low=0;
   for(const [li,layer] of humanLODTransition(rig,blend.from,blend.to,blend.fraction).layers.entries()){const high=low+layer.weight;
    for(const a of layer.instances){const key=li+':'+a.meshKey,g=groups.get(key)??{mesh:a.meshKey,low,high,rows:[]},color=$('mono').checked?[.68,.73,.70]:[(a.color>>16&255)/255,(a.color>>8&255)/255,(a.color&255)/255];const k=a.matrixIndex*16;for(let n=0;n<16;n++)g.rows.push(buffer[k+(n%4)*4+Math.floor(n/4)]);g.rows.push(...color);groups.set(key,g);total++;}
    low=high;
   }
  });
  for(const {mesh,low,high,rows} of groups.values()){const g=gpu(mesh);gl.uniform2f(fadeLocation,low,high);gl.bindVertexArray(g.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.instance);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows),gl.DYNAMIC_DRAW);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,rows.length/19);}
  if(vestis)textiles.forEach((mesh,i)=>drawTextile(i,mesh));
  status.textContent=(vestis?'VESTIS — panneaux candidats, non acquis · ':'')+total+' instances · '+groups.size+' maillages partagés · '+groups.size+' appels de dessin · LOD '+lod;
  if(smoke){
   const pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const counts=[0,0,0,0];let textilePixels=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const i=4*(y*canvas.width+x);if(pixels[i]>90&&pixels[i+2]>80&&pixels[i]>1.5*pixels[i+1]&&pixels[i+2]>1.5*pixels[i+1])textilePixels++;if(pixels[i]>60)counts[Math.min(3,Math.floor(x*4/canvas.width))]++;}
   const error=gl.getError(),fits=document.documentElement.scrollWidth<=innerWidth+1;
   status.dataset.smoke=error===gl.NO_ERROR&&counts.every(n=>n>100)&&fits&&(!vestis||textilePixels>100)?'pass':'fail';
   status.dataset.lod=lod;status.dataset.transition=blend.from+':'+blend.to;status.dataset.fraction=String(blend.fraction);status.dataset.meshLevels=[...new Set([...groups.values()].map(g=>g.mesh.split(':')[1]))].sort().join(',');status.dataset.projection='packed';status.dataset.vestis=vestis?'candidate':'off';status.dataset.textilePixels=String(textilePixels);status.dataset.seamVertices=String(textile?.weldedVertexCount??0);status.dataset.pixels=counts.join(',');status.dataset.error=String(error);status.dataset.viewport=String(innerWidth);status.dataset.fits=String(fits);
  }else requestAnimationFrame(render);
 }
 if(smoke){const params=new URLSearchParams(window.location.search);if(['near','mid','far'].includes(params.get('lod')))$('lod').value=params.get('lod');current=$('lod').value;render(0);}else requestAnimationFrame(render);
}
