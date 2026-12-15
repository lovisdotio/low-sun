import {STONE} from './sh_stone.js';
// >>> MONDES
// Les trois nouveaux mondes, côté GLSL. Chaque fonction adapte*() prend le source d'origine d'un shader et le rend tel quel pour la
// côte ; pour un autre monde, elle remplace des morceaux précis (ciel, brume, lumière, matières, styles de boîtes, arbres).
// Les fonctions d'origine remplacées sont renommées *_cote et ne servent plus ; les nouvelles sont déclarées en tête (prototypes).
import { MONDE, ORIGINAL } from './monde.js';
// (pas d'import de sh_common.js : il importe ce fichier ; l'en-tête est recopié ici)
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

import { transverse } from './sh_driveplus.js';
const ID = MONDE.id;
// >>> ENV-A mondes enrichis par ENV-A (port, canyon, neon)
const ENV_A = ['port', 'canyon', 'neon'].includes(ID);
// <<< ENV-A
const f1 = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
function rep(src, a, b, nom) {
  if (!src.includes(a)) { console.warn('MONDES : motif introuvable dans ' + nom + ' : ' + a.slice(0, 60)); return src; }
  return src.split(a).join(b);
}

// ---------------------------------------------------------------------------------------------------------------------
// Morceaux partagés par les trois mondes
// ---------------------------------------------------------------------------------------------------------------------
const PROTOS = `
vec3 skyBase(vec3 d);
vec3 hazeColor(vec3 v);
vec3 applyHaze(vec3 col, vec3 toFrag, float dist);
vec3 ambient(vec3 n);
float jctD(float s);
vec3 eclairage(float s, float d, float y, vec3 N, float th);
`;
const OUTILS = `
const float JCT = ${f1(MONDE.JCT)};
const float OCEAN_Y = ${f1(MONDE.oceanY)};
float jctD(float s){ float j = floor(s / JCT + 0.5); return j < 1.0 ? 1e9 : abs(s - j * JCT); }
vec3 couleurNeon(float i){
  i = mod(floor(i), 6.0);
  return i < 0.5 ? vec3(1.0, 0.16, 0.50) : i < 1.5 ? vec3(0.10, 0.85, 1.0) : i < 2.5 ? vec3(1.0, 0.55, 0.10) : i < 3.5 ? vec3(0.62, 0.30, 1.0) : i < 4.5 ? vec3(0.25, 1.0, 0.55) : vec3(1.0, 0.20, 0.18);
}
float hashN(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float snoise1(float x){ float i = floor(x), f = x - i, u = f * f * (3.0 - 2.0 * f); return mix(hashN(i), hashN(i + 1.0), u) * 2.0 - 1.0; }
// la normale en repère route : x vers la droite (d croissant), y en haut, z vers l'avant (s croissant)
vec3 versRoute(vec3 N, float th){ float c = cos(th), sn = sin(th); return vec3(N.x * c - N.z * sn, N.y, N.x * sn + N.z * c); }
// crêtes lointaines dessinées dans le ciel : relief en fonction de l'azimut (continu tout autour)
float crete(vec2 dz, float sc, float off, float sharp){
  vec2 q = dz * sc + vec2(off, off * 0.37);
  float h = 0.0, w = 0.5;
  for (int i = 0; i < 5; i++) {
    float n = vnoise(q);
    n = 1.0 - abs(n * 2.0 - 1.0);
    h += w * pow(n, sharp);
    q = q * 2.07 + vec2(13.1, 7.7); w *= 0.48;
  }
  return h;
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// NEON BAY : nuit claire, lune haute, halo orangé et magenta de la ville sur l'horizon, silhouette d'une ville lointaine
// éclairée tout autour, lampadaires au sodium, vitrines et néons.
// ---------------------------------------------------------------------------------------------------------------------
const NEON_CIEL = `
vec3 villeLoin(vec3 d, out float m){
  if(d.y>.083){m=0.;return vec3(0.);}
  vec2 dz = normalize(d.xz + vec2(1e-5));
  float a = atan(dz.x, dz.y);
  float x = a * 70.0, id = floor(x), f = fract(x);
  float g = hash11(floor(x / 3.0) * 1.7 + 5.0);
  float h = 0.004 + 0.030 * pow(hash11(id * 1.37 + 3.0), 3.0) + 0.050 * pow(g, 6.0);
  float x2 = a * 160.0, id2 = floor(x2);
  float h2 = 0.002 + 0.012 * pow(hash11(id2 * 3.1 + 1.0), 2.0);
  m = 0.0;
  vec3 c = vec3(0.0);
  float y = d.y + 0.004;
  if (y < h2) { m = 1.0; c = vec3(0.006, 0.006, 0.010); float w = step(0.55, hash21(vec2(floor(x2 * 9.0), floor(y * 520.0)))); c += vec3(1.0, 0.62, 0.30) * w * 0.10; }
  if (y < h) {
    m = 1.0;
    vec2 wc = vec2(floor(x * 7.0), floor(y * 360.0));
    float lit = step(0.62, hash21(wc + id * 3.0));
    float fen = step(0.25, fract(x * 7.0)) * step(0.3, fract(y * 360.0));
    vec3 wcol = mix(vec3(1.0, 0.68, 0.36), vec3(0.55, 0.75, 1.0), step(0.7, hash21(wc + 9.0)));
    c = vec3(0.004, 0.005, 0.009) + wcol * lit * fen * 0.16 * (1.0 - smoothstep(0.0, 0.02, f * (1.0 - f)) * 0.0);
    // feu d'obstacle au sommet des plus hautes
    if (g > 0.86 && abs(f - 0.5) < 0.08 && abs(y - h) < 0.0018) c += vec3(3.0, 0.1, 0.05) * step(0.5, fract(uTime * 0.7 + id * 0.13));
    // >>> ENV-A écrans géants sur les tours les plus hautes : couleur qui change, bandes qui défilent ; couronnes lumineuses
    if (g > 0.72 && y > h * 0.55 && y < h * 0.80 && f > 0.15 && f < 0.85) {
      float k = floor(uTime * 0.25 + id * 0.37);
      vec3 sc = couleurNeon(hash11(k + id) * 6.0) * (0.7 + 0.3 * sin(y * 900.0 - uTime * 6.0));
      c = sc * 0.9;
    }
    if (g > 0.6 && abs(y - h) < 0.0012) c += couleurNeon(id) * 0.8;
    // <<< ENV-A
  }
  // >>> ENV-A pont suspendu illuminé sur la baie : tablier en guirlande de lumières, pylônes, câbles porteurs ; ses voitures qui passent
  {
    float a0 = a - 1.55;
    if (abs(a0) < 0.55) {
      float yd = 0.0065 + 0.0006 * cos(a0 * 3.0);
      float py = mod(a0 + 0.275, 0.275) - 0.1375;
      float cab = yd + 0.024 * pow(abs(py) / 0.1375, 2.0);
      if (abs(y - yd) < 0.0006) { m = 1.0; c = vec3(0.01, 0.01, 0.014) + vec3(1.0, 0.70, 0.40) * step(0.5, fract(a0 * 900.0)) * 0.55; }
      float flux = fract(a0 * 140.0 + uTime * 0.25), flux2 = fract(a0 * 110.0 - uTime * 0.3);
      if (abs(y - yd - 0.0009) < 0.0003) { m = 1.0; c = vec3(2.0, 1.8, 1.4) * step(0.85, flux) + vec3(1.6, 0.08, 0.05) * step(0.88, flux2); }
      if (abs(py) < 0.0011 && y < yd + 0.026 && y > -0.004) { m = 1.0; c = vec3(0.012, 0.012, 0.018); if (y > yd + 0.024) c += vec3(3.0, 0.1, 0.05) * step(0.5, fract(uTime * 0.6)); }
      if (abs(y - cab) < 0.00035 && y > yd) { m = 1.0; c = vec3(0.25, 0.55, 1.0) * 0.7; }
    }
  }
  // <<< ENV-A
  return c;
}
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.0);
  vec3 c = mix(vec3(0.060, 0.032, 0.062), vec3(0.0035, 0.0055, 0.016), 1.0 - exp(-y * 6.0));
  c += vec3(0.085, 0.040, 0.020) * exp(-y * 26.0);
  float mu = max(dot(d, uSunDir), 0.0);
  c += vec3(0.020, 0.026, 0.045) * pow(mu, 10.0) + vec3(0.12, 0.14, 0.18) * pow(mu, 160.0);
  float m; vec3 v = villeLoin(d, m);
  return mix(c, v, m);
}
vec3 hazeColor(vec3 v){
  float m; vec3 c = villeLoin(v, m);
  vec3 h = vec3(.021,.032,.047) + vec3(0.060, 0.030, 0.012) * exp(-max(v.y, 0.0) * 20.0);
  return v.y > -0.02 ? mix(h, c, m) : h;
}
vec3 applyHaze(vec3 col, vec3 toFrag, float dist){
  float f = min(1.0 - exp(-dist * 0.0013), 0.94);
  vec3 h = vec3(.021,.032,.047) + vec3(0.060, 0.030, 0.012) * exp(-max(toFrag.y, 0.0) * 20.0);
  return mix(col, h, f);
}
vec3 ambient(vec3 n){
  return mix(vec3(.051,.035,.03), vec3(.047,.061,.086), n.y * 0.5 + 0.5);
}
// Lumière artificielle : lampadaires au sodium des deux côtés, vitrines et néons sur le trottoir de gauche, bandes sous la voie express.
vec3 lampe(vec3 P, vec3 L, vec3 N, float k){ vec3 v = L - P; float r2 = dot(v, v); return vec3(max(dot(N, v * inversesqrt(r2)), 0.0) * k / (r2 + 2.0)); }
vec3 eclairage(float s, float d, float y, vec3 N, float th){
  vec3 Nr = versRoute(N, th), P = vec3(d, y, s), e = vec3(0.0);
  float s0 = floor((s - 6.0) / 40.0 + 0.5) * 40.0 + 6.0, s1 = floor((s - 26.0) / 40.0 + 0.5) * 40.0 + 26.0;
  for (int i = -1; i <= 1; i++) {
    float a = s0 + 40.0 * float(i), b = s1 + 40.0 * float(i);
    if (abs(mod(a + 60.0, 120.0) - 60.0) > 12.0) e += lampe(P, vec3(-6.5, 7.4, a), Nr, 34.0);
    e += lampe(P, vec3(6.6, 7.56, b), Nr, 34.0);
  }
  vec3 c = e * vec3(1.0, 0.64, 0.34);
  // vitrines : chaque devanture (environ 7 m) a sa couleur ; la lumière baigne le trottoir et le bord de la chaussée
  float k = floor(s / 7.0);
  vec3 vc = mix(vec3(1.0, 0.72, 0.45), couleurNeon(k * 3.0 + 1.0), 0.55) * step(0.3, hash11(k * 1.9 + 4.0));
  float fac = max(d + 14.2, 0.0);
  c += vc * 0.55 * exp(-fac * 0.38) * max(Nr.y, 0.0) * step(d, -1.0) * (1.0 - smoothstep(9.0, 11.0, abs(mod(s + 60.0, 120.0) - 60.0)) * 0.0);
  // bandes lumineuses sous la voie express (cyan dessous, magenta sur la tranche)
  float sous = smoothstep(11.0, 13.5, d) * (1.0 - smoothstep(26.0, 29.0, d)) * step(y, 9.0);
  float flaque = exp(-pow((mod(s, 16.0) - 8.0) / 3.2, 2.0)) * exp(-pow((d - 20.0) / 4.5, 2.0));
  c += (vec3(0.10, 0.55, 0.85) * 0.05 + vec3(0.45, 0.30, 0.65) * 0.25 * flaque) * sous * max(Nr.y, 0.0);
  // >>> ENV-A sous la voie express : plafonniers chauds tous les 16 m, néon cyan plus franc ; guirlande et lampes du quai
  c += (vec3(1.0, 0.62, 0.32) * 0.30 * exp(-pow((mod(s + 8.0, 16.0) - 8.0) / 3.0, 2.0)) + vec3(0.10, 0.55, 0.85) * 0.10) * sous * max(Nr.y, 0.0) * (0.6 + 0.4 * flaque);
  c += vec3(1.0, 0.62, 0.38) * 0.22 * exp(-abs(d - 32.9) * 0.45) * step(26.0, d) * max(Nr.y, 0.2) * step(y, 6.0);
  // <<< ENV-A
  c += vec3(0.9, 0.12, 0.45) * 0.30 * exp(-abs(d - 12.8) * 0.9) * max(Nr.y, 0.0) * step(y, 9.0);
  return c;
}
// reflets d'enseignes et de vitrines dans l'asphalte mouillé (pour un rayon qui part vers les façades de gauche)
vec3 refletVille(float s, float d, vec3 Rr){
  float t = max((-14.2 - d) / min(Rr.x, -0.05), 0.0);
  float u = s + Rr.z * t, hy = Rr.y * t;
  float k = floor(u / 7.0);
  vec3 c = vec3(0.012, 0.010, 0.016);
  float fil = 0.55 + 0.45 * vnoise(vec2(u * 3.0, hy * 0.6));
  c += mix(vec3(1.0, 0.72, 0.45), couleurNeon(k * 3.0 + 1.0), 0.55) * step(0.3, hash11(k * 1.9 + 4.0)) * (1.0 - smoothstep(2.6, 3.2, hy)) * 0.35 * fil;
  c += couleurNeon(k * 5.0 + 2.0) * step(0.55, hash11(k * 3.3)) * smoothstep(3.0, 3.6, hy) * (1.0 - smoothstep(8.0, 12.0, hy)) * 0.55 * fil;
  return c;
}
`;

const NEON_SOL = (cote) => HEAD + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
` + '%COMMON%' + `
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 V = -I;
  vec3 Ng = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4);
  float a = abs(d), y = vPos.y, gloss = 0.0;
  vec3 alb;
  float rue = ${cote > 0 ? '(1.0 - smoothstep(5.15, 5.45, jctD(s))) * step(13.0, d)' : '(1.0 - smoothstep(6.6, 7.0, abs(mod(s + 60.0, 120.0) - 60.0)))'};
  if (a < 7.97) {
    alb = vec3(0.30, 0.285, 0.27) * (0.8 + 0.4 * vnoise(vec2(s * 2.0, d * 9.0 + y * 30.0)));
    alb *= mix(0.55, 1.0, smoothstep(0.02, 0.12, y));
    gloss = 0.3;
  } else if (${cote > 0 ? 'd < 33.3' : 'true'}) {
    // dalles de granit sombre, joints, flaques
    vec2 uv = vec2(a - 7.95, s) / ${cote > 0 ? '1.8' : '1.2'};
    vec2 cell = floor(uv), f = fract(uv);
    float tone = texture(uNoise, (cell + 0.5) / 256.0).g;
    float jx = smoothstep(0.0, 0.01 + fwd / 1.5, min(f.x, 1.0 - f.x)), jy = smoothstep(0.0, 0.01 + fws / 1.5, min(f.y, 1.0 - f.y));
    float joint = (1.0 - min(jx, jy)) * (1.0 - sat(max(fwd, fws) / 0.9));
    alb = vec3(0.105, 0.100, 0.105) * (0.80 + 0.40 * tone) * (0.85 + 0.3 * fbm2(vec2(d * 0.5, s * 0.25)));
    alb *= 1.0 - 0.45 * joint;
    ${cote > 0 ? `
    // bande podotactile au bord, rail lumineux au pied du quai
    alb = mix(alb, vec3(0.22, 0.18, 0.06), (1.0 - smoothstep(8.5, 8.6, d)) * step(8.1, d) * 0.8);
    alb = mix(alb, vec3(0.16, 0.15, 0.14), smoothstep(32.6, 32.7, d));` : ''}
    vec4 pool=texture(uRelief,vec2(d,s)*.057);
    float fq0=.93*pool.r+.12*pool.g-.17*joint;
    float flaque=smoothstep(.551,.617,fq0);      // SOL : fq0 gardé
    // >>> SOL trottoir de la ville : joints encrassés et dalles fendues, chewing-gums écrasés, coulures sous les vitrines, bord de
    // flaque plus sombre (sol mouillé autour), et les flaques renvoient un peu plus la ville
    { float net = 1.0 - sat(max(fwd, fws) * 5.0);
      vec3 hd = hash32(cell + 31.0);
      float an = hd.y * 3.1416;
      float lf = abs(dot(f - 0.5 - (hd.xz - 0.5) * 0.4, vec2(cos(an), sin(an))) + 0.06 * (vnoise(f * 9.0 + hd.xy * 40.0) - 0.5));
      alb *= 1.0 - 0.5 * (1.0 - smoothstep(0.004, 0.012 + fwd, lf * ${cote > 0 ? '1.8' : '1.2'})) * step(hd.z, 0.18) * net;
      vec2 gp = mat2(0.80, 0.60, -0.60, 0.80) * vec2(d, s) * 2.2; vec3 gh = hash32(floor(gp) + 7.0);
      float gum = (1.0 - smoothstep(0.06, 0.10 + max(fwd, fws) * 2.2, length(fract(gp) - 0.25 - 0.5 * gh.xy))) * step(0.82, gh.z) * net;
      alb = mix(alb, mix(vec3(0.03, 0.03, 0.035), vec3(0.20, 0.19, 0.19), gh.x), gum * 0.6);
      ${cote > 0 ? '' : 'alb *= 1.0 - 0.30 * smoothstep(11.4, 12.5, a) * (0.5 + 0.5 * vnoise(vec2(s * 1.7, 2.0)));      // pied des façades sale et humide'}
      alb *= 1.0 - 0.25 * smoothstep(0.45, 0.58, fq0) * (1.0 - flaque); }
    // <<< SOL
    gloss = 0.35 + 0.55 * flaque /* SOL */ + 0.25 * smoothstep(0.45, 0.58, fq0) * (1.0 - flaque);
    alb *= 1.0 - 0.35 * flaque;
    // DrivePlus · narrow inset light strips at the expansion joints.
    if (uSunDisk>0.5 && a<12.0) {
      float edgeGlow=abs(a-8.82);
      float darkGap=smoothstep(0.12,0.24,abs(mod(s,3.6)-1.8));
      float neonLine=1.0-smoothstep(0.031,0.048+fwd,edgeGlow);
      float spill=max(0.0,1.0-edgeGlow*1.35);
      vec3 diode=d>0.0?vec3(0.04,1.2,1.9):vec3(1.6,0.04,0.42);
      alb+=diode*(neonLine+0.16*spill*spill*flaque)*(1.0-sat(1.5*max(fwd,fws)))*darkGap*(1.0-rue);
    }
  } else {
    // mur du quai (vertical), algues à la ligne d'eau
    alb = vec3(0.12, 0.115, 0.11) * (0.7 + 0.5 * vnoise(vec2(s * 0.8, y * 3.0)));
    alb = mix(alb, vec3(0.03, 0.05, 0.03), smoothstep(-1.2, -1.7, y));
    gloss = 0.1;
  }
  vec3 asph = vec3(0.040, 0.038, 0.040) * (0.75 + 0.5 * fbm2(vec2(d * 0.3, s * 0.3)));
  alb = mix(alb, asph, rue);
  gloss = mix(gloss, 0.7, rue);
  float vis = 1.0 - palmShadow(vec2(s, d), max(y, 0.0), sunL, tEl);
  float visH = 1.0 - heroShadow(vec2(s, d), y, sunL, tEl);
  float ndl = max(dot(Ng, uSunDir), 0.0);
  ${cote > 0 ? 'float sousPont = smoothstep(12.6, 13.4, d) * (1.0 - smoothstep(26.6, 27.4, d)) * step(y, 9.0);' : 'float sousPont = 0.0;'}
  vec3 col = alb * (SUN_E * ndl * vis * visH * (1.0 - sousPont) + ambient(Ng) * (0.55 + 0.45 * visH) + eclairage(s, d, y, Ng, vSDT.z));
  col*=1.-.45*streetShade(vPos);
  // Les joints cassent le reflet sur les dalles, l'eau calme le conserve.
  vec2 grad=texture(uGrain,vec2(s*.376,d*.217)).gb-.5;
  vec3 R=reflect(I,normalize(Ng+vec3(grad.x,0.,grad.y)*(.154-.131*gloss)));
  R.y=abs(R.y);
  float F = (0.02 + 0.5 * pow(1.0 - max(dot(Ng, V), 0.0), 4.0)) * gloss /* >>> SOL flaques un peu plus miroir */ + 0.10 * smoothstep(0.85, 0.9, gloss) * step(7.97, a) /* <<< SOL */;
  vec3 Rr = versRoute(R, vSDT.z);
  vec3 env = ${cote > 0 ? 'skyBase(R)' : 'mix(skyBase(R), refletVille(s, d, Rr), smoothstep(0.0, -0.3, Rr.x))'};
  col += env * F;
  ${cote > 0 ? `
  if(Ng.y>.7 && d>=8. && d<31. && dist<107.){
    // Les deux rampes de la voie express se retrouvent dans les flaques.
    vec2 ray=vec2(Rr.z,Rr.x)/max(R.y,.054);
    vec2 pos=vec2(s,d)+ray*9.84;
    vec2 delta=vec2(abs(mod(pos.x+5.,10.)-5.),abs(abs(pos.y-20.)-4.));
    float poolLight=1./(1.+.82*delta.x*delta.x+1.97*delta.y*delta.y);
    float down=1./(1.+.24*pow(abs(mod(s+5.,10.)-5.),2.)+.25*pow(abs(abs(d-20.)-4.),2.));
    float strip=1.-smoothstep(.04,.68,abs(pos.y-12.96));
    // Papier ambré sous le tablier. Réflexion sur le plan d'eau de
    // la dalle, interrompue par ses joints et par les grandes traversées.
    float arc=abs(mod(s,32.)-16.);
    vec2 q=vec2(s,d)+ray*(7.04-1.74*sin(arc*.098175));
    float hot=1.-smoothstep(.13,.82,abs(q.y-17.15));
    hot*=.34+.66*pow(abs(cos((q.x-1.33)*1.178097)),6.);
    float local=1./(1.+.32*pow(abs(d-16.),2.)+.22*arc*arc);
    float dim=1.-smoothstep(66.,107.,dist);
    col+=vec3(.96,.164,.039)*dim*(hot*F*.64+local*.21);
    col+=dim*(vec3(.31,.65,.96)*(poolLight*F*1.32+.057*down)+vec3(.83,.038,.29)*strip*F);
  }` : ''}
  if (uSunDisk>.5 && dist<42. && Ng.y>.6 && d< -7.8){
    // La lumière qui s'étale sur les dalles suit l'angle du regard.
    vec4 salt=texture(uGrain,vec2(s*.36,d*.74))-.5;
    float depth=max(0.,d+14.2);
    float streak=.31+max(0.,.38+salt.r+.81*salt.a);
    float trail=1.-smoothstep(.43,1.72,abs(mod(s+depth*Rr.z+salt.g*.71,3.25)-1.625));
    float cold=smoothstep(.48,.73,hash11(floor((s+depth*Rr.z)/13.)));
    vec3 lit=mix(vec3(.59,.17,.029),mix(vec3(.84,.038,.23),vec3(.027,.365,.75),cold),trail);
    col+=lit*exp(-depth*.32)*streak*(.091+F*2.94)*gloss*(1.-smoothstep(26.,42.,dist));
  }
  col+=strikeLight(vPos,Ng,V,gloss)*(.21+.46*gloss);
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// HIGHPASS : grand beau temps d'altitude, ciel bleu profond, trois rangées de sommets enneigés tout autour (reflétées par le lac),
// air bleuté au loin.
// ---------------------------------------------------------------------------------------------------------------------
const ALPES_CIEL = `
vec3 sommets(vec3 d, vec3 fond, out float m){
  vec2 dz = normalize(d.xz + vec2(1e-5));
  m = 0.0;
  vec3 c = fond;
  vec2 sl = normalize(uSunDir.xz);
  // de la plus lointaine à la plus proche : hauteur angulaire, teinte, part de brume
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float sc = 1.6 + fl * 1.3, off = 3.0 + fl * 11.0;
    float h = (L == 0 ? 0.010 : L == 1 ? -0.006 : -0.020) + (L == 0 ? 0.19 : L == 1 ? 0.13 : 0.085) * crete(dz, sc, off, L == 0 ? 2.2 : 1.6);
    if (d.y < h) {
      m = 1.0;
      float e = 0.01;
      vec2 dz2 = normalize(dz + vec2(-dz.y, dz.x) * e);
      float h2 = (L == 0 ? 0.010 : L == 1 ? -0.006 : -0.020) + (L == 0 ? 0.19 : L == 1 ? 0.13 : 0.085) * crete(dz2, sc, off, L == 0 ? 2.2 : 1.6);
      float pente = (h2 - h) / e;
      float cote = dot(vec2(-dz.y, dz.x), sl);
      float lum = clamp(0.55 + 1.6 * pente * sign(cote) + 0.25 * cote, 0.12, 1.25);
      float hr = (h - d.y);
      float neige = smoothstep(0.035 - fl * 0.012, 0.0, hr - 0.006 * vnoise(dz * 260.0)) * (L == 2 ? 0.0 : 1.0);
      neige = max(neige, smoothstep(0.55, 0.75, vnoise(vec2(atan(dz.x, dz.y) * 110.0, d.y * 90.0))) * smoothstep(0.06, 0.0, hr) * (L == 2 ? 0.0 : 0.8));
      vec3 roc = mix(vec3(0.10, 0.10, 0.11), vec3(0.20, 0.19, 0.18), vnoise(vec2(atan(dz.x, dz.y) * 80.0, d.y * 60.0)));
      vec3 foret = vec3(0.035, 0.055, 0.035) * (0.8 + 0.4 * vnoise(dz * 220.0));
      vec3 base = L == 2 ? mix(foret, roc, smoothstep(0.0, 0.035, d.y + 0.02 - (h - 0.085 * 0.6))) : roc;
      vec3 col = mix(base, vec3(1.05, 1.08, 1.15), neige) * (SUN_E * 0.55 * lum + vec3(0.18, 0.24, 0.36));
      float brume = L == 0 ? 0.62 : L == 1 ? 0.42 : 0.22;
      col = mix(col, vec3(0.50, 0.62, 0.80), brume * (1.0 - 0.3 * neige));
      c = col;
    }
  }
  return c;
}
vec3 skyBase(vec3 d){
  float mu = max(dot(d, uSunDir), 0.0);
  float y = max(d.y, 0.0);
  vec3 c = mix(vec3(0.52, 0.64, 0.82), vec3(0.10, 0.24, 0.62), 1.0 - exp(-y * 3.2));
  c += vec3(1.2, 1.15, 1.0) * pow(mu, 12.0) + vec3(5.0, 4.8, 4.2) * pow(mu, 90.0) + vec3(22.0, 21.0, 19.0) * pow(mu, 600.0);
  float m; vec3 s = sommets(d, c, m);
  return mix(c, s, m);
}
vec3 skyFull(vec3 d){
  vec3 c = skyBase(d);
  if (d.y > 0.0) {
    float m; sommets(d, c, m);
    vec2 uv = d.xz / (d.y + 0.25) * 0.6 + vec2(uTime * 0.004, 1.3);
    vec2 wv = vec2(fbm2(uv * 0.7), fbm2(uv * 0.7 + 9.0)) - 0.5;
    vec2 q = uv * 1.2 + wv * 1.3;
    float n = fbm(q) + (fbm(uv * 5.0 + wv * 3.0) - 0.5) * 0.25;
    float cov = smoothstep(0.58, 0.70, n) * smoothstep(0.05, 0.16, d.y) * (1.0 - m);
    float nl = fbm(q + normalize(uSunDir.xz) * 0.11);
    float lit = sat(0.5 + (n - nl) * 5.0);
    vec3 bright = vec3(1.25, 1.25, 1.25) + vec3(2.0, 1.9, 1.6) * pow(max(dot(d, uSunDir), 0.0), 6.0);
    c = mix(c, mix(vec3(0.42, 0.48, 0.60), bright, lit), cov * 0.9);
    c += vec3(90.0, 86.0, 78.0) * smoothstep(0.99990, 0.99997, dot(d, uSunDir)) * uSunDisk * (1.0 - m);
  }
  return c;
}
vec3 hazeColor(vec3 v){
  float mu = max(dot(v, uSunDir), 0.0);
  float m; vec3 c = vec3(0.50, 0.62, 0.80) + vec3(0.5, 0.45, 0.35) * pow(mu, 8.0);
  vec3 s = sommets(v, c, m);
  return v.y > -0.03 ? mix(c, s, m) : c;
}
vec3 applyHaze(vec3 col, vec3 toFrag, float dist){
  float mu = max(dot(toFrag, uSunDir), 0.0);
  float f = min(1.0 - exp(-dist * 0.00045), 0.90);
  return mix(col, vec3(0.42, 0.54, 0.74) + vec3(0.4, 0.35, 0.28) * pow(mu, 8.0), f);
}
vec3 ambient(vec3 n){
  return mix(vec3(0.22, 0.22, 0.18), vec3(0.30, 0.38, 0.55), n.y * 0.5 + 0.5);
}
vec3 eclairage(float s, float d, float y, vec3 N, float th){ return vec3(0.0); }
// galerie pare-avalanche (comme AL.galerie dans mondes.js) : 0 dehors ; dessous, la lumière passe entre les piliers côté vallée
float galerie(float s){ float u = mod(s - 1380.0, 1920.0); return s > 1000.0 && u < 76.0 ? 1.0 : 0.0; }
float jourGalerie(vec2 sd, float y, vec2 sunL, float tEl){
  if (galerie(sd.x) < 0.5 || sd.y > 9.3 || sunL.x < 0.05) return 1.0;
  float run = (9.0 - sd.y) / sunL.x;
  float sp = sd.x + run * sunL.y, hy = y + run * tEl;
  if (hy > 5.4) return 0.0;
  float u = abs(mod(sp, 7.0) - 3.5);
  return smoothstep(0.30, 0.55, u);
}
`;

const ALPES_DROITE = HEAD + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
%COMMON%
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist, V = -I;
  vec3 Ng = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4), far = sat(max(fwd, fws) * 1.5);
  float y = vPos.y;
  vec3 alb, N = Ng;
  if (d < 7.97) {
    alb = vec3(0.30, 0.29, 0.28) * (0.8 + 0.4 * vnoise(vec2(s * 2.0, d * 9.0 + y * 30.0)));
  } else if (d < 9.5) {
    // accotement de gravier
    float g = vnoise(vec2(s, d) * 7.0) * 0.6 + vnoise(vec2(s, d) * 23.0) * 0.4;
    alb = vec3(0.27, 0.26, 0.24) * (0.70 + 0.55 * g);
    alb = mix(alb, vec3(0.09, 0.12, 0.05), smoothstep(9.0, 9.5, d) * 0.7);
  } else {
    // alpage : herbe, fleurs, pierres, sentiers ; galets au bord du lac
    vec2 p = vec2(d, s);
    float pat = fbm(p * 0.05), pat2 = fbm(p * 0.21 + 3.0), fin = vnoise(p * 3.1);
    vec3 herbe = mix(vec3(0.060, 0.095, 0.024), vec3(0.125, 0.150, 0.040), pat) * (0.75 + 0.5 * pat2);
    herbe = mix(herbe, vec3(0.14, 0.12, 0.05), smoothstep(0.62, 0.80, pat2) * 0.5);
    herbe *= 0.85 + 0.3 * fin * (1.0 - far);
    vec3 fl = hash32(floor(p * 2.3));
    float fleur = step(0.94, fl.x) * (1.0 - far) * smoothstep(0.4, 0.6, pat);
    herbe = mix(herbe, fl.y < 0.4 ? vec3(0.75, 0.72, 0.65) : fl.y < 0.7 ? vec3(0.70, 0.55, 0.08) : vec3(0.35, 0.18, 0.55), fleur * 0.85);
    float pierre = smoothstep(0.70, 0.78, fbm(p * 0.33 + 7.0));
    alb = mix(herbe, vec3(0.34, 0.33, 0.31) * (0.7 + 0.5 * fin), pierre);
    float sentier = 1.0 - smoothstep(0.6, 1.4, abs(d - 40.0 - 22.0 * sin(s * 0.011) - 9.0 * sin(s * 0.037)));
    alb = mix(alb, vec3(0.30, 0.25, 0.19) * (0.8 + 0.3 * fin), sentier * 0.85 * (1.0 - far * 0.5));
    float rive = smoothstep(OCEAN_Y + 2.5, OCEAN_Y + 0.2, y);
    alb = mix(alb, vec3(0.30, 0.29, 0.27) * (0.6 + 0.6 * vnoise(p * 1.7)), rive);
    alb = mix(alb, alb * 0.45, smoothstep(OCEAN_Y + 0.6, OCEAN_Y - 0.2, y));
    vec2 gq = vec2(fbm2(p * 0.8 + vec2(0.07, 0.0)) - fbm2(p * 0.8 - vec2(0.07, 0.0)), fbm2(p * 0.8 + vec2(0.0, 0.07)) - fbm2(p * 0.8 - vec2(0.0, 0.07)));
    N = normalize(Ng + vec3(gq.x, 0.0, gq.y) * 1.6 / (1.0 + dist * 0.02));
  }
  // rue du belvédère au carrefour : la route s'avance sur le tablier (le sol en dessous reste de l'herbe)
  float vis = (1.0 - palmShadow(vec2(s, d), max(y, 0.0), sunL, tEl)) * jourGalerie(vec2(s, d), y, sunL, tEl);
  float visH = 1.0 - heroShadow(vec2(s, d), y, sunL, tEl);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis * visH + ambient(N) * (0.55 + 0.45 * visH));
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

const ALPES_GAUCHE = HEAD + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
%COMMON%
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist, V = -I;
  vec3 Ng = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4), far = sat(max(fwd, fws) * 1.5);
  float a = -d, y = vPos.y;
  vec3 alb, N = Ng;
  float rue = 1.0 - smoothstep(5.2, 5.6, jctD(s));
  if (a < 8.3) {
    alb = vec3(0.24, 0.235, 0.225) * (0.8 + 0.4 * vnoise(vec2(s * 2.0, d * 9.0)));
  } else if (a < 9.45 && y < 0.5) {
    // caniveau de pierres maçonnées, un filet d'eau
    vec2 uv = vec2(s / 0.55, a / 0.4);
    float j = 1.0 - min(smoothstep(0.0, 0.08, min(fract(uv.x), 1.0 - fract(uv.x))), 1.0) * (1.0 - far);
    alb = vec3(0.30, 0.29, 0.27) * (0.7 + 0.5 * hash21(floor(uv))) * (1.0 - 0.35 * j);
    alb = mix(alb, vec3(0.05, 0.06, 0.06), (1.0 - smoothstep(0.08, 0.2, abs(a - 8.9))) * 0.8);
  } else {
    // paroi de granit : bancs inclinés, diaclases, coulures sombres, vires herbeuses, neige en haut ; une cascade de temps en temps
    vec2 p = vec2(s, y);
    float w = fbm(p * vec2(0.05, 0.08));
    float banc = sin(y * 0.55 + s * 0.05 + w * 5.0);
    float n1 = fbm(p * vec2(0.18, 0.30) + 3.0), n2 = vnoise(p * vec2(1.3, 2.1));
    alb = mix(vec3(0.085, 0.083, 0.080), vec3(0.20, 0.19, 0.175), n1 * n1 * 1.4) * (0.70 + 0.45 * smoothstep(-0.3, 0.8, banc));
    float fente = 1.0 - smoothstep(0.0, 0.035 + far * 0.08, abs(fract(s * 0.07 + w * 1.6) - 0.5));
    alb *= 1.0 - 0.45 * fente * (1.0 - far * 0.7);
    alb *= 1.0 - 0.35 * smoothstep(0.55, 0.85, vnoise(vec2(s * 0.45, y * 0.025))) * smoothstep(3.0, 12.0, y);
    alb *= 0.70 + 0.6 * n2 * (1.0 - far * 0.6);
    alb *= 0.75 + 0.5 * vnoise(p * vec2(0.035, 0.012) + 9.0);
    float vire = smoothstep(0.55, 0.80, Ng.y) * smoothstep(0.40, 0.62, fbm(p * 0.21 + 5.0));
    vec3 herbe = mix(vec3(0.05, 0.08, 0.02), vec3(0.11, 0.13, 0.04), n1);
    alb = mix(alb, herbe, vire * 0.9);
    float neige = smoothstep(34.0, 52.0, y + 10.0 * n1) * smoothstep(0.35, 0.65, Ng.y + 0.2 * n2);
    alb = mix(alb, vec3(0.80, 0.82, 0.86), neige);
    // cascade
    float k = floor(s / 260.0), sc = k * 260.0 + 60.0 + 140.0 * hashN(k * 3.7);
    if (hashN(k * 9.1) > 0.45 && jctD(sc) > 40.0) {
      float x = s - sc - 1.5 * sin(y * 0.17 + k);
      float lar = 1.0 + y * 0.03;
      float m = (1.0 - smoothstep(lar * 0.6, lar, abs(x))) * step(1.0, y) * (1.0 - smoothstep(30.0, 40.0, y));
      float mousse = vnoise(vec2(x * 2.2, y * 0.5 + uTime * 7.0)) * 0.6 + vnoise(vec2(x * 5.0, y * 1.4 + uTime * 11.0)) * 0.4;
      alb = mix(alb, vec3(0.80, 0.84, 0.86) * (0.65 + 0.5 * mousse), m * 0.92);
      alb = mix(alb, alb * 0.55, (1.0 - smoothstep(lar, lar * 2.4, abs(x))) * (1.0 - m) * step(0.5, y));
    }
    // relief de la paroi : bosses et dalles en repère route (le long de s, et en hauteur)
    float e = 0.25;
    float b0 = fbm(p * 0.11) + vnoise(p * 0.55) * 0.22, bs = fbm((p + vec2(e, 0.0)) * 0.11) + vnoise((p + vec2(e, 0.0)) * 0.55) * 0.22, by = fbm((p + vec2(0.0, e)) * 0.11) + vnoise((p + vec2(0.0, e)) * 0.55) * 0.22;
    float kb = 5.5 / (1.0 + dist * 0.015);
    vec3 Tf = vec3(sin(vSDT.z), 0.0, cos(vSDT.z));
    // la paroi est faite de grandes facettes : on lisse leur normale vers celle d'une falaise tournée vers la route
    vec3 nFal = normalize(vec3(cos(vSDT.z), 0.55, -sin(vSDT.z)));
    vec3 Nl = normalize(mix(Ng, nFal, 0.78 * (1.0 - vire)));
    N = normalize(Nl - kb * ((bs - b0) / e * Tf + (by - b0) / e * vec3(0.0, 1.0, 0.0) * 0.6));
    alb *= 0.8 + 0.5 * b0;
  }
  alb = mix(alb, vec3(0.045, 0.043, 0.042) * (0.8 + 0.4 * vnoise(vec2(s, d) * 1.3)), rue * step(y, 0.3));
  float visH = 1.0 - heroShadow(vec2(s, d), y, sunL, tEl);
  float vis = jourGalerie(vec2(s, d), y, sunL, tEl);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * visH * vis + ambient(N) * (0.55 + 0.45 * visH) * mix(0.55, 1.0, vis));
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// RED MESA : coucher de soleil sur le désert, ciel orange et turquoise, poussière dorée, mesas lointaines tout autour.
// ---------------------------------------------------------------------------------------------------------------------
const CANYON_CIEL = `
vec3 mesas(vec3 d, vec3 fond, out float m){
  if(d.y>.055){m=0.;return fond;}
  vec2 dz = normalize(d.xz + vec2(1e-5));
  m = 0.0;
  vec3 c = fond;
  vec2 sl = normalize(uSunDir.xz);
  for (int L = 0; L < 2; L++) {
    float fl = float(L);
    vec2 q = dz * (2.2 + fl * 2.5) + vec2(5.0 + fl * 9.0, 1.0);
    float n = vnoise(q) * 0.7 + vnoise(q * 2.3) * 0.3;
    float pl = smoothstep(0.50, 0.53, n) * (0.55 + 0.45 * vnoise(q * 0.7 + 3.0));
    float h = -0.004 + (L == 0 ? 0.050 : 0.034) * pl + 0.004 * vnoise(q * 9.0);
    if (d.y < h) {
      m = 1.0;
      float bord = smoothstep(0.50, 0.53, vnoise(q + vec2(0.004, 0.0)) * 0.7 + vnoise((q + vec2(0.004, 0.0)) * 2.3) * 0.3) - smoothstep(0.50, 0.53, n);
      float face = clamp(0.5 + 30.0 * bord * sign(dot(vec2(-dz.y, dz.x), sl)), 0.1, 1.1);
      float strate = sin(d.y * 900.0 + vnoise(q * 30.0) * 3.0) * 0.5 + 0.5;
      vec3 col = mix(vec3(0.30, 0.10, 0.06), vec3(0.46, 0.18, 0.09), strate) * (SUN_E * 0.35 * face + vec3(0.10, 0.07, 0.10));
      col = mix(col, vec3(0.62, 0.36, 0.34), L == 0 ? 0.55 : 0.35);
      c = col;
    }
  }
  return c;
}
vec3 skyBase(vec3 d){
  float mu = max(dot(d, uSunDir), 0.0);
  float y = max(d.y, 0.0);
  vec3 c = mix(vec3(0.90, 0.54, 0.41), vec3(0.085, 0.23, 0.43), 1.0 - exp(-y * 5.1));
  c = mix(c, vec3(0.55, 0.30, 0.40), exp(-y * 9.0) * (1.0 - pow(mu, 2.0)) * 0.5);
  c += vec3(1.7, 1.0, 0.5) * pow(mu, 7.0) + vec3(7.0, 3.9, 1.7) * pow(mu, 50.0) + vec3(30.0, 20.0, 9.0) * pow(mu, 400.0);
  float m; vec3 s = mesas(d, c, m);
  c = mix(c, s, m);
  if(d.y>.068 || d.y<-.004)return c;
  // >>> ENV-A tourbillons de poussière qui montent de la plaine, au loin, et dérivent lentement
  { vec2 dz = normalize(d.xz + vec2(1e-5)); float az = atan(dz.x, dz.y);
    for (int i = 0; i < 3; i++) {
      float fi = float(i), a0 = hashN(fi * 7.1 + 2.0) * 6.2832 + 0.02 * sin(uTime * 0.05 + fi);
      float da = mod(az - a0 + 3.1416, 6.2832) - 3.1416, y = d.y + 0.004;
      if (abs(da) > 0.06 || y < 0.0 || y > 0.07) continue;
      float x = da - 0.006 * sin(y * 90.0 + uTime * 0.6 + fi) - y * 0.15;
      float w = 0.0025 + y * 0.22;
      float n = vnoise(vec2(x * 300.0 + uTime * 3.0, y * 120.0 - uTime * 1.5));
      float dens = (1.0 - smoothstep(0.0, w, abs(x))) * (1.0 - smoothstep(0.02, 0.07, y)) * (0.45 + 0.55 * n);
      c = mix(c, vec3(0.85, 0.55, 0.36) + vec3(0.8, 0.45, 0.2) * pow(max(dot(d, uSunDir), 0.0), 6.0), dens * 0.55);
    } }
  // <<< ENV-A
  return c;
}
vec3 hazeColor(vec3 v){
  float mu = max(dot(v, uSunDir), 0.0);
  vec3 c = vec3(0.46, 0.36, 0.37) + vec3(0.73, 0.39, 0.19) * pow(mu, 8.0) + vec3(1.6, 0.9, 0.4) * pow(mu, 60.0);
  float m; vec3 s = mesas(v, c, m);
  return v.y > -0.02 ? mix(c, s, m) : c;
}
vec3 applyHaze(vec3 col, vec3 toFrag, float dist){
  float mu = max(dot(toFrag, uSunDir), 0.0);
  float f = min(1.0 - exp(-dist * 0.00052), 0.92);
  // >>> ENV-A poussière dorée : rais du soleil dans la brume, un peu plus de voile au ras du sol
  float rr = rais(toFrag, 4.0);
  f = min(f + 0.10 * (1.0 - exp(-dist * 0.004)) * pow(mu, 3.0) * (0.4 + rr), 0.95);
  vec3 h = vec3(0.46, 0.36, 0.37) + vec3(0.73, 0.39, 0.19) * pow(mu, 8.0) + vec3(1.6, 0.9, 0.4) * pow(mu, 60.0) + vec3(1.2, 0.65, 0.25) * rr * pow(mu, 5.0) * 0.55;
  return mix(col, h, f);
  // <<< ENV-A
}
vec3 ambient(vec3 n){
  return mix(vec3(.31,.205,.149), vec3(.305,.335,.41), n.y * 0.5 + 0.5);
}
vec3 eclairage(float s, float d, float y, vec3 N, float th){ return vec3(0.0); }
`;

const CANYON_SOL = HEAD + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
%COMMON%
${STONE}
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist, V = -I;
  vec3 Ng = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  float a = abs(d), y = vPos.y;
  if (a < 9.6 && a > 8.0 && y < -0.4) discard;          // le rideau sous le bord du pont : on voit la gorge
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4), far = sat(max(fwd, fws) * 1.5);
  vec3 alb, N = Ng;
  vec2 p = vec2(d, s);
  float fin = vnoise(p * 3.3);
  // >>> SOL maille tournée pour semer cailloux et touffes sans grille visible ; net : fondu du petit détail au loin
  const mat2 RS = mat2(0.80, 0.60, -0.60, 0.80), RT2 = mat2(0.91, -0.41, 0.41, 0.91);
  float net = 1.0 - sat(max(fwd, fws) * 5.0);
  // <<< SOL
  if (a < 8.95 && y > -0.3) {
    // bande d'arrêt : asphalte décoloré, gravillons
    alb = vec3(0.14, 0.11, 0.09) * (0.8 + 0.35 * vnoise(p * 4.0)) * (0.9 + 0.2 * fin);
    // >>> SOL sable soufflé en langues sur la bande, gravillons épars, bord d'enrobé cassé
    float lg = smoothstep(0.45, 0.70, fbm2(RS * p * vec2(0.5, 0.12) + 3.0) + 0.25 * smoothstep(8.0, 8.9, a));
    alb = mix(alb, vec3(0.56, 0.33, 0.20) * (0.85 + 0.3 * fin), lg * 0.8);
    vec2 gp = RT2 * p * 6.0; vec3 gh = hash32(floor(gp) + 3.0);
    float gv = (1.0 - smoothstep(0.06 + 0.10 * gh.z, 0.12 + 0.10 * gh.z + max(fwd, fws) * 6.0, length(fract(gp) - 0.3 - 0.4 * gh.xy))) * step(0.6, gh.z) * net;
    alb = mix(alb, mix(vec3(0.20, 0.13, 0.09), vec3(0.50, 0.42, 0.36), gh.x), gv * 0.7);
    // <<< SOL
  } else {
    float pente = 1.0 - smoothstep(0.55, 0.85, Ng.y);
    vec3 sable=vec3(0.);
    if(pente<.999){
      // sable : rides de vent, cailloux, croûte craquelée, touffes sèches
      vec4 minerals=texture(uRelief,RS*p*.026);
      vec4 crust=texture(uRelief,RT2*p*.116+.008*(minerals.rg-.5));
      float pat=minerals.g,pat2=crust.g;
      sable = mix(vec3(0.58, 0.34, 0.20), vec3(0.70, 0.46, 0.28), pat) * (0.85 + 0.3 * pat2);
      float ride = sin(dot(p, vec2(1.9, 0.7)) * 2.2 + crust.r * 6.0) * 0.5 + 0.5;
      sable *= 0.92 + 0.10 * ride * (1.0 - far);
      // >>> SOL teintes du sable : plaques de caliche pâle, sable rouge ferreux, pavage de désert (gravier sombre) ; cailloux semés sur
      // une maille tournée, centre et taille tirés au hasard, de trois couleurs, avec leur ombre de contact
      sable = mix(sable, vec3(0.78, 0.60, 0.45) * (0.9 + 0.2 * pat2), smoothstep(0.58, 0.75, minerals.r) * 0.55);
      sable = mix(sable, vec3(0.52, 0.22, 0.12) * (0.9 + 0.2 * pat2), smoothstep(0.60, 0.80, minerals.a) * 0.45);
      float pav = smoothstep(0.55, 0.72, crust.r);
      float caillou = 0.0;
      { vec2 cp = RS * p * 2.6; vec3 ch = hash32(floor(cp) + 5.0);
        vec2 cq = fract(cp) - 0.25 - 0.5 * ch.xy;
        float rr = 0.04 + 0.14 * pow(fract(ch.z * 7.0), 2.0);
        float cd = length(cq * vec2(1.0, 1.0 + 0.6 * ch.y)) + 0.04 * (vnoise(cq * 30.0 + ch.xy * 9.0) - 0.5);
        float on = step(1.0 - (0.05 + 0.45 * pav), fract(ch.z * 13.0 + ch.x));
        caillou = (1.0 - smoothstep(rr, rr + 0.03 + max(fwd, fws) * 2.6, cd)) * on * net;
        float omb = (1.0 - smoothstep(rr, rr * 1.3 + 0.02, cd)) * on * net;
        vec3 cc = ch.x < 0.4 ? vec3(0.30, 0.15, 0.09) : ch.x < 0.75 ? vec3(0.20, 0.17, 0.15) : vec3(0.62, 0.52, 0.42);
        sable *= 1.0 - 0.22 * omb * (1.0 - caillou);
        sable = mix(sable, mix(sable, cc, 0.75) * (0.8 + 0.4 * vnoise(cq * 20.0 + 3.0)), caillou * 0.85); }
      // gros cailloux et blocs épars, visibles de haut
      { vec2 cp = RT2 * p * 0.55; vec3 ch = hash32(floor(cp) + 71.0);
        vec2 cq = (fract(cp) - 0.35 - 0.3 * ch.xy) / 0.55;
        float rr = 0.044 + 0.116 * ch.z * ch.z;
        float cd = length(cq * vec2(1.0, 1.3)) + 0.12 * (vnoise(cq * 6.0 + ch.xy * 17.0) - 0.5);
        float on = step(0.88, hash21(floor(cp) + 2.0));
        float bl = (1.0 - smoothstep(rr, rr + 0.03 + max(fwd, fws) * 2.0, cd)) * on;
        sable *= 1.0 - 0.16 * (1.0 - smoothstep(rr, rr * 1.5 + 0.05, cd)) * on * (1.0 - bl);
        sable = mix(sable, mix(vec3(0.36, 0.16, 0.09), vec3(0.55, 0.36, 0.24), vnoise(cq * 8.0)) * (0.75 + 0.35 * fin), bl); }
      // ornières de 4x4 dans le sable, le long de la route, par tronçons
      { float ox = a - 13.0 - 3.5 * sin(s * 0.013 + step(0.0, d) * 2.0) - 1.5 * sin(s * 0.041);
        float orn = (1.0 - smoothstep(0.12, 0.22 + fwd, abs(abs(ox) - 0.85))) * smoothstep(0.35, 0.6, vnoise(vec2(s * 0.02, d > 0.0 ? 3.0 : 9.0)));
        sable = mix(sable, sable * vec3(0.80, 0.76, 0.74), orn * 0.8); }
      // <<< SOL
      float dryBed=smoothstep(.44,.69,minerals.r+.26*(crust.g-.5));
      float splits=1.-smoothstep(.017,.108,crust.b);
      sable*=1.+dryBed*(.17*(crust.a-.5)-.46*splits+.12*(1.-smoothstep(.13,.26,crust.b)));
      float touffe = step(0.965, hash21(floor(RT2 * p * 1.1) + 3.0)) * (1.0 - far);      // SOL : maille tournée
      sable = mix(sable, vec3(0.20, 0.17, 0.09), touffe * 0.26 * (1.0 - smoothstep(0.25, 0.42, length(fract(RT2 * p * 1.1) - 0.5 - 0.2 * (hash32(floor(RT2 * p * 1.1)).xy - 0.5)))));
      // >>> ENV-A grandes plaques de terre rouge et de sable pâle, broussailles qui restent visibles au loin, ombres de ravines
      sable *= 0.78 + 0.38 * minerals.r;
      sable = mix(sable, vec3(0.40, 0.17, 0.09), smoothstep(0.55, 0.78, minerals.g) * 0.55);
      // >>> SOL broussailles : maille tournée, taille et contour irréguliers, cœur sec plus clair, ombre portée décalée (avant : des
      // pastilles rondes alignées sur une grille)
      { vec2 bp = RS * p * 0.40; vec2 bc = floor(bp); vec3 bh = hash32(bc + 17.0);
        vec2 bq = (fract(bp) - 0.4 - 0.2 * bh.xy) / 0.40;
        float rr = 0.11 + 0.246 * bh.z;
        float bd = length(bq) + 0.30 * rr * (vnoise(bq * 3.0 / rr + bh.xy * 40.0) - 0.5) + 0.10 * rr * (vnoise(bq * 11.0) - 0.5) * net;
        float on = step(0.84, hash21(bc + 5.0));
        float br = (1.0 - smoothstep(rr * 0.7, rr + max(fwd, fws) * 2.0, bd)) * on;
        float om = (1.0 - smoothstep(rr * 0.5, rr * 1.1, length(bq + vec2(0.30, 0.20) * rr))) * on * (1.0 - br);
        sable *= 1.0 - 0.12 * om;
        float br2 = vnoise(bq * 14.0 + 2.0);
        vec3 bcol = mix(vec3(0.10, 0.09, 0.05), vec3(0.34, 0.31, 0.20), sat(0.25 + 0.75 * br2 * (1.0 - bd / rr) * net + 0.2 * far));
        sable = mix(sable, bcol, mix(br, 0.05, far) * 0.37); }
      // <<< SOL
      sable *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.05, abs(vnoise(p * 0.05 + 4.0) - 0.5))) * smoothstep(20.0, 60.0, a);
      if(uQ>.5 && dist<102.){
        vec4 silt=texture(uGrain,p*vec2(.16,.47))-.5;
        float dry=smoothstep(.09,.18,silt.a+.54*silt.r);
        float rubble=smoothstep(.16,.32,silt.r+.21*silt.a);
        // Sillons dans les pentes de sable et écailles de caliche. Le
        // soleil rasant accroche la face tournée vers le sud-ouest.
        vec4 grit=texture(uRelief,RT2*p*vec2(.267,.19)+.041*crust.rg);
        float bed=1.-smoothstep(.043,.214,grit.b);
        float flecks=grit.g+.29*grit.a-.63;
        float close=1.-smoothstep(29.,74.,dist);
        sable*=1.+close*(flecks*.54-.29*bed+.06*grit.a);
        N=normalize(N+close*vec3(flecks,0.,grit.r-.5)*.44);
        sable*=1.+(1.-smoothstep(71.,102.,dist))*(.44*silt.r-.21*dry-.22*rubble);
      }
      // <<< ENV-A
    }
    alb=sable;
    if(pente>.001)alb=mix(sable,sandstone(vec3(.465,.183,.082),vPos,pente,dist,N),pente);
    // fond de la gorge : roche mouillée, verdure au bord de l'eau
    float bas = smoothstep(OCEAN_Y + 4.0, OCEAN_Y + 0.5, y);
    alb = mix(alb, mix(vec3(0.08, 0.12, 0.05), vec3(0.20, 0.12, 0.08), pente) * (0.7 + 0.5 * fin), bas * 0.8);
    alb = mix(alb, alb * 0.5, smoothstep(OCEAN_Y + 0.8, OCEAN_Y, y));
    // piste de terre au carrefour, dans l'axe de la rue transversale
    float piste = (1.0 - smoothstep(4.8, 5.6, jctD(s))) * (1.0 - pente);
    alb = mix(alb, vec3(0.42, 0.28, 0.19) * (0.85 + 0.3 * fin), piste);
  }
  float vis = 1.0 - palmShadow(vec2(s, d), max(y, 0.0), sunL, tEl);
  float visH = 1.0 - heroShadow(vec2(s, d), y, sunL, tEl);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis * visH + ambient(N) * (0.55 + 0.45 * visH));
  float projected=streetShade(vPos);
  col*=1.-vec3(.54,.50,.43)*projected;
  col+=strikeLight(vPos,N,V)*.22;
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// MONDES (seconde série) : outils génériques. Un ciel paramétré (dégradé, halo du soleil, nuages, relief lointain, étoiles, éclairs),
// des lampadaires paramétrés, un shader de sol commun aux deux côtés auquel chaque monde fournit sa fonction matiere().
// ---------------------------------------------------------------------------------------------------------------------
function cielGen(c) {
  const R = (c.relief || []).map((L, i) => L.ville ? `
    {
      // >>> COMPLET silhouette de ville lointaine (tours en créneaux), au loin dans la brume
      float az = atan(dz.x, dz.y) * ${f1(L.sc)} * 40.0, k = floor(az);
      float h = ${f1(L.base)} + ${f1(L.amp)} * pow(hashN(k + ${f1(L.off)}), 2.2) * step(0.25, hashN(k * 1.7 + 3.0)) + ${f1(L.amp * 0.25)} * hashN(floor(az * 0.25) + 9.0);
      if (d.y < h) {
        m = 1.0;
        float fen = step(0.6, hashN(floor(fract(az) * 6.0) + k * 7.0 + floor(d.y * 900.0) * 13.0)) * step(0.35, fract(az * 6.0)) * step(0.4, fract(d.y * 900.0));
        vec3 col = ${L.col} * (0.85 + 0.3 * hashN(k)) + ${L.fen || 'vec3(0.0)'} * fen;
        c = mix(col, ${c.haze}, ${f1(L.brume)});
      }
    }` : `
    {
      float h = ${f1(L.base)} + ${f1(L.amp)} * crete(dz, ${f1(L.sc)}, ${f1(L.off)}, ${f1(L.sharp)});
      if (d.y < h) {
        m = 1.0;
        vec2 dz2 = normalize(dz + vec2(-dz.y, dz.x) * 0.01);
        float pente = (${f1(L.base)} + ${f1(L.amp)} * crete(dz2, ${f1(L.sc)}, ${f1(L.off)}, ${f1(L.sharp)}) - h) / 0.01;
        float cote = dot(vec2(-dz.y, dz.x), sl);
        float lum = clamp(0.55 + 1.4 * pente * sign(cote) + 0.2 * cote, 0.15, 1.2);
        float neige = ${L.neige ? `smoothstep(${f1(L.amp * 0.25)}, 0.0, h - d.y - 0.004 * vnoise(dz * 240.0))` : '0.0'};
        vec3 b = ${L.col} * (0.8 + 0.4 * vnoise(vec2(atan(dz.x, dz.y) * 90.0, d.y * 70.0)));
        vec3 col = mix(b, vec3(0.95, 0.97, 1.0), neige) * (SUN_E * 0.5 * lum + ${c.ambS} * 0.8);
        c = mix(col, ${c.haze}, ${f1(L.brume)});
      }
    }`).join('');
  return `
