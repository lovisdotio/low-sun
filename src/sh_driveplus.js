// DrivePlus. Only the chosen world's code reaches GLSL. Measurements use
// the (s,d) road frame, so moving the renderer's origin cannot move a mark.
import { MONDE } from './monde.js';

const paint = {
  cote: 'vec3(0.59,0.54,0.425)', canyon:'vec3(0.56,0.44,0.31)',
  port: 'vec3(0.60,0.37,0.055)', neon: 'vec3(0.51,0.55,0.58)',
  polder:'vec3(0.59,0.58,0.51)'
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
const surface = {
  neon:`
  if (uSunDisk > 0.5 && dist < 62.0) {
    float signSide=step(0.0,Rl);
    float den=max(0.08,abs(Rl));
    float span=(12.4-mix(-d,d,signSide))/den;
    float height=R.y*span;
    float src=s+span*(R.z*c+R.x*sn);
    float ripple=(grain-0.5)*(0.28+0.50*rFlat);
    float slot=abs(fract((src+0.37*ripple)/18.0)-0.5);
    float streak=1.0-smoothstep(0.045,0.195,slot);
    float band=1.0-smoothstep(0.0,4.0,abs(height-3.8+ripple));
    float k=(0.05+0.52*rFlat+0.08*track)*gloss*ao*band*streak;
    vec3 strip=mix(vec3(0.065,0.65,1.22),vec3(1.08,0.038,0.35),signSide);
    col+=strip*k*(1.0-smoothstep(31.0,62.0,dist));
  }`,
  port:`
  if (uSunDisk>0.5 && dist<42.0 && rFlat>0.01) {
    // Thin-film colours in patches of diesel at the container gate.
    float edge=smoothstep(0.02,0.15,rFlat)*(1.0-smoothstep(0.22,0.35,rFlat));
    vec3 fringe=0.5+0.5*cos(vec3(2.2,0.7,4.5)+13.0*rFlat+3.7*patches+1.8*ndv);
    col+=fringe*edge*ao*0.075*(1.0-smoothstep(22.0,42.0,dist));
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
  polder:`
  if (uSunDisk>0.5 && lane>6.35 && abs(cj)>7.0 && rFar<0.9) {
    float clay=smoothstep(6.4,7.45,lane)*smoothstep(0.27,0.69,patches+grain*0.22);
    col=mix(col,col*vec3(1.24,0.85,0.62),clay*0.69*(1.0-paint));
  }`
};
export const roadLight=surface[MONDE.id] || '';

// Cross streets continue the transverse traffic lanes at the quay and over the
// Dutch dike. Only shade these strips rather than the full field/terminal there.
const polder=MONDE.id==='polder';
export const transverse=['polder','port'].includes(MONDE.id)?`
  float plusJ = jctD(s);
  if(plusJ<5.52 && a<${polder?'94.0':'39.8'} && Ng.y>0.59) {
    float width=max(fwidth(s),0.007), depth=max(fwidth(d),0.008);
    float wear=0.65+0.35*vnoise(p*vec2(1.4,3.6));
    float tire=1.0-smoothstep(0.03,0.36,abs(abs(plusJ-1.95)-0.79));
    vec3 asphalt=${polder?'vec3(0.113,0.113,0.106)':'vec3(0.157,0.148,0.134)'};
    asphalt*=wear*(1.0-0.23*tire);
    float edge=1.0-smoothstep(0.043,0.074+width,abs(plusJ-4.84));
    float dash=(1.0-smoothstep(0.040,0.070+width,plusJ))*
               (1.0-smoothstep(1.2-depth,1.2+depth,abs(mod(a,6.4)-3.2)));
    float apron=(1.0-smoothstep(0.10,0.17+depth,abs(a-13.0)))*step(0.0,(mod(s+JCT*0.5,JCT)-JCT*0.5)*d);
    float ink=max(max(apron,edge),dash);
    ${polder?`
    // Brick red cycle crossing and pairs of square edge markings.
    float crossing=1.0-smoothstep(1.21,1.27+depth,abs(a-10.3));
    asphalt=mix(asphalt,vec3(0.34,0.14,0.10)*wear,crossing*step(d,0.0));
    float block=(1.0-smoothstep(0.15,0.17+depth,abs(abs(a-10.3)-1.10)))*
      (1.0-smoothstep(0.15,0.17+width,abs(fract(s)-0.5)));
    ink=max(ink,block*step(d,0.0));`:`
    float curb=smoothstep(4.70,4.82,plusJ);
    float hatch=smoothstep(0.02,0.06+depth,fract((d+plusJ)*0.71))*
      (1.0-smoothstep(0.48,0.52+depth,fract((d+plusJ)*0.71)));
    asphalt=mix(asphalt,vec3(0.026),curb);
    ink=mix(ink,hatch,curb);`}
    gloss=0.31+0.41*tire;
    return mix(asphalt,${paint[MONDE.id]},ink*wear*(1.0-far));
  }
`:'';
