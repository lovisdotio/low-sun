// Node tests/props.mjs. Chocs de jeu, à pas fixe, sans appel direct à casser().
import {spawnSync} from 'node:child_process';
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
import {boot} from './sandbox.mjs';
const runs = {
  cote:[579,-8.85,15,false,'borne','hydrant'],
  neon:[331,12.6,16,false,'banc','backPart'],
  canyon:[10578,22.5,21,true,'pompe','pump'],
  port:[81,13,16,true,'borne','hydrant'],
};
const id=process.argv[2];
if(!id){
  for(const world of [...Object.keys(runs),'hors-ligne','materiau','relief']){
    const child=spawnSync(process.execPath,[process.argv[1],world],{encoding:'utf8'});
    assert.equal(child.status,0,child.stderr+child.stdout);
    process.stdout.write(child.stdout);
  }
}else if(id==='materiau'||id==='relief'){
  // Un téléchargement interrompu laisse le pixel de matériau neutre en place.
  const read=fs.readFileSync;
  const name=id==='materiau'?'grain':'relief';
  const size=name==='grain'?512:384;
  const file='decor/'+name+'.bin';
  assert.equal(fs.statSync(new URL('../'+file,import.meta.url)).size,size*size*4);
  let short=false;
  fs.readFileSync=function(path,...args){
    if(String(path).endsWith(file)){short=true;return new Uint8Array(20);}
    return read.call(this,path,...args);
  };
  const g=await boot('mode=crash&filmTake=1&demo=0&runover=0&monde=neon&s0=331&d0=12.6&cruise=16',true,false,true);
  fs.readFileSync=read;
  __seekTake(172,true);
  assert(short && g.scenery.ready && g.casse.stats.parType.banc>0);
  assert.equal(g.casse.stats.invalide,0);
  console.log('Choc sous la pluie avec '+file+' incomplet · OK');
}else if(id==='hors-ligne'){
  const read=fs.readFileSync;
  fs.readFileSync=function(path,...args){
    if(String(path).endsWith('decor/pieces.bin'))throw new Error('essai de perte réseau');
    return read.call(this,path,...args);
  };
  const g=await boot('mode=crash&filmTake=1&demo=0&monde=cote&s0=579&d0=-8.85&cruise=15',false,false,true);
  fs.readFileSync=read;
  __seekTake(180,true);
  assert.equal(g.scenery.ready,false);
  assert(g.casse.stats.parType.borne>0);
  assert.equal(g.casse.stats.invalide,0);
  console.log('Choc en cas de perte du fichier de décor · OK');
}else{
  const [s,d,speed,gas,type,skin]=runs[id];
  const g=await boot('mode=crash&filmTake=1&demo=0&runover=0&monde='+id+'&s0='+s+'&d0='+d+'&cruise='+speed,false,false,true);
  const {casse:c,scenery:sc,world:w}=g;
  assert(sc.ready);
  const intact = new Map();
  for(const o of c.liste)if(o.type===type&&o.s>=s-3&&o.s<s+60){
    assert(o.b.some(i=>sc.hidden[i>>4]),'objet non remplacé');
    intact.set(o.k,o);
  }
  assert(intact.size>0);
  let seen=0;
  for(let t=1;t<=145;t++){
    __seekTake(2*t,t===1||t%6===0);
    if(gas&&t===1)window.__input={gas:1,steer:0,brake:0};
    for(let j=0;j<c.M.n;j++){
      const key=c.M.skin[j];if(!key)continue;
      assert(sc.library[key],key);
      if(key===skin)seen++;
    }
  }
  assert(c.stats.parType[type]>0&&seen>0,'morceaux attendus '+skin);
  assert.equal(c.stats.invalide,0);
  if(id==='canyon')assert.equal(c.stats.parType.pompe,3);
  const gone=Array.from(intact.keys()).filter(k=>c.partis.has(k));
  assert(gone.length>0);
  w.build(g.time);
  sc.rebuild(w,c);
  for(const o of c.liste)if(gone.includes(o.k))assert(o.parti || o.b.every(i=>!w.boxes[i+4]),'objet réapparu');
  console.log(id,'·',c.stats.parType[type],type,'·',skin,'· OK');
}