float eclair(){
  ${c.eclair ? `float k = floor(uTime * 0.42), f = fract(uTime * 0.42);
  return step(0.45, hashN(k * 3.7)) * (exp(-f * 40.0) + 0.7 * exp(-max(f - 0.07, 0.0) * 30.0) * step(0.07, f));` : 'return 0.0;'}
}
vec3 relief(vec3 d, vec3 fond, out float m){
  vec2 dz = normalize(d.xz + vec2(1e-5));
  vec2 sl = normalize(uSunDir.xz);
  m = 0.0;
  vec3 c = fond;${R}
  return c;
}
vec3 skyBase(vec3 d){
  float mu = max(dot(d, uSunDir), 0.0), y = max(d.y, 0.0);
  vec3 c = mix(${c.hor}, ${c.zen}, 1.0 - exp(-y * ${f1(c.zexp || 3.0)}));
  c += ${c.g1} * pow(mu, 8.0) + ${c.g2} * pow(mu, 60.0) + ${c.g3 || 'vec3(0.0)'} * pow(mu, 500.0);
  c += vec3(0.75, 0.80, 1.0) * eclair() * 0.6;
  float m; vec3 r = relief(d, c, m);
  ${c.basePlus ? `c = mix(c, r, m);
  // >>> ENV-A décor lointain en plus (éoliennes, village, fumées…)
  ${c.basePlus}
  // <<< ENV-A
  return c;` : 'return mix(c, r, m);'}
}
${ID==='port'?'':`vec3 skyFull(vec3 d){
  vec3 c = skyBase(d);
  if (d.y > 0.0) {
    float m; relief(d, c, m);
    float mu = max(dot(d, uSunDir), 0.0);
    vec2 uv = d.xz / (d.y + 0.2) * ${f1(c.csc || 0.7)} + vec2(uTime * ${f1(c.cvit || 0.003)}, 3.1);
    vec2 wv = vec2(fbm2(uv * 0.7), fbm2(uv * 0.7 + 9.0)) - 0.5;
    vec2 q = uv * 1.3 + wv * 1.3;
    float n = fbm(q) + (fbm(uv * 5.0 + wv * 3.0) - 0.5) * 0.25;
    float cov = smoothstep(${f1(c.cov[0])}, ${f1(c.cov[1])}, n) * smoothstep(0.0, 0.08, d.y) * (1.0 - m);
    float nl = fbm(q + normalize(uSunDir.xz) * 0.11);
    float lit = sat(0.5 + (n - nl) * 5.0);
    vec3 cc = mix(${c.cdark}, ${c.clit} + ${c.csun} * pow(mu, 6.0), lit);
    cc += vec3(0.9, 0.95, 1.1) * eclair() * (0.5 + lit);
    c = mix(c, cc, cov * ${f1(c.cop || 0.9)});
    ${c.rais ? `c += ${c.hsun} * rais(d, ${f1(c.raisF || 9)}) * pow(mu, 5.0) * ${f1(c.rais)} * (1.0 - m);      // ENV-A rais de soleil` : ''}
    ${c.plus || ''}
    ${c.etoiles ? `vec3 qq = d * 420.0, cell = floor(qq); float st = hash21(cell.xz + cell.y * 17.0);
    c += vec3(0.8, 0.85, 1.0) * step(0.9972, st) * smoothstep(0.03, 0.2, d.y) * (1.0 - cov) * 0.4;` : ''}
    c += ${c.disque} * smoothstep(0.99988, 0.99996, dot(d, uSunDir)) * uSunDisk * (1.0 - m) * (1.0 - cov * 0.9);
    ${c.eclair ? `// l'éclair lui-même, une ligne brisée sous les nuages
    { float k = floor(uTime * 0.42), f = fract(uTime * 0.42), a0 = hashN(k * 1.3) * 6.2832, a = atan(d.x, d.z);
      float x = mod(a - a0 + 3.1416, 6.2832) - 3.1416 + (vnoise(vec2(d.y * 30.0, k)) - 0.5) * 0.06 + (vnoise(vec2(d.y * 140.0, k + 5.0)) - 0.5) * 0.012;
      float b = (1.0 - smoothstep(0.0006, 0.0022, abs(x))) * step(d.y, 0.22) * step(0.45, hashN(k * 3.7)) * step(f, 0.12);
      c += vec3(3.0, 3.2, 4.0) * b; }` : ''}
  }
  return c;
}
`}
vec3 hazeColor(vec3 v){
  float mu = max(dot(v, uSunDir), 0.0);
  vec3 h = ${c.haze} + ${c.hsun} * pow(mu, 8.0) + vec3(0.5, 0.55, 0.7) * eclair() * 0.4;
  float m; vec3 r = relief(v, h, m);
  return v.y > -0.03 ? mix(h, r, m) : h;
}
// >>> COMPLET perspective aérienne de la passe RÉALISME, aux couleurs du monde : brume qui s'amincit avec l'altitude (intégrale exacte),
// extinction un peu plus forte dans le bleu, diffusion avant (Henyey-Greenstein) autour du soleil.
vec3 applyHaze(vec3 col, vec3 toFrag, float dist){
  float mu = dot(toFrag, uSunDir), m2 = max(mu, 0.0);
  const float B = 1.0 / 240.0;
  float dy = toFrag.y * dist;
  float k = abs(dy) * B > 1e-3 ? (1.0 - exp(-dy * B)) / (dy * B) : 1.0;
  float od = dist * ${c.hd} * exp(-max(uCam.y, 0.0) * B) * k;
  vec3 T = max(exp(-od * vec3(0.92, 1.0, 1.10)), vec3(1.0 - ${f1(c.hmax || 0.94)}));
  float hg = 0.0398 / pow(1.36 - 1.2 * mu, 1.5);
  vec3 h = ${c.haze} + ${c.hsun} * (pow(m2, 8.0) + hg * 0.35) + vec3(0.5, 0.55, 0.7) * eclair() * 0.4;
  ${c.rais ? `h += ${c.hsun} * rais(toFrag, ${f1(c.raisF || 9)}) * pow(m2, 4.0) * ${f1(c.rais * 0.8)};      // ENV-A rais de soleil dans la brume` : ''}
  return col * T + h * (1.0 - T);
}
// <<< COMPLET
vec3 ambient(vec3 n){
  return mix(${c.ambG}, ${c.ambS}, n.y * 0.5 + 0.5) + vec3(0.45, 0.5, 0.65) * eclair() * 0.5;
}
`;
}
// Lampadaires : rangées [pas, décalage, d de la tête, hauteur, intensité] ; couleur ; plus un morceau de GLSL libre (guirlandes…).
function lampesGen(rangs, couleur, plus = '') {
  if (!rangs) return 'vec3 eclairage(float s, float d, float y, vec3 N, float th){ return vec3(0.0); }\n';
  const corps = rangs.map(([p, o, dl, h, k]) => `
  { float s0 = floor((s - ${f1(o)}) / ${f1(p)} + 0.5) * ${f1(p)} + ${f1(o)};
    for (int i = -1; i <= 1; i++) e += lampe(P, vec3(${f1(dl)}, ${f1(h)}, s0 + ${f1(p)} * float(i)), Nr, ${f1(k)}); }`).join('');
  return `
