// Particules purement visuelles. Les départs sont horodatés sur l'horloge
// du jeu et conservés dans le repère fixe, y compris entre deux rendus.
import { HEAD } from './sh_common.js';
import { Program } from './glx.js';
import { MONDE } from './monde.js';

import { rearLights } from './bodywork.js';

const wet = MONDE.id==='neon';
const red = MONDE.id==='canyon';
const docks = MONDE.id==='port';
const VS = HEAD + `
layout(location=0) in vec4 aPoint;   // xyz relatif à la caméra flottante, âge en s
layout(location=1) in vec4 aMotion;  // vitesse initiale et durée
layout(location=2) in vec4 aStyle;   // rayon, densité, motif, type
layout(location=3) in vec4 aTint;
uniform mat4 uViewProj;
uniform vec3 uCamR,uCamU,uCam,uSunDir;
uniform vec4 uStrike;
out vec2 q;
flat out vec4 tint;
flat out vec3 shape;
void main(){
  float t=aPoint.w, age=t/aMotion.w;
  float kind=aStyle.w;
  float seed=aStyle.z;
  vec3 v=aMotion.xyz;
  vec3 p=aPoint.xyz;
  vec2 corner=vec2(gl_VertexID==0||gl_VertexID==2?-1.:1.,gl_VertexID<2?-1.:1.);
  float radius=aStyle.x;
  float opacity=aStyle.y*(1.-smoothstep(.47,1.,age));
  vec3 rgb=aTint.rgb;
  q=corner;
  if(kind<.5){
    // Nuage fin qui se détache du pneu ou de la zone de contact.
    p+=v*(1.-exp(-3.6*t))*.278;
    p.y+=t*.18;
    radius*=.51+age*1.56;
    float theta=seed*25.+(seed-.5)*age*3.4;
    float c=cos(theta),s=sin(theta);
    q=mat2(c,s,-s,c)*corner;
    opacity*=smoothstep(0.,.12,age)*(1.-age*.6);
    vec3 flash=p-uStrike.xyz;
    float light=uStrike.w/(1.+dot(flash,flash)*3.);
    float back=max(0.,dot(normalize(p-uCam),uSunDir));
    rgb=rgb*(1.+back*back*1.28)+vec3(1.,.4,.12)*light*.43;
    p+=radius*(uCamR*corner.x+uCamU*corner.y*.68);
  }else{
    // La vitesse projetée règle la traînée, jamais le nombre d'images affichées.
    vec3 vel=v-vec3(0.,9.81*t,0.);
    p+=t*(v-vec3(0.,4.905*t,0.));
    vec2 screenV=vec2(dot(vel,uCamR),dot(vel,uCamU));
    float speed=length(screenV);
    vec2 axis=speed>.0001?screenV/speed:vec2(0.,1.);
    vec2 side=vec2(axis.y,-axis.x);
    float len=radius+min(.067,speed*(kind>1.5?.0013:.004));
    float flash=pow(.5+.5*sin(seed*137.+t*(12.+seed*36.)),6.);
    rgb*=.46+flash*2.65;
    float width=max(.0011*length(p-uCam),radius);
    opacity*=min(1.,radius/width);
    vec2 offset=axis*(corner.y*max(len,width))+side*(corner.x*width);
    p+=uCamR*offset.x+uCamU*offset.y;
  }
  float d=length(p-uCam);
  opacity*=smoothstep(.36,1.6,d)*(1.-smoothstep(42.,68.,d));
  tint=vec4(rgb,opacity);
  shape=vec3(kind,seed,age);
  gl_Position=uViewProj*vec4(p,1.);
}
`;
const FS = HEAD + `
in vec2 q;
flat in vec4 tint;
flat in vec3 shape;
uniform sampler2D uNoise;
uniform float uLdr;
out vec4 o;
void main(){
  float w=1.-dot(q,q);
  if(w<0.) discard;
  float a=tint.a;
  if(shape.x<.5){
    vec2 st=(q*(3.7+shape.y)+vec2(154.*shape.y,shape.z*.61))/256.;
    float n=texture(uNoise,st).r*.66+texture(uNoise,st*2.31).g*.34;
    a*=smoothstep(.0,.9,w)*smoothstep(.16,.86,n);
  }else if(shape.x<1.5) a*=w*(1.+q.y*.46);
  else a*=smoothstep(.0,.23,w)*smoothstep(-.95,.33,q.x+q.y*.45);
  vec3 c=uLdr>.5?sqrt(min(tint.rgb*.0625,vec3(1.))):tint.rgb;
  o=vec4(c*min(a,1.),min(a,1.));
}
`;

