// Vérifier le découpage et l'autonomie de chaque monde sans GPU.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {offsets,districts} from '../decor/index.js';
import {architecture} from '../src/architecture.js';

function verify(key,table){
  const data=fs.readFileSync(new URL('../decor/'+key+'.bin',import.meta.url));
  let p=0;
  for(const [model,off] of Object.entries(table)){
    const name=key+'/'+model;
    assert.equal(off,p,name);
    const n=data.readUInt32LE(p),m=data.readUInt32LE(p+4);
    assert(n>0&&m%3===0&&m>0&&n<65536,name);
    for(const i of [8,12,16]){
      const v=data.readFloatLE(p+i);
      assert(Number.isFinite(v)&&v>0,name);
    }
    p+=20+14*n;
    for(let j=0;j<m;j++)assert(data.readUInt16LE(p+2*j)<n,name);
    p+=2*m;
    if(model.endsWith('Sky'))assert(Object.hasOwn(table,model.slice(0,-3)),name);
  }
  assert.equal(p,data.length,key);
  return p;
}
const common=verify('pieces',offsets);
for(const [world,local] of Object.entries(districts)){
  const bytes=common+verify(world,local);
  for(const k in local)assert(!(k in offsets),world+'/'+k);
  const models=architecture(world).offsets;
  for(const name of Object.keys(models)){
    assert(!(name in local)&&!(name in offsets),name);
    if(name.endsWith('Sky'))assert(name.slice(0,-3) in models||name.slice(0,-3) in local||name.slice(0,-3) in offsets);
  }
  assert('shadeProxy' in models);
  console.log('OK · paquet',world,bytes,'octets');
}