vec3 lampe(vec3 P, vec3 L, vec3 N, float k){ vec3 v = L - P; float r2 = dot(v, v); return vec3(max(dot(N, v * inversesqrt(r2)), 0.0) * k / (r2 + 2.0)); }
vec3 eclairage(float s, float d, float y, vec3 N, float th){
  vec3 Nr = versRoute(N, th), P = vec3(d, y, s), e = vec3(0.0);${corps}
  vec3 c = e * ${couleur};
  ${plus}
  return c;
}
`;
}
// Sol des deux côtés : la matière vient du monde (matiere()), l'éclairage est commun.
function solGen(mat, jeter = '', emis = '') {      // COMPLET : emis = GLSL de vec3 emission(s, d, y, far)
  return HEAD + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
%COMMON%
${MATS}
${mat}
${emis}
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist, V = -I;
  vec3 Ng = normalize(cross(dFdx(vPos), dFdy(vPos)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  float y = vPos.y, a = abs(d);
  ${jeter}
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4), far = sat(max(fwd, fws) * 1.5);
  vec3 N = Ng; float gloss = 0.0;
  vec3 alb = matiere(s, d, y, Ng, N, gloss, far, dist);
  ${ID==='port'?'alb*=1.-.46*streetShade(vPos);':''}
  float vis = 1.0 - palmShadow(vec2(s, d), max(y, 0.0), sunL, tEl);
  float visH = 1.0 - heroShadow(vec2(s, d), y, sunL, tEl);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis * visH + ambient(N) * (0.55 + 0.45 * visH) + eclairage(s, d, y, N, vSDT.z));
  if (gloss > 0.0) {
    vec3 R = reflect(I, N); R.y = abs(R.y);
    float F = (0.02 + 0.6 * pow(1.0 - max(dot(N, V), 0.0), 4.0)) * gloss;
    col = mix(col, skyBase(R), F);
    ${ID==='port'?`
    if(d<39.9 && a>8. && dist<153.){
      vec3 rr=versRoute(R,vSDT.z);
      float offset=(d<0.?-15.:16.)-d;
      float plane=abs(offset)/max(.129,abs(rr.x));
      float sx=s+plane*rr.z;
      float x=abs(mod(sx,12.6)-6.1);
      float h=plane*rr.y;
      float bar=(1.-smoothstep(.13,.41,x))*(1.-smoothstep(6.,14.,h));
      float lamp=1./(1.+pow(abs(mod(sx-15.,30.)-15.),2.)*.83+.42*pow(abs(h-5.4),2.));
      col+=F*(vec3(.431,.125,.048)*bar+vec3(1.41,.84,.43)*lamp)
           *(1.-smoothstep(85.,153.,dist));
    }`:''}
  }
  ${emis ? 'col += emission(s, d, y, far);      // COMPLET' : ''}
  col+=strikeLight(vPos,N,V,gloss)*(.22+.42*gloss);
  o = enc(applyHaze(col, I, dist), 1.0);
}
`;
}
// Matières de base partagées
const MATS = `
vec3 matBord(float s, float d, float y){ return vec3(0.30, 0.29, 0.28) * (0.8 + 0.4 * vnoise(vec2(s * 2.0, d * 9.0 + y * 30.0))) * mix(0.55, 1.0, smoothstep(0.02, 0.12, y)); }
vec3 matGravier(vec2 p, vec3 c){ return c * (0.70 + 0.55 * (vnoise(p * 7.0) * 0.6 + vnoise(p * 23.0) * 0.4)); }
vec3 matHerbe(vec2 p, vec3 a, vec3 b, float far){
  float pat = fbm(p * 0.05), pat2 = fbm(p * 0.21 + 3.0);
  vec3 h = mix(a, b, pat) * (0.75 + 0.5 * pat2);
  return h * (0.85 + 0.3 * vnoise(p * 3.1) * (1.0 - far));
}
vec3 bosse(vec3 Ng, vec2 p, float k, float sc, float dist, float th){
  float e = 0.15, b0 = fbm2(p * sc), bs = fbm2((p + vec2(e, 0.0)) * sc), bd = fbm2((p + vec2(0.0, e)) * sc);
  vec3 g = vec3(bs - b0, 0.0, bd - b0) / e * k / (1.0 + dist * 0.03);
  float c = cos(th), sn = sin(th);
  return normalize(Ng - vec3(g.z * c + g.x * sn, 0.0, -g.z * sn + g.x * c));
}
float roche(vec2 p, float far){ return (0.75 + 0.35 * fbm(p * vec2(0.15, 0.3))) * (0.85 + 0.3 * vnoise(p * 1.7) * (1.0 - far)); }
`;

