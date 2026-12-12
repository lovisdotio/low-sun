import {boot, draws, checkShaders} from './sandbox.mjs';
import assert from 'node:assert/strict';
const [arg='demo=1',rate='60',secs='22',mobile='',compile=''] = process.argv.slice(2);
const fps=Number(rate), frames=Number(secs)*fps;
const {world,crash,cam,score,stunt}=await boot(arg, mobile==='touch');
let crashes=0, prev=false, peakV=0, height=0, flight=0, bonus=0, hits=[], maxCars=0, pieces=0, firstSpeed=0;
for(let i=0;i<frames;i++){
  __frame(1000/fps);
  const b=crash.pb;
  assert(Number.isFinite(world.p.s+world.p.v+world.p.d+world.p.yaw+b.y+cam.pos[0]+cam.tanY));
  if(crash.playerDyn&&!prev){if(!crashes)firstSpeed=peakV;crashes++;hits.push(+((i+1)/fps).toFixed(2));}
  prev=crash.playerDyn;
  flight=Math.max(flight,stunt.best);bonus=Math.max(bonus,stunt.bonus);
  peakV=Math.max(world.p.v,peakV);
  height=Math.max(b.y,height);
  maxCars=Math.max(maxCars,score.serie?.autos.size||0);
  pieces=Math.max(pieces,crash.D.n);
  if(globalThis.__niveau)break;
}
assert.equal(crash.stats.invalide,0);
assert.equal(crash.stats.roues,0);
assert.equal(crash.stats.incendies,0);
if (arg.includes('niveau=') && +secs>=35) {
  assert.equal(niveau.phase,'bilan');
  assert(Number.isFinite(globalThis.__niveau?.total) && globalThis.__niveau.total>0);
}
const report={arg,fps,crashes,hits,firstSpeed:Math.round(firstSpeed*3.6),height:+height.toFixed(2),flight:+flight.toFixed(2),bonus,pieces,maxCars,score:globalThis.__niveau?.total,phase:niveau.phase,remises:crash.stats.remises,faces:draws.faces};
if(compile==='glsl')report.stages=checkShaders();
console.log(JSON.stringify(report));
