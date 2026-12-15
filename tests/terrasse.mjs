// Test en conditions de jeu. La voiture coupe la terrasse puis la scène se reconstruit.
import {strict as assert} from 'node:assert';
import {boot} from './sandbox.mjs';
const g=await boot('mode=crash&filmTake=1&demo=0&runover=0&monde=cote&s0=550&d0=-11.6&cruise=18',false,false,true);
const {casse:c,scenery:sc,world:w}=g;
__seekTake(1,true);
const clients=w.pietons.filter(p=>p.assis);
assert(clients.length>=4);
assert(clients.every(p=>Math.abs(p.assis)===1 && p.vel===0 && p.h<1.45));
assert(w.pietons.every(p=>p.vel || p.h>1.45 || p.assis));
const before=c.liste.filter(o=>o.type==='chaise' && o.s>=555 && o.s<580);
assert(before.length>2 && before.every(o=>o.b.every(i=>sc.hidden[i>>4]===1)));
for(const key of ['canopy','lounger','bistro','cafe','planter']){
  assert(sc.library[key].count>sc.library[key+'Far'].count,key);
}
window.__input={gas:1,steer:0,brake:0};
const flying=new Set();
for(let i=1;i<=130;i++){
  __seekTake(i*2,i%9===0);
  for(let j=0;j<c.M.n;j++)flying.add(c.M.skin[j]);
}
for(const key of ['rod','canopy','cafe','bistro','slats'])assert(flying.has(key),key);
assert.equal(c.stats.invalide,0);
const gone=before.filter(o=>c.partis.has(o.k)).map(o=>o.k);
assert(gone.length);
w.build(g.time);
sc.rebuild(w,c);
for(const item of c.liste)if(gone.includes(item.k))assert(item.parti || item.b.every(i=>!w.boxes[i+4]));
console.log('OK ·',clients.length,'clients assis · 5 modèles de débris ·',JSON.stringify(c.stats.parType));
