// Environnement sans fenêtre. Le vrai jeu tourne, le GPU et les surfaces du DOM sont remplacés.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const events = new Map(), ids = new Map(), save = new Map(), shaders = new Map();
export const draws = { calls:0, faces:0 };
const noop = () => {};
class Surface {
  constructor(tag='div') {
    this.tagName=tag.toUpperCase(); this.style={setProperty:noop,removeProperty:noop};
    this.dataset={}; this.clientWidth=1100; this.clientHeight=650;
    this.parts = new Map(); this.textContent=''; this.children=[];
    const c = new Set(); c.contains=c.has.bind(c); c.remove=c.delete.bind(c);
    c.toggle=(n,k=!c.has(n))=>k?c.add(n):c.delete(n); this.classList=c;
  }
  addEventListener(name, fn) {
    if (!this.handlers) this.handlers = {};
    (this.handlers[name] ||= []).push(fn);
  }
  fire(name, props) {
    for (const fn of this.handlers?.[name] || []) fn({...props, preventDefault:noop, stopPropagation:noop});
  }
  removeEventListener(){} remove(){} setAttribute(){} focus(){} blur(){}
  insertBefore(e){return this.appendChild(e)}
  appendChild(e){this.children.push(e); return e}
  append(...args){this.children.push(...args)}
  querySelector(key){if(!this.parts.has(key))this.parts.set(key,new Surface()); return this.parts.get(key)}
  querySelectorAll(key){return Array.from({length:3},(_,i)=>this.querySelector(key+i))}
  get firstChild(){return this.children[0] || this.querySelector('first')}
  get lastChild(){return this.children.at(-1) || this.querySelector('last')}
  get firstElementChild(){return this.firstChild}
  set innerHTML(s){this.children=s?[new Surface(),new Surface(),new Surface()]:[]}
  getContext(){return gl}
  set src(path){checkFile(path); if(this.onload)queueMicrotask(()=>this.onload())}
  async decode(){}
}
function checkFile(path){
  assert(!path.includes('://') && !path.includes('..') && !path.startsWith('/'),path);
  const f=root+path.split('?')[0]; assert(fs.existsSync(f),path); return f;
}
const get=id=>{if(!ids.has(id))ids.set(id,new Surface());return ids.get(id)};
const gl = new Proxy({
  canvas:get('c'), getExtension:()=>({}), getParameter:()=>0,
  checkFramebufferStatus:()=>gl.FRAMEBUFFER_COMPLETE, getShaderParameter:()=>true,
  getProgramParameter:(_,k)=>k===gl.ACTIVE_UNIFORMS?0:true, createShader:(type)=>({type}),
  shaderSource:(sh,s)=>{shaders.set(s,sh.type===gl.VERTEX_SHADER?'vert':'frag')},
  drawArrays:()=>draws.calls++,drawElements:()=>draws.calls++,drawArraysInstanced:()=>draws.calls++,drawElementsInstanced:()=>draws.calls++,
  viewport:(_,y,w,h)=>{if(w===h && (w===128||w===256)) draws.faces++}
},{get(t,k){
  if(!(k in t))t[k]=/^[A-Z_0-9]+$/.test(k)?Object.keys(t).length+1:k.startsWith('create')?()=>({}):noop;
  return t[k];
}});
export function checkShaders(){
  for(const [s,stage] of shaders){
    // La cible SPIR-V requiert 3.10 ES, le jeu reste en WebGL 2 (3.00 ES).
    const r=spawnSync('glslc',['--target-env=opengl','-fauto-map-locations','-fauto-bind-uniforms','-fshader-stage='+stage,'-o','/dev/null','-'],{input:s.replace(/^#version 300 es/,'#version 310 es'),encoding:'utf8'});
    if(r.error)throw r.error;
    if(r.status!==0) {
      console.error(r.stderr,s.slice(-280)); throw Error(stage+' compilation failed');
    }
  }
  return shaders.size;
}
export function key(name,type='keydown'){
  for(const fn of events.get(type)||[])fn({key:name,preventDefault:noop,stopPropagation:noop,stopImmediatePropagation:noop});
}
export async function boot(options='',mobile=false,live=false, cinema=false) {
  let seed=1234;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  if(cinema){gl.canvas.clientWidth=1920;gl.canvas.clientHeight=1080}
  if(mobile){gl.canvas.clientWidth=390;gl.canvas.clientHeight=844}
  const storage={getItem:k=>save.get(k)??null,setItem:(k,v)=>save.set(k,v),removeItem:k=>save.delete(k)};
  Object.assign(globalThis,{
    window:globalThis,parent:globalThis,document:{head:new Surface(),body:new Surface(),documentElement:new Surface(),createElement:tag=>new Surface(tag),createTextNode:t=>t,getElementById:get,querySelector:get,querySelectorAll:()=>[],addEventListener:noop},
    location:new URL('http://localhost/index.html?'+(live?'':'cap=1&')+options),
    innerWidth:gl.canvas.clientWidth,innerHeight:gl.canvas.clientHeight,devicePixelRatio:mobile?2:1,
    localStorage:storage,sessionStorage:storage,Image:Surface,
    matchMedia:q=>({matches:mobile&&q.includes('coarse')}),requestAnimationFrame:fn=>{ globalThis.raf = fn; },
    addEventListener:(ev,fn)=>{if(!events.has(ev))events.set(ev,[]);events.get(ev).push(fn)},
    fetch: async path=>{const f=checkFile(path); return {ok:true,arrayBuffer:async()=>new Uint8Array(fs.readFileSync(f)).buffer,json:async()=>JSON.parse(fs.readFileSync(f))}}
  });
  await import('../src/main.js');
  await new Promise(resolve=>setImmediate(resolve));
  assert(live ? globalThis.raf : globalThis.__ready);
  const assets = await globalThis.game.ready;
  assert(assets.people && assets.triangles>100000);
  assert(globalThis.__mesh>100000,'Mesh not loaded');
  return globalThis.game;
}
