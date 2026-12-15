// La baie est calée sur la travée que Casse enlève au choc. Trois couches
// derrière le verre se découvrent à des vitesses différentes en passant.
import { MONDE } from './monde.js';
const city=MONDE.id==='neon'||MONDE.id==='cote';
export const SHOP=city?`
vec3 boutique(vec2 c,float hw,vec3 ray,vec2 px,float k,vec3 reflection){
  const bool night=${MONDE.nuit?'true':'false'};
  vec2 d=ray.xy/max(ray.z,.044);
  float reach=(hw-sign(d.x)*c.x)/max(abs(d.x),.001);
  float top=(1.29-sign(d.y)*(c.y-1.42))/max(abs(d.y),.001);
  float z=min(3.65,min(reach,top));
  vec2 p=c+d*z;
  vec3 ink=vec3(.034,.030,.030);
  vec3 tint=k<.36?vec3(.99,.50,.21):(k<.74?vec3(1.,.79,.51):vec3(.53,.74,.84));
  vec3 wall=tint*.23;
  float x=reach<3.65?z:p.x+hw;
  float fall=clamp(1.-z*.19,.29,1.);
  float aa=max(px.x,px.y),sharp=1.-smoothstep(.05,.23,aa);
  if(z==top){
    wall*=.43+.32*step(0.,d.y);
    wall+=tint*step(.93,fract(z*.79))*step(0.,d.y)*.85;
  }else{
    // Étagères et alternance de verres, bouteilles et rayonnages.
    vec2 shelf=vec2(x*6.8,(p.y-.16)*2.68);
    vec2 f=fract(shelf);
    float seed=hash21(floor(shelf)+k*171.);
    float slat=lineM(f.y-.086,.054,min(.17,.042+px.y*1.9));
    float w=step(.11,f.y)*step(f.y,.43+.51*seed)*step(abs(f.x-.48),.30+.10*seed);
    vec3 label=mix(vec3(.085,.132,.112),vec3(.85,.51,.18),step(.69,seed));
    vec3 store=mix(wall*(.71+.18*sin(14.*x)),label*.58,w);
    store=mix(store,ink,slat);
    store*=.52+.48*smoothstep(.03,.92,f.y);
    store+=tint*lineM(f.y-.89,.035,.060)*step(1.1,p.y)*.59;
    store*=.49+.51*step(.04,fract(x/.72));
    wall=mix(wall,store,sharp);
  }
  vec3 light=wall*fall;
  // Comptoir en bois et vitrines basses, légèrement en retrait.
  vec2 cab=c+d*.54;
  if(z>.54 && cab.y<1.08){
    vec2 g=fract(cab*vec2(1.48,2.78));
    vec3 wood=mix(vec3(.105,.05,.021),vec3(.24,.12,.052),step(.21,k));
    light=wood*(.38+.38*step(.05,g.x)*step(.06,g.y));
    light+=tint*lineM(cab.y-1.024,.028,px.y)*.46;
    light+=tint*lineM(cab.y-.87,.012,px.y)*.14;
    if(k>.45&&cab.y>.47&&cab.y<.94)light+=tint*(.08+.067*g.x)*step(.08,g.x);
    float frame=max(lineM(g.x-.06,.022,px.x*1.6),lineM(cab.y-.62,.016,px.y));
    light=mix(light,ink,frame*.81);
    light*=.38+.54*smoothstep(.32,.96,cab.y);
  }
  // Suspensions, tige, réflecteur conique et ampoule.
  vec2 lamp=c+d*.32;
  float offset=mod(lamp.x+hw*.5,hw)-.5*hw;
  float y=lamp.y-2.08-.34*(k-.5);
  float D=length(vec2(offset,y));
  if(z>.32){
    float cable=lineM(offset,.009,px.x)*smoothstep(.12,.18,y);
    float cone=(1.-smoothstep(.134,.165+aa,abs(offset)+.60*max(y,0.)))*
      smoothstep(-.013,.02,y)*(1.-smoothstep(.13,.17,y));
    light=mix(light,ink,max(cable,cone));
    light+=tint*(1.6*(1.-smoothstep(.035,.09+aa,D))+.37*exp(-D*5.6));
    light+=tint*(1.-smoothstep(.12,.17+aa,abs(offset)))*lineM(y,.014,px.y)*1.55;
  }
  if(night){
    // La devanture éclaire le bord du comptoir, le fond reste en retrait.
    float fixture=1.-smoothstep(.16,.72,abs(offset));
    float bar=lineM(cab.y-1.02,.02,px.y);
    light*=vec3(1.04,.75,.55)*(.69+.31*fixture+.14*step(.52,k));
    // Les vitrines ne répètent pas toutes le même fond. Présentoirs
    // et caisses installés à différentes profondeurs dans la travée.
    vec2 counter=c+d*.84;
    if(z>.84 && counter.y>1.08 && counter.y<1.56){
      float display=abs(counter.x+hw*(.67-k));
      float housing=rectM(vec2(display,counter.y),vec2(-1.,1.08),vec2(.296,1.493),px);
      float window=rectM(vec2(display,counter.y),vec2(-1.,1.156),vec2(.257,1.44),px);
      vec3 monitor=mix(vec3(.07,.46,.55),tint,step(.57,k));
      light=mix(light,ink,housing);
      light+=monitor*window*(.33+.48*lineM(counter.y-1.31,.032,px.y));
      float bg=abs(mod(counter.x+k,.37)-.185);
      light=mix(light,vec3(.033,.024,.019),lineM(bg,.028,px.x)*step(counter.y,1.242)*(1.-housing));
    }
    light+=vec3(.77,.345,.08)*bar*fixture*.52;
    light+=vec3(.42,.162,.057)*exp(-D*3.4);
  }else light*=1.25;
  float grazing=pow(1.-sat(ray.z),4.);
  vec3 spec=min(reflection,vec3(.78));
  light=mix(light,spec,night?.11+.19*grazing:.34+.35*grazing);
  return light;
}
`:'';
export const WINDOWS=city?`
  if(style<=1 && frontal && vNL.z>.5 && vSD.y< -10. && y<2.64 && dist<154.){
    // Mêmes travées, y compris sur l'arête visible d'une vitre cassée.
    float bw=faceW/max(1.,floor(faceW/(style==0?3.5:4.2)+.5));
    float bx=mod(u,bw)-bw*.5;
    float k=hash21(vec2(floor(u/bw)+7.,seed*83.));
    float frameD=abs(bx)-bw*.5+.155;
    float bay=(1.-smoothstep(-fw.x,fw.x,frameD))*smoothstep(.29-fw.y,.29+fw.y,y)*(1.-smoothstep(2.54-fw.y,2.54+fw.y,y));
    float post=max(lineM(bx,.031,fw.x),lineM(y-2.13,.027,fw.y));
    post=max(post,lineM(frameD+.032,.033,fw.x));
    float grade=(1.-smoothstep(95.,154.,dist));
    if(bay>.001){
      vec3 interior=boutique(vec2(bx,y),.5*bw,dFac,fw,k,gcol);
      gcol=mix(gcol,interior,grade);
      glass=mix(glass,bay*(1.-post),grade);
      vec3 trim=vec3(.158,.087,.035)*(.6+.93*lineM(bx+.022,.007,fw.x));
      alb=mix(alb,trim,grade*sat(bay*post));
    }
  }
`:'';
