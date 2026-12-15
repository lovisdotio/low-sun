// Deterministic 48 kHz stereo master from the actual edit and impact events.
// ffmpeg decodes the local game sounds only. No browser, radio or network.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {frames,takes,fps} from './edit.js';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('./',import.meta.url));
const rate=48000,N=rate*frames.length/fps;
const L=new Float64Array(N),R=new Float64Array(N),duck=new Float64Array(N).fill(1);
const {exp,sin,cos,PI,min,max,floor,tanh}=Math, tau=2*PI;
let seed=8502;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const samples=new Map();
function load(name){
  if(samples.has(name))return samples.get(name);
  const bytes=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-i',root+'../sons/'+name+'.mp3','-ac','1','-ar',String(rate),'-f','f32le','pipe:1'],{maxBuffer:16*1024*1024});
  const a=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
  let peak=.001,start=0;
  for(const n of a)peak=max(peak,Math.abs(n));
  for(let n=0;n<a.length;n++)a[n]/=peak;
  while(start<a.length-1&&Math.abs(a[start])<.052)start++;
  const out=a.subarray(max(0,start-230));
  samples.set(name,out);return out;
}
function voice(at,len,amp,pan,f,attack=.002,release=.025,music=false) {
  const i0=Math.round(rate*at),count=Math.ceil(rate*len);
  const l=amp*Math.sqrt(1-pan),r=amp*Math.sqrt(1+pan);
  for(let j=max(0,-i0);j<min(count,N-i0);j++){
    const t=j/rate,i=i0+j;
    const v=f(t,j)*min(1,t/attack,(len-t)/release)*(music?duck[i]:1);
    L[i]+=v*l;R[i]+=v*r;
  }
}
function clip(name,at,amp,speed,pan=0,maxLen=4,off=0,attack=.002,release=.047){
  const a=load(name), base=off*rate;
  voice(at,min(maxLen,(a.length-2-base)/(rate*speed)),amp,pan,(_,i)=>{
    const p=i*speed+base,k=floor(p),f=p-k;
    return (1-f)*a[k]+f*a[k+1];
  },attack,release);
}
function dip(at,k,len){
  const start=Math.round(at*rate);
  for(let i=max(0,start-1200);i<min(N,start+len*rate);i++){
    const t=(i-start)/rate;
    duck[i]=min(duck[i],1-k*(t<0?1+t/.025:exp(-4*t/len)));
  }
}
let hits=0;
const impacts=[];
for(const take of takes){
  const {stats,trace}=JSON.parse(readFileSync(root+'telemetry/'+take.id+'.json'));
  assert.equal(take.query,stats.query);
  const cut=frames.slice(take.start,take.end),at=take.start/fps,end=take.end/fps;
  const frameOf=j=>cut.findIndex(f=>f.step>=2*j);
  const impact=stats.impacts.find(([,sev,own])=>own&&sev>10);
  assert(impact);
  const hit=at+frameOf(impact[0])/fps;
  impacts.push(+hit.toFixed(4));
  const left=take.id%2?1:-1;
  const pitch=.89+rand()*.14;
  // Engine and slipstream lead the cut. Leave space for the initial metal snap.
  clip('moteur_haut',at-.073,.41,pitch,0,hit-at+.19,rand()*.47,.064,.15);
  clip('vent_route',at-.046,.20,pitch,left*.14,hit-at+.32,rand()*.31,.079,.34);
  clip('passage_'+(1+take.id%2),hit-.45,.16,pitch,left*.55,.63,.05,.033,.13);
  if(take.id===3||take.id===1||take.id===5)clip('crissement',hit-.28,.17,1.1,-left*.4,.4,.23,.048,.08);
  const strength=.63+min(.28,impact[1]/260);
  clip('choc_fort_'+(1+take.id%3),hit,strength,pitch*.91,0,end-hit+.085);
  clip('verre_'+(take.id%2+1),hit+.034,.34,.76+rand()*.24,-left*.56,1.45);
  clip('ralenti_entree',hit+.068,.21,.86,left*.11,1.28);
  clip('debris',hit+.126,.32,.72+rand()*.19,left*.55,end-hit-.09,.04,.01,.29);
  clip('vent_route',hit+.038,.11,.61,-left*.19,end-hit-.012,.33,.21,.18);
  voice(hit,.91,.34,0,t=>sin(tau*(43*t+2.6*(1-exp(-37*t))))*exp(-5.5*t),.001);
  dip(hit,.68,1.48); hits++;
  // Secondary contacts are audible only if their pictures made the cut.
  let last=hit;
  for(const [frame,sev,own] of stats.impacts){
    const ix=frameOf(frame); if(ix<0||cut[ix].step-2*frame>7)continue;
    const t=at+ix/fps;if(t<last+.17||t>end-.12||sev<6.2)continue;
    const pan=own?max(-.47,min(.47,trace[frame-1][2])):rand()*1.4-.7;
    clip('choc_'+(sev>12?'moyen':'leger')+'_'+(1+(hits%2)),t,.14+min(.36,sev/85),.73+rand()*.36,pan,end-t+.09);
    dip(t,.19,.39);
    last=t;hits++;
  }
  let lastRoll=-1;
  for(let j=1;j<cut.length;j++){
    const row=i=>trace[Math.round(cut[i].step/2)-1];
    const t=at+j/fps;
    if(row(j)[1]<0&&row(j-1)[1]>=0&&t-lastRoll>.74&&t>hit+.28&&t<end-.2){
      if(row(j)[0]<2.5)clip('tonneau_'+(1+take.id%2),t,.26,.86,-left*.27,end-t+.11);
      else clip('passage_2',t-.14,.17,.64,left*.52,min(1.0,end-t+.15),.14,.14,.16);
      lastRoll=t;
    }
  }
  // Low skid at a landing, detected from the measured vertical trajectory.
  for(let j=2;j<cut.length;j++){
    const y=trace[Math.round(cut[j].step/2)-1][0],old=trace[Math.round(cut[j-1].step/2)-1][0];
    if(old>1.26&&y<=1.26&&old-y>.12){
      const t=at+j/fps;
      clip('raclement',t,.24,.94,left*.3,end-t+.09);clip('choc_moyen_2',t,.47,.74,0,end-t+.09);break;
    }
  }
}

