// Run each take through a fresh instance of the actual game in the supplied Node harness.
import {useArchiveClock} from './archive-clock.js';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {boot} from '../tests/sandbox.mjs';
const ROOT=fileURLToPath(new URL('./',import.meta.url));
const worlds=['cote','port','canyon','cote','port','neon','canyon','neon'];
import {readFileSync} from 'node:fs';
const candidates=JSON.parse(readFileSync(new URL('./candidats2.json',import.meta.url)));
const args=([n,line])=>typeof n==='string'?'monde='+n+'&demo=1&s0='+line:
 'monde='+worlds[n-1]+'&mode=carrefour&niveau='+n+'&nbot='+line+'&tout=1';
const config='filmTake=1&hud=0&scale=1&dpr=1&q=high&radio=0&voix=0&';
const fix=x=>+x.toFixed(3);
async function drive(id,full){
 const query=config+args(candidates[id]);
 const game=await boot(query,false,false,true),{world,cam,crash:c,score}=game,b=c.pb;
 if(cmd==='archive')useArchiveClock(c);
 let hit=0,height=0,top=0,roll=0,cars=0,near=0,front=0,speed=0,frag=0,frame=0;
 const cuts=[],trace=[],impacts=[];
 const fn=c.onImpact;
 c.onImpact=(a,v,sev,proche)=>{
   fn(a,v,sev,proche);
   if(sev>4&&(proche||a===b||v===b)) impacts.push([frame,fix(sev),+(a===b||v===b)]);
 };
 for(frame=1;frame<=1460;frame++){
   __seekTake(frame*2,full&&frame%2===0);
   const {v,s,d}=world.p;
   assert(Number.isFinite(s+d+v+b.y+cam.pos[1]));
   if(!hit){speed=Math.max(speed,v);if(c.playerDyn)hit=frame;else if(frame>=850)break}
   if(c.stats.remises || c.fadePhase || niveau.phase==='bilan'||hit&&frame>hit+510)break;
   const w=c.toWorld(b.s,b.d,{}),r=[w.x-world.origin.x-cam.pos[0],b.y-cam.pos[1],w.z-world.origin.z-cam.pos[2]];
   const dot=x=>x[0]*r[0]+x[1]*r[1]+x[2]*r[2];
   const z=dot(cam.f), x=dot(cam.r)/(z*cam.tanX), y=dot(cam.u)/(z*cam.tanY);
   const visible=z>0&&Math.abs(x)<.85&&Math.abs(y)<.88;
   if(hit){
     if(b.y>height){height=b.y;top=frame;}
     roll+=b.upY<0;
     cars=Math.max(cars,score.serie?.autos.size||0);
     frag=Math.max(frag,c.D.n);
     front+=visible; near+=visible&&z*cam.tanX<10;
   }
   const type=c.cam.on?c.cam.type:'drive';
   if(cuts.at(-1)?.[1]!==type)cuts.push([frame,type]);
   trace.push([fix(b.y),fix(b.upY),fix(x),fix(y),fix(z*cam.tanX),cars,c.D.n,fix(game.time),fix(v),fix(b.s),fix(b.d)]);
 }
 assert(!c.stats.invalide);
 const stats={id,query,hit,end:frame-1,top,height:fix(height),speed:Math.round(speed*3.6),cars,frag,roll,front,near,clip:c.stats.camDansVoiture,sev:fix(c.stats.maxSev),cuts,impacts};
 if(!full)writeFileSync(ROOT+'telemetry2/'+id+'.json',JSON.stringify({stats,trace}));
 return stats;
}
const [cmd,num]=process.argv.slice(2);
if(cmd==='run'||cmd==='check'||cmd==='archive')console.log(JSON.stringify(await drive(+num,cmd==='check')));
else{
 for(let id=0;id<candidates.length;id++){
  const r=spawnSync(process.execPath,[ROOT+'takes2.mjs','run',String(id)],{encoding:'utf8',timeout:50000});
  assert.equal(r.status,0,r.stderr+String(r.error||''));
  const data=JSON.parse(r.stdout.trim().split('\n').at(-1));
  console.log(JSON.stringify(data));
  if(id%5===0)console.error(id+1,'/',candidates.length);
 }
}
