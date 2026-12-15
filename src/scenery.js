import {STONE} from './sh_stone.js';
// Décor instancié. Une passe pour les volumes proches, les silhouettes
// simplifiées du moteur restent dans les reflets et au-delà du mobilier actif.
import {Program} from './glx.js';
import {HEAD,COMMON} from './sh_common.js';
import {MONDE} from './monde.js';
import {visible} from './visibility.js';
import {offsets,districts} from '../decor/index.js';
import {piece,crosswise} from './props.js';
import {populate,motion} from './districts.js';
import {prepareWater} from './neighborhood.js';
import {architecture} from './architecture.js';
import {PowerLines} from './powerlines.js';

const VS=HEAD+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nrm;
layout(location=2) in vec4 mat;
layout(location=3) in vec4 pivot;
layout(location=4) in vec4 scale;
layout(location=5) in vec4 quat;
layout(location=6) in vec4 rgb;
uniform vec3 uExtent;
uniform mat4 uViewProj;
out vec3 vNormal, vWorld;
out vec4 vColor;
out vec3 vPatch;
uniform float uTime;
vec3 rot(vec3 a){return a+2.0*cross(quat.xyz,cross(quat.xyz,a)+quat.w*a);}
void main(){
  float si=sin(pivot.w), co=cos(pivot.w);
  mat3 basis=mat3(si,0,co, 0,1,0, co,0,-si);
  vec3 p=pos*uExtent*scale.xyz;
  vec3 n=nrm/scale.xyz;
  if(scale.w>0.5){p=p.zyx;n=n.zyx;}
  // Les derniers codes du canal alpha désignent les matières spéciales.
  // 246/247 rubans du cerf-volant, 248 porcelaine et vinyle vernissés.
  // 252 grès, 253 feuillage, 254 fleurs, 255 teinte de l'instance.
  // 250 et 251 représentent les deux bandes d'une toile fine.
  bool cloth=mat.a>.978 && mat.a<.986;
  bool stone=mat.a>.986 && mat.a<.990;
  bool leaf=mat.a>.990 && mat.a<.994;
  bool contact=mat.a>.974 && mat.a<.978;
  vPatch=contact?pos*uExtent:p;
  vNormal=basis*rot(normalize(n));
  vec3 c=mat.a>0.994?rgb.xyz:mat.rgb*mat.rgb;
  if(cloth)c=mat.a>.982?rgb.xyz:vec3(.92,.825,.68);
  vColor=vec4(c*rgb.w,contact?-4.0:cloth?-3.0:leaf?-1.0:stone?-2.0:mat.a>0.998?0.0:(mat.a>0.994?0.32:mat.a*4.9));
  ${MONDE.id==='cote'?`
  if(abs(mat.a-244./255.)<.0018){
    float w=max(0.,-pos.x*uExtent.x);
    float wave=w*3.6+pivot.w+.87*p.y-4.68*uTime;
    p.z+=w*(.171*sin(wave)+.051*sin(wave*1.83));
    p.y+=w*.028*cos(wave);
    vColor.a=.142;
  }
  if(mat.a>.963 && mat.a<.971){
    // L'onde part du nœud. Sa phase dépend du ruban, jamais de la caméra.
    float along=max(0.,14.04-pos.y*uExtent.y);
    float wind=along*1.24+pos.z*uExtent.z*.61-uTime*3.95;
    p.xz+=scale.xz*along*vec2(.081*sin(wind),.042*cos(wind));
    vColor=mat.a>.967?vec4(rgb.rgb,.32):vec4(c,.115);
  }`:''}
  ${MONDE.id!=='canyon'?'if(abs(mat.a-248./255.)<.0018)vColor.a=-.5;':''}
  ${MONDE.id==='neon'?`
  if(abs(mat.a-243./255.)<.0018)vColor=vec4(scale.xyz,-1.5);
  if(mat.a>238.5/255. && mat.a<240.5/255.){
    float k=abs(p.z)/6.1;
    p.y+=.34*sin(1.31*uTime-.32*p.x)+k*k*.88*sin(uTime*2.06-2.36*k-.3*p.x);
    vColor.a=mat.a<239.5/255.?.73:2.32;
  }
  if(mat.a>235.5/255. && mat.a<238.5/255.)vColor.a=-(mat.a*255.-231.);`:''}
  ${MONDE.id==='canyon'?'if(contact && rgb.z<.5)p.y+=dot(p.xz,rgb.xy);':''}
  vWorld=pivot.xyz+basis*rot(p);
  gl_Position=uViewProj*vec4(vWorld,1.0);
}`;

const FS=HEAD+COMMON+(MONDE.id==='canyon'?STONE:'')+`
in vec3 vNormal,vWorld;
in vec4 vColor;
in vec3 vPatch;
out vec4 o;
void main(){
  vec3 toF=vWorld-uCam;
  float dist=max(length(toF),0.001);
  vec3 rd=toF/dist,n=normalize(vNormal);
  if(dot(n,rd)>0.0)n=-n;
  ${MONDE.id==='canyon'?`
  if(vColor.a<-1.5 && vColor.a>-2.5){
    vec3 stone=sandstone(vColor.rgb,vWorld,1.-abs(n.y),dist,n);
    float ao=.61+.39*smoothstep(-2.,16.,vWorld.y);
    vec3 c=stone*(ambient(n)*ao+SUN_E*max(0.,dot(uSunDir,n)));
    o=enc(applyHaze(c,rd,dist),1.);
    return;
  }`:''}
  ${MONDE.id==='neon'?`
  if(vColor.a< -4.5){
    vec2 uv=vPatch.zy;
    float id=-vColor.a-5.;
    float t=uTime*.79+id;
    vec2 p=uv-vec2(0.,.39);
    float aa=clamp(max(fwidth(p.x),fwidth(p.y)),.007,.29);
    vec2 stripe=abs(fract(uv*24.)-.5);
    float screen=mix(1.-.66*smoothstep(.34,.489,max(stripe.x,stripe.y)),.82,smoothstep(.012,.032,aa));
    float radius=length(p);
    float disc=1.-smoothstep(.893-aa,.92+aa,radius);
    float band=abs(fract(p.y*5.1-t*.142)-.5);
    float ink=disc*(1.-smoothstep(.36,.47+aa*2.,band)*(1.-smoothstep(-.79,.11,p.y)));
    if(id>.5 && id<1.5){
      // Onde sonore, couronne et points de niveau.
      float wave=abs(p.y-.44*sin(5.7*p.x+t*2.6)*cos(p.x*1.5));
      ink=1.-smoothstep(.035,.085+aa,min(abs(radius-.91),wave));
    }else if(id>1.5){
      vec2 shift=p+vec2(.34,.16+.09*cos(t));
      ink*=smoothstep(.686-aa,.706+aa,length(shift));
    }
    float sea=abs(fract((p.y+.085*cos(p.x*4.9+t*2.2))*4.)-.5);
    float water=(1.-smoothstep(.064,.132+aa,sea))*smoothstep(.04,.28,-p.y-.71)*(1.-smoothstep(1.46,1.79,-p.y));
    float bar=abs(floor(p.x*9.));
    float mark=(1.-smoothstep(.265,.353+aa,abs(fract(p.x*9.)-.5)))*(1.-smoothstep(.061,.119+aa,abs(p.y+2.41)-.073*hash11(bar+id)));
    float rim=abs(abs(uv.x)-1.16);
    vec3 led=vColor.rgb*(.031+.13*disc+screen*(1.76*ink+.47*mark+.56*(1.-smoothstep(.017,.041+aa,rim))));
    led+=vec3(.056,.69,1.)*water*screen;
    o=enc(applyHaze(led,rd,dist),1.);
    return;
  }`:''}
  if(vColor.a< -3.5){
    float fall=max(0.,1.-4.*dot(vPatch.xz,vPatch.xz));
    o=vec4(0.,0.,0.,.49*fall*fall*(1.-smoothstep(23.,49.,dist)));
    return;
  }
  if(vColor.a< -2.5){
    vec3 ink=vColor.rgb;
    float fibre=texture(uGrain,vPatch.xz*2.2).r;
    float incident=dot(n,uSunDir);
    vec3 c=ink*(ambient(n)*.95+SUN_E*(.072+max(0.,incident)*.81+max(0.,-incident)*.23));
    // Coutures rayonnantes, toile tendue, liseré translucide en contre-jour.
    float radius=length(vPatch.xz);
    float az=atan(vPatch.z,vPatch.x+.0001)*1.9098593;
    float rib=abs(fract(az+.5)-.5);
    float fold=1.-smoothstep(.016,.057+min(.15,fwidth(az)),rib);
    float glow=pow(max(0.,dot(uSunDir,rd)),4.);
    float turn=smoothstep(.08,.77,radius);
    c*=.87+.26*fibre+turn*(.112*sin(rib*6.283)-.35*fold);
    c+=SUN_E*ink*(.043+.32*glow)*turn*(1.-fold);
    o=enc(applyHaze(c,rd,dist),1.);
    return;
  }
  float wrap=clamp(dot(n,uSunDir)*0.93+0.07,0.0,1.0);
  float rim=pow(max(0.0,1.0+dot(n,rd)),3.0);
  vec3 amb=ambient(n);
  float shade=0.74+0.26*smoothstep(-0.1,1.0,vWorld.y);
  vec3 base=vColor.rgb;
  // Les codes négatifs décrivent une matière, jamais une émission.
  vec3 col=base*(amb*shade+SUN_E*wrap+vec3(max(vColor.a,0.)));
  if(vColor.a<-.75 && vColor.a> -1.25){
    float transmit=max(0.,-dot(n,uSunDir))*smoothstep(.1,.97,dot(rd,uSunDir));
    vec2 grain=texture(uRelief,vPatch.xz*.28+vPatch.y*.19).rg;
    col+=base*SUN_E*transmit*vec3(.58,.74,.17);
    col*=.73+.47*grain.g;
  }
  ${MONDE.id!=='canyon'?`
  // La couleur du creux est déjà dans les sommets. Seul le reflet du
  // ciel (ou du tube lumineux) se déplace avec le regard, sans texture.
  if(vColor.a>-.75 && vColor.a<-.25){
    vec3 r=reflect(rd,n);
    float band=1.-smoothstep(.014,.115,abs(r.y-.31));
    float fresnel=.045+.72*rim;
    ${MONDE.nuit?`
      vec3 light=mix(vec3(.25,.96,1.),vec3(1.,.212,.44),smoothstep(-.34,.37,r.x));
      col=base*(amb+.31+.31*max(0.,n.y)) + light*fresnel*(.44+.67*band);
    `:`
      vec3 sky=mix(vec3(.24,.119,.06),vec3(.68,.81,1.),smoothstep(-.15,.45,r.y));
      col=base*(amb+SUN_E*wrap+.122)+sky*fresnel*(.48+.53*band);
    `}
  }`:''}
  ${MONDE.id==='neon'?`
  if(abs(vColor.a+1.5)<.1){
    vec2 uv=vec2(vPatch.x+vPatch.z,vPatch.y)/vec2(1.48,2.87);
    float a=hash21(floor(uv)+floor(89.*vColor.xy));
    float lit=step(.36,hash21(vec2(floor(uv.y),floor(63.*vColor.x))));
    float warm=fract(vColor.y*9.12);
    vec2 edge=abs(fract(uv)-.5);
    float grid=1.-smoothstep(.256,.399,max(edge.x,edge.y));
    float windows=mix(grid,.39,smoothstep(.19,.63,max(fwidth(uv.x),fwidth(uv.y))));
    vec3 tint=mix(vec3(.133,.353,.706),vec3(.93,.612,.36),step(.52+warm*.36,a));
    col=vec3(.006,.009,.024)+vec3(.003,.008,.023)*warm;
    if(abs(n.y)<.41)col+=tint*windows*(.045+.79*step(.58,a)*a*lit);
    base=vec3(.024,.043,.129);
  }
  // Les lampions de papier (émission 130) ont des nervures de bambou.
  if(abs(vColor.a-130.*4.9/255.)<.005 && base.r>.85 && base.g<.17){
    float rib=cos(111.*vPatch.y);
    float edge=pow(1.-max(0.,-dot(n,rd)),1.7);
    float fall=1.-smoothstep(.13,.32,abs(vPatch.y));
    float a=1.-smoothstep(.56,3.1,fwidth(vPatch.y)*100.);
    col*=.62+.35*fall-.25*edge-.25*smoothstep(.72,.95,rib)*a;
    col+=vec3(.46,.258,.043)*fall*(1.-edge);
  }`:''}
  col+=amb*rim*0.14+SUN_E*0.115*pow(max(dot(reflect(rd,n),uSunDir),0.0),40.0);
  ${MONDE.nuit?'col+=base*vec3(0.12,0.14,0.205)*(0.83+0.37*n.y);':''}
  col+=strikeLight(vWorld,n,-rd)*.33;
  o=enc(applyHaze(col,rd,dist),1.0);
}`;
const F=16;
const neutral=[1,1,1];
export class Scenery {
  constructor(gl,touch){
    this.gl=gl; this.touch=touch;
    this.shader=new Program(gl,VS,FS,'reliefs');
    if(MONDE.id==='canyon')this.lines=new PowerLines(gl,touch);
    this.ready=false;this.library=Object.create(null);this.models=[];
    this.list=[];this.pivots=[];this.tmp={};
    if(MONDE.id==='cote'||MONDE.id==='neon')this.vessels=new Float32Array(8);
  }
  prepareWater(cam,time){prepareWater(this,cam,time)}
  async load(){
    const bytes=async (name,entries)=>{
      // Le plan des maillages et les données binaires changent ensemble.
      const versions=typeof __DECOR_FILES__==='undefined'?null:__DECOR_FILES__;
      const path='decor/'+name+'.bin'+(versions?'?v='+versions[name]:'');
      for(let pass=0;pass<2;pass++){
        try{
          const res=await fetch(path,pass?{cache:'reload'}:undefined);
          if(!res.ok)throw Error(path+' · HTTP '+res.status);
          const data=await res.arrayBuffer(),v=new DataView(data);
          let p=0;
          for(const off of Object.values(entries)){
            if(p!==off || off+20>v.byteLength)throw Error('Index de décor incompatible · '+name);
            p=off+20+14*v.getUint32(off,true)+2*v.getUint32(off+4,true);
          }
          if(p!==v.byteLength)throw Error('Données de décor incomplètes · '+name);
          return data;
        }catch(e){if(pass)throw e}
      }
    };
    const [base,local]=await Promise.all([bytes('pieces',offsets),bytes(MONDE.id,districts[MONDE.id])]);
    this.register(base,offsets);
    this.register(local,districts[MONDE.id]);
    const extra=architecture(MONDE.id);
    if(extra.data.byteLength)this.register(extra.data,extra.offsets);
    for(const m of this.models){
      m.far=this.library[m.key+'Far'];
      m.sky=this.library[m.key+'Sky'];
      const k=m.key;
      m.switchAt=k.startsWith('bluff')?113:k.startsWith('mesa')?163:
        k.startsWith('midtown')?176:k==='hull'?85:k==='hatch'?57:k.startsWith('arcade')?79:54;
      if(this.touch)m.switchAt*=.84;
    }
    this.ready=true;
  }
  register(data,entries){
    const gl=this.gl,view=new DataView(data);
    // 14 octets par sommet. Les positions sont quantifiées séparément par modèle.
    const vertex=gl.createBuffer(),index=gl.createBuffer();
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(const [key,off] of Object.entries(entries)){
      const va=gl.createVertexArray(),ib=gl.createBuffer(),first=off+20;
      const nv=view.getUint32(off,true),count=view.getUint32(off+4,true);
      if(first+nv*14+count*2>data.byteLength)throw new Error('Maillage tronqué '+key);
      gl.bindVertexArray(va);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
      gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
      gl.vertexAttribPointer(0,3,gl.SHORT,true,14,first);
      gl.vertexAttribPointer(1,3,gl.BYTE,true,14,first+6);
      gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,14,first+9);
      gl.bindBuffer(gl.ARRAY_BUFFER,ib);
      for(let j=0;j<7;j++){
        gl.enableVertexAttribArray(j);
        if(j>=3){
          gl.vertexAttribPointer(j,4,gl.FLOAT,false,4*F,(j-3)*16);
          gl.vertexAttribDivisor(j,1);
        }
      }
      const x=view.getFloat32(off+8,true),y=view.getFloat32(off+12,true),z=view.getFloat32(off+16,true);
      const model={key,va,ib,offset:first+nv*14,count,x,y,z,used:0,buf:new Float32Array(16*F)};
      this.library[key]=model;this.models.push(model);
    }
    gl.bindVertexArray(null);
  }
  // Une seule copie des instances visibles. Les boîtes sources et leur ordre
  // restent intacts pour le solveur de contacts et les objets destructibles.
  rebuild(w,casse){
    const B=w.boxes,L=this.list; L.length=0; this.pivots.length=0;this.w=w;this.casse=casse;
    this.lines?.rebuild(w,this);
    if(!this.ready)return B;
    this.active=true;
    this.proxy??=new Float32Array(B.length);
    this.hidden??=new Uint8Array(B.length/16);
    this.hidden.fill(0);
    for(const item of casse.liste){
      if(item.parti)continue;
      // L'ouverture du comptoir remplace le panneau de la façade.
      const kiosk=item.type==='kiosque' && Math.abs(B[item.b[0]+4]-3.4)<.02;
      for(const i of item.b){
        if(kiosk && B[i+6]<.1 && B[i+5]>.9){this.hidden[i>>4]=1;continue;}
        if(item.type==='distrib' && B[i+5]<1.7){this.hidden[i>>4]=1;continue;}
        if(item.type==='velo' && B[i+5]<.5 && Math.max(B[i+4],B[i+6])<.79){
          this.hidden[i>>4]=1;continue;
        }

        if(B[i+4]<=0)continue;
        let key=piece(item.type,B,i);
        if(item.type==='bar'&&key==='canopy'&&this.library.thatch)key='thatch';
        if(!key || !this.library[key])continue;
        this.hidden[i>>4]=1;
        const x=B[i+4],z=B[i+6],swap=crosswise(key,x,z);
        let yaw=B[i+3];
        if(key==='bistro' && item.direction<0)yaw+=Math.PI;
        if(key==='soda' && item.b.length>1 && B[item.b[1]+13]<B[i+13])yaw+=Math.PI;

        if(['bistro','cafe','soda','counter','lounger','steelLegs','pedestal','banc','planter','bin','hydrant','sandstone','sandstoneB','pump'].includes(key))
          this.add('contact',B[i],B[i+1]+.017,B[i+2],yaw,.61+x*1.49,1,.61+z*1.49);
        this.add(key,B[i],B[i+1]+B[i+5]*0.5,B[i+2],yaw,swap?z:x,B[i+5],swap?x:z,
          [B[i+8],B[i+9],B[i+10]],swap);
      }
    }
    populate(this,w);
    let n=0;
    for(let i=0;i<w.nBoxes;i++)if(!this.hidden[i]&&B[i*16+4]>0) {
      for(let j=0;j<16;j++)this.proxy[n++]=B[i*16+j];
    }
    this.n=n/16;
    return this.proxy;
  }
  add(key,x,y,z,th,sx,sy,sz,col=neutral,swap=false){
    const m=this.library[key];
    const rad=Math.hypot(sx*m.x,sy*m.y,sz*m.z);
    this.list.push({m,x,y,z,th,sx,sy,sz,col,swap,rad});
  }
  at(key,s,d,y,sx=1,sy=sx,sz=sx,ang=0,col=neutral){
    const p=this.w.toRender(s,d,this.tmp);
    this.add(key,p.x,y,p.z,p.th+ang,sx,sy,sz,col);
  }
  put(m,x,y,z,th,sx,sy,sz,c=neutral,swap=false,qx=0,qy=0,qz=0,qw=1,fade=1,ci=0){
    const k=m.used; m.used+=F;
    if(m.used>m.buf.length){
      const b=new Float32Array(m.buf.length*2);b.set(m.buf);m.buf=b;
    }
    const b=m.buf;
    b[k]=x;b[k+1]=y;b[k+2]=z;b[k+3]=th;
    b[k+4]=sx;b[k+5]=sy;b[k+6]=sz;b[k+7]=+swap;
    b[k+8]=qx;b[k+9]=qy;b[k+10]=qz;b[k+11]=qw;
    b[k+12]=c[ci];b[k+13]=c[ci+1];b[k+14]=c[ci+2];b[k+15]=fade;
  }
  fragments(c,view){
    const a=c.M;
    for(let i=0;i<a.n;i++){
      const key=a.skin[i];if(!key)continue;
      const m=key==='canopy'&&this.library.thatch&&a.h[3*i]>2?this.library.thatch:this.library[key];if(!m)continue;
      const p=this.w.toRender(a.s[i],a.d[i],this.tmp);
      if(!visible(view,p.x,a.y[i],p.z,7))continue;
      const f=a.rest[i]?Math.min(1,a.life[i]/.6):1;
      if(f<.004)continue;
      const l=i*3,q=i*4,x=a.h[l]*2*f,h=a.h[l+1]*2*f,z=a.h[l+2]*2*f;
      const swap=crosswise(key,x,z);
      this.put(m,p.x,a.y[i],p.z,p.th,swap?z:x,h,swap?x:z,a.col,swap,
        a.q[q+1],a.q[q+2],a.q[q+3],a.q[q],1,q);
    }
  }
  draw(setCommon,view,c,time){
    if(!this.ready||!this.w)return;
    const sh=this.shader;
    for(const a of this.list){
      if(a.m===this.library.contact && Math.abs(a.x-view.pos[0])+Math.abs(a.z-view.pos[2])>67)continue;
      if(!visible(view,a.x,a.y,a.z,a.rad))continue;
      // Les herbes sortent progressivement du sable. Le seuil tient
      // compte de la portée réelle de la caméra pendant un tonneau.
      let factor=1;
      if(a.reach){
        const distance2=(a.x-view.pos[0])**2+(a.z-view.pos[2])**2;
        if(distance2>=a.reach*a.reach)continue;
        const t=Math.min(1,(1-distance2/(a.reach*a.reach))*1.94);
        factor=Math.max(.002,t*t*(3-2*t));
      }
      // Lire les trous du même pas que le shader des vitrines, y compris
      // lorsqu'une ouverture ne provoque pas de reconstruction du quartier.
      if(a.shopWidth && c.trousL.length){
        let damaged=false;
        const T=c.trous;
        for(let j=0;j<32;j+=4){
          if(T[j+1]>0&&Math.abs(a.shopS-T[j])<a.shopWidth+T[j+1]){damaged=true;break;}
        }
        if(damaged)continue;
      }
      const range2=(a.x-view.pos[0])**2+(a.z-view.pos[2])**2;
      const model=a.m.sky&&range2>a.m.switchAt*a.m.switchAt?a.m.sky:
        a.m.far&&range2>(this.touch?524:1540)?a.m.far:a.m;
      this.put(model,a.x,a.y,a.z,a.th,a.sx*factor,a.sy*factor,a.sz*factor,a.col,a.swap);
    }
    this.fragments(c,view);motion(this,view,time);
    setCommon(sh);
    this.flush(sh);
  }
  flush(sh){
    const gl=this.gl;
    for(const m of this.models){
      if(!m.used)continue;
      gl.bindVertexArray(m.va);
      gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);
      gl.bufferData(gl.ARRAY_BUFFER,m.buf,gl.DYNAMIC_DRAW,0,m.used);
      sh.set('uExtent',m.x,m.y,m.z);
      if(m===this.library.contact){
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.depthMask(false);
      }
      gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,m.offset,m.used/F);
      if(m===this.library.contact){gl.depthMask(true);gl.disable(gl.BLEND);}
      m.used=0;
    }
  }
}
