// Offline HUD, recommendations and medal persistence, using the real junctions.
import assert from 'node:assert/strict';
import {boot} from './sandbox.mjs';
await boot('mode=carrefour&niveau=1&monde=cote&nbot=1.95');
const {NIVEAUX:levels}=await import('../src/niveaux.js');
const n=globalThis.niveau;
const records=n.partie.p.niveaux={};
assert.equal(n.suggestion(),0);
assert(!n.ouvert(1));
const put=(i,m)=>{records[levels[i].id]={m,s:levels[i].obj[m-1]||0}};
for(let i=0;i<levels.length;i++){
  assert.equal(n.suggestion(),i);
  assert(n.ouvert(i));put(i,1);
}
assert.equal(n.suggestion(),0);
for(let i=0;i<levels.length;i++)put(i,i===4?1:2);
assert.equal(n.suggestion(),4);
for(let i=0;i<levels.length;i++)put(i,3);
put(6,2);assert.equal(n.suggestion(),6);
put(6,3);assert(n.ouvert(n.suggestion()));
const best=levels[0].obj[2]+5000000;
records[levels[0].id]={m:3,s:best};
let reached=false;
for(let f=1;f<=40*6;f++){
  __frame(1000/6);
  if(n.hv?.vu>50000) {
    const h=n.hudEl;
    assert.equal(h.bars.length,3);
    assert(h.goal.textContent.length>0);
    for (const bar of h.bars) assert(+bar.dataset.fill>=0&&+bar.dataset.fill<=1);
    reached=true;
  }
}
assert(reached);assert.equal(n.phase,'bilan');
assert.equal(n.res.previous,best);
assert.equal(n.res.record,false);
assert.equal(n.partie.p.niveaux[levels[0].id].s,best);
assert.equal(n.partie.p.niveaux[levels[0].id].m,3);
assert(!n.bi.querySelector('.u').textContent.includes('Unlocked'));
console.log('OK · 8 junctions · 24 medals · live goals · personal best retained');
