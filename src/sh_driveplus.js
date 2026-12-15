// DrivePlus. Only the chosen world's code reaches GLSL. Measurements use
// the (s,d) road frame, so moving the renderer's origin cannot move a mark.
import { MONDE } from './monde.js';
const wetRoad=MONDE.id==='port'||MONDE.id==='neon';

const paint = {
  cote: 'vec3(0.59,0.54,0.425)', canyon:'vec3(0.56,0.44,0.31)',
  port: 'vec3(0.60,0.37,0.055)', neon: 'vec3(0.51,0.55,0.58)',
};
// Signed distance to a worn lane arrow. Three silhouettes share one analytically
// filtered edge. The tip points into the intersection for both traffic directions.
export const approach = `
  if (uSunDisk > 0.5 && enJ > 0.5 && abs(cj) < 64.0 && cj*d<0.0 && R_NIVM != 2) {
    float q = abs(cj);
    float t = min(abs(q-19.0),abs(q-51.0));
    if (t < 2.85) {
      float px = abs(mod(lane,3.65)-1.825);
      float py = (q<35.0?19.0:51.0)-q;
      float shaft = max(px-0.122,abs(py+0.82)-1.57);
      float head = max(0.42-py,px+py*0.393-0.936);
      float foot = max(abs(py+1.80)-0.07,px-0.12);
      float shape = min(head,max(shaft,-foot));
      float aa = max(fwd,0.42*fws)+0.008;
      float mark = (1.0-smoothstep(-aa,aa,shape)) * (1.0-rFar);
      float ink = sat((0.72+0.32*grain2)*wear*(1.0-0.48*track));
      alb = mix(alb,${paint[MONDE.id]||paint.cote},mark*ink);
      gloss = mix(gloss,0.71,mark*ink);
    }
  }
`;

// The stripe is projected onto the road from the reflected view vector. It
// moves with the camera, and the road grain breaks the trim into small streaks.
// L'eau assombrit la composante diffuse et lisse les creux. Le masque
// existe déjà pour le reflet local, y compris lorsque celui-ci est désactivé.
export const reflectedShops=`
  float facing=step(0.,Rl);
  float span=(mix(14.2,12.8,facing)-mix(-d,d,facing))/max(.095,abs(Rl));
  float shopS=s+Rr.z*span, hh=R.y*span;
  float signId=floor(shopS/7.);
  float facade=1.-smoothstep(7.0,13.7,hh);
  float led=abs(fract(shopS/7.)-.5);
  float panes=1.-smoothstep(.25,.475,led);
  float awning=smoothstep(1.1,3.55,hh)*(1.-smoothstep(4.9,6.2,hh));
  vec3 glass=mix(vec3(.45,.24,.14),couleurNeon(signId*5.+2.),.78);
  vec3 signLight=mix(glass,vec3(.39,.017,.19),facing);
  float fil=clamp(.78+.93*binder.r+.53*stone.a,.2,1.12);
  float stripes=panes*(.135+.77*awning)*fil;
  float side=smoothstep(.045,.39,abs(Rl));
  vec3 env=mix(vec3(.069,.041,.091),vec3(.013,.031,.072),smoothstep(.0,.395,R.y));
  env+=side*facade*(signLight*stripes+vec3(.018,.077,.133)*facing);
  env*=1.-.60*max(shP,shC);
  col=mix(col,env,min(Fr*ao*(1.+.87*filmWet),.57));

`;