// --- MISTWOOD : forêt de résineux sous la pluie, à l'aube, dans le brouillard
const BRUME_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y);
  if (a < 9.0) { gloss = 0.35; return matGravier(p, vec3(0.16, 0.15, 0.14)); }
  if (a < 10.6) { gloss = 0.6; return vec3(0.04, 0.05, 0.035) * (0.7 + 0.6 * vnoise(p * 2.0)); }      // fossé plein d'eau
  // sous-bois : mousse, aiguilles, fougères, souches
  vec3 m = matHerbe(p, vec3(0.030, 0.050, 0.020), vec3(0.070, 0.080, 0.030), far);
  m = mix(m, vec3(0.11, 0.07, 0.04) * (0.7 + 0.6 * vnoise(p * 1.3)), smoothstep(0.5, 0.75, fbm(p * 0.09 + 2.0)) * 0.7);
  float pierre = smoothstep(0.72, 0.80, fbm(p * 0.3 + 7.0));
  m = mix(m, vec3(0.13, 0.14, 0.11) * roche(p, far), pierre);
  m = mix(m, vec3(0.04, 0.05, 0.03), (1.0 - smoothstep(0.55, 0.85, Ng.y)) * 0.5);
  float piste = 1.0 - smoothstep(4.8, 5.6, jctD(s));
  m = mix(m, vec3(0.12, 0.10, 0.08) * (0.8 + 0.4 * vnoise(p * 3.0)), piste);
  gloss = 0.12 + 0.3 * piste;
  N = bosse(Ng, p, 0.5, 0.8, dist, vSDT.z);
  return m;
}
`;
// --- LANTERN HOLLOW : village sous la neige, la nuit
const NEIGE_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  vec3 neige = vec3(0.78, 0.80, 0.86) * (0.88 + 0.16 * fbm(p * 0.4)) * (0.95 + 0.08 * vnoise(p * 9.0) * (1.0 - far));
  float rue = d < 0.0 ? 1.0 - smoothstep(6.6, 7.0, abs(mod(s + 60.0, 120.0) - 60.0)) : (1.0 - smoothstep(5.15, 5.45, jctD(s))) * step(12.4, d);
  if (a < 7.97) return mix(matBord(s, d, y), neige, 0.55);
  vec3 m;
  if (a < 12.6) {
    // trottoir déneigé au milieu, neige tassée sur les bords
    vec2 uv = vec2(a - 7.95, s) / 1.3; vec2 f = fract(uv);
    float j = 1.0 - min(smoothstep(0.0, 0.03 + fwidth(uv.x), min(f.x, 1.0 - f.x)), smoothstep(0.0, 0.03 + fwidth(uv.y), min(f.y, 1.0 - f.y)));
    vec3 dalle = vec3(0.16, 0.15, 0.15) * (0.85 + 0.3 * hash21(floor(uv))) * (1.0 - 0.35 * j * (1.0 - far));
    m = mix(dalle, neige, smoothstep(0.35, 0.7, fbm(p * 0.6) + smoothstep(10.5, 12.5, a) * 0.6));
    gloss = 0.25;
  } else m = neige;
  m = mix(m, vec3(0.20, 0.20, 0.22) * (0.8 + 0.3 * fbm(p * 0.5)) + neige * 0.3 * smoothstep(0.5, 0.8, vnoise(p * 0.7)), rue);
  N = bosse(Ng, p, 0.25, 0.4, dist, vSDT.z);
  return m;
}
`;
// --- CORAL CAUSEWAY : digue au milieu d'un lagon, midi
const LAGON_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y) * 1.25;
  vec3 sable = vec3(0.80, 0.74, 0.60) * (0.88 + 0.18 * fbm(p * 0.2)) * (0.93 + 0.12 * vnoise(p * 11.0) * (1.0 - far));
  // enrochement de la digue : gros blocs clairs
  vec2 q = p / vec2(1.4, 1.7); vec2 id = floor(q), f = fract(q) - 0.5;
  float bloc = 1.0 - smoothstep(0.30, 0.48, max(abs(f.x), abs(f.y)) + 0.08 * (hash21(id) - 0.5));
  vec3 enro = vec3(0.55, 0.52, 0.47) * (0.65 + 0.45 * hash21(id + 3.0)) * mix(0.45, 1.0, bloc) * roche(p, far);
  float pente = 1.0 - smoothstep(0.6, 0.9, Ng.y);
  vec3 m = mix(sable, enro, max(pente, smoothstep(8.6, 9.4, a) * (1.0 - smoothstep(14.0, 18.0, a)) * step(y, 0.0)));
  // herbe rase et sable sur les îlots
  float ile = smoothstep(0.4, 1.2, y);
  m = mix(m, matHerbe(p, vec3(0.10, 0.16, 0.05), vec3(0.22, 0.24, 0.08), far), ile * smoothstep(0.45, 0.65, fbm(p * 0.07)));
  // sous l'eau : sable clair, rides, ombres des patates de corail
  float fond = smoothstep(OCEAN_Y + 0.05, OCEAN_Y - 0.4, y);
  m = mix(m, mix(vec3(0.70, 0.68, 0.55), vec3(0.25, 0.32, 0.25), smoothstep(0.62, 0.80, fbm(p * 0.12))), fond);
  float piste = (1.0 - smoothstep(4.8, 5.6, jctD(s))) * step(-0.2, y);
  m = mix(m, vec3(0.62, 0.58, 0.50), piste);
  N = bosse(Ng, p, 0.6 * (1.0 - fond), 0.6, dist, vSDT.z);
  return m;
}
`;
// --- IRON DOCKS : port à conteneurs au crépuscule
const PORT_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  ${transverse}
  // >>> SOL bordure du port peinte en jaune et noir par tronçons, écaillée, salie au pied
  if (a < 7.97) {
    vec3 bo = matBord(s, d, y);
    float tr = step(0.5, fract(s / 1.2)), ec = smoothstep(0.35, 0.6, vnoise(p * vec2(3.0, 1.3) + y * 9.0));
    float zp = step(0.45, hash11(floor(s / 24.0) + 3.0)) * (1.0 - far);
    bo = mix(bo, mix(vec3(0.03), vec3(0.52, 0.38, 0.05), tr) * (0.8 + 0.3 * vnoise(p * 6.0)), zp * ec * 0.85 * smoothstep(0.03, 0.10, y));
    return bo * mix(0.7, 1.0, smoothstep(0.0, 0.08, y));
  }
  // dalles de béton du terre-plein posées en quinconce (une rangée sur deux décalée d'une demi-dalle : pas de damier), joints,
  // dalles fendues, taches d'huile éparses, caniveau à fente le long du trottoir, marquages jaunes, rails
  vec2 uv = p / vec2(6.0, 4.5); uv.y += 0.5 * mod(floor(uv.x), 2.0);
  vec2 f = fract(uv), idd = floor(uv);
  float j = 1.0 - min(smoothstep(0.0, 0.008 + fwidth(uv.x), min(f.x, 1.0 - f.x)), smoothstep(0.0, 0.010 + fwidth(uv.y), min(f.y, 1.0 - f.y)));
  vec3 hd = hash32(idd + 13.0);
  vec4 ground=texture(uRelief,p*.048);
  vec4 finish=texture(uGrain,p*.249);
  vec3 m = vec3(0.22, 0.21, 0.20) * (0.90 + 0.16 * hd.x) * (0.85 + 0.3 * ground.g) * (1.0 - 0.45 * j * (1.0 - far));
  m *= 1.0 - 0.45 * smoothstep(0.62, 0.78, finish.r);
  float net = 1.0 - sat(max(fwidth(d), fwidth(s)) * 5.0), gOil = 0.0;
  { // une dalle sur trois fendue d'un bord à l'autre
    float an = hd.y * 3.1416; vec2 fq = (f - 0.5 - (hd.zx - 0.5) * 0.3) * vec2(6.0, 4.5);
    float lf = abs(dot(fq, vec2(cos(an), sin(an))) + 0.12 * (vnoise(fq * 2.5 + hd.xy * 30.0) - 0.5));
    m *= 1.0 - 0.5 * (1.0 - smoothstep(0.006, 0.025 + fwidth(d) * 1.5, lf)) * step(hd.z, 0.33) * net; }
  { // taches d'huile et de gazole des engins, sur une maille tournée
    vec2 rp = mat2(0.80, 0.60, -0.60, 0.80) * p / 5.0; vec2 ci = floor(rp); vec3 h = hash32(ci + 41.0);
    vec2 dq = (fract(rp) - 0.3 - 0.4 * h.xy) * 5.0;
    float r = length(dq) / (0.3 + 0.8 * h.z) + 0.3 * (vnoise(dq * 2.2 + h.yz * 50.0) - 0.5);
    float t = (1.0 - smoothstep(0.7, 1.0 + fwidth(d), r)) * step(0.45, hash21(ci + 7.0));
    m = mix(m, vec3(0.03, 0.028, 0.026), t * (0.45 + 0.35 * (1.0 - smoothstep(0.0, 0.6, r))));
    gOil = 0.7 * t; }
  { // caniveau à fente le long du trottoir
    float cf = 1.0 - smoothstep(0.05, 0.07 + fwidth(d), abs(a - 9.1));
    m = mix(m, vec3(0.02), cf * (0.6 + 0.4 * step(0.3, fract(s / 0.5))) * (1.0 - far)); }
  // <<< SOL
  float jaune = (1.0 - smoothstep(0.08, 0.12 + fwidth(d), abs(mod(d + 6.0, 12.0) - 6.0))) * step(14.0, a) * (1.0 - far);
  m = mix(m, vec3(0.55, 0.40, 0.05), jaune * 0.85);
  float rail = 0.0;
  for (int i = 0; i < 2; i++) { float r0 = d - (16.0 + 18.0 * float(i)); rail = max(rail, (1.0 - smoothstep(0.04, 0.07 + fwidth(d), abs(abs(r0) - 0.72)))); }
  m = mix(m, vec3(0.35, 0.33, 0.32), rail * step(0.0, d) * 0.9);
  // >>> SOL la voie ferrée qui traverse la chaussée (même tracé que dans sh_world.js) continue sur les terre-pleins ; tiques des
  // travées peintes le long des lignes jaunes
  float rl = 0.0;
  { float u = s - (floor(s / JCT) + 0.5) * JCT - 28.0 - d * 0.21, uu = u - 2.3 * sign(u), fwu = fwidth(s) + fwidth(d) * 0.21;
    float tab = (1.0 - smoothstep(4.0, 4.0 + fwu, abs(u))) * step(a, 39.9);
    m = mix(m, vec3(0.16, 0.155, 0.148) * (0.85 + 0.3 * finish.a), tab * 0.8);
    rl = (1.0 - smoothstep(0.03, 0.04 + fwu, abs(abs(uu) - 0.72))) * tab;
    float go = (1.0 - smoothstep(0.02, 0.03 + fwu, abs(abs(uu) - 0.65))) * tab;
    m = mix(m, vec3(0.012), go * 0.9);
    m = mix(m, vec3(0.34, 0.32, 0.30), rl);
    float tq = (1.0 - smoothstep(0.06, 0.09 + fwidth(s), abs(mod(s + 3.0, 12.2) - 6.1))) * (1.0 - smoothstep(0.9, 1.0, abs(mod(d + 6.0, 12.0) - 6.0))) * step(14.0, a) * (1.0 - far);
    m = mix(m, vec3(0.55, 0.40, 0.05), tq * 0.75); }
  // <<< SOL
  if (d > 39.9) m = vec3(0.10, 0.10, 0.10) * roche(vec2(s, y), far);      // mur de quai
  gloss = max(0.18 + 0.4 * smoothstep(0.6, 0.75, ground.g) /* SOL */ + 0.6 * rl, gOil);
  // Hachures abrasées de la zone de levage. Les rails et les ombres
  // sont centrés sur les quatre pieds à 9 m de l'axe des grues.
  if(d>12.1 && d<39.9 && dist<155.){
    vec2 q=abs(vec2(mod(s,120.)-60.,d-25.));
    vec2 foot=q-9.;
    float close=1.-smoothstep(98.,155.,dist);
    float border=abs(max(q.x-10.92,q.y-11.06));
    float edge=1.-smoothstep(.055,.11+fwidth(s),border);
    float lines=smoothstep(.21,.33,abs(fract((s+d)*.86)-.5));
    float hatch=lines*(1.-smoothstep(.28,.41,abs(border-.58)))*smoothstep(.91,2.14,length(foot));
    float pit=1.-smoothstep(1.22,3.27,length(foot));
    float scuff=smoothstep(.22,.59,finish.g+.33*(ground.g-.47));
    m=mix(m,vec3(.65,.398,.06),scuff*max(edge,hatch*.72)*close);
    m*=1.-.52*pit*close;
    float wear=1.-smoothstep(.0,.28,abs(abs(foot.y)-.74));
    m*=1.-.41*wear*close;
    gloss+=.23*wear*close;
  }
  // >>> ENV-A flaques franches qui renvoient le couchant, traces de pneus, rouille, numéros de travée peints
  if (d < 39.9) {
    float fl=smoothstep(.531,.617,ground.r+.25*(finish.r-.5)-.19*j);
    N=normalize(N+vec3(finish.g-.5,0.,finish.b-.5)*(.194-.168*fl));
    m = mix(m, m * 0.35, fl); gloss = max(gloss, 0.92 * fl); N = normalize(mix(N, Ng, fl*.52));
    float pn = (1.0 - smoothstep(0.15, 0.30, abs(abs(mod(d, 6.0) - 3.0) - 0.9))) * smoothstep(0.4, 0.7, vnoise(vec2(d * 0.2, s * 0.05))) * step(12.5, a);
    m *= 1.0 - 0.25 * pn * (1.0 - far);
    m = mix(m, m * vec3(1.3, 0.85, 0.6), smoothstep(0.65, 0.85, ground.a*.43+.66*finish.g) * 0.6);
    vec2 bq = vec2(mod(s, 24.0) - 12.0, d - 13.2);
    float num = step(abs(bq.x), 0.8) * step(abs(bq.y), 0.45) * step(0.3, hash21(floor(vec2(s / 24.0, fract(bq.x * 2.0 + 0.5) * 2.0)))) * step(0.0, d) * (1.0 - far);
    m = mix(m, vec3(0.62, 0.58, 0.50), num * 0.7);
  }
  // <<< ENV-A
  return m;
}
`;
// --- AMBER VALE : vignes et collines d'automne
const AUTOMNE_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y);
  if (a < 9.0) return matGravier(p, vec3(0.26, 0.22, 0.17));
  vec3 herbe = matHerbe(p, vec3(0.10, 0.11, 0.035), vec3(0.20, 0.17, 0.05), far);
  vec3 m = herbe;
  if (d > 11.5) {
    // rangs de vigne parallèles à la route : feuillage or, rouge et vert, allées de terre
    float r = d * 0.55 + 0.6 * sin(s * 0.004);
    float rang = smoothstep(0.30, 0.42, abs(fract(r) - 0.5));
    vec3 feuille = mix(vec3(0.36, 0.20, 0.04), vec3(0.42, 0.10, 0.05), smoothstep(0.4, 0.7, fbm(p * 0.03 + 9.0)));
    feuille = mix(feuille, vec3(0.16, 0.16, 0.04), smoothstep(0.55, 0.8, fbm(p * 0.05)));
    feuille *= 0.75 + 0.5 * vnoise(p * vec2(3.0, 0.8));
    vec3 terre = vec3(0.22, 0.15, 0.10) * (0.8 + 0.4 * vnoise(p * 2.0));
    vec3 vigne = mix(feuille, terre, rang * (1.0 - far * 0.8));
    vigne = mix(vigne, mix(feuille, terre, 0.35), far);
    m = mix(herbe, vigne, smoothstep(11.5, 13.0, d) * step(-2.5, y - OCEAN_Y - 3.0));
    N = normalize(Ng + versRoute(vec3(sin(fract(r) * 6.283) * 0.35, 0.0, 0.0), -vSDT.z) * (1.0 - far));
  } else {
    // pré, chemins, feuilles mortes
    m = mix(m, vec3(0.32, 0.16, 0.05) * (0.7 + 0.6 * vnoise(p * 4.0)), step(0.82, vnoise(p * 1.6)) * (1.0 - far) * 0.6);
    N = bosse(Ng, p, 0.4, 0.5, dist, vSDT.z);
  }
  // berges et lit de la rivière sous les ponts de pierre
  float bas = smoothstep(OCEAN_Y + 2.5, OCEAN_Y + 0.3, y);
  m = mix(m, vec3(0.22, 0.20, 0.16) * roche(p, far), bas);
  float piste = 1.0 - smoothstep(4.8, 5.6, jctD(s));
  m = mix(m, vec3(0.36, 0.30, 0.22) * (0.85 + 0.3 * vnoise(p * 3.0)), piste * step(OCEAN_Y + 1.0, y));
  return m;
}
`;
// --- STORM FLATS : désert de sel sous l'orage
const SEL_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y) * 1.4;
  // croûte de sel : polygones à bourrelets, poussière, traces
  vec2 q = p * 0.42;
  vec2 g = floor(q), f = fract(q);
  float md = 9.0, md2 = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), r = o + hash32(g + o).xy - f;
    float dd = dot(r, r);
    if (dd < md) { md2 = md; md = dd; } else if (dd < md2) md2 = dd;
  }
  float bord = 1.0 - smoothstep(0.0, 0.06 + far * 0.3, sqrt(md2) - sqrt(md));
  vec3 m = vec3(0.78, 0.77, 0.76) * (0.90 + 0.12 * fbm(p * 0.05)) * (0.94 + 0.08 * vnoise(p * 6.0) * (1.0 - far));
  m = mix(m, vec3(0.92, 0.92, 0.91), bord * (1.0 - far) * 0.8);
  m = mix(m, vec3(0.55, 0.52, 0.48), smoothstep(8.0, 9.2, a) * (1.0 - smoothstep(9.2, 12.0, a)) * 0.6);
  float piste = 1.0 - smoothstep(4.8, 5.6, jctD(s));
  m = mix(m, vec3(0.50, 0.47, 0.42), piste * 0.6);
  gloss = 0.08 + 0.5 * smoothstep(OCEAN_Y + 0.06, OCEAN_Y + 0.01, y);
  N = normalize(Ng + vec3(0.0, 0.0, 0.0));
  return m;
}
`;
// >>> COMPLET cinq mondes de plus : matières du sol, ciels, lumière
// --- TERRACE RISE : rizières noyées en terrasses, diguettes d'herbe, pousses de riz en rangs, brume du matin
const TERRASSES_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y);
  if (a < 9.0) return matGravier(p, vec3(0.26, 0.22, 0.17));
  vec3 herbe = matHerbe(p, vec3(0.06, 0.10, 0.025), vec3(0.14, 0.18, 0.04), far);
  if (a < 11.2) { N = bosse(Ng, p, 0.4, 0.6, dist, vSDT.z); return mix(herbe, vec3(0.20, 0.15, 0.09), 0.35); }
  float plat = smoothstep(0.93, 0.99, Ng.y);
  // eau des rizières : miroir sombre, rangs de jeunes pousses qui se fondent au loin
  float rang = 1.0 - smoothstep(0.10, 0.22 + fwidth(s) * 2.0, abs(fract(s / 0.45) - 0.5));
  float plant = rang * step(0.35, vnoise(p * vec2(9.0, 2.0))) * (1.0 - far);
  vec3 eau = vec3(0.035, 0.050, 0.035) * (0.8 + 0.4 * fbm(p * 0.08));
  vec3 riz = mix(vec3(0.10, 0.22, 0.05), vec3(0.22, 0.30, 0.06), vnoise(p * 3.0));
  float pousse = smoothstep(0.55, 0.75, fbm(vec2(a * 0.11, s * 0.008)));      // certaines terrasses déjà vertes
  vec3 m = mix(eau, riz, max(plant * 0.7, pousse * mix(0.75, 0.9, far)));
  gloss = plat * (1.0 - pousse * 0.85) * (1.0 - plant * 0.6);
  // diguettes (bord des marches) : terre et herbe
  m = mix(mix(herbe * vec3(1.1, 0.95, 0.8), vec3(0.11, 0.09, 0.065) * roche(p, far), 0.55), m, plat);
  N = mix(bosse(Ng, p, 0.6, 0.7, dist, vSDT.z), Ng, plat);
  float piste = 1.0 - smoothstep(4.8, 5.6, jctD(s));
  m = mix(m, vec3(0.30, 0.25, 0.18) * (0.85 + 0.3 * vnoise(p * 3.0)), piste);
  gloss *= 1.0 - piste;
  return m;
}
`;
// --- EMBER COAST : basalte, sable noir mouillé, fissures de lave et chenal rougeoyant
const BRAISE_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y) * 0.6;
  if (a < 9.0) return matGravier(p, vec3(0.06, 0.055, 0.05));
  vec3 bas = vec3(0.030, 0.028, 0.028) * roche(p * 1.3, far) * (0.8 + 0.4 * vnoise(p * 5.0));
  if (d > 0.0) {
    // sable noir, mouillé et brillant près de l'eau
    vec3 sable = vec3(0.045, 0.042, 0.040) * (0.85 + 0.25 * vnoise(p * 9.0) * (1.0 - far));
    float mouille = smoothstep(OCEAN_Y + 1.2, OCEAN_Y + 0.1, y);
    gloss = 0.1 + 0.7 * mouille;
    N = bosse(Ng, p, 0.3 * (1.0 - mouille), 0.5, dist, vSDT.z);
    return mix(mix(sable, bas, smoothstep(0.55, 0.75, fbm(p * 0.05))), sable * 0.6, mouille);
  }
  N = bosse(Ng, p, 0.9, 0.35, dist, vSDT.z);
  float piste = 1.0 - smoothstep(4.8, 5.6, jctD(s));
  return mix(bas, vec3(0.08, 0.075, 0.07), piste);
}
`;
const BRAISE_EMIS = `
vec3 emission(float s, float d, float y, float far){
  if (d > -11.0) return vec3(0.0);
  vec2 p = vec2(d, s);
  // fissures du champ de lave (réseau de Voronoï lissé), qui pulsent lentement
  float fis;
  if (uQ > 0.5) {
    vec2 q = p * 0.18, g = floor(q), f = fract(q);
    float md = 9.0, md2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j)), r = o + hash32(g + o).xy - f;
      float dd = dot(r, r);
      if (dd < md) { md2 = md; md = dd; } else if (dd < md2) md2 = dd;
    }
    fis = 1.0 - smoothstep(0.0, 0.05 + far * 0.25, sqrt(md2) - sqrt(md));
  } else fis = 1.0 - smoothstep(0.0, 0.03 + far * 0.2, abs(vnoise(p * 0.25) - 0.5));      // qualité basse : fissures en bruit simple
  float zone = smoothstep(0.45, 0.70, fbm(p * 0.02 + 3.0));
  float puls = 0.7 + 0.3 * sin(uTime * 0.9 + fbm(p * 0.1) * 6.0);
  vec3 e = vec3(1.0, 0.26, 0.04) * fis * zone * puls * 1.6;
  // le chenal de lave : surface qui coule vers l'avant, croûte sombre qui se déchire
  float ch = smoothstep(-0.9, -1.25, y) * step(-48.5, d) * step(d, -37.5);
  float fl = fbm(vec2(d * 0.35, s * 0.06 - uTime * 0.25)) ;
  float croute = smoothstep(0.50, 0.62, fbm(vec2(d * 0.6, s * 0.15 - uTime * 0.4)));
  e += ch * mix(vec3(1.6, 0.55, 0.08), vec3(0.20, 0.03, 0.01), croute) * (0.6 + 0.8 * fl);
  return e;
}
`;
// --- GLASS DISTRICT : dalles de trottoir mouillées, pelouse, allées claires
const CENTRE_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  if (a < 7.97) return matBord(s, d, y) * 1.3;
  vec2 uv = vec2(a - 7.95, s) / vec2(1.2, 0.6); vec2 f = fract(uv);
  float j = 1.0 - min(smoothstep(0.0, 0.03 + fwidth(uv.x), min(f.x, 1.0 - f.x)), smoothstep(0.0, 0.05 + fwidth(uv.y), min(f.y, 1.0 - f.y)));
  vec3 dalle = vec3(0.36, 0.35, 0.33) * (0.85 + 0.25 * hash21(floor(uv))) * (1.0 - 0.35 * j * (1.0 - far));
  float flaque = smoothstep(0.58, 0.66, fbm(p * 0.22 + 4.0));
  gloss = 0.22 + 0.6 * flaque;
  vec3 m = mix(dalle, dalle * 0.45, flaque);
  if (d > 13.9 && d < 24.0) {
    float rue = 1.0 - smoothstep(6.6, 7.0, abs(mod(s + 60.0, 120.0) - 60.0));
    vec3 h = matHerbe(p, vec3(0.05, 0.11, 0.025), vec3(0.09, 0.16, 0.035), far);
    float allee = 1.0 - smoothstep(1.1, 1.3, abs(d - 19.0));
    m = mix(mix(h, vec3(0.42, 0.40, 0.36) * (0.85 + 0.3 * vnoise(p * 6.0)), allee), m, rue);
    gloss *= mix(0.15, 1.0, max(rue, allee));
  }
  return m;
}
`;
// --- AURORA REACH : neige, glace du fjord (fissures, neige soufflée), rochers
const AURORE_MAT = `
vec3 matiere(float s, float d, float y, vec3 Ng, inout vec3 N, inout float gloss, float far, float dist){
  float a = abs(d); vec2 p = vec2(d, s);
  vec3 neige = vec3(0.80, 0.83, 0.90) * (0.88 + 0.14 * fbm(p * 0.3)) * (0.95 + 0.08 * vnoise(p * 9.0) * (1.0 - far));
  if (a < 7.97) return mix(matBord(s, d, y), neige, 0.6);
  if (d > 0.0 && y < -1.85) {
    // glace : bleu sombre poli, fissures blanches, congères qui filent avec le vent
    float fis = 0.0;
    if (uQ > 0.5) {
      vec2 q = p * 0.12, g = floor(q), fq = fract(q);
      float md = 9.0, md2 = 9.0;
      for (int jj = -1; jj <= 1; jj++) for (int i = -1; i <= 1; i++) {
        vec2 o = vec2(float(i), float(jj)), r = o + hash32(g + o).xy - fq;
        float dd = dot(r, r);
        if (dd < md) { md2 = md; md = dd; } else if (dd < md2) md2 = dd;
      }
      fis = 1.0 - smoothstep(0.0, 0.03 + far * 0.2, sqrt(md2) - sqrt(md));
    }
    vec3 glace = vec3(0.10, 0.16, 0.22) * (0.8 + 0.3 * fbm(p * 0.04));
    float cong = smoothstep(0.45, 0.70, fbm(vec2(d * 0.05, s * 0.012) + vec2(0.0, d * 0.002)));
    glace = mix(glace, vec3(0.55, 0.62, 0.70), fis * 0.6 * (1.0 - far));
    gloss = 0.55 * (1.0 - cong);
    return mix(glace, neige, cong);
  }
  float roc = smoothstep(0.70, 0.78, fbm(p * 0.08 + 5.0)) * (1.0 - smoothstep(0.85, 0.95, Ng.y) * 0.5);
  vec3 m = mix(neige, vec3(0.07, 0.07, 0.08) * roche(p, far), roc);
  N = bosse(Ng, p, 0.25, 0.4, dist, vSDT.z);
  float piste = 1.0 - smoothstep(4.8, 5.6, jctD(s));
  m = mix(m, vec3(0.42, 0.44, 0.48), piste * 0.5);
  return m;
}
`;
// morceaux de ciel en plus (dans skyFull, au-dessus de l'horizon)
const AURORE_CIEL_PLUS = `
    // aurores : rideaux verts qui ondulent, frange violette en haut, rayons verticaux qui bougent
    { vec2 pa = d.xz / (d.y + 0.08);
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float x = pa.x * (0.55 + 0.2 * fi) + pa.y * (0.25 - 0.4 * fi) + fbm(pa * 0.18 + vec2(uTime * 0.015, fi * 7.0)) * 3.2 + fi * 2.1;
        float band = exp(-abs(sin(x)) * 7.0);
        float ray = 0.45 + 0.55 * vnoise(vec2(x * 9.0 + uTime * 0.25, fi * 3.0));
        float hgt = smoothstep(0.04, 0.16, d.y) * (1.0 - smoothstep(0.45 + 0.15 * fi, 0.85, d.y));
        vec3 ac = mix(vec3(0.05, 0.75, 0.32), vec3(0.45, 0.12, 0.75), smoothstep(0.22, 0.55, d.y));
        c += ac * band * ray * hgt * (0.85 - 0.3 * fi) * (1.0 - cov * 0.8);
      } }`;
const BRAISE_CIEL_PLUS = `
    // panache du volcan : colonne de cendre éclairée par-dessous
    { float az = atan(d.x, d.z), a0 = 2.2;
      float da = mod(az - a0 + 3.1416, 6.2832) - 3.1416;
      float w = 0.05 + d.y * 0.9;
      float col = exp(-da * da / (w * w)) * smoothstep(0.035, 0.06, d.y) * (1.0 - smoothstep(0.25, 0.6, d.y));
      float n = fbm(vec2(da * 9.0, d.y * 12.0 - uTime * 0.08));
      c = mix(c, mix(vec3(0.05, 0.035, 0.04), vec3(0.9, 0.25, 0.05) * 1.4, exp(-(d.y - 0.04) * 14.0)), col * smoothstep(0.35, 0.65, n) * 0.9); }`;
// <<< COMPLET
// >>> ENV-A outils de ciel des mondes enrichis : rais de soleil, cumulus d'horizon, éoliennes, montgolfières, fumées d'usine,
// projecteurs de la ville, avion qui clignote. Tout est calculé en direction (comme le relief lointain), donc presque gratuit.
const ENV_A_OUTILS = `
float rais(vec3 d, float fq){
  vec3 sd = uSunDir;
  vec3 t1 = normalize(cross(sd, vec3(0.0, 1.0, 0.0))), t2 = cross(t1, sd);
  vec2 q = vec2(dot(d, t1), dot(d, t2));
  vec2 a = q / max(length(q), 1e-4);
  float n = vnoise(a * fq + vec2(uTime * 0.03, 1.7)) * 0.65 + vnoise(a * fq * 2.9 + vec2(7.0, -uTime * 0.04)) * 0.35;
  return smoothstep(0.30, 0.90, n);
}
vec4 cumulus(vec3 d, float hmax, vec3 lit, vec3 sombre, float graine){
  if (d.y < -0.012 || d.y > hmax * 1.35) return vec4(0.0);
  vec2 dz = normalize(d.xz + vec2(1e-5));
  float h = hmax * (fbm(dz * 1.7 + graine) * 2.8 - 1.0);
  h += hmax * 0.45 * (fbm(dz * 6.5 + graine + 3.0) - 0.5) + hmax * 0.30 * (fbm(dz * 17.0 + graine) - 0.5);
  if (h <= 0.004) return vec4(0.0);
  float y = max(d.y, 0.0);
  float n = fbm(dz * 26.0 + vec2(y * 70.0, -y * 45.0) + graine);
  float n2 = vnoise(dz * 90.0 + vec2(y * 200.0, 0.0));
  float h2 = h * (0.86 + 0.28 * n) + hmax * 0.02 * (n2 - 0.5);
  float mask = smoothstep(0.0, 0.0025, h2 - y) * smoothstep(-0.012, 0.004, d.y);
  if (mask <= 0.0) return vec4(0.0);
  float t = sat(y / h2);
  vec2 sl = normalize(uSunDir.xz);
  float face = dot(dz, sl);
  float bosse = sat(0.5 + (n - 0.5) * 2.2);
  vec3 col = mix(sombre, lit, sat(0.15 + 0.85 * t * (0.45 + 0.75 * bosse)));
  col *= mix(1.0, 0.58, smoothstep(0.35, 0.95, face));
  float rim = 1.0 - smoothstep(0.0, 0.0045, h2 - y);
  col += lit * rim * (0.5 + 1.8 * pow(max(face, 0.0), 6.0));
  return vec4(col, mask);
}
float eoliennes(vec3 d, float N, float dens){
  vec2 dz = normalize(d.xz + vec2(1e-5));
  float az = atan(dz.x, dz.y);
  float x = az * N / 6.2832, k = floor(x);
  if (hashN(k * 3.7 + 1.0) > dens) return 0.0;
  float dk = 0.55 + 0.9 * hashN(k * 5.1);
  vec2 p = vec2((x - k - 0.5 - (hashN(k * 9.1) - 0.5) * 0.4) * 6.2832 / N, d.y + 0.002);
  float S = 0.016 * dk, m = 0.0;
  float tw = 0.00075 * dk * (1.0 - 0.5 * p.y / S);
  if (p.y > 0.0 && p.y < S && abs(p.x) < tw) m = 1.0;
  vec2 c = p - vec2(0.0, S);
  float r = length(c), R = S * 0.64;
  float ang = atan(c.y, c.x) - uTime * (0.8 + 0.5 * hashN(k * 2.3)) - k;
  float sec = mod(ang, 2.0944) - 1.0472;
  float w = 0.0011 * dk * (1.0 - r / R) * smoothstep(0.0, R * 0.15, r) + 0.00025;
  if (r < R && abs(sec) * r < w && abs(sec) < 1.0) m = 1.0;
  if (r < 0.0010 * dk) m = 1.0;
  return m;
}
vec3 montgolfieres(vec3 d, vec3 c, vec3 haze){
  vec2 dz = normalize(d.xz + vec2(1e-5));
  vec2 sl = normalize(uSunDir.xz);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float a0 = hashN(fi * 3.1 + 2.0) * 6.2832 + uTime * 0.0025 * (0.5 + hashN(fi));
    vec2 b = vec2(sin(a0), cos(a0));
    if (dot(dz, b) < 0.9) continue;
    float el = 0.035 + 0.11 * hashN(fi * 7.7) + 0.003 * sin(uTime * 0.25 + fi * 2.0);
    float r = 0.006 + 0.008 * hashN(fi * 5.3);
    vec2 p = vec2(dz.x * b.y - dz.y * b.x, d.y - el) / r;
    float wq = 1.0 - 0.42 * max(-p.y, 0.0);
    bool env = p.y > 0.0 ? length(p) < 1.0 : (abs(p.x) < wq * sqrt(max(1.0 - p.y * p.y * 0.25, 0.0)) && p.y > -1.35);
    bool pan = abs(p.x) < 0.17 && p.y < -1.62 && p.y > -1.92;
    bool cor = abs(abs(p.x) - 0.17 - 0.30 * (p.y + 1.62) / 0.27) < 0.035 && p.y > -1.62 && p.y < -1.35;
    if (env || pan || cor) {
      float g = floor((p.x / max(wq, 0.3)) * 3.0 + 3.0);
      vec3 ca = mix(vec3(0.85, 0.12, 0.08), vec3(0.95, 0.70, 0.10), step(0.5, hashN(fi * 9.0)));
      vec3 cb = mix(vec3(0.92, 0.90, 0.85), vec3(0.10, 0.25, 0.60), step(0.5, hashN(fi * 13.0)));
      vec3 col = mod(g, 2.0) < 0.5 ? ca : cb;
      float side = dot(vec2(b.y, -b.x), sl);
      float sh = 0.45 + 0.65 * sat(0.5 + p.x * sign(side) * 0.6 + 0.2 * p.y);
      col *= sh * 1.6;
      if (pan || cor) col = vec3(0.10, 0.07, 0.05);
      return mix(col, haze, 0.25 + 0.3 * (1.0 - el * 6.0));
    }
  }
  return c;
}
vec3 fumees(vec3 d, vec3 c, vec3 lit, vec3 sombre, float graine){
  vec2 dz = normalize(d.xz + vec2(1e-5));
  float az = atan(dz.x, dz.y);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float a0 = hashN(fi * 4.3 + graine) * 6.2832;
    float da = mod(az - a0 + 3.1416, 6.2832) - 3.1416;
    if (abs(da) > 0.5) continue;
    float hc = 0.010 + 0.010 * hashN(fi * 2.9 + graine);
    // la cheminée, son feu rouge, la torchère de la première
    if (d.y < hc && abs(da) < 0.0011 + 0.0004 * (hc - d.y) / hc) c = mix(vec3(0.05, 0.045, 0.05), c, 0.35);
    if (abs(d.y - hc) < 0.0012 && abs(da) < 0.0016) c += vec3(2.0, 0.2, 0.1) * step(0.5, fract(uTime * 0.8 + fi * 0.3));
    float y = d.y - hc;
    if (y < 0.0 || y > 0.30) continue;
    float cx = 0.55 * pow(y, 1.25) * (hashN(fi * 6.1) < 0.5 ? 1.0 : -1.0);
    float w = 0.0018 + 0.30 * y;
    float n = fbm(vec2(da * 55.0 - uTime * 0.05, y * 40.0 - uTime * 0.18) + fi * 7.0);
    float dens = (1.0 - smoothstep(0.0, w, abs(da - cx) + (n - 0.5) * w * 1.1)) * (1.0 - smoothstep(0.06, 0.28, y)) * smoothstep(0.0, 0.004, y);
    vec3 sc = mix(sombre, lit, sat(n * 1.3 - 0.1 + y * 2.0));
    if (i == 0 && y < 0.0035 && abs(da) < 0.0025) c += vec3(6.0, 2.4, 0.6) * (0.6 + 0.4 * vnoise(vec2(uTime * 9.0, 0.0)));
    c = mix(c, sc, dens * 0.8);
  }
  return c;
}
vec3 projecteurs(vec3 d){
  vec3 e = vec3(0.0);
  vec2 dz = normalize(d.xz + vec2(1e-5));
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float a0 = hashN(fi * 5.7 + 3.0) * 6.2832;
    vec2 b = vec2(sin(a0), cos(a0));
    if (dot(dz, b) < 0.2) continue;
    vec2 p = vec2(dz.x * b.y - dz.y * b.x, d.y + 0.004);
    float th = 0.55 * sin(uTime * (0.21 + 0.07 * fi) + fi * 2.0);
    vec2 v = vec2(sin(th), cos(th));
    float al = dot(p, v);
    if (al <= 0.0) continue;
    float pe = abs(p.x * v.y - p.y * v.x);
    float w = 0.0015 + al * 0.045;
    vec3 cl = i == 2 ? vec3(0.9, 0.35, 1.0) : i == 4 ? vec3(0.3, 0.9, 1.0) : vec3(0.75, 0.82, 1.0);
    e += cl * exp(-pe * pe / (w * w)) * smoothstep(0.0, 0.03, al) * exp(-al * 1.8) * 0.30;
  }
  return e;
}
vec3 avion(vec3 d){
  vec2 dz = normalize(d.xz + vec2(1e-5));
  float t = uTime * 0.012;
  float a0 = t * 6.2832 + 1.3;
  vec2 b = vec2(sin(a0), cos(a0));
  float el = 0.16 + 0.02 * sin(t * 3.0);
  vec2 p = vec2(dz.x * b.y - dz.y * b.x, d.y - el);
  if (dot(dz, b) < 0.9) return vec3(0.0);
  float r = length(p);
  vec3 e = vec3(3.0, 0.2, 0.1) * (1.0 - smoothstep(0.0006, 0.0014, length(p - vec2(-0.003, 0.0)))) * (0.6 + 0.4 * step(0.5, fract(uTime * 0.9)));
  e += vec3(4.0) * (1.0 - smoothstep(0.0006, 0.0016, r)) * step(fract(uTime * 1.1), 0.08);
  e += vec3(1.6, 1.5, 1.3) * (1.0 - smoothstep(0.0004, 0.0010, length(p - vec2(0.004, -0.0003))));
  return e;
}
`;
// <<< ENV-A
// ---------------------------------------------------------------------------------------------------------------------
// Réglages par monde
// ---------------------------------------------------------------------------------------------------------------------
const G = {
  neon: { sunE: 'vec3(0.10, 0.12, 0.19)', ciel: ENV_A_OUTILS /* ENV-A */ + NEON_CIEL, droite: NEON_SOL(1), gauche: NEON_SOL(-1),
    asphalte: 'vec3(0.040, 0.038, 0.040)', zebre: 'mod(s + 60.0, 120.0) - 60.0', eau: 'mix(vec3(0.010, 0.014, 0.020), vec3(0.002, 0.004, 0.008), sat(shallow))' },
  alpes: { sunE: 'vec3(1.85, 1.70, 1.50)', ciel: ALPES_CIEL, droite: ALPES_DROITE, gauche: ALPES_GAUCHE,
    asphalte: 'vec3(0.068, 0.067, 0.066)', zebre: '(s > 480.0 ? mod(s + 480.0, 960.0) - 480.0 : 999.0)', eau: 'mix(vec3(0.06, 0.25, 0.26), vec3(0.012, 0.075, 0.10), sat(shallow))' },
  canyon: { sunE: 'vec3(1.99, 1.48, 1.02)', ciel: ENV_A_OUTILS /* ENV-A */ + CANYON_CIEL, droite: CANYON_SOL, gauche: CANYON_SOL,
    asphalte: 'vec3(.096,.089,.082)', zebre: '(s > 480.0 ? mod(s + 480.0, 960.0) - 480.0 : 999.0)', eau: 'mix(vec3(0.16, 0.18, 0.10), vec3(0.05, 0.09, 0.07), sat(shallow))' },
};
// seconde série
const JUNC = '(s > 480.0 ? mod(s + 480.0, 960.0) - 480.0 : 999.0)';
const L_SODIUM = 'vec3(1.0, 0.64, 0.34)';
Object.assign(G.neon, { caniveau: 1, mouille: 1, phares: 1, routeLampes: [[40, 6, -6.5, 7.4], [40, 26, 6.6, 7.56]] });
G.brume = { sunE: 'vec3(0.80, 0.60, 0.44)', pluie: 1, phares: 1, mouille: 1,
  ciel: cielGen({ zen: 'vec3(0.30, 0.34, 0.40)', hor: 'vec3(0.52, 0.52, 0.53)', zexp: 2.0, g1: 'vec3(0.6, 0.42, 0.28)', g2: 'vec3(1.0, 0.7, 0.4)', g3: 'vec3(4.0, 3.0, 2.0)',
    cov: [0.30, 0.55], cdark: 'vec3(0.28, 0.30, 0.33)', clit: 'vec3(0.52, 0.52, 0.54)', csun: 'vec3(0.6, 0.45, 0.3)', cop: 0.95, disque: 'vec3(6.0, 4.5, 3.0)',
    haze: 'vec3(0.47, 0.49, 0.51)', hsun: 'vec3(0.55, 0.40, 0.25)', hd: '0.0052', hmax: 0.97, ambG: 'vec3(0.20, 0.21, 0.20)', ambS: 'vec3(0.34, 0.37, 0.42)',
    relief: [{ base: 0.0, amp: 0.07, sc: 2.0, off: 4, sharp: 1.3, col: 'vec3(0.05, 0.07, 0.06)', brume: 0.75 }] }) + lampesGen(null),
  mat: BRUME_MAT, asphalte: 'vec3(0.048, 0.048, 0.049)', zebre: JUNC, eau: 'mix(vec3(0.05, 0.07, 0.07), vec3(0.02, 0.03, 0.03), sat(shallow))',
  arbre: ['vec3(0.010, 0.022, 0.014)', 'vec3(0.022, 0.044, 0.024)', 'vec3(0.04, 0.06, 0.03)', '0.0'] };
G.neige = { sunE: 'vec3(0.12, 0.14, 0.22)', flocons: 1, phares: 1, nuit: 1, toitNeige: 1,
  ciel: cielGen({ zen: 'vec3(0.006, 0.008, 0.020)', hor: 'vec3(0.06, 0.05, 0.065)', zexp: 5.0, g1: 'vec3(0.02, 0.025, 0.04)', g2: 'vec3(0.08, 0.09, 0.12)',
    cov: [0.50, 0.70], cdark: 'vec3(0.02, 0.02, 0.03)', clit: 'vec3(0.05, 0.05, 0.07)', csun: 'vec3(0.05, 0.05, 0.07)', cop: 0.7, etoiles: 1, disque: 'vec3(2.5, 2.6, 2.8)',
    haze: 'vec3(0.050, 0.048, 0.062)', hsun: 'vec3(0.02, 0.02, 0.03)', hd: '0.0016', ambG: 'vec3(0.06, 0.06, 0.08)', ambS: 'vec3(0.05, 0.06, 0.10)',
    relief: [{ base: 0.0, amp: 0.12, sc: 1.8, off: 21, sharp: 1.8, col: 'vec3(0.10, 0.11, 0.14)', neige: 1, brume: 0.45 }] })
    + lampesGen([[30, 5, -6.5, 7.4, 24], [30, 20, 6.6, 7.56, 24]], 'vec3(1.0, 0.70, 0.42)',
      'float gs = abs(mod(s - 12.0, 30.0) - 15.0); c += vec3(1.0, 0.62, 0.30) * 0.35 * exp(-gs * gs * 0.08) * step(a_abs(d), 9.0) * max(Nr.y, 0.0);'.replace('a_abs', 'abs')),
  mat: NEIGE_MAT, asphalte: 'vec3(0.060, 0.060, 0.066)', zebre: 'mod(s + 60.0, 120.0) - 60.0', caniveau: 1, eau: 'vec3(0.01, 0.012, 0.02)',
  routeLampes: [[30, 5, -6.5, 7.4], [30, 20, 6.6, 7.56]],
  routePlus: 'alb = mix(alb, vec3(0.74, 0.76, 0.82) * (0.85 + 0.2 * fbm(vec2(d * 0.8, s * 0.15))), max(smoothstep(4.6, 7.0, lane), smoothstep(0.5, 0.75, fbm(vec2(d * 0.5, s * 0.06))) * (1.0 - track) * 0.6)); gloss *= 0.6;',
  arbre: ['vec3(0.010, 0.024, 0.016)', 'vec3(0.020, 0.040, 0.024)', 'vec3(0.03, 0.05, 0.03)', '1.4'] };
G.lagon = { sunE: 'vec3(2.0, 1.92, 1.78)',
  ciel: cielGen({ zen: 'vec3(0.10, 0.30, 0.70)', hor: 'vec3(0.62, 0.78, 0.90)', zexp: 3.5, g1: 'vec3(0.5, 0.5, 0.45)', g2: 'vec3(2.0, 2.0, 1.8)', g3: 'vec3(20.0, 19.0, 17.0)',
    cov: [0.60, 0.72], cdark: 'vec3(0.55, 0.60, 0.68)', clit: 'vec3(1.35, 1.35, 1.32)', csun: 'vec3(1.0, 1.0, 0.9)', disque: 'vec3(80.0, 78.0, 70.0)',
    haze: 'vec3(0.62, 0.76, 0.88)', hsun: 'vec3(0.3, 0.3, 0.25)', hd: '0.00035', ambG: 'vec3(0.40, 0.44, 0.38)', ambS: 'vec3(0.32, 0.42, 0.58)',
    relief: [{ base: -0.004, amp: 0.05, sc: 1.2, off: 33, sharp: 1.2, col: 'vec3(0.06, 0.12, 0.06)', brume: 0.5 }] }) + lampesGen(null),
  mat: LAGON_MAT, jeter: 'if (a < 9.6 && a > 8.0 && y < -0.4) discard;', asphalte: 'vec3(0.085, 0.082, 0.078)', zebre: JUNC, eau: 'vec3(0.05, 0.42, 0.44)',
  routePlus: 'alb = mix(alb, vec3(0.62, 0.57, 0.46), smoothstep(6.4, 7.4, lane) * smoothstep(0.45, 0.7, fbm(vec2(d * 1.2, s * 0.08))));' };
// >>> ENV-A IRON DOCKS : soleil couchant bas devant les portiques (contre-jour), ciel orange et violet, rais dans la brume du port,
// cheminées d'usine et panaches de fumée sur l'horizon (torchère), lune de lumière sodium ; mêmes réglages de route.
G.port = { sunE: 'vec3(.77,.55,.34)', phares: 1, nuit: 1, mouille: 0.4,
  ciel: ENV_A_OUTILS + cielGen({ zen: 'vec3(.044,.058,.106)', hor: 'vec3(.31,.243,.264)', zexp: 5.0, g1: 'vec3(1.1, 0.40, 0.16)', g2: 'vec3(3.2, 1.1, 0.35)', g3: 'vec3(26.0, 9.0, 3.0)',
    cov: [0.50, 0.68], cdark: 'vec3(.067,.064,.096)', clit: 'vec3(.54,.356,.28)', csun: 'vec3(2.6, 0.9, 0.3)', disque: 'vec3(40.0, 14.0, 4.0)',
    haze: 'vec3(.133,.152,.185)', hsun: 'vec3(.75,.36,.15)', hd: '0.0012', ambG: 'vec3(.122,.096,.081)', ambS: 'vec3(.154,.161,.193)',
    rais: 0.7, raisF: 13,
    relief: [{ ville: 1, base: -0.002, amp: 0.035, sc: 1.2, off: 7, col: 'vec3(0.04, 0.035, 0.05)', fen: 'vec3(1.2, 0.75, 0.40)', brume: 0.35 }],
    basePlus: '' })
    + lampesGen([[40, 6, -6.5, 7.4, 30], [40, 26, 6.6, 7.56, 30], [60, 30, -15.0, 24.0, 260], [60, 0, 26.0, 24.0, 200]], 'vec3(.87,.641,.39)'),
  mat: PORT_MAT, asphalte: 'vec3(0.050, 0.050, 0.052)', zebre: JUNC, eau: 'mix(vec3(0.03, 0.05, 0.07), vec3(0.01, 0.02, 0.03), sat(shallow))',
  routeLampes: [[40, 6, -6.5, 7.4], [40, 26, 6.6, 7.56]] };
// <<< ENV-A
G.automne = { sunE: 'vec3(2.0, 1.55, 1.0)',
  ciel: cielGen({ zen: 'vec3(0.20, 0.33, 0.62)', hor: 'vec3(0.75, 0.70, 0.62)', zexp: 3.0, g1: 'vec3(1.0, 0.75, 0.45)', g2: 'vec3(3.0, 2.2, 1.2)', g3: 'vec3(20.0, 16.0, 10.0)',
    cov: [0.55, 0.68], cdark: 'vec3(0.45, 0.40, 0.42)', clit: 'vec3(1.25, 1.12, 0.95)', csun: 'vec3(2.0, 1.4, 0.8)', disque: 'vec3(80.0, 66.0, 45.0)',
    haze: 'vec3(0.66, 0.62, 0.58)', hsun: 'vec3(0.6, 0.42, 0.22)', hd: '0.0008', ambG: 'vec3(0.28, 0.22, 0.14)', ambS: 'vec3(0.30, 0.34, 0.46)',
    relief: [{ base: 0.002, amp: 0.05, sc: 1.4, off: 11, sharp: 0.8, col: 'vec3(0.16, 0.12, 0.06)', brume: 0.6 }, { base: -0.006, amp: 0.035, sc: 2.3, off: 17, sharp: 0.7, col: 'vec3(0.20, 0.13, 0.05)', brume: 0.35 }] }) + lampesGen(null),
  mat: AUTOMNE_MAT, jeter: 'if (a < 9.6 && a > 8.0 && y < -0.4) discard;', asphalte: 'vec3(0.062, 0.058, 0.055)', zebre: JUNC, eau: 'mix(vec3(0.10, 0.14, 0.10), vec3(0.04, 0.07, 0.06), sat(shallow))',
  routePlus: 'alb = mix(alb, mix(vec3(0.36, 0.16, 0.04), vec3(0.45, 0.30, 0.06), hash21(floor(vec2(d, s) * 3.0))), step(0.86, hash21(floor(vec2(d, s) * 3.0) + 7.0)) * smoothstep(5.0, 7.2, lane) * 0.9);',
  arbre: ['vec3(0.30, 0.15, 0.02)', 'vec3(0.50, 0.30, 0.04)', 'vec3(0.55, 0.38, 0.08)', '0.0'] };
G.sel = { sunE: 'vec3(0.85, 0.86, 0.92)', eclair: 1, phares: 1,
  ciel: cielGen({ zen: 'vec3(0.07, 0.08, 0.11)', hor: 'vec3(0.62, 0.60, 0.56)', zexp: 6.0, g1: 'vec3(0.25, 0.22, 0.18)', g2: 'vec3(0.5, 0.45, 0.35)',
    cov: [0.32, 0.55], cdark: 'vec3(0.035, 0.040, 0.055)', clit: 'vec3(0.40, 0.40, 0.42)', csun: 'vec3(0.4, 0.35, 0.25)', cop: 0.97, disque: 'vec3(0.0)', eclair: 1,
    haze: 'vec3(0.33, 0.35, 0.38)', hsun: 'vec3(0.2, 0.18, 0.14)', hd: '0.0005', ambG: 'vec3(0.30, 0.30, 0.31)', ambS: 'vec3(0.26, 0.28, 0.33)',
    relief: [{ base: -0.002, amp: 0.06, sc: 1.3, off: 5, sharp: 1.6, col: 'vec3(0.04, 0.045, 0.06)', brume: 0.45 }] }) + lampesGen(null),
  mat: SEL_MAT, asphalte: 'vec3(0.045, 0.045, 0.047)', zebre: JUNC, eau: 'vec3(0.10, 0.11, 0.12)',
  routePlus: 'alb = mix(alb, vec3(0.62, 0.62, 0.60), smoothstep(5.8, 7.4, lane) * smoothstep(0.35, 0.7, fbm(vec2(d * 0.9, s * 0.05))) * 0.8);' };
for (const k of ['brume', 'neige', 'lagon', 'port', 'automne', 'sel']) { G[k].droite = G[k].gauche = solGen(G[k].mat, G[k].jeter || ''); }

// >>> COMPLET
const JUNC480 = '(s > 240.0 ? mod(s + 240.0, 480.0) - 240.0 : 999.0)';
G.terrasses = { sunE: 'vec3(1.85, 1.22, 0.78)', mouille: 0.25,
  ciel: cielGen({ zen: 'vec3(0.24, 0.36, 0.60)', hor: 'vec3(0.86, 0.72, 0.66)', zexp: 2.6, g1: 'vec3(1.3, 0.80, 0.45)', g2: 'vec3(4.0, 2.5, 1.2)', g3: 'vec3(30.0, 20.0, 11.0)',
    cov: [0.56, 0.70], cdark: 'vec3(0.50, 0.42, 0.45)', clit: 'vec3(1.20, 0.98, 0.88)', csun: 'vec3(2.2, 1.3, 0.6)', disque: 'vec3(70.0, 48.0, 28.0)',
    haze: 'vec3(0.74, 0.66, 0.62)', hsun: 'vec3(0.9, 0.55, 0.25)', hd: '0.0021', hmax: 0.9, ambG: 'vec3(0.20, 0.20, 0.12)', ambS: 'vec3(0.34, 0.36, 0.44)',
    relief: [{ base: 0.004, amp: 0.07, sc: 1.6, off: 41, sharp: 0.9, col: 'vec3(0.10, 0.14, 0.08)', brume: 0.72 }, { base: -0.004, amp: 0.05, sc: 2.6, off: 13, sharp: 0.8, col: 'vec3(0.06, 0.10, 0.05)', brume: 0.5 }] }) + lampesGen(null),
  mat: TERRASSES_MAT, asphalte: 'vec3(0.060, 0.057, 0.054)', zebre: JUNC, eau: 'vec3(0.05, 0.07, 0.05)',
  routePlus: 'alb = mix(alb, vec3(0.30, 0.25, 0.18), smoothstep(6.2, 7.5, lane) * smoothstep(0.4, 0.7, fbm(vec2(d * 1.1, s * 0.07))) * 0.7);' };
G.braise = { sunE: 'vec3(0.30, 0.14, 0.12)', phares: 1, nuit: 1, cendres: 1,
  ciel: cielGen({ zen: 'vec3(0.020, 0.025, 0.065)', hor: 'vec3(0.30, 0.10, 0.10)', zexp: 4.5, g1: 'vec3(0.8, 0.25, 0.10)', g2: 'vec3(1.5, 0.45, 0.15)',
    cov: [0.50, 0.66], cdark: 'vec3(0.03, 0.025, 0.035)', clit: 'vec3(0.30, 0.10, 0.08)', csun: 'vec3(0.6, 0.18, 0.08)', disque: 'vec3(0.0)', etoiles: 1,
    haze: 'vec3(0.14, 0.07, 0.07)', hsun: 'vec3(0.25, 0.08, 0.04)', hd: '0.0013', ambG: 'vec3(0.10, 0.04, 0.03)', ambS: 'vec3(0.05, 0.06, 0.12)',
    relief: [{ base: 0.002, amp: 0.09, sc: 1.2, off: 3, sharp: 1.6, col: 'vec3(0.012, 0.010, 0.012)', brume: 0.25 }], plus: BRAISE_CIEL_PLUS })
    + lampesGen([[40, 20, 7.8, 7.5, 24]], 'vec3(1.0, 0.72, 0.45)', 'c += vec3(1.0, 0.30, 0.06) * 7.0 / (pow(abs(d + 43.0), 2.0) + 40.0) * (max(-Nr.x, 0.0) * 0.7 + max(Nr.y, 0.0) * 0.3) * step(8.0, jctD(s));'),
  mat: BRAISE_MAT, emis: BRAISE_EMIS, asphalte: 'vec3(0.038, 0.036, 0.036)', zebre: JUNC, eau: 'mix(vec3(0.010, 0.014, 0.018), vec3(0.003, 0.005, 0.008), sat(shallow))',
  routeLampes: [[40, 20, 7.8, 7.5]] };
G.centre = { sunE: 'vec3(0.85, 0.86, 0.88)', mouille: 0.8, caniveau: 1,
  ciel: cielGen({ zen: 'vec3(0.40, 0.44, 0.50)', hor: 'vec3(0.78, 0.80, 0.82)', zexp: 2.2, g1: 'vec3(0.25, 0.24, 0.22)', g2: 'vec3(0.5, 0.48, 0.42)',
    cov: [0.30, 0.50], cdark: 'vec3(0.46, 0.48, 0.52)', clit: 'vec3(0.92, 0.93, 0.95)', csun: 'vec3(0.4, 0.38, 0.33)', cop: 0.98, disque: 'vec3(0.0)',
    haze: 'vec3(0.70, 0.72, 0.75)', hsun: 'vec3(0.10, 0.10, 0.08)', hd: '0.0012', ambG: 'vec3(0.30, 0.30, 0.30)', ambS: 'vec3(0.52, 0.55, 0.60)',
    relief: [{ ville: 1, base: 0.0, amp: 0.06, sc: 1.0, off: 5, col: 'vec3(0.40, 0.43, 0.47)', brume: 0.55 }] }) + lampesGen(null),
  mat: CENTRE_MAT, asphalte: 'vec3(0.050, 0.050, 0.052)', zebre: 'mod(s + 60.0, 120.0) - 60.0', eau: 'vec3(0.05, 0.06, 0.07)' };
G.aurore = { sunE: 'vec3(0.11, 0.14, 0.20)', phares: 1, nuit: 1, toitNeige: 1, flocons: 1,
  ciel: cielGen({ zen: 'vec3(0.004, 0.008, 0.022)', hor: 'vec3(0.030, 0.045, 0.070)', zexp: 4.0, g1: 'vec3(0.02, 0.03, 0.05)', g2: 'vec3(0.10, 0.12, 0.16)',
    cov: [0.66, 0.80], cdark: 'vec3(0.01, 0.012, 0.02)', clit: 'vec3(0.04, 0.05, 0.07)', csun: 'vec3(0.05, 0.06, 0.08)', cop: 0.6, etoiles: 1, disque: 'vec3(3.0, 3.1, 3.3)',
    haze: 'vec3(0.030, 0.050, 0.060)', hsun: 'vec3(0.02, 0.03, 0.04)', hd: '0.0007', ambG: 'vec3(0.05, 0.08, 0.08)', ambS: 'vec3(0.04, 0.09, 0.10)',
    relief: [{ base: 0.0, amp: 0.10, sc: 1.4, off: 9, sharp: 1.7, col: 'vec3(0.05, 0.06, 0.08)', neige: 1, brume: 0.35 }], plus: AURORE_CIEL_PLUS })
    + lampesGen([[60, 30, 8.0, 7.5, 20]], 'vec3(1.0, 0.72, 0.45)'),
  mat: AURORE_MAT, asphalte: 'vec3(0.055, 0.056, 0.062)', zebre: JUNC, eau: 'vec3(0.02, 0.03, 0.04)',
  routeLampes: [[60, 30, 8.0, 7.5]],
  routePlus: 'alb = mix(alb, vec3(0.70, 0.73, 0.80) * (0.85 + 0.2 * fbm(vec2(d * 0.8, s * 0.15))), max(smoothstep(5.2, 7.2, lane), smoothstep(0.55, 0.8, fbm(vec2(d * 0.5, s * 0.06))) * (1.0 - track) * 0.5)); gloss *= 0.7;',
  arbre: ['vec3(0.012, 0.022, 0.016)', 'vec3(0.020, 0.036, 0.026)', 'vec3(0.03, 0.05, 0.04)', '1.2'] };
for (const k of ['terrasses', 'braise', 'centre', 'aurore']) { G[k].droite = G[k].gauche = solGen(G[k].mat, G[k].jeter || '', G[k].emis || ''); }
// <<< COMPLET
export const GX = ORIGINAL ? null : G[ID];

// ---------------------------------------------------------------------------------------------------------------------
// Adaptations des shaders d'origine
// ---------------------------------------------------------------------------------------------------------------------
const P = MONDE.palmA, Q = MONDE.palmB;
export function adapteCommon(src) {
  if (!GX) return src;
  let t = src;
  t = rep(t, 'const vec3 SUN_E = vec3(2.30, 1.53, 0.84);'      /* COMPLET : constante de la passe RÉALISME */, 'const vec3 SUN_E = ' + GX.sunE + ';      // MONDES', 'COMMON');
  t = rep(t, 'uniform float uSunDisk;\n', 'uniform float uSunDisk;\n// >>> MONDES prototypes\n' + PROTOS + '// <<< MONDES\n', 'COMMON');
  for (const f of ['vec3 skyBase(vec3 d){', 'vec3 hazeColor(vec3 v){', 'vec3 applyHaze(vec3 col, vec3 toFrag, float dist){', 'vec3 ambient(vec3 n){'])
    t = rep(t, f, f.replace('(', '_cote('), 'COMMON');
  // rangées d'arbres et carrefours du monde choisi, pour les ombres
  t = rep(t, 'float DP = row < 0.5 ? 9.4 : 17.2;', `float DP = row < 0.5 ? ${f1(P.d)} : ${f1(Q.d)};`, 'COMMON');
  t = rep(t, 'float SP = row < 0.5 ? 13.0 : 21.0;', `float SP = row < 0.5 ? ${f1(P.sp)} : ${f1(Q.sp)};`, 'COMMON');
  t = rep(t, 'float JT = row < 0.5 ? 4.0 : 6.0;', `float JT = row < 0.5 ? ${f1(P.jt)} : ${f1(Q.jt)};`, 'COMMON');
  t = rep(t, 'float H0 = row < 0.5 ? 9.5 : 12.0;', `float H0 = row < 0.5 ? ${f1(P.h0)} : ${f1(Q.h0)};`, 'COMMON');
  t = rep(t, 'float HV = row < 0.5 ? 4.5 : 5.0;', `float HV = row < 0.5 ? ${f1(P.hv)} : ${f1(Q.hv)};`, 'COMMON');
  t = rep(t, 'if (sk > 480.0 && abs(mod(sk + 480.0, 960.0) - 480.0) < 12.0) continue;', 'if (jctD(sk) < 12.0) continue;      // MONDES', 'COMMON');
  if (MONDE.arbres === 'sapin') {
    // la couronne d'un sapin est un long cône sous la cime, pas une boule au sommet
    t = rep(t, 'vec2 cc = vec2(dperp, hgt - H - 0.4);', 'vec2 cc = vec2(dperp * (1.0 + 0.5 * sat((H - hgt) / 8.0)), hgt - H + 3.6);', 'COMMON');
    t = rep(t, 'float rr = length(cc / vec2(3.3, 2.5));', 'float rr = length(cc / vec2(3.0, 4.8));', 'COMMON');
  }
  // l'ombre propre de la voiture : un point du sol au-delà du fond de la carte d'ombre n'est pas à l'ombre (soleil plus haut qu'à la côte)
  t = t.split('if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {').join('if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 0.995) {      // MONDES');
  t = t + '\n// >>> MONDES\n' + OUTILS + GX.ciel + '\n// <<< MONDES\n';
  return t;
}
// >>> DEMAIN-VISUEL usure des carrefours (tous les mondes, côte comprise) : ce que voit d'en haut la caméra du bilan.
// Taches d'huile au milieu des voies devant la ligne d'arrêt (là où l'on attend au feu), arcs de gomme des voitures qui tournent,
// asphalte poli et plus sombre dans le carré du carrefour. Seulement à moins de 46 m d'un carrefour ; aucun motif en grille.
const USURE_JCT = `
  { float uj = s - floor(s / R_JCT + 0.5) * R_JCT;
    if (abs(uj) < 46.0 && s > R_JCT * 0.5 && lane < 7.6) {
      float fwr = max(fwd, fws), net = 1.0 - sat(fwr * 4.0);
      float app = d > 0.0 ? smoothstep(-42.0, -32.0, uj) * (1.0 - smoothstep(-13.0, -10.0, uj)) : smoothstep(10.0, 13.0, uj) * (1.0 - smoothstep(32.0, 42.0, uj));
      float mid = exp(-pow((mod(lane - 0.2, 3.65) - 1.82) / 0.42, 2.0));
      float oil = smoothstep(0.56, 0.74, rnz(vec2(d * 1.3, s * 0.55) + 4.0)) * app * mid * net;
      alb *= 1.0 - 0.50 * oil; gloss = mix(gloss, 0.95, oil * 0.75);
      float box = 1.0 - smoothstep(8.0, 11.0, abs(uj));
      alb *= 1.0 - 0.10 * box * (0.5 + 0.5 * rnz(vec2(d, s) * 0.7));
      float arcs = 0.0;
      for (int k = 0; k < 4; k++) {
        vec2 c = vec2(k < 2 ? -9.0 : 9.0, (k == 0 || k == 2) ? -8.0 : 8.0);
        vec2 q = vec2(uj, d) - c;
        float r = length(q), a = atan(q.y, q.x) + float(k) * 1.7;
        float coupe = smoothstep(0.42, 0.58, vnoise(vec2(a * 3.2, float(k) * 7.0 + r * 0.2)));
        arcs += (lineAA(r - 5.4, 0.08, fwr) + lineAA(r - 6.75, 0.08, fwr) + 0.6 * lineAA(r - 8.6, 0.07, fwr)) * coupe;
      }
      alb *= 1.0 - 0.38 * sat(arcs) * box * net * (0.6 + 0.4 * grain);
    }
  }