// A 120 BPM syncopated electric bass, muted clavinet, two electric pianos,
// soft kick and handclaps. Fifteen bars line up with the 30-second print.
const note=n=>440*2**((n-69)/12);
const changes=[[38,[53,57,60,64]],[38,[53,57,60,65]],[43,[53,59,62,64]],[36,[52,55,58,62]],
 [34,[53,57,62,65]],[33,[52,55,61,64]],[38,[53,57,60,64]],[41,[53,57,60,63]],
 [34,[53,57,62,65]],[43,[53,59,62,64]],[36,[52,55,58,62]],[33,[52,55,61,64]],
 [34,[53,57,62,65]],[33,[52,55,61,64]],[38,[53,57,60,64]]];
for(let bar=0;bar<changes.length;bar++){
  const [bass,chord]=changes[bar],start=bar*2;
  for(let q=0;q<4;q++){
    const at=start+q*.5;
    if(at>=29)break;
    voice(at,.39,.198,0,t=>sin(tau*(48*t+2.1*(1-exp(-38*t))))*exp(-12*t),.001,.025,true);
    if(q%2===1){
      let prev=0;
      voice(at+.009,.22,.061,-.14,t=>{
        const n=rand()*2-1,h=n-prev*.69;prev=n;
        return (h+.32*sin(1150*t))*(exp(-18*t)+.46*exp(-230*Math.abs(t-.017)));
      },.001,.03,true);
    }
    for(const sub of [0,.126,.251,.388]){
      let prev=0;const open=sub===.251;
      voice(at+sub,open?.143:.05,open?.044:.018,sub===.126?.57:-.4,t=>{
        const n=rand()*2-1,h=n-prev;prev=n;return h*exp(-(open?22:70)*t);
      },.0005,.013,true);
    }
  }
  const bassline=bar===14?[[0,0,.95]]:[[0,0,.22],[3,12,.095],[5,7,.18],[7,10,.097],[8,0,.28],[11,12,.12],[14,7,.108]];
  for(const [tick,offset,len] of bassline){
    const f=note(bass+offset);
    voice(start+tick*.125+.005,len,.132,0,t=>{
      const x=tau*f*t;
      return (sin(x)+.45*sin(2*x+.4)+.33*sin(3*x)*exp(-17*t)+.23*sin(5*x)*exp(-45*t))*exp(-3.4*t);
    },.005,.023,true);
  }
  for(const slot of (bar===14?[0]:[2,6,9,14])){
    for(let k=0;k<4;k++){
      const f=note(chord[k]),at=start+.125*slot+.007*k;
      voice(at,bar===14?1.32:.314,.029,k%2?.41:-.41,t=>{
        const a=tau*f*t;
        return (sin(a+.87*exp(-16*t)*sin(3*a))+.5*sin(a*2.006))*exp(-(bar===14?3.6:12)*t);
      },.003,.054,true);
    }
  }
}
for(let i=0;i<N;i++){
  // Short cross-channel room returns. End cleanly before sample 1,440,000.
  L[i]+=(R[i-1751]||0)*.094+(L[i-4632]||0)*.046;
  R[i]+=(L[i-2418]||0)*.084+(R[i-3905]||0)*.049;
}
const buffer=Buffer.alloc(44+N*4);
buffer.write('RIFF');buffer.writeUInt32LE(36+4*N,4);buffer.write('WAVEfmt ',8);
buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(2,22);
buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*4,28);
buffer.writeUInt16LE(4,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(N*4,40);
for(let i=0;i<N;i++){
  const fade=min(1,i/600,(N-1-i)/11520);
  for(const [ch,x] of [[0,L[i]],[1,R[i]]]){
    const sample=Math.round(28400*fade*tanh(1.58*x));
    assert(Number.isFinite(sample));
    buffer.writeInt16LE(sample,44+4*i+ch*2);
  }
}
writeFileSync(root+'low-sun-30.wav',buffer);
console.log({hits,impacts,seconds:N/rate});