// Deux images de lampes par fragment sur les deux chaussées humides.
// Le côté gauche est interrompu par les rues. La rangée de droite continue.
export const streetLights=wetRoad?`  // Au niveau de la route, les six sources diffuses provenant du modèle
  // général deviennent les deux lampadaires voisins et une faible ambiance.
  vec2 offset=vec2(6.,26.), x=vec2(-6.50,6.60)-d, h=vec2(7.60);
  ${MONDE.id==='neon'?`
  vec2 nearZ=20.-mod(s-offset+20.,40.);
  vec2 horizontal=x*x+h*h;
  vec2 r2=horizontal+nearZ*nearZ;
  vec2 lights=34.*h*inversesqrt(r2)/(2.+r2);
  lights.x*=step(12.,abs(mod(s+nearZ.x+60.,120.)-60.));
  lights*=1.-smoothstep(vec2(15.),vec2(20.),abs(nearZ));
  col+=alb*(vec3(1.,.64,.34)*(.026+lights.x+lights.y)+vec3(.12,.008,.061)*smoothstep(3.,7.6,d));
  `:`
  col+=alb*eclairage(s,d,0.,N,vSDT.z);
  vec2 horizontal=x*x+h*h;
  float fil=clamp(.89+.52*binder.r+.49*stone.a,.22,1.14);`}
  {
    // L'intersection du rayon avec la hauteur des ampoules donne la
    // source de chaque côté. Une extinction continue aux limites des
    // cellules évite une bascule brusque entre lampadaires.
    vec2 station=h*clamp(Rr.z/max(.058,Rr.y),-13.,13.);
    vec2 error=20.-mod(s+station-offset+20.,40.);
    vec2 z=station+error;
    vec2 fade=1.-smoothstep(vec2(12.),vec2(20.),abs(error));
    ${MONDE.id==='neon'?'fade.x*=step(12.,abs(mod(s+z.x+60.,120.)-60.));':'fade.x*=step(12.,jctD(s+z.x));'}
    // Écart angulaire entre le reflet et chaque source. L'eau étire le
    // lobe dans le sens du regard, les granulats modulent le cœur.
    vec2 ax=x*Rr.z-z*Rr.x, ay=h*Rr.z-z*Rr.y, az=x*Rr.y-h*Rr.x;
    vec2 delta=(ax*ax+(.28+.40*grip)*ay*ay+az*az)/(horizontal+z*z);
    vec2 lampPool=1./(1.+delta*(213.+361.*filmWet));
    vec2 halo=1./(1.+delta*29.);
    float distant=1.-smoothstep(22.,39.,dist);
    vec2 gleam=fade*(lampPool*lampPool*(.30+.46*filmWet)*gloss+halo*halo*.060*rFlat)*distant;
    col+=vec3(1.,.526,.234)*(gleam.x+gleam.y)*ao*fil;

    // Faisceau des phares solidaires du coupé.
    vec2 hr=vec2(s-uHero.x,d-uHero.y),axis=vec2(cos(uHero.z),sin(uHero.z));
    float fwdH=dot(hr,axis),latH=abs(dot(hr,vec2(-axis.y,axis.x)));
    float cone=smoothstep(2.,4.,fwdH)*(1.-smoothstep(.30*fwdH+.8,.30*fwdH+2.2,latH))/(1.+fwdH*fwdH*.004);
    col+=alb*vec3(1.,.94,.82)*cone*.55;
  }
`:'';
const surface = {
  neon:`
  if(uSunDisk>.5 && dist<60.){
    float travel=7.71/max(.049,Rr.y);
    vec2 at=vec2(s,d)+travel*Rr.zx;
    vec3 installation=ceilingBounce(at,clamp(travel*.046,.42,2.2));
    col+=installation*fil*ao*(.09+.28*filmWet)*gloss*(1.-smoothstep(78.,141.,travel));
  }
  // Liserés sur l'eau à l'aplomb de la galerie, hors du champ du reflet local.
  float band=1.-smoothstep(.0,3.7,abs(hh-3.8));
  vec3 neon=mix(vec3(.046,.61,1.04),vec3(.70,.019,.24),facing);
  col+=neon*band*side*panes*(.009+.15*rFlat+.145*filmWet)*gloss*ao*fil*(1.-smoothstep(28.,56.,dist));
`,
  port:`
  if (uSunDisk>0.5 && uQ>.5 && dist<42.0) {
    // Thin-film colours in patches of diesel at the container gate.
    float edge=smoothstep(0.02,0.15,rFlat)*(1.0-smoothstep(0.22,0.35,rFlat));
    vec3 fringe=0.5+0.5*cos(vec3(2.2,0.7,4.5)+13.0*rFlat+3.7*patches+1.8*ndv);
    col+=fringe*edge*ao*0.062*(1.0-smoothstep(22.0,42.0,dist));
    vec4 crust=texture(uGrain,vec2(d*.119,s*.307))-.5;
    float salt=smoothstep(.047,.29,.47*crust.a+.75*crust.r+binder.r*.43);
    float flecks=smoothstep(.09,.26,crust.a+stone.a*.59);
    float worn=clamp(.92+.31*crust.r+.23*stone.r-.15*track+salt*.23+flecks*.13,.61,1.34);
    col*=mix(vec3(1.),vec3(1.052,1.,.998)*worn,stoneK);
    col+=vec3(.031,.024,.018)*ao*(.16+salt+.39*flecks)*gloss*stoneK;
    // Une zone polie entre les ornières accroche le ciel au ras de l'eau.
    float rimWet=filmWet*(1.-ndv)*stoneK;
    col+=vec3(.041,.038,.039)*rimWet*rimWet*(1.+crust.r+stone.g)*ao;
  }`,
  canyon:`
  if(uSunDisk>0.5 && rPous>0.04) {
    // Windborne, pale mineral deposits on the red dust between the ruts.
    float strata=smoothstep(0.52,0.77,patches*0.7+grain*0.3);
    col*=1.0+(vec3(0.38,0.30,0.23)*strata-0.085)*rPous*(1.0-0.62*track);
  }`,
  cote:`
  if (uSunDisk>0.5 && dist<46.0) {
    // Grazing highlights from the glass beads in worn road paint.
    float bead=smoothstep(0.56,0.94,grain2);
    col+=vis*SUN_E*paint*wear*(0.06+bead*0.38)*(1.0-ndv)*(1.0-rFar);
  }`,
};
export const roadLight=surface[MONDE.id] || '';
// Couronnes de gouttes dans les creux du bitume, dans le repère de la route.
// Elles sont filtrées avant de devenir plus fines qu'un pixel.
export const roadNormal=MONDE.id==='neon'?`
  if(uQ>.5 && uSunDisk>.5 && dist<24. && rFlat>.025){
    vec2 q=vec2(d,s)*1.66;
    vec3 seed=hash32(floor(q)+.73);
    vec2 diff=fract(q)-(.36+.28*seed.xy);
    float t=fract(seed.z+uTime*(.82+seed.x));
    float radius=length(diff);
    float wave=radius-.33*t;
    float pulse=sin(wave*119.)*(1.-smoothstep(.016,.09,abs(wave)));
    float fade=smoothstep(.01,.11,t)*(1.-smoothstep(.44,.91,t));
    float amp=fade*rFlat*(1.-smoothstep(.008,.044,max(fws,fwd)));
    float sn0=sin(vSDT.z),cs0=cos(vSDT.z);
    slope+=mat2(cs0,-sn0,sn0,cs0)*diff*(.067*amp*pulse/max(.028,radius));
  }`:'';

