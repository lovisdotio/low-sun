// Offline playback of the exact cuts. The supplied sandbox replaces the DOM and
// GPU, never physics or camera. Each take gets an independent module graph.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { boot } from '../tests/sandbox.mjs';
const long=process.argv.includes('--long');
const {frames,takes,fps}=await import(long?'./edit_best.js':'./edit.js');
import { useArchiveClock } from './archive-clock.js';
const root=fileURLToPath(new URL('./',import.meta.url));
const main=!/^\d+$/.test(process.argv[2]);
const total={frames:0,visible:0,checked:0,angles:0};
assert.equal(frames.length,long?1740:900);
assert.equal(fps,30);
assert.deepEqual(new Set(takes.map(t=>t.world)),new Set(['cote','port','neon','canyon']));
if(main) {
  for(const take of takes){
    const r=spawnSync(process.execPath,[root+'verify-film.mjs',String(take.id),...(long?['--long']:[])],{encoding:'utf8',timeout:65000});
    assert.equal(r.status,0,r.stderr+String(r.error||''));
    const summary=JSON.parse(r.stdout.trim().split('\n').at(-1));
    for(const field of Object.keys(total)) total[field]+=summary[field];
    console.log(take.world,take.id,summary);
  }
  assert.equal(total.frames,frames.length); assert(total.visible>=frames.length-5); assert(total.checked>=400);
  console.log(total);
}else{
  const take=takes.find(t=>t.id===+process.argv[2]);
  const data=JSON.parse(readFileSync(root+(long?'telemetry2/':'telemetry/')+take.id+'.json','utf8'));
  assert.equal(take.query,data.stats.query);
  const {world,cam,crash:c}=await boot(take.query,false,false,true);
  useArchiveClock(c);
  let prev=-1,vehicleCount=0,apex=0,angle='',last='';
  for(let frame=take.start;frame<take.end;frame++){
    const {step}=frames[frame];
    assert(step>prev); prev=step;
    const canvas=__seekTake(step);
    assert.deepEqual([canvas.width,canvas.height],[1920,1080]);
    const b=c.pb,w=c.toWorld(b.s,b.d,{});
    const v=[w.x-world.origin.x-cam.pos[0],b.y-cam.pos[1],w.z-world.origin.z-cam.pos[2]];
    const dot=r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2];
    const z=dot(cam.f),x=dot(cam.r)/(z*cam.tanX),y=dot(cam.u)/(z*cam.tanY);
    assert(Number.isFinite(z+x+y));total.frames++;
    if(z>0&&Math.abs(x)<1&&Math.abs(y)<1)total.visible++;
    const pose=[b.s,b.d,b.y,...cam.pos,...cam.f].join(',');
    assert.notEqual(pose,last,'stalled simulation');last=pose;
    if(step%2===0){
      const trace=data.trace[step/2-1];
      for(const [val,key] of [[b.y,0],[b.upY,1],[x,2],[y,3],[game.time,7],[b.s,9],[b.d,10]]){
        assert(Math.abs(val-trace[key])<.0006,'take '+take.id+' at output '+frame+', trace channel '+key+' '+val+' vs '+trace[key]);
      }
      total.checked++;
    }
    const view=c.cam.on?c.cam.type:'drive';
    if(view!==angle){angle=view;total.angles++}
    vehicleCount=Math.max(vehicleCount,game.score.serie?.autos.size||0);
    apex=Math.max(apex,b.y);
  }
  assert(!c.stats.invalide&&!c.stats.camDansVoiture&&!c.stats.remises);
  console.log(JSON.stringify({...total,vehicleCount,apex:+apex.toFixed(3)}));
}
