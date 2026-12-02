import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMorphologicalRecipe,recombineMorphologicalRecipes,initialMorphologicalHeritage,restoreMorphologicalHeritage} from '../src/index.js';
const recipe=(body='b',axis=0)=>({version:1,contract:'MPG-C12-recipe',status:'hypothesis-requires-local-evaluation',initialRoles:[{role:'b',sourceRegionId:'trunk'},{role:'a',sourceRegionId:'arm'}],operations:[{kind:'split',body,child:'new',seam:'join',axis}]});
test('HER: canonical symbolic roles, dependency-closed recombination and rejected forged fusion',()=>{
 const a=recipe(),b=recipe('a',1),c=recombineMorphologicalRecipes(a,b);
 assert.equal(c.operations.length,2);assert.notEqual(c.operations[0].child,c.operations[1].child);
 assert.deepEqual(normalizeMorphologicalRecipe(c),c);
 const d=structuredClone(a);d.operations.push({kind:'merge',body:'a',child:'new',seam:'join'});assert.throws(()=>normalizeMorphologicalRecipe(d),/leaf fusion/);
 assert.throws(()=>recombineMorphologicalRecipes(c,c),/budget/);
 const s=initialMorphologicalHeritage('world');assert.deepEqual(restoreMorphologicalHeritage(null,s,'world',[]),s);
});
