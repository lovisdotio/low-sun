// node tests/check.mjs [--glsl]   ·   aucun réseau, aucun serveur, aucune fenêtre
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { boot, key } from './sandbox.mjs';
import './renderer.mjs';
import './bodywork.mjs';
import './habitat.mjs';
import './districts.mjs';
const root = fileURLToPath(new URL('../',import.meta.url));
const glsl = process.argv.includes('--glsl');
function run(query,fps,seconds,device='desktop',compile=false) {
  const r=spawnSync(process.execPath,['tests/run.mjs',query,String(fps),String(seconds),device,compile && glsl?'glsl':''],{cwd:root,encoding:'utf8',timeout:90000});
  if(r.error)throw r.error;
  assert.equal(r.status,0,r.stderr);
  const data=JSON.parse(r.stdout.trim().split('\n').at(-1));
  if(compile && glsl)assert(data.stages>=40);
  console.log(JSON.stringify(data));
  return data;
}
const mobile = spawnSync(process.execPath, ['tests/mobile.mjs'], {cwd:root,encoding:'utf8',timeout:30000});
assert.equal(mobile.status,0,mobile.stderr);
console.log(mobile.stdout.trim());
for (const device of ['desktop', 'touch']) {
  const clock = spawnSync(process.execPath, ['tests/drive-clock.mjs', device], {cwd:root,encoding:'utf8',timeout:30000});
  assert.equal(clock.status, 0, clock.stderr);
  console.log(clock.stdout.trim());
}
for (const profile of ['touch','desktop','fixed']) {
  const result = spawnSync(process.execPath,['tests/cadence.mjs',profile],{cwd:root,encoding:'utf8',timeout:30000});
  assert.equal(result.status,0,result.stderr);
  console.log(result.stdout.trim());
}
const progression = spawnSync(process.execPath, ['tests/progression.mjs'], {cwd:root,encoding:'utf8',timeout:90000});
assert.equal(progression.status,0,progression.stderr);
console.log(progression.stdout.trim());
const props = spawnSync(process.execPath, ['tests/props.mjs'], {cwd:root,encoding:'utf8',timeout:60000});
assert.equal(props.status,0,props.stderr);
console.log(props.stdout.trim());
for(const file of ['terrasse','panels']){
  const result=spawnSync(process.execPath,['tests/'+file+'.mjs'],{cwd:root,encoding:'utf8',timeout:60000});
  assert.equal(result.status,0,result.stderr);
  console.log(result.stdout.trim());
}
const worlds=['cote','port','canyon','cote','port','neon','canyon','neon'];
const junction=n=>'mode=carrefour&niveau='+n+'&monde='+worlds[n-1]+'&nbot=1.95&tout=1';
const first=run(junction(1),60,40,'desktop',true);
for(const [rate,device] of [[120,'desktop'],[30,'touch']]){
  const replay=run(junction(1),rate,40,device);
  for(const field of ['maxCars','score','firstSpeed','height','bonus'])assert.equal(replay[field],first[field],field+' @ '+rate);
}
for(let i=2;i<=8;i++)run(junction(i),30,40,'touch',true);
// Comparer les mêmes deux passages. Le plus long vol peut être le second.
const demoDuration=37;
const demo=run('demo=1',30,demoDuration,'touch');
assert(demo.crashes>=2 && demo.remises>=2);
assert(demo.flight>10 && demo.bonus>0 && demo.firstSpeed>160);
assert(demo.faces<demoDuration*30*2.25);
const desktop=run('demo=1&hud=0',60,demoDuration);
assert(desktop.faces<demoDuration*60*4.25);
for(const field of ['firstSpeed','flight','bonus','crashes','remises','maxCars']) {
  assert.equal(desktop[field],demo[field],field);
}
const game=await boot('demo=1');
const {crash,world,score}=game;
for(let i=0;i<60;i++)__frame(1000/60);
assert(game.demo.on && score.demo);
const before=world.p.v;
key('ArrowUp'); __frame(1000/60);
assert(!game.demo.on && !score.demo && world.p.v>=before);
key('ArrowUp','keyup'); key('ArrowRight'); key(' ');
for(let i=0;i<20;i++)__frame(1000/60);
assert(world.p.slip>0.1 && world.p.v<before && world.p.brake>0.8);
key('ArrowRight','keyup');key(' ','keyup');
for(let i=0;i<50;i++)__frame(1000/60);
assert(Math.abs(world.p.slip)<0.01 && !game.demo.on);
const {steerRoll}=await import('../src/pilotage.js');
const {resolve,energy,setUpright}=await import('../src/crash_phys.js');
const a=crash.mkBody('joueur'),b=crash.mkBody('trafic');
crash.dent(a,0.92,0.51,0.1,0.34,1.15);
crash.dent(a,0.94,0.59,0.12,0.04,0.16,0.14);
assert(a.dm.dents.length===1 && a.dm.dents[0].w>=0.34);
steerRoll(a,1,0.1);
assert(a.w[2]<0 && !a.vy && !a.vs && !a.vd);
for(let i=0;i<250;i++){
  a.s=0;b.s=4.5;
  setUpright(a,Math.sin(i)*0.15);setUpright(b,Math.cos(i)*0.35);
  a.vs=10+i%64;b.vs=-(i%18);a.vd=(i%20)-10;b.vd=0;
  a.vy=0;b.vy=0;
  const p=a.vs*a.m+b.vs*b.m, initial=energy(a)+energy(b);
  resolve(a,b,0,0,1,Math.sin(i)*0.93,0.2+i%9*0.11,2.2,0.12,0.45);
  assert(energy(a)+energy(b)<=initial+1e-6);
  assert(Math.abs(a.vs*a.m+b.vs*b.m-p)<1e-6);
}
const manifest=JSON.parse(fs.readFileSync(root+'sons/sons.json'));
const voices=Object.values(manifest.voix).flat().map(v=>v.f);
const radio=[...fs.readFileSync(root+'src/audio.js','utf8').matchAll(/\['(radio_\d+)'/g)].map(m=>'radio/'+m[1]+'.mp3');
assert.equal(radio.length,10);
for(const f of [...voices,...radio,...[...manifest.boucles,...manifest.coups].map(n=>n+'.mp3')]){
  assert(fs.statSync(root+'sons/'+f).size>100,f);
}
assert(!fs.readFileSync(root+'src/score.js','utf8').includes('fetch('));
const files=fs.readdirSync(root,{recursive:true}).map(n=>fs.lstatSync(root+n));
assert(!files.some(f=>f.isSymbolicLink()));
const bytes=files.reduce((n,f)=>n+(f.isFile()?f.size:0),0);
assert(bytes<180000000);
console.log('OK · 8 junctions · 30/60/120 Hz · takeover · drift · 250 impacts · '+voices.length+' voice lines · '+bytes+' bytes');