`;
// <<< DEMAIN-VISUEL
export function adapteRoad(src) {
  // >>> DEMAIN-VISUEL
  src = rep(src, '  // ombres\n', USURE_JCT + '  // ombres\n', 'ROAD');
  // <<< DEMAIN-VISUEL
  if (!GX) return src;
  let t = src;
  // COMPLET : la passe RÉALISME a éclairci l'asphalte de la côte (×1,9) ; de jour, les autres mondes gagnent ×1,35 (la nuit, inchangé)
  t = rep(t, 'vec3 alb = vec3(0.100, 0.096, 0.091) * (0.78 + 0.44 * patches)', 'vec3 alb = ' + GX.asphalte + (GX.nuit || MONDE.nuit ? '' : ' * 1.35') + ' * (0.78 + 0.44 * patches)', 'ROAD');
  t = rep(t, 'float cs = mod(s + 240.0, 480.0) - 240.0;', 'float cs = ' + GX.zebre + ';      // MONDES', 'ROAD');
  if (GX.routePlus) t = rep(t, '  // ombres\n', '  ' + GX.routePlus + '      // MONDES\n  // ombres\n', 'ROAD');
  if (!GX.caniveau) {
    t = rep(t, 'alb = mix(alb, gcol, gut);', 'alb = mix(alb, gcol, gut * 0.0);      // MONDES : pas de caniveau sur une route de montagne ou du désert', 'ROAD');
    t = rep(t, 'float wht = lineAA(lane - 3.65, 0.065, fwm) * dash;', 'float wht = lineAA(lane - 3.65, 0.065, fwm) * (d < 0.0 ? 1.0 : dash);      // MONDES : bande d\'arrêt à gauche', 'ROAD');
  }
  if (GX.routeLampes && ID !== 'neon' && ID !== 'port') {
    const ref = GX.routeLampes.map(([p, o, dl, h]) => `{ float s0 = floor((s - ${f1(o)}) / ${f1(p)} + 0.5) * ${f1(p)} + ${f1(o)}; for (int i = -1; i <= 2; i++) { vec3 L = vec3(${f1(dl)}, ${f1(h)}, s0 + ${f1(p)} * float(i)) - vec3(d, 0.0, s); col += vec3(1.0, 0.64, 0.32) * pow(max(dot(Rq, normalize(L)), 0.0), 600.0) * 0.9 * gloss; } }`).join('\n    ');
    t = rep(t, 'col = mix(col, env, Fr * ao);', `col = mix(col, env, Fr * ao);
  // >>> MONDES lampadaires : lumière sur la chaussée et leur reflet ; phares du joueur
  col += alb * eclairage(s, d, 0.0, N, vSDT.z);
  {
    vec3 Rq = versRoute(reflect(I, N), vSDT.z);
    ${ref}
    vec2 hr = vec2(s - uHero.x, d - uHero.y);
    float cy = cos(uHero.z), sy = sin(uHero.z);
    float fwdH = hr.x * cy + hr.y * sy, latH = -hr.x * sy + hr.y * cy;
    float cone = smoothstep(2.0, 4.0, fwdH) * (1.0 - smoothstep(0.30 * fwdH + 0.8, 0.30 * fwdH + 2.2, abs(latH))) / (1.0 + fwdH * fwdH * 0.004);
    col += alb * vec3(1.0, 0.94, 0.82) * cone * 0.55;
  }
  // <<< MONDES`, 'ROAD');
  } else if (GX.phares && ID !== 'neon' && ID !== 'port') {
    t = rep(t, 'col = mix(col, env, Fr * ao);', `col = mix(col, env, Fr * ao);
  { vec2 hr = vec2(s - uHero.x, d - uHero.y); float cy = cos(uHero.z), sy = sin(uHero.z);
    float fwdH = hr.x * cy + hr.y * sy, latH = -hr.x * sy + hr.y * cy;
    col += alb * vec3(1.0, 0.94, 0.82) * 0.6 * smoothstep(2.0, 4.0, fwdH) * (1.0 - smoothstep(0.30 * fwdH + 0.8, 0.30 * fwdH + 2.2, abs(latH))) / (1.0 + fwdH * fwdH * 0.004); }      // MONDES : phares`, 'ROAD');
  }
  if (ID === 'alpes') {
    t = rep(t, 'float vis = (1.0 - shP) * (1.0 - shC);', 'float vis = (1.0 - shP) * (1.0 - shC) * jourGalerie(vec2(s, d), 0.0, sunL, tEl);      // MONDES', 'ROAD');
  }
  return t;
}
export function adapteOceanVS(src) {
  if (!GX) return src;
  return rep(src, 'vPos = vec3(uCam.x + aPos.x * 26000.0, -1.9, uCam.z + aPos.y * 26000.0);', `vPos = vec3(uCam.x + aPos.x * 26000.0, ${f1(MONDE.oceanY)}, uCam.z + aPos.y * 26000.0);`, 'OCEAN_VS');
}
export function sideShader(cote, COMMON_SRC) {
  if (!GX) return null;
  return (cote > 0 ? GX.droite : GX.gauche).replace('%COMMON%', COMMON_SRC);
}

