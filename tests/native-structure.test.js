import test from 'node:test';
import assert from 'node:assert/strict';
import {MaterialRegistry,projectNativeStructure} from '../src/index.js';
const registry=new MaterialRegistry(),r={id:'native',revision:1};registry.register({schemaVersion:1,id:'visual',revision:1,physicalRef:r,provenance:{kind:'fixture',source:'test'}});
const req={itemId:'bundle',ownerId:'actor',materials:[{physicalRef:r,visualRef:{id:'visual',revision:1}}]};
const part={ref:r,massG:1000,shape:{kind:'cuboid',sizeMm:[100,100,100]},waste:false};
const port=async q=>({id:q.id,version:1,ok:true,value:{id:'bundle',owner:'actor',kind:'assembly',parts:[part,{...part,shape:null}]}});
test('native inventory geometry uses exact dimensions and refuses invented placement',async()=>{const p=await projectNativeStructure(req,port,registry);assert.equal(p.parts[0].geometry.parts[0].volumeM3,.1**3);assert.equal(p.parts[1].geometry,null);assert.equal(p.parts[0].placement,null);assert.equal(p.construction,null);assert.equal(p.mechanicalStability,null);});
test('native projection refuses wrong owner and handles retired item',async()=>{await assert.rejects(projectNativeStructure({...req,ownerId:'other'},port,registry),/identity/);const p=await projectNativeStructure(req,async q=>({id:q.id,version:1,ok:false,error:'unknown live item'}),registry);assert.equal(p.status,'unavailable');});
