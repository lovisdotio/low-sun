import { useArchiveClock } from './archive-clock.js';
const {frames,takes,fps}=await import(new URLSearchParams(location.search).get('cut')==='best'?'./edit_best.js':'./edit.js');

const out=document.getElementById('c');
out.width=1920; out.height=1080;
const mix=out.getContext('2d',{alpha:false});
const style=document.createElement('style');
style.textContent='body>*:not(#c):not(iframe){display:none!important} #c{position:fixed;inset:0;margin:auto;max-width:100vw;max-height:100vh;width:min(100vw,177.7778vh);height:auto;aspect-ratio:16/9;pointer-events:none}';
document.head.append(style);
let active=null,displayed=-1;

function unload(){
  if(!active)return;
  const {game}=active.stage.contentWindow;
  if(game)game.gl.getExtension('WEBGL_lose_context')?.loseContext();
  active.stage.remove();
  active=null;
}
async function mount(take){
  unload();
  const stage=document.createElement('iframe');
  stage.style.cssText='position:fixed;top:0;left:0;width:1920px;height:1080px;border:0;pointer-events:none;opacity:0;';
  stage.setAttribute('aria-hidden','true');
  stage.setAttribute('tabindex','-1');
  const loaded=new Promise((resolve,reject)=>{
    stage.onload=resolve;
    stage.onerror=()=>reject(Error('Unable to load take '+take.id));
  });
  stage.src='./index.html?cap=1&'+take.query;
  active={stage,take,step:-1};
  document.body.append(stage);
  let timer;
  try{
    await Promise.race([
      (async()=>{
        await loaded;
        const w=stage.contentWindow;
        await w.driveBoot;
        if(!w.__ready || !w.__seekTake)throw Error('No film clock for take '+take.id);
        const assets=await w.game.ready;
        if(!assets.people||!(assets.triangles>100000))throw Error('Incomplete assets for take '+take.id);
        useArchiveClock(w.game.crash);
      })(),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Loading timeout on take '+take.id)),90000)})
    ]);
  }catch(err){unload();throw err}
  finally{clearTimeout(timer)}
}
async function draw(seconds){
  if(!Number.isFinite(seconds))throw TypeError('renderAt expects seconds');
  const i=Math.min(frames.length-1,Math.max(0,Math.round(seconds*fps)));
  if(i===displayed)return out;
  const {take,step}=frames[i];
  if(!active||active.take!==take||step<active.step)await mount(take);
  const w=active.stage.contentWindow;
  const src=w.__seekTake(step);
  if(src.width!==1920||src.height!==1080||w.game.gl.isContextLost())throw Error('Invalid WebGL frame '+i);
  mix.drawImage(src,0,0);
  displayed=i;active.step=step;
  window.filmFrame={frame:i,take:take.id,world:take.world,step};
  return out;
}
let queue=Promise.resolve();
window.renderAt=t=>{
  const frame=queue.then(()=>draw(t));
  queue=frame.catch(err=>{window.filmError=String(err);console.error(err)});
  return frame;
};
window.film={fps,frames:frames.length,duration:frames.length/fps,takes};
await window.renderAt(0);
window.ready=true;
