// Ponctuellement, contrôler chaque chaîne d'instances réellement envoyée au GPU.
import assert from 'node:assert/strict';
import {boot} from './sandbox.mjs';
import {PANEL,panelGeometry,panelId} from '../src/panels.js';

const meshes=panelGeometry();
assert.equal(meshes.length,Object.keys(PANEL).length);
for(const [id,data] of meshes.entries()){
  assert.equal(data.length%21,0);
  assert(data.every(Number.isFinite));
  const points=new Set();
  for(let i=0;i<data.length;i+=7){
    const [x,y,z,a,b,c,m]=data.subarray(i,i+7);
    points.add([x,y,z].join(','));
    assert(Math.abs(Math.hypot(a,b,c)-1)<.00001);
    assert(Number.isInteger(m)&&m>=0&&m<=7);
    // Les retours de chrome enveloppent les deux angles de la voiture.
    assert(Math.abs(x)<2 && Math.abs(y)<2);
    assert(Math.abs(z)<(id===PANEL.bumper?3.6:2));
  }
  assert(points.size>4);
}
assert.equal(panelId(1,0,2,.11,.335),PANEL.wheel);
assert.equal(panelId(0,2,0,.4,.4),PANEL.hub);
assert.equal(panelId(0,3,0,.4,.4),PANEL.lens);
const g=await boot('mode=carrefour&niveau=1&monde=cote&nbot=1.95&tout=1&cap=1&filmTake=1',false,false,true);
const c=g.crash,seen=new Set();
assert.equal(c.flights.length,meshes.length);
for(let t=1;t<=1575;t++){
  const draw=t===1 || (t>665 && t%11===0);
  __seekTake(t*2,draw);
  if(!draw||!c.D.n)continue;
  const D=c.D,indices=new Set();
  for(const [j,mesh] of c.flights.entries()){
    assert.equal(mesh.count,meshes[j].length/7);
    for(let i=mesh.first;i>=0;i=c.dbNext[i]){
      assert(i<D.n&&!indices.has(i));
      indices.add(i);
      seen.add(j);
      assert.equal(j,panelId(D.kind[i],D.sub[i],D.col[i*4+3],D.h[i*3],D.h[i*3+2]));
    }
  }
  for(let i=0;i<D.n;i++)assert.equal(indices.has(i),!(D.hero[i]&&c.piecesJoueurAilleurs));
}

for(const j of [PANEL.hood,PANEL.door,PANEL.bumper,PANEL.mirror,PANEL.trunk,PANEL.hub])assert(seen.has(j),'missing '+j);
console.log('Carrosserie',meshes.length,'maillages,',seen.size,'formes observées');