// Échantillonnage spatial indépendant du générateur de la circulation.
function rand(k) {
  k = Math.imul(k^(k>>>16),0x7feb352d);
  k = Math.imul(k^(k>>>15),0x846ca68b);
  return ((k^(k>>>16))>>>0)/4294967296;
}
export class Wake {
  constructor(gl,quality){
    this.gl=gl;
    this.pr=new Program(gl,VS,FS,'embruns et projections');
    this.hi=quality;
    this.limit=quality?1200:290;
    this.pool=Array.from({length:this.limit},()=>new Float64Array(16));
    this.until=-1;this.next=0;this.seq=0;this.age=-1;this.mark=new WeakSet();
    this.data=new Float32Array(this.limit*16);
    this.vao=gl.createVertexArray();this.vbo=gl.createBuffer();
    gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.DYNAMIC_DRAW);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,i*16);
      gl.vertexAttribDivisor(i,1);
    }
    gl.bindVertexArray(null);
    this.roadPoint={};
    this.lastS=NaN;
  }
  emit(x,y,z,t,vx,vy,vz,life,radius,a,type,r,g,b){
    this.until=Math.max(this.until,t+life);
    const p=this.pool[this.next];
    this.next=(this.next+1)%this.limit;
    p[0]=x;p[1]=y;p[2]=z;p[3]=t;
    p[4]=vx;p[5]=vy;p[6]=vz;p[7]=life;
    p[8]=radius;p[9]=a;p[10]=rand(++this.seq);p[11]=type;
    p[12]=r;p[13]=g;p[14]=b;
  }
  burst(l,t){
    const k=Math.min(1,l.cr/10);
    if(k<.3||l.r>10)return;
    const base=this.seq+313;
    const h=Math.max(.08,l.y-.44);
    const color=wet?[.24,.25,.33]:red?[.91,.38,.152]:docks?[.44,.32,.33]:[1.04,.77,.48];
    // La masse de particules fines s'écarte du point de choc plus lentement que les éclats.
    const n=this.hi?10:4;
    for(let i=0;i<n;i++){
      const dir=(i+rand(base+i))*6.283/n,vel=(2.6+rand(base+i+27)*6.3)*k;
      const r=rand(base+1024+i);
      this.emit(l.x,h*.68,l.z,t,Math.cos(dir)*vel,.8+r*1.35,Math.sin(dir)*vel,
        (wet?.56:1.07)*(.7+.68*r),(.35+.55*r)*k,(wet?.23:.33)*k,0,...color);
    }
    const count=Math.floor((this.hi?120:37)*k);
    for(let i=0;i<count;i++){
      const b=base+104+i*5;
      const angle=rand(b)*6.283, speed=(1.2+rand(b+1)*8.6)*k, vy=.82+rand(b+2)*(wet?4.8:3.45);
      const size=rand(b+3), hot=rand(b+4);
      const life=(vy+Math.sqrt(vy*vy+19.62*h))/9.81;
      this.emit(l.x,h,l.z,t,Math.sin(angle)*speed,vy,Math.cos(angle)*speed,life,
        .006+size*size*(wet?.012:.019),.94,wet?1:2,
        wet?.42+hot*.72:.54+hot*.74,wet?.53+hot*.28:.35+hot*.84,wet?1.54-hot*.54:.21+hot*.74);
    }
  }
  update(world,crash,t){
    const p=world.p;
    if(Math.abs(p.s-this.lastS)>12||t<this.age){
      for(const x of this.pool)x[7]=0;
      this.until=this.age=-1;
    }
    this.lastS=p.s;
    for(const light of crash.lum)if(!this.mark.has(light)){
      this.mark.add(light);this.burst(light,t-light.t);
    }
    if(!wet&&!red)return;
    if(t-this.age<(this.hi?.014:.029))return;
    this.age=t;
    if(crash.playerDyn||p.v<9||Math.abs(p.d)>7.6)return;
    const k=Math.min(1,(p.v-9)/26)*(red?Math.max(0,(Math.abs(p.d)-5.4)*.48):1);
    if(k<.08)return;
    const pt=world.toRender(p.s,p.d,this.roadPoint);
    const th=pt.th+p.yaw+p.slip, f=Math.sin(th), b=Math.cos(th);
    const level=world.sol(p.s,p.d);
    for(let side=-1;side<=1;side+=2){
      const x=pt.x+world.origin.x-1.56*f+.82*b*side;
      const z=pt.z+world.origin.z-1.56*b-.82*f*side;
      const seed=this.seq+47;
      const t0=rand(seed), lateral=(1.3+1.7*t0)*side;
      const light=wet&&!(crash.pb?.dm&&(rearLights(crash.pb.dm)&(side<0?1:2)));
      this.emit(x,.13+level,z,t,6.3*f+b*lateral,.25+t0,6.3*b-f*lateral,wet?.235:.47,
        wet?.38:.58,(wet?.30:.24)*k,0,
        light?.24+p.brake*.29:wet?.068:.81,wet?.085:.39,wet?.122:.14);
      const count=this.hi?7:2;
      for(let i=0;i<count;i++){
        const a=seed+7*i;
        const vy=.6+rand(a+1)*2.1, lat=side*(1+rand(a+2)*3.7);
        const speed=p.v*(.17+.35*rand(a+3));
        this.emit(x,.095+level,z,t,speed*f+b*lat,vy,speed*b-f*lat,.155+.09*rand(a+4),
          .004+rand(a+6)*.006,k*.61,wet?1:2,wet?.4:.64,wet?.205:.33,wet?.32:.11);
      }
    }
  }
  draw(common,t,world,cam,warm=false){
    if(!warm&&t>=this.until)return;
    const gl=this.gl, a=this.data;
    let count=0;
    if(!warm)for(const p of this.pool){
      const age=t-p[3]; if(age<0||age>=p[7])continue;
      const x=p[0]-world.origin.x,z=p[2]-world.origin.z;
      if((x-cam.pos[0])**2+(z-cam.pos[2])**2>5184)continue;
      const j=count++*16;
      a[j]=x;a[j+1]=p[1];a[j+2]=z;a[j+3]=age;
      for(let k=4;k<15;k++)a[j+k]=p[k];
    }
    if(!count&&!warm)return;
    if(warm){count=1;a.fill(0,0,16);a[7]=1}
    common(this.pr);
    gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,a,0,count*16);
    gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true);gl.disable(gl.DEPTH_TEST);
  }
}