// Réflexion des trois véhicules les plus proches. Les masques de casse
// des feux arrière sont les mêmes que pour le dessin de la carrosserie.
export const roadSpill=MONDE.id==='neon'||MONDE.id==='port'?`
  if(uQ>.5 && uSunDisk>.5 && dist<34. && gloss>.12){
    vec3 reflected=vec3(0.);
    for(int i=0;i<3;i++){
      vec4 lamp=uRoadSpill[i];
      vec4 car=uCars[i+1];
      vec2 q=vec2(d-car.y,s-car.x);
      if(dot(q,q)>99. || lamp.z+lamp.w<=0.)continue;
      float ahead=dot(q,lamp.xy);
      float z=abs(ahead)-car.z;
      if(z<-.16)continue;
      float dx=dot(q,vec2(lamp.y,-lamp.x));
      float shift=abs(dx)-car.w*.62+grain*.08-.04+binder.r*.18;
      float intensity=(dx<0.?lamp.z:lamp.w);
      vec3 optics=ahead>0.?vec3(.31,.255,.174):vec3(.91,.037,.009)*intensity;
      float spec=exp(-abs(shift)*5.-max(0.,z)*.65);
      reflected+=optics*spec*smoothstep(-.16,.12,z);
    }
    float chips=clamp(.78+1.3*binder.r+stone.a,.11,1.55);
    col+=reflected*(.10+.58*rFlat+.33*gloss*gloss)*ao*chips*(1.-ndv)*(1.-smoothstep(21.,34.,dist));
  }`:'';


export const transverse=MONDE.id==='port'?`
  float plusJ = jctD(s);
  if(plusJ<5.52 && a<39.8 && Ng.y>0.59) {
    float width=max(fwidth(s),0.007), depth=max(fwidth(d),0.008);
    float wear=0.65+0.35*vnoise(p*vec2(1.4,3.6));
    float tire=1.0-smoothstep(0.03,0.36,abs(abs(plusJ-1.95)-0.79));
    vec3 asphalt=vec3(0.157,0.148,0.134);
    asphalt*=wear*(1.0-0.23*tire);
    float edge=1.0-smoothstep(0.043,0.074+width,abs(plusJ-4.84));
    float dash=(1.0-smoothstep(0.040,0.070+width,plusJ))*
               (1.0-smoothstep(1.2-depth,1.2+depth,abs(mod(a,6.4)-3.2)));
    float apron=(1.0-smoothstep(0.10,0.17+depth,abs(a-13.0)))*step(0.0,(mod(s+JCT*0.5,JCT)-JCT*0.5)*d);
    float ink=max(max(apron,edge),dash);
    float curb=smoothstep(4.70,4.82,plusJ);
    float hatch=smoothstep(0.02,0.06+depth,fract((d+plusJ)*0.71))*
      (1.0-smoothstep(0.48,0.52+depth,fract((d+plusJ)*0.71)));
    asphalt=mix(asphalt,vec3(0.026),curb);
    ink=mix(ink,hatch,curb);
    gloss=0.31+0.41*tire;
    return mix(asphalt,${paint[MONDE.id]},ink*wear*(1.0-far));
  }
`:'';
