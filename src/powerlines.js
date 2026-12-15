import { Program } from './glx.js';
import { HEAD } from './sh_common.js';
import { MX } from './mondes.js';

// Les trois têtes de porcelaine et les points d'amarrage partagent leurs cotes.
export const CONDUCTORS=[-1.3,.42,1.3];
export const PIN_Y=.361;
const FOOT=.08;
const VS=HEAD+`
layout(location=0) in vec2 aStrip;
layout(location=1) in vec4 aFrom;
layout(location=2) in vec4 aTo;
uniform mat4 uViewProj;
uniform vec3 uSunDir, uCam;
uniform vec3 uPixels;
out vec4 vLine;
void main(){
  float t=aStrip.x, side=aStrip.y;
  vec3 point=mix(aFrom.xyz,aTo.xyz,t);
  point.y-=4.*aFrom.w*t*(1.-t);
  vec3 tangent=aTo.xyz-aFrom.xyz;
  tangent.y-=4.*aFrom.w*(1.-2.*t);
  vec4 clipPos=uViewProj*vec4(point,1.);
  vec4 deriv=uViewProj*vec4(tangent,0.);
  // Élargir la courbe perpendiculairement à sa projection sur l'écran.
  vec2 axis=(deriv.xy*clipPos.w-clipPos.xy*deriv.w)*uPixels.xy;
  vec2 norm=vec2(-axis.y,axis.x)*inversesqrt(max(dot(axis,axis),.00001));
  float radius=clamp(.024*uPixels.z/max(clipPos.w,.25),.59,5.);
  float width=radius+.62;
  clipPos.xy+=2.*side*width*norm*clipPos.w/uPixels.xy;
  gl_Position=clipPos;
  float dist=length(point-uCam);
  float glint=dot(norm,vec2(.25,.968))*side;
  glint*=1.-abs(dot(normalize(tangent),uSunDir));
  vLine=vec4(side*width,radius,dist,glint);
}`;
const FS=HEAD+`
uniform float uLdr;
in vec4 vLine;
layout(location=0) out vec4 result;
void main(){
  float dist=vLine.z;
  float a=1.-smoothstep(vLine.y-.56,vLine.y+.57,abs(vLine.x));
  a*=1.-smoothstep(176.,415.,dist);
  float rim=smoothstep(.41,1.48,vLine.w);
  vec3 col=vec3(.026,.017,.015)+vec3(.27,.132,.046)*rim;
  col+=vec3(.25,.145,.081)*smoothstep(52.,390.,dist);
  if(uLdr>.5)col=sqrt(col*.0625);
  result=vec4(col,a);
}`;

// Une seule passe instanciée sur les portées, sans géométrie à transférer
// pendant le mouvement de la caméra. Le ciel a déjà été dessiné.
export class PowerLines {
  constructor(gl,touch) {
    this.gl=gl;
    this.program=new Program(gl,VS,FS,'lignes');
    this.va=gl.createVertexArray();
    gl.bindVertexArray(this.va);
    const n=touch?20:28, strip=new Float32Array(4*(n+1));
    for(let i=0;i<=n;i++)strip.set([i/n,-1,i/n,1],4*i);
    this.vertices=strip.length/2;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,strip,gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
    gl.enableVertexAttribArray(0);
    this.buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    for(let j=1;j<=2;j++){
      gl.vertexAttribPointer(j,4,gl.FLOAT,false,32,(j-1)*16);
      gl.enableVertexAttribArray(j);
      gl.vertexAttribDivisor(j,1);
    }
    gl.bindVertexArray(null);
    this.count=0;
    this.data=new Float32Array(8*3*32);
  }
  rebuild(w,set) {
    const B=w.boxes,masts=[];
    for(let i=0;i<w.nBoxes*16;i+=16){
      if(B[i+7]!==6 || B[i+13]!==14 || Math.abs(B[i+6]-3.2)>.005 ||
         Math.abs(B[i+4]-.2)>.005 || Math.abs(B[i+5]-.2)>.005)continue;
      const x=B[i],y=B[i+1]+FOOT,z=B[i+2],angle=B[i+3],s=B[i+12];
      if(s>w.builtS+640)continue;
      if(set.ready)set.add('insulators',x,y,z,angle,1,1,1);
      masts.push({x,y:y+PIN_Y,z,s,c:Math.cos(angle),r:-Math.sin(angle)});
    }
    masts.sort((a,b)=>a.s-b.s);
    let k=0;
    for(let j=1;j<masts.length;j++) {
      const a=masts[j-1],b=masts[j],span=b.s-a.s;
      if(span<54.99 || span>220.01)continue;
      // Franchir la gorge ou un carrefour, sans jamais rétablir une
      // ligne si l'un de ses appuis a été emporté dans la collision.
      let missing=false;
      for(let s=a.s+55;s<b.s-.01;s+=55)if(MX.hasPole(s)){missing=true;break}
      if(missing)continue;
      for(let f=0;f<3;f++) {
        const dz=CONDUCTORS[f],sag=1.63+.127*f+.16*Math.cos(a.s*.031)+.026*(span-55);
        if(k+8>this.data.length){
          const data=new Float32Array(this.data.length*2);
          data.set(this.data);this.data=data;
        }
        const D=this.data;
        D[k++]=a.x+a.c*dz; D[k++]=a.y; D[k++]=a.z+a.r*dz; D[k++]=sag;
        D[k++]=b.x+b.c*dz; D[k++]=b.y; D[k++]=b.z+b.r*dz; D[k++]=0;
      }
    }
    this.count=k/8;
    if(!k)return;
    const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,this.data,gl.DYNAMIC_DRAW,0,k);
  }
  draw(setCommon,view,scene) {
    if(!this.count)return;
    const gl=this.gl,pr=this.program;
    setCommon(pr);
    pr.set('uPixels',scene.w,scene.h,.5*scene.h/view.tanY);
    gl.bindVertexArray(this.va);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,this.vertices,this.count);
  }
}
