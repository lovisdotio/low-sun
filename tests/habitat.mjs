import assert from 'node:assert/strict';
import { offsets as base, districts } from '../decor/index.js';
import { architecture } from '../src/architecture.js';

// Une extrémité NaN suffit à éliminer tout le modèle à la sélection de
// visibilité, même si bufferData et drawElements ne signalent aucune erreur.
for(const world of ['neon','port','canyon','cote']){
  const {data,offsets}=architecture(world);
  const view=new DataView(data);
  let next=0;
  for(const [key,off] of Object.entries(offsets)){
    const tag=world+' / '+key;
    assert.equal(off,next,tag+' décalage');
    const vertices=view.getUint32(off,true),indices=view.getUint32(off+4,true);
    assert(vertices>0 && vertices<65536 && indices>0 && indices%3===0,tag);
    for(const axis of [8,12,16]){
      const extent=view.getFloat32(off+axis,true);
      assert(Number.isFinite(extent)&&extent>0,tag+' volume');
    }
    const start=off+20,end=start+vertices*14;
    for(let i=start;i<end;i+=14){
      const len=Math.hypot(view.getInt8(i+6),view.getInt8(i+7),view.getInt8(i+8));
      assert(len>123&&len<129,tag+' normale '+(i-start)/14);
    }
    next=end+indices*2;
    for(let i=end;i<next;i+=2)assert(view.getUint16(i,true)<vertices,tag+' indice');
    if(key.endsWith('Far'))assert(key.slice(0,-3) in offsets||key.slice(0,-3) in base||key.slice(0,-3) in districts[world],tag+' niveau proche');
  }
  assert.equal(next,data.byteLength);
  console.log('OK · décor',world,Object.keys(offsets).length,'modèles',data.byteLength,'octets');
}
