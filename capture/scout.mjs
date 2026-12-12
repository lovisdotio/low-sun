// Banc de jeu hors ligne, sans navigateur. Un processus indépendant par départ.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {boot} from '../tests/sandbox.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const script=fileURLToPath(import.meta.url);
const arg=process.argv[2], one=process.argv[3];
const worlds=['cote','port','canyon','cote','polder','neon','canyon','polder'];
export function starts(){
  const list=[];
  for(const [i,w] of worlds.entries())for(const line of ['1.95','0.3','3.25','-1.5','4.85','vise','1.2','2.65','-0.55','5.5']){
    list.push('monde='+w+'&mode=carrefour&niveau='+(i+1)+'&nbot='+line+'&tout=1');
  }
  for(const start of [550,40,380,1420,2330,805,228,2690,1810,4450,7320,5800,1100,3400,707,4260])
    for(const world of new Set(worlds))list.push('monde='+world+'&demo=1&s0='+start);
  return list;
}
const fix=x=>+x.toFixed(2);
async function play(settings,record=false){
  const game=await boot('hud=0&scale=1&dpr=1&q=high&radio=0&voix=0&'+settings,false,false,true);
  const {crash:c,score,stunt,world,cam}=game,b=c.pb;
  let hit=0,peak=0,top=0,flight=0,pieces=0,cars=0,speed=0,roll=0,low=0,front=0,close=0;
  const cuts=[], controls=[];
  let ticks=0,prev=null;
  if(record) window.__controls=({steer,gas,brake})=>{
    if(!prev || prev[1]!==steer || prev[2]!==gas || prev[3]!==brake){
      prev=[ticks,steer,gas,brake]; controls.push(prev);
    }
    ticks++;
  };
  let i;
  for(i=1;i<=60*24;i++){
    __frame(1000/60);
    assert(Number.isFinite(world.p.s+world.p.v+world.p.d+world.p.yaw+b.y+cam.pos[0]+cam.tanY));
    if(!hit){speed=Math.max(speed,world.p.v);if(c.playerDyn)hit=i;else if(i>=60*14)break;}
    if(!hit)continue;
    if(c.fadePhase || c.stats.remises || niveau.phase==='bilan' || i>hit+510)break;
    if(b.y>peak){peak=b.y;top=i}
    cars=Math.max(cars,score.serie?.autos.size||0);
    pieces=Math.max(pieces,c.D.n);
    flight=Math.max(flight,stunt.distance);
    if(b.upY<0)roll++;
    if(c.cam.on){
      const type=c.cam.type;
      if(!cuts.length||cuts.at(-1)[1]!==type)cuts.push([i,type]);
      if(c.cam.py<3.4)low++;
      const p=c.toWorld(b.s,b.d,{});
      const v=[p.x-world.origin.x-cam.pos[0],b.y-cam.pos[1],p.z-world.origin.z-cam.pos[2]];
      const dot=r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2];
      const z=dot(cam.f);
      if(z>0 && Math.abs(dot(cam.r))<0.95*z*cam.tanX && Math.abs(dot(cam.u))<0.95*z*cam.tanY){
        front++;if(z*cam.tanX<10)close++;
      }
    }
  }
  const t=c.stats;
  assert(!t.invalide);
  const stats={settings,hit,end:i-1,speed:Math.round(speed*3.6),peak:fix(peak),top,flight:fix(flight),cars,pieces,flips:t.tonneaux,roll,low,front,close,severity:fix(t.maxSev),cuts,clip:t.camDansVoiture};
  if(record) return {stats,ticks,controls};
  return stats;
}
if(process.argv[1]===script){
  if(arg==='run'||arg==='record'){
    console.log(JSON.stringify(await play(one,arg==='record')));
  }else{
    const cases=starts().filter(x=>!arg||x.includes(arg));
    for(const [i,s] of cases.entries()){
      const r=spawnSync(process.execPath,[script,'run',s],{encoding:'utf8',timeout:42000});
      assert.equal(r.status,0,r.stderr+String(r.error||''));
      console.log(JSON.stringify(JSON.parse(r.stdout.trim().split('\n').at(-1))));
      if(i%10===0)console.error(i+1,'/',cases.length,s);
    }
  }
}