// Boîtes : nouveaux styles (12 roche, 13 bois de chalet, 14 toit, 15 cactus, 16 glissière, 17 chevrons, 18 enseigne lumineuse),
// fenêtres allumées la nuit, lumière des lampadaires sur les façades.
const STYLES = `
  } else if (style == 12) {
    ${ID==='canyon'?`
    alb=sandstone(base,vPos,roof?.16:1.,dist,N);
    alb*=.81+.19*smoothstep(0.,.22,y/H);
    `:`
    // roche : strates, fissures, lichen ; neige ou herbe sur le dessus
    float st = vPos.y * (MONDE_ROCHE_STRATE) + fbm(vec2(u, y) * 0.09 + seed * 9.0) * 3.0;
    alb = base * (0.80 + 0.30 * fract(st) * (1.0 - far)) * (0.80 + 0.40 * vnoise(vec2(u, y) * 0.8 + seed * 20.0));
    alb *= 0.85 + 0.25 * step(0.5, fract(floor(st) * 0.618));
    float fis = 1.0 - smoothstep(0.0, 0.06, abs(vnoise(vec2(u * 0.4, y * 0.15) + seed * 7.0) - 0.5));
    alb *= 1.0 - 0.4 * fis * (1.0 - far);
    if (roof) alb = MONDE_ROCHE_DESSUS;
    `}
  } else if (style == 13) {
    // chalet : planches horizontales brunies, fenêtres à croisillons et volets
    float pl = fract(y / 0.22);
    alb = base * (0.75 + 0.35 * hash11(floor(y / 0.22) + seed * 31.0)) * (0.85 + 0.15 * smoothstep(0.0, 0.12, pl));
    alb *= 0.85 + 0.3 * vnoise(vec2(u * 3.0, y * 0.5) + seed * 9.0);
    float nb = max(1.0, floor(faceW / 3.0));
    float bu = mod(u, faceW / nb) - faceW / nb * 0.5;
    float fy = mod(y, 2.9);
    float win = rectM(vec2(bu, fy), vec2(-0.55, 0.9), vec2(0.55, 2.1), fw);
    float vol = rectM(vec2(abs(bu), fy), vec2(0.58, 0.9), vec2(1.05, 2.1), fw);
    alb = mix(alb, vec3(0.32, 0.08, 0.05), vol * 0.85);
    glass = win * (1.0 - max(lineM(bu, 0.04, fw.x), lineM(fy - 1.5, 0.04, fw.y)));
    gcol = glassCol(I, N, hash21(vec2(floor(u / 3.0), floor(y / 2.9)) + seed), vec3(0.95, 0.95, 1.0), 0.12);
    alb = mix(alb, vec3(0.78, 0.74, 0.68), win * (1.0 - glass));
    if (roof) alb = base;
  } else if (style == 14) {
    // toit à deux pans (pyramide) : lauzes ou tavaillons, neige en haut
    float ra = fract(y / 0.25 + u * 0.02);
    alb = base * (0.75 + 0.4 * hash11(floor(y / 0.25) * 3.0 + floor(u / 0.6))) * (0.8 + 0.2 * smoothstep(0.0, 0.2, ra));
    alb = mix(alb, MONDE_NEIGE_TOIT, smoothstep(0.35, 0.75, y / max(H, 0.1) + 0.2 * vnoise(vec2(u, y) * 2.0)) * MONDE_NEIGE_K);
  } else if (style == 15) {
    // cactus : côtes verticales, épines
    float co = abs(fract(u * 3.2) - 0.5) * 2.0;
    alb = base * (0.65 + 0.55 * co) * (0.85 + 0.3 * vnoise(vec2(u, y) * 4.0 + seed * 9.0));
    alb = mix(alb, vec3(0.6, 0.55, 0.45), step(0.93, hash21(floor(vec2(u * 12.0, y * 8.0)))) * 0.5 * (1.0 - far));
  } else if (style == 16) {
    // lisse de glissière galvanisée, ondulée
    float on = sin(y / max(H, 0.01) * 6.2832 * 1.0) * 0.5 + 0.5;
    alb = base * (0.65 + 0.45 * on);
    spec = 1.0;
  } else if (style == 17) {
    // panneau de virage à chevrons
    float c = step(0.5, fract((u * 1.6 + y * 1.6 * sign(vPar.z)) ));
    alb = frontal ? base : mix(vec3(0.02), base, c);
    if (abs(vNL.x) > 0.5) alb = mix(vec3(0.02), base, step(0.5, fract(u * 1.8 + y * 1.8)));
  } else if (style == 18) {
    // Stacked neon arrows and a slatted sun. One phase per sign, soft
    // intensity changes, no random frame-to-frame jumps.
    vec2 z = vec2((u-0.5*faceW)/max(faceW,0.1),y/max(H,0.1));
    float aa = min(0.14, 0.007+fw.x/max(faceW,0.1));
    float bezel = 1.0-smoothstep(0.015,0.036+aa,abs(abs(z.x)-0.43));
    float track = (z.y*4.0+0.47*abs(z.x));
    float chevron = (1.0-smoothstep(0.059,0.096+aa,abs(fract(track)-0.42))) *
        (1.0-smoothstep(0.245,0.28+aa,abs(z.x))) * (1.0-smoothstep(0.65,0.69,z.y));
    float run = 0.74+0.26*cos(floor(track)*1.65+uTime*3.0+seed*12.0);
    vec2 disc = vec2(z.x,(z.y-0.807)*H/max(faceW,0.1));
    float emblem = (1.0-smoothstep(0.258,0.284+aa,length(disc)))*
        max(smoothstep(-0.02,0.01,disc.y),smoothstep(0.23,0.43,fract(disc.y*13.0)));
    alb = vec3(0.012,0.009,0.022);
    neonE = base * (0.055+bezel*1.7+chevron*run*3.3) + emblem*mix(base,vec3(1.0,0.24,0.048),0.52)*2.8;
  } else if (style == 19) {
    // poutre de pont (pierre ou béton)
    alb = base * (0.8 + 0.3 * vnoise(vec2(u, y) * 1.5 + seed * 9.0));
    float j = step(0.92, fract(vSD.x / 0.9)) * (1.0 - far);
    alb *= 1.0 - 0.25 * j;
  } else if (style == 20) {
    // conteneur : tôle ondulée, portes et barres de fermeture au bout, coulures de rouille
    float on = abs(fract(u / 0.28) - 0.5) * 2.0;
    alb = base * (0.72 + 0.40 * mix(on, 0.5, far));
    alb = mix(alb, alb * vec3(0.75, 0.50, 0.35), smoothstep(0.55, 0.85, vnoise(vec2(u * 0.7, y * 0.12) + seed * 17.0)) * 0.6);
    if (!frontal && !roof) {
      float bar = abs(fract(u/max(faceW,0.1)*4.0)-0.5);
      float latch = (1.0-smoothstep(0.06,0.1+fw.y,abs(y-0.91)))*(1.0-smoothstep(0.24,0.31,bar));
      float lock = max(latch,1.0-smoothstep(0.026,0.052+fw.x,bar));
      alb *= 1.0-0.4*(1.0-smoothstep(0.012,0.041+fw.x,abs(u-0.5*faceW)))*(1.0-far);
      alb = mix(alb,vec3(0.48,0.45,0.39),lock*(1.0-far));
      spec += 0.32*lock*(1.0-far);
    }
    alb *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.12, min(y, H - y)));
    if (roof) alb = base * 0.8;
  } else if (style == 21) {
    // pierre appareillée : moellons, joints, fenêtres à volets si vPar.x > 0.5
    float rang = floor(y / 0.42), dec = fract(rang * 0.5) * 0.6;
    vec2 m = vec2(fract((u + dec) / 0.75), fract(y / 0.42));
    float joint = 1.0 - min(smoothstep(0.0, 0.06 + fw.x * 2.0, min(m.x, 1.0 - m.x)), smoothstep(0.0, 0.10 + fw.y * 3.0, min(m.y, 1.0 - m.y)));
    alb = base * (0.70 + 0.45 * hash21(vec2(floor((u + dec) / 0.75), rang) + seed * 31.0)) * (1.0 - 0.35 * joint * (1.0 - far));
    if (vPar.x > 0.5 && !roof) {
      float nb = max(1.0, floor(faceW / 3.2));
      float bu = mod(u, faceW / nb) - faceW / nb * 0.5, fy = mod(y, 3.0);
      float win = rectM(vec2(bu, fy), vec2(-0.45, 0.8), vec2(0.45, 2.1), fw);
      float vol = rectM(vec2(abs(bu), fy), vec2(0.48, 0.8), vec2(0.95, 2.1), fw);
      alb = mix(alb, MONDE_VOLET, vol * 0.85);
      glass = win;
      gcol = glassCol(I, N, hash21(vec2(floor(u / 3.2), floor(y / 3.0)) + seed), vec3(0.95, 0.95, 1.0), 0.12);
    }
    if (roof) alb = base * 0.9;
  } else if (style == 22) {
    // bardage métallique d'entrepôt : nervures verticales, grandes portes, soubassement béton
    float on = abs(fract(u / 0.5) - 0.5) * 2.0;
    alb = base * (0.75 + 0.3 * mix(on, 0.5, far)) * (0.85 + 0.25 * vnoise(vec2(u * 0.2, y * 0.3) + seed * 5.0));
    float porte = rectM(vec2(mod(u, 18.0), y), vec2(5.0, 0.0), vec2(13.0, 6.5), fw);
    alb = mix(alb, base * 0.55, porte);
    alb = mix(alb, vec3(0.25, 0.24, 0.23), 1.0 - smoothstep(0.9, 1.0, y));
    if (roof) alb = base * 0.7;
`;
// >>> ENV-A styles de boîtes animées (fragment) : 23 pale, 24/26 pièce mobile (émissive si couleur > 1), 25 feu clignotant
// (p0 : clignotements par seconde ; p1 > 0 : part du temps allumé, p1 <= 0 : pulsation douce)
const STYLES_ENV_A = `
  } else if (style == 23) {
    alb = base * (0.85 + 0.2 * vnoise(vec2(u, y) * 3.0 + seed * 9.0));
    if (seed > 0.5 && !roof) {
      float gx = abs(fract(vL.x / 0.62) - 0.5), gy = abs(fract(vL.y / 0.42) - 0.5);
      float bar = max(step(0.40, gx), step(0.36, gy));
      float toile = step(0.5, fract(seed * 7.3));
      if (bar < 0.5 && toile < 0.5 && far < 0.6) discard;
      alb = mix(alb, vec3(0.80, 0.74, 0.62) * (0.8 + 0.3 * vnoise(vL.xy * 2.0)), (1.0 - bar) * toile);
    }
  } else if (style == 24 || style == 26) {
    alb = base * (0.88 + 0.2 * vnoise(vec2(u, y) * 2.5 + seed * 17.0));
    ${ID==='port'?`
    if(style==24 && !roof && H>2.56 && H<2.6){
      float ridge=.5+.5*cos(u*23.);
      float edge=min(min(u,faceW-u),min(y,H-y));
      alb*=mix(.51,.75+.43*ridge,smoothstep(.054,.148,edge))*(1.-.14*vnoise(vec2(u*3.,y*.39)));
    }`:''}
    if (max(base.r, max(base.g, base.b)) > 1.0) { alb = vec3(0.02); neonE = base; }
  } else if (style == 25) {
    float fb = fract(uTime * vPar.x + seed * 7.0);
    float on = vPar.y > 0.0 ? step(fb, vPar.y) : 0.5 + 0.5 * sin(6.2832 * fb);
    alb = vec3(0.03);
    neonE = base * (0.12 + 5.0 * on);
  } else if (style == 29) {
    vec2 t = vec2(u-faceW*0.5,y-H*0.5);
    float f = min(0.2, max(fw.x,fw.y)+0.008);
    float border = abs(min(1.75-abs(t.x),0.84-abs(t.y)));
    float route = min(abs(t.x-0.31),abs(t.x+0.31));
    float stem = max(route-0.055,abs(t.y)-0.53);
    float head = max(abs(route+(t.y-0.47)*0.75)-0.073,abs(t.y-0.34)-0.20);
    float ink = 1.0-smoothstep(0.0,f,min(border-0.026,min(stem,head)));
    alb = mix(base,vec3(0.92,0.91,0.82),ink);
    neonE = alb*0.18;
`;
// <<< ENV-A
export function adapteBox(src) {
  if (ORIGINAL) return src;
  let t = src;
  const vs = src.includes('gl_Position');
  if (vs) {
    t = rep(t, 'if (iSize.w > 8.5) l.xz *= (1.0 - aPos.y);', 'if (iSize.w > 8.5 && (iSize.w < 9.5 || abs(iSize.w - 14.0) < 0.5)) l.xz *= (1.0 - aPos.y);      /* DEMAIN-CARREFOURS : grilles (10) et vitres (11) restent droites */\n  else if (abs(iSize.w - 12.0) < 0.5) l.xz *= 1.0 - 0.22 * aPos.y;      // MONDES : toits en pente, rochers un peu évasés', 'BOX_VS');
    // style 19 : poutre inclinée (cisaillée le long de s, pente dans iRoad.z), pour les arcs des ponts
    t = rep(t, 'vec3 wp = iPosTh.xyz + fw * l.x + vec3(0.0, l.y, 0.0) + rt * l.z;', 'vec3 wp = iPosTh.xyz + fw * l.x + vec3(0.0, l.y + (abs(iSize.w - 19.0) < 0.5 ? l.x * iRoad.z : 0.0), 0.0) + rt * l.z;      // MONDES : poutre inclinée', 'BOX_VS');
    // >>> ENV-A boîtes animées (mondes ENV-A) : 23 rotor (pales : tourne dans le plan route-verticale autour
    // du centre de la boîte, vitesse p0 rad/s, phase p1 ; phase + 10 : pivot à l'abscisse de la boîte, la pale part de là) ; 24 glissière (le long de la route : p1 > 0 boucle de longueur p1 à p0 m/s,
    // p1 < 0 va-et-vient d'amplitude -p1) ; 25 feu clignotant (fragment) ; 26 monte et descend (amplitude p1, pulsation p0).
    if (ENV_A) {
      t = rep(t, 'uniform mat4 uViewProj;\n', 'uniform mat4 uViewProj;\nuniform float uTime;      // ENV-A\n', 'BOX_VS');
      t = rep(t, '  vPos = wp;\n', `  // >>> ENV-A
  vec3 nrmA = aNrm;
  if (iSize.w > 22.5 && iSize.w < 26.5) {
    float spA = iRoad.z, paA = iRoad.w;
    if (iSize.w < 23.5) {
      float pv = step(10.0, paA);      // phase >= 10 : pivot au bout de la pale (pale d'éolienne), sinon au centre
      float an = uTime * spA + paA - 10.0 * pv, ca = cos(an), sa = sin(an);
      vec2 q = vec2(l.x + 0.5 * iSize.x * pv, l.y - iSize.y * 0.5);
      q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
      wp = iPosTh.xyz + fw * q.x + vec3(0.0, q.y + iSize.y * 0.5, 0.0) + rt * l.z;
      nrmA = vec3(ca * aNrm.x - sa * aNrm.y, sa * aNrm.x + ca * aNrm.y, aNrm.z);
    } else if (iSize.w < 24.5) {
      vec3 axA = (spA < 0.0 && paA < 0.0) ? rt : fw;      // va-et-vient à vitesse < 0 : en travers de la route (chariot de portique) ; boucle à vitesse < 0 : à rebours
      if (paA < 0.0) spA = abs(spA);
      float of = paA > 0.0 ? mod(uTime * spA + iCol.a * paA, paA) - paA * 0.5 : sin(uTime * spA + iCol.a * 6.2832) * (-paA);
      wp += axA * of;
    } else if (iSize.w > 25.5) {
      wp.y += sin(uTime * spA + iCol.a * 6.2832) * paA;
    }
  }
  // <<< ENV-A
  vPos = wp;
`, 'BOX_VS');
      t = rep(t, 'vN = fw * aNrm.x + vec3(0.0, aNrm.y, 0.0) + rt * aNrm.z;', 'vN = fw * nrmA.x + vec3(0.0, nrmA.y, 0.0) + rt * nrmA.z;      // ENV-A', 'BOX_VS');
    }
    // <<< ENV-A
    // Les traits de l'ancien panneau restent dans la géométrie cassable.
    t = rep(t, 'vCol = iCol;', `vCol = iCol;
  if (iSize.w == 6.0 && iRoad.z == -29.0) {
    vSize.w = 29.0;
    vCol.rgb = ${ID==='aurore'?'vec3(0.02, 0.10, 0.28)':'vec3(0.02, 0.16, 0.07)'};
  }`, 'BOX_VS');
    t = rep(t,'gl_Position = uViewProj * vec4(wp, 1.0);',
      'gl_Position = iSize.w == 6.0 && iRoad.z == -30.0 ? vec4(2.,2.,2.,1.) : uViewProj * vec4(wp, 1.0);', 'BOX_VS');
    return t;
  }
  if (false) t = rep(t, 'if (iSize.w > 8.5) l.xz *= (1.0 - aPos.y);', 'if (iSize.w > 8.5 && (iSize.w < 11.5 || abs(iSize.w - 14.0) < 0.5)) l.xz *= (1.0 - aPos.y);\n  else if (abs(iSize.w - 12.0) < 0.5) l.xz *= 1.0 - 0.22 * aPos.y;      // MONDES : toits en pente, rochers un peu évasés', 'BOX_VS');
  t = rep(t, 'float spec = 0.0;\n', 'float spec = 0.0;\n  vec3 neonE = vec3(0.0);      // MONDES\n', 'BOX_FS');
  const roche = ID === 'automne' ? ['0.6', 'mix(base, vec3(0.30, 0.32, 0.12), 0.5)', 'base', '0.0'] : ID === 'neige' ? ['0.5', 'vec3(0.82, 0.84, 0.90)', 'vec3(0.86, 0.88, 0.94)', '1.0'] : ID === 'brume' ? ['0.5', 'mix(base, vec3(0.06, 0.10, 0.04), 0.7)', 'base', '0.0'] : ID === 'alpes' ? ['0.55', 'mix(base, vec3(0.86, 0.88, 0.92), 0.45 * smoothstep(15.0, 30.0, vPos.y))', 'vec3(0.88, 0.90, 0.94)', '1.0'] : ID === 'canyon' ? ['0.38', 'base * vec3(1.1, 1.0, 0.85)', 'vec3(0.6, 0.55, 0.5)', '0.0'] : ['0.5', 'base', 'vec3(0.6)', '0.0'];
  // >>> ENV-A conteneurs du port : montants d'angle, longerons, grand logo peint sur un conteneur sur trois, coulures, poussière en bas
  const CONT_ENV_A = ID !== 'port' ? '' : `
    if (!roof) {
      // La pontée est une pile de caisses de 2,60 m, même sur une seule primitive.
      float row=floor(y/2.6),height=mod(y,2.6);
      float joiner=abs(height-1.3);
      float seam=smoothstep(1.18-fw.y,1.289+fw.y,joiner);
      float corner=1.-smoothstep(.09,.144+fw.x,min(u,faceW-u));
      float rain=texture(uGrain,vec2(u*.3,height*.043)+seed).r;
      float shade=hash21(vec2(row,seed*6.7));
      float billow=cos(u*22.44);
      float detail=1.-smoothstep(.029,.202,fw.x);
      float worn=smoothstep(.48,.76,rain+.34*max(corner,seam));
      if(H>3.)alb=mix(alb,shade>.65?alb.bgr:vec3(.135,.205,.21),.38*step(.47,shade));
      alb*=1.+detail*(.26*billow+.34*(rain-.5))-.5*seam-.31*corner;
      alb=mix(alb,vec3(.29,.106,.052),worn*.51*detail);
      // Les deux lèvres du même pli n'attrapent pas la lumière en même temps.
      float fold=sin(u*22.44);
      vec4 scar=texture(uGrain,vec2(.56*u,.073*height)+shade)-.5;
      float pit=smoothstep(.16,.34,scar.a+.27*scar.r+.20*seam);
      float edgeFold=smoothstep(.65,.98,abs(fold));
      float cornerLock=lineM(min(u,faceW-u)-.099,.035,fw.x)*lineM(joiner-1.18,.049,fw.y);
      alb=mix(alb,vec3(.119,.05,.026),.75*pit*detail);
      alb=mix(vec3(dot(alb,vec3(.28,.51,.21))),alb,.79);
      alb*=.61+detail*(.23*fold+scar.r*.56)-.31*cornerLock;
      alb*=mix(vec3(.57,.585,.63),vec3(1.),smoothstep(.035,.55,height));
      spec+=detail*(.04+.31*edgeFold)*(1.-pit);
      if(frontal)N=normalize(N+fwA*fold*.52*detail);
      float bord = 1.0 - smoothstep(0.10, 0.16 + fw.x, min(u, faceW - u));
      float lon = 1.0 - smoothstep(0.10, 0.14 + fw.y, min(y, H - y));
      alb = mix(alb, base * 0.55, max(bord, lon) * 0.8 * (1.0 - far));
      if (frontal && fract(seed*3.7+row*.76)<0.32) {
        vec2 q = vec2(u-faceW*0.5,height-1.34);
        float width = max(fw.x,fw.y);
        float diamond = abs(q.x)+1.43*abs(q.y);
        float stamp = 1.0-smoothstep(0.094,0.132+width,abs(diamond-0.89));
        float fins = 1.0-smoothstep(0.09,0.11+width,abs(mod(q.y+0.175,0.35)-0.175));
        fins *= smoothstep(1.18,1.25,diamond)*(1.0-smoothstep(3.0,3.1+width,diamond))*(1.0-smoothstep(0.46,0.52,abs(q.y)));
        // Trois armateurs. Un couchant rayé, une vague ou le losange ailé.
        float owner=fract(seed*17.34+row*.217);
        float sun=1.-smoothstep(.69-width,.73+width,length(q*vec2(.79,1.)));
        float stripe=lineM(fract(q.y*4.)-.5,.29,width*2.);
        float sea=lineM(q.y-.29*sin(q.x*3.)+.11,.11,width);
        float wake=lineM(q.y-.29*sin(q.x*3.)-.26,.08,width);
        float wave=max(sea,wake)*(1.-smoothstep(1.87,2.+width,abs(q.x)));
        float icon=owner<.33?wave:owner<.66?sun*stripe:max(stamp,fins);
        alb=mix(alb,vec3(.71,.657,.586),icon*.79*(1.-far)*(1.-.63*pit));
      }
      float num = rectM(vec2(u, y), vec2(faceW - 1.6, H - 0.55), vec2(faceW - 0.35, H - 0.3), fw) * step(fract(seed * 5.1), 0.6);
      alb = mix(alb, vec3(0.80), num * 0.6 * (1.0 - far));
      alb *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.7, y)) * vnoise(vec2(u * 2.0, seed * 9.0));
    }`;
  // <<< ENV-A
  const st = STYLES.replace('if (roof) alb = base * 0.8;', 'if (roof) alb = base * 0.8;' + CONT_ENV_A /* ENV-A */).replace('MONDE_VOLET', ID === 'neige' ? 'vec3(0.10, 0.22, 0.16)' : 'vec3(0.30, 0.38, 0.32)').replace('MONDE_ROCHE_STRATE', roche[0]).replace('MONDE_ROCHE_DESSUS', roche[1]).replace('MONDE_NEIGE_TOIT', roche[2]).replace('MONDE_NEIGE_K', roche[3]);
  t = rep(t, '  } else if (style <= 3) {', '  // >>> MONDES\n' + st + (ENV_A ? STYLES_ENV_A : '') /* ENV-A */ + '  // <<< MONDES\n  } else if (style <= 3) {', 'BOX_FS');
  t = rep(t, 'float S = floor(vSD.x / 960.0 + 0.5) * 960.0;', 'float S = floor(vSD.x / JCT + 0.5) * JCT;      // MONDES', 'BOX_FS');
  let nuit = '';
  if (MONDE.nuit || GX.nuit) nuit = `
  // >>> MONDES la nuit : fenêtres allumées au hasard, lumière des lampadaires et des vitrines sur les façades
  if ((style <= 3 || style == 13 || style == 21) && !roof) {
    float story=style==2?3.6:style==1?3.2:3.3;
    vec2 wc = vec2(floor(u / (style==2?4.8:3.3)), floor(y / story));
    float h = hash21(wc + seed * 91.0);
    float lit = mix(step(style == 2 || style == 3 ? 0.52 : 0.40, h), 0.4, far) * step(style >= 13 ? 0.6 : 3.2, y);
    vec3 wl = h > 0.93 ? vec3(0.55, 0.75, 1.0) : h > 0.86 ? couleurNeon(h * 60.0) * 0.6 : vec3(1.0, 0.70, 0.40);
    float rideau = (0.55 + 0.45 * vnoise(vec2(u * 2.0, y * 0.8) + seed * 13.0)) * (0.55 + 0.6 * smoothstep(0.2, 2.6, mod(y, 3.3))) * (0.7 + 0.3 * step(0.5, fract(u / 0.8 + h * 3.0)));
    float level=mod(y,story);
    float shade=1.-smoothstep(1.62+1.56*h,1.73+1.56*h,level)*step(.69,h)*.64;
    float shadeBar=1.-.47*lineM(level-1.46,.032,fw.y)*(1.-far);
    float rim=1.-.38*smoothstep(story-.92,story,level);
    float fill=style==2?.46+.48*hash21(wc+17.9):.83;
    if(dist<115. && uQ>.5){
      float offset=mod(u+h*6.1,2.54);
      float venetian=.5+.5*cos(56.*level+.22*offset);
      shade*=1.-(.21+.41*venetian)*step(h,.72)*(1.-smoothstep(.011,.080,fw.y));
      float lamp=lineM(level-(story-.76),.042,fw.y)*lineM(offset-1.27,.51,fw.x);
      col+=wl*lit*lamp*glass*.54*step(.7,h)*(1.-far);
    }
    col += glass * lit * wl * mix(rideau*rim*shade*shadeBar,.58,far) * fill * (style >= 2 ? 0.33 : 0.54);
    if (style <= 3) col += glass * (style<=1 && frontal && vNL.z>.5 && vSD.y< -10.?smoothstep(95.,154.,dist):1.) * step(y, 3.0) * mix(vec3(1.0, 0.75, 0.48), couleurNeon(floor(vSD.x / 7.0) * 3.0 + 1.0), 0.45) * 0.41 * step(0.3, hash11(floor(vSD.x / 7.0) * 1.9 + 4.0));
  }
  col += alb * eclairage(vSD.x, vSD.y, vPos.y, N, vPar.z);
  ${ID==='port'?`
  if((style==6 || style==24) && !roof && H>1.08 && faceW>.5 && dist<113.){
    vec4 patina=texture(uGrain,vec2(u*.415,y*.045)+seed)-.5;
    float grunge=patina.r+patina.a*.58+.28*(1.-smoothstep(.04,.9,y));
    float rivet=lineM(abs(mod(y+.22,.44)-.22),.015,fw.y)*
      lineM(min(u,faceW-u)-.082,.013,fw.x);
    float strut=lineM(min(u,faceW-u)-.093,.046,fw.x);
    float rust=smoothstep(.12,.365,grunge+.16*strut);
    vec3 metal=col*(.77+.52*patina.r-.29*strut)+vec3(.052,.045,.031)*rivet;
    metal=mix(metal,vec3(.121,.048,.025),rust*.73);
    col=mix(col,metal,1.-smoothstep(53.,113.,dist));
  }`:''}
  ${ID==='neon'?`
  if(style<=3 && !roof && vSD.y< -10. && y<11. && dist<108.){
    float uSign=abs(mod(vSD.x+7.,14.)-7.);
    float streetFace=frontal && vNL.z>.5 && vSD.y> -16. ? 1. : .065;
    float bounce=1./(1.+1.38*abs(y-3.59)+.087*uSign*uSign);
    float lamp=1./(1.+3.*abs(y-2.87)+2.*pow(abs(mod(vSD.x,3.22)-1.61),2.));
    vec4 stucco=texture(uGrain,vec2(u*.12,y*.057)+seed)-.5;
    float stone=clamp(.93+stucco.a+.67*stucco.r,.42,1.24);
    vec3 tint=vec3(1.13,.055,.43)*bounce + vec3(.60,.196,.034)*lamp;
    col+=tint*(.28+alb)*mix(stone,.39,glass)*(1.-smoothstep(62.,108.,dist))*.85*streetFace;
  }`:''}
  if (style==6 && vSD.y>12.4 && vSD.y<27.3 && vPos.y>8.7 && vPos.y<11.7) {
    float bay = abs(mod(vSD.x+4.0,8.0)-4.0);
    float strip = (1.0-smoothstep(0.13,0.19+fw.y,abs(vPos.y-10.78)))*(1.0-smoothstep(2.2,2.4,bay));
    col += vec3(0.045,0.49,0.83)*strip*(1.15+0.35*cos(0.038*vSD.x-uTime));
  }
  // <<< MONDES`;
  t = rep(t, '  col = mix(col, gcol, sat(glass));\n', '  col = mix(col, gcol, sat(glass));\n' + nuit + '\n  col += neonE;      // MONDES\n', 'BOX_FS');
  return t;
}
// Arbres : les sapins de Highpass (même maillage d'instance que les palmiers ; seules la forme et les couleurs changent).
export function adaptePalm(src) {
  // >>> ENV-A Neon Bay : projecteurs au pied des palmiers (magenta ou cyan), qui lèchent le tronc et le dessous des palmes
  if (ID === 'neon' && src.includes('void main(){\n  vec3 toF = vPos - uCam;')) {
    src = rep(src, '    float ndl = max(dot(N, uSunDir), 0.0);\n    col = alb * (SUN_E * ndl + ambient(N)) * ombre;', `    float ndl = max(dot(N, uSunDir), 0.0);
    col = alb * (SUN_E * ndl + ambient(N)) * ombre;
    col += alb * mix(vec3(1.0, 0.25, 0.75), vec3(0.20, 0.80, 1.0), step(0.5, fract(graine * 37.3))) * 2.2 * exp(-vUV.y * 0.42) * (0.5 + 0.5 * max(N.y + 0.6, 0.0));      // ENV-A`, 'PALM_FS');
    src = rep(src, '    col *= mix(0.40, 1.0, smoothstep(0.0, 0.45, v));', `    col *= mix(0.40, 1.0, smoothstep(0.0, 0.45, v));
    col += alb * mix(vec3(1.0, 0.25, 0.75), vec3(0.20, 0.80, 1.0), step(0.5, fract(graine * 37.3))) * 1.2 * max(-N.y, 0.15) * (1.0 - 0.6 * v);      // ENV-A`, 'PALM_FS');
  }
  // <<< ENV-A
  if (MONDE.arbres !== 'sapin') return src;
  const A = (GX && GX.arbre) || ['vec3(0.012, 0.030, 0.016)', 'vec3(0.030, 0.060, 0.026)', 'vec3(0.060, 0.090, 0.030)', '1.0'];
  let t = src;
  t = rep(t, 'alb = vec3(0.35, 0.300, 0.245) * (0.88 + 0.22 * hash11(id * 1.7 + graine * 13.0) * net);', 'alb = vec3(0.20, 0.12, 0.075) * (0.88 + 0.22 * hash11(id * 1.7 + graine * 13.0) * net);      // MONDES : écorce de sapin', 'PALM_FS');
  t = rep(t, 'float t0 = mix(0.12, 0.60, e * e);', 'float t0 = mix(0.03, 0.30, e * e);      // MONDES : aiguilles serrées', 'PALM_FS');
  t = rep(t, 'float fl = v * 40.0 + au * 3.0;', 'float fl = v * 64.0 + au * 6.0;      // MONDES', 'PALM_FS');
  t = rep(t, 'float prof = (sin(PI * pow(v, 0.72)) * 0.96 + 0.04)', 'float prof = (1.0 - 0.80 * v)      // MONDES : rameau de sapin, en pointe\n      ', 'PALM_FS');
  t = rep(t, `    vec3 alb = mix(vec3(0.045, 0.080, 0.020), vec3(0.105, 0.140, 0.035), v) * (0.80 + 0.40 * hv);
    alb = mix(alb, vec3(0.150, 0.135, 0.035), smoothstep(0.72, 1.0, hv) * 0.45 + smoothstep(0.70, 1.0, e) * 0.22);      // palmes plus jaunes, pointes qui sèchent
    alb = mix(alb, vec3(0.115, 0.085, 0.045) * (0.80 + 0.40 * hv), step(1.5, kc));`, `    // >>> MONDES aiguilles vert sombre, pousses plus claires au bout, un peu de neige posée sur le dessus des rameaux
    vec3 alb = mix(${A[0]}, ${A[1]}, v) * (0.75 + 0.50 * hv);
    alb = mix(alb, ${A[2]}, smoothstep(0.80, 1.0, v) * 0.6);
    alb = mix(alb, vec3(0.040, 0.034, 0.020), step(1.5, kc) * 0.6);
    alb = mix(alb, vec3(0.80, 0.83, 0.88), min(1.0, smoothstep(0.75, 0.95, abs(N.y)) * step(0.55 - 0.3 * ${A[3]}, hv) * 0.55 * ${A[3] === '0.0' ? '0.0' : '1.0'} * (1.0 + ${A[3]}) * (1.0 - v)));
    // <<< MONDES`, 'PALM_FS');
  return t;
}
// Voitures : la nuit, feux arrière et phares allumés.
export function adapteCar(src) {
  if (!(GX && GX.phares)) return src;
  let t = src;
  t = t.split('(0.015 + 5.5 * uCarState.x)').join('(0.85 + 5.5 * uCarState.x)');
  t = t.split('(0.012 + 9.0 * uCarState.x)').join('(1.10 + 9.0 * uCarState.x)');
  t = t.split('lampe += vec3(0.90, 0.85, 0.70) * 0.12 * (1.0 - rl);').join('lampe += vec3(0.90, 0.85, 0.70) * 4.5 * (1.0 - rl);      // MONDES : phares allumés');
  return t;
}
export function adapteCarMesh(src) {
  if (!(GX && GX.phares)) return src;
  let t = src;
  t = t.split('(0.015 + 5.5 * uCarState.x)').join('(0.85 + 5.5 * uCarState.x)');
  t = rep(t, 'col = e0 * Fg * 0.92 + SUN_E * sunSpec * vis * 0.6;', 'col = e0 * Fg * 0.92 + SUN_E * sunSpec * vis * 0.6;\n    if (m > 5.5 && p.z > 1.6) { col += vec3(1.0, 0.92, 0.78) * 3.5; alpha = max(alpha, 0.6); }      // MONDES : phares allumés', 'CARMESH');
  if (ID === 'neon') {
    // Opposing signs in Neon Bay. Their strip reflections follow the road
    // frame as the body rotates. Reuse the existing coat samples on mobile.
    const endPaint = 'col = mix(col, nu * 1.25, eclat * 0.8);\n    }';
    t = rep(t, endPaint, endPaint + `
    vec2 across = vec2(cos(uCarRoad.z), -sin(uCarRoad.z));
    float side = dot(R.xz,across);
    vec3 windowLight = mix(vec3(0.10,0.81,1.0), vec3(1.00,0.16,0.49), smoothstep(-0.25,0.35,side));
    float sky = clamp(0.52+0.48*nW.y,0.0,1.0);
    float fascia = 1.0-smoothstep(0.02,0.16+rough*0.12,abs(R.y-0.32*abs(side)));
    float bounce = 0.066+0.104*sky+0.056*abs(dot(nW.xz,across));
    col += aoR * (alb * vec3(0.54,0.85,0.72)*bounce
        + windowLight * (0.058*rim+fascia*(0.04+0.34*rim)*side*side)*(1.0-0.55*rough)
        + min(e2, vec3(0.65)) * (0.06+0.12*rim));
`, 'CARMESH');
  }
  return t;
}
// <<< MONDES

