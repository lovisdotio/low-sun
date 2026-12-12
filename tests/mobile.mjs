// Entrées tactiles et automatisation du son dans le vrai parcours requestAnimationFrame.
// Les surfaces et le décodage audio sont des doublures. Aucun périphérique requis.
import {boot} from './sandbox.mjs';
import assert from 'node:assert/strict';
let time=0, decoded=0;
function finite(...v) { for(const x of v) assert(Number.isFinite(x),String(x)); }
function audioNode() {
  const o={connect(){},start:finite,stop:finite};
  for (const n of ['gain','frequency','Q','threshold','knee','ratio','attack','release','playbackRate','pan']) {
    o[n]={set value(x){finite(x)},setValueAtTime:finite,setTargetAtTime:finite,cancelScheduledValues:finite};
  }
  return o;
}
globalThis.AudioContext=class {
  get currentTime(){return time/1000}
  state='running'; destination=audioNode();
  createGain=audioNode; createBufferSource=audioNode; createDynamicsCompressor=audioNode;
  createMediaElementSource=audioNode; createBiquadFilter=audioNode; createStereoPanner=audioNode;
  decodeAudioData(buf,cb){assert(buf.byteLength>100);decoded++;cb({duration:0.3,length:300,sampleRate:1000})}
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
console.log('OK · portrait '+c.width+'×'+c.height+' · drag · brake · cancel · '+decoded+' simulated decodes · Murphy');
