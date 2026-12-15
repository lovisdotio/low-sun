// Entrées tactiles et automatisation du son dans le vrai parcours requestAnimationFrame.
// Les surfaces et le décodage audio sont des doublures. Aucun périphérique requis.
import {boot} from './sandbox.mjs';
import assert from 'node:assert/strict';
let time=0, decoded=0, decoding=0, peak=0;
const sources=[], returns=[];
function finite(...v) { for(const x of v) assert(Number.isFinite(x),String(x)); }
function audioNode() {
  const o={connect(next){this.next=next},disconnect(){this.next=null},start(t,offset=0){finite(t,offset);this.t=t},stop(t){finite(t);this.end=t}};
  for (const n of ['gain','frequency','Q','threshold','knee','ratio','attack','release','playbackRate','pan','delayTime']) {
    o[n]={set value(x){finite(x);this.x=x},get value(){return this.x},setValueAtTime:finite,
      setTargetAtTime(x,t,k){finite(x,t,k);this.target=x},cancelScheduledValues:finite};
  }
  return o;
}
globalThis.AudioContext=class {
  get currentTime(){return time/1000}
  state='suspended'; destination=audioNode();
  resume(){this.state='running'} suspend(){this.state='suspended'}
  createGain=audioNode; createDynamicsCompressor=audioNode;
  createBufferSource(){const s=audioNode();sources.push(s);return s}
  createDelay(){const d=audioNode();returns.push(d);return d}
  createMediaElementSource=audioNode; createBiquadFilter=audioNode; createStereoPanner=audioNode;
  decodeAudioData(buf,cb){
    assert(buf.byteLength>100);decoded++;peak=Math.max(peak,++decoding);
    queueMicrotask(()=>{decoding--;cb({duration:0.3,length:300,sampleRate:1000})});
  }
};
globalThis.Audio=class {play(){return Promise.resolve()} pause(){} addEventListener(){}};
const {gl,input,sound,demo,world}=await boot('tilt=0',true,true);
const tick=(n=1)=>{while(n-->0){time+=1000/60;globalThis.raf(time)}};
tick(20);
assert(demo.on && !sound.ctx);
const c=gl.canvas;
assert(c.height<=1512 && c.height>c.width);
c.fire('pointerdown',{pointerId:1,clientX:180});tick(2);
assert(!demo.on && input.gas===1);
await new Promise(r=>setImmediate(r));
assert(sound.pret);
assert.equal(Object.values(sound.voix).filter(Boolean).length,16);
assert(decoded<55);
c.fire('pointermove',{pointerId:1,clientX:240});tick(8);
assert(input.steer>0.85 && world.p.yaw>0);
c.fire('pointerdown',{pointerId:2,clientX:150});tick(12);
assert(input.gas===0 && input.brake===1);
c.fire('pointercancel',{pointerId:2});c.fire('lostpointercapture',{pointerId:1});tick();
assert(input.gas===0 && input.brake===0 && !input.steer);
tick(200);
await new Promise(r=>setImmediate(r));
assert(sound.aParle && sound.voix.debut);
assert.equal(peak,3);
assert.equal(returns.length,1);
assert.equal(returns[0].delayTime.value,0.074);
sound.suspend();
assert.equal(sound.ctx.state,'suspended');
sound.resume();
assert.equal(sound.ctx.state,'running');
// Même au milieu des débris, l'attaque principale de la collision passe en priorité.
for (const s of sources) s.onended?.();
assert.equal(sound.actifs.length,0);
for (let i=0;i<30;i++) sound.play('debris');
assert.equal(sound.actifs.length,12);
const light={x:26,z:15,t:0};
sound.world={origin:{x:20,z:12},crash:{camRef:{pos:[1,2,-5],r:[1,0,0],tanX:0.7},lum:[light]}};
sound.event('choc',1);
assert.equal(sound.actifs.length,12);
const body=sound.actifs.find(a=>a.priority===3);
assert(body.g.next.pan.value>0 && body.g.next.next===sound.hits);
assert(body.s.end>body.s.t && body.g.gain.target===0);
assert(sound.actifs.some(a=>a.priority===1 && a.s.t>body.s.t));
time+=500;light.x=18;
sound.event('choc',1);
const second=sound.actifs.filter(a=>a.priority===3).at(-1);
assert(second.g.next.pan.value<0 && second.s.buffer!==body.s.buffer);
for (const s of sources) if (!s.loop) {
  s.onended?.();
  assert.equal(s.next,null);
}
assert.equal(sound.actifs.length,0);
// Repli mono sans StereoPanner, et retour au silence au terme de la prise.
sound.ctx.createStereoPanner=undefined;
sound.event('explosion',1);
assert.equal(sound.actifs.length,2);
assert.equal(sound.actifs[0].g.next,sound.film);
assert.equal(sound.actifs[1].g.next,sound.hits);
for (const {s} of sound.actifs.slice()) s.onended();
assert.equal(sound.actifs.length,0);
console.log('OK · portrait '+c.width+'×'+c.height+' · drag · brake · cancel · '+decoded+' simulated decodes · Murphy · stereo · cleanup');