// >>> MONDES pluie, neige qui tombe, éclairs : par-dessus l'image finale
export function adaptePost(src) {
  if (!GX || !(GX.pluie || GX.flocons || GX.eclair || GX.cendres)) return src;      // COMPLET : cendres
  let add = '';
  if (GX.pluie) add += `
  { vec2 q = vec2((uv.x + uv.y * 0.12) * uAspect * 150.0, uv.y * 5.0 + uTime * 8.5);
    vec2 id = floor(q), f = fract(q);
    float h = hash21(id + floor(uTime * 0.5));
    float l = step(0.94, h) * smoothstep(0.0, 0.4, f.y) * (1.0 - smoothstep(0.4, 1.0, f.y)) * (1.0 - smoothstep(0.0, 0.16, abs(f.x - 0.5)));
    vec2 q2 = vec2((uv.x + uv.y * 0.10) * uAspect * 70.0, uv.y * 2.5 + uTime * 6.0);
    vec2 f2 = fract(q2);
    float l2 = step(0.96, hash21(floor(q2) + 3.0)) * smoothstep(0.0, 0.5, f2.y) * (1.0 - smoothstep(0.5, 1.0, f2.y)) * (1.0 - smoothstep(0.0, 0.12, abs(f2.x - 0.5)));
    col = mix(col, vec3(0.80, 0.84, 0.88), l * 0.16 + l2 * 0.22); }`;
  if (GX.flocons) add += `
  for (int i = 0; i < 3; i++) {
    float fi = float(i), sc = 26.0 + fi * 22.0;
    vec2 q = uv * vec2(uAspect, 1.0) * sc + vec2(sin(uTime * 0.4 + fi * 2.0) * 0.6, uTime * (0.9 + fi * 0.45));
    vec2 id = floor(q), f = fract(q) - 0.5;
    vec2 off = vec2(hash21(id + 3.1 + fi), hash21(id + 5.7 + fi)) - 0.5;
    float r = length(f - off * 0.6);
    float fl = step(0.72, hash21(id + fi * 7.0)) * (1.0 - smoothstep(0.02, 0.09, r));
    col = mix(col, vec3(0.92, 0.94, 1.0), fl * (0.55 - 0.15 * fi));
  }`;
  // >>> COMPLET cendres qui tombent, braises qui montent
  if (GX.cendres) add += `
  for (int i = 0; i < 2; i++) {
    float fi = float(i), sc = 30.0 + fi * 26.0;
    vec2 q = uv * vec2(uAspect, 1.0) * sc + vec2(sin(uTime * 0.3 + fi) * 0.8, uTime * (0.5 + fi * 0.3));
    vec2 id = floor(q), f = fract(q) - 0.5;
    float r = length(f - (vec2(hash21(id + 1.3 + fi), hash21(id + 4.1 + fi)) - 0.5) * 0.6);
    col = mix(col, vec3(0.16, 0.15, 0.15), step(0.70, hash21(id + fi * 9.0)) * (1.0 - smoothstep(0.02, 0.07, r)) * 0.5);
  }
  { vec2 q = uv * vec2(uAspect, 1.0) * 22.0 + vec2(sin(uTime * 0.7) * 0.5, -uTime * 1.4);
    vec2 id = floor(q), f = fract(q) - 0.5;
    float r = length(f - (vec2(hash21(id + 2.2), hash21(id + 6.6)) - 0.5) * 0.7);
    float tw = 0.6 + 0.4 * sin(uTime * 9.0 + hash21(id) * 30.0);
    col += vec3(1.0, 0.40, 0.08) * step(0.93, hash21(id + 3.3)) * (1.0 - smoothstep(0.0, 0.05, r)) * tw * 1.6 * smoothstep(0.1, 0.7, 1.0 - uv.y); }`;
  // <<< COMPLET
  if (GX.eclair) add += `
  { float k = floor(uTime * 0.42), f = fract(uTime * 0.42);
    float e = step(0.45, fract(sin(k * 3.7 * 127.1 + 311.7) * 43758.5453)) * (exp(-f * 40.0) + 0.7 * exp(-max(f - 0.07, 0.0) * 30.0) * step(0.07, f));
    col = col * (1.0 + 0.45 * e) + vec3(0.06, 0.07, 0.09) * e; }`;
  return rep(src, '  o = vec4(col, 1.0);', '  // >>> MONDES' + add + '\n  // <<< MONDES\n  o = vec4(col, 1.0);', 'FINAL');
}
// <<< MONDES
