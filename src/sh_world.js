// Sol (route, promenade, plage, côté ville), mer et ciel.
import { HEAD, COMMON, PHONE_AA } from './sh_common.js';
// >>> MONDES
import { adapteRoad, adapteOceanVS, sideShader } from './sh_mondes.js';
// <<< MONDES
// >>> ROUTES chaussée et marquages propres à chaque monde (src/routes.js)
import { approach, roadLight, roadNormal, roadSpill, reflectedShops, streetLights } from './sh_driveplus.js';
import { MONDE } from './monde.js';
import { SKY, OCEAN } from './sh_atmosphere.js';
import { glslRoutes } from './routes.js';
// <<< ROUTES

const wetRoad=MONDE.id==='port'||MONDE.id==='neon';

export const STRIP_VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aSDT;
uniform mat4 uViewProj;
out vec3 vPos;
out vec3 vSDT;
void main(){
  vPos = aPos;
  vSDT = aSDT;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const ROAD_FS = adapteRoad(HEAD + COMMON + /* >>> ROUTES */ glslRoutes() /* <<< ROUTES */ + `
in vec3 vPos;
in vec3 vSDT;
uniform vec4 uHero;
uniform vec2 uTail;
uniform vec4 uRoadSpill[3];
out vec4 o;
${PHONE_AA ? `// Couverture des deux bords, même quand la bande est plus fine qu'un pixel.
float lineAA(float x, float hw, float fw){
  vec2 coverage = smoothstep(-fw, fw, vec2(hw, -hw) - abs(x));
  return coverage.x - coverage.y;
}` : 'float lineAA(float x, float hw, float fw){ return 1.0 - smoothstep(hw - fw, hw + fw, abs(x)); }'}
float rectAA(vec2 p, vec2 h, vec2 fw){ vec2 a = 1.0 - smoothstep(h - fw, h + fw, abs(p)); return a.x * a.y; }
void main(){
  float s = vSDT.x, d = vSDT.y;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 V = -I;
  vec2 sunL = sunLocal(vSDT.z);
  float tEl = sunTanEl();
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4);

  // Motifs fixes en mètre dans le repère de la voie. Les mipmaps font
  // disparaître le relief sous-pixel, y compris lors d'un changement de vitesse.
  float stretch = 1.0;
  vec2 metre=vec2(d,s);
  vec4 stone=texture(uGrain,metre/4.0)-.5;
  vec4 binder=texture(uGrain,mat2(.6,.8,-.8,.6)*metre/17.0)-.5;
  float stoneK=(1.0-smoothstep(15.,49.,dist));

  // Le relief change d'échelle entre les plaques de bitume et le liant.
  vec4 bed=texture(uRelief,mat2(.94,.34,-.34,.94)*(metre*vec2(.047,.018)));
  float patches=.76*bed.r+.24*bed.g;
  float grain=clamp(.50+1.22*binder.r+.47*stone.r+.16*binder.a,0.,1.);
  float grain2=clamp(.50+1.23*stone.r+.57*stone.a,0.,1.);
  vec3 alb = vec3(0.100, 0.096, 0.091) * (0.78 + 0.44 * patches) * (0.86 + 0.28 * grain);      // RÉALISME asphalte vieilli plus clair (avant : 0.052, 0.049, 0.046)
  float lane = abs(d);
  float lc = mod(lane - 0.2, 3.65);
  float track = exp(-pow((abs(lc - 1.82) - 0.82) / 0.32, 2.0));
  alb *= 1.0 + 0.25 * track;
  float gloss=sat(${wetRoad?'.61+.19*track+.24*patches':'.40+.30*track'}-.22*(grain2-.5));
  float seam = 1.0 - smoothstep(0.010, 0.028 + fwd, abs(vnoise(vec2(d * 0.33 + 3.0, s * 0.11)) - 0.5));
  alb *= 1.0 - 0.45 * seam;
  alb *= 1.0 - 0.20 * exp(-pow((lc - 1.82) / 0.35, 2.0)) * smoothstep(0.3, 0.7, vnoise(vec2(d * 0.2, s * 0.03)));
  // >>> ROUTES matière de base de ce monde : ton, âge (oxydation grise par plaques douces), gravillons, ou dalles de béton à joints en biais.
  // Tous les bruits sont tournés (rnz, rfbm) : aucune grille, aucun carré.
  vec2 rsd = vec2(d, s);
  float rLow=.75*bed.r+.25*bed.g;
  float rFar = sat(max(fwd, fws) * 6.0);
  float rFlat = 0.0, rPous = 0.0;
  alb *= R_TON;
  { vec3 gr = vec3(dot(alb, vec3(0.3333)));
    alb = mix(alb, gr * 1.30 + vec3(0.008), sat(R_AGE * (0.45 + 0.55 * rLow) * (1.0 - 0.5 * track)) * 0.75); }
  { float ag = rnz(vec2(d, s / stretch) * 57.0 + 2.1);
    float st = smoothstep(0.62, 0.76, ag) * (1.0 - sat(max(fwd, fws) * 40.0));
    alb *= 1.0 + R_AGG * (0.50 * st - 0.06); }
  if (R_BETON > 0.0) {
    float js = s + d * R_BIAIS;
    float dj = abs(js - R_DALLE * floor(js / R_DALLE + 0.5));
    float kd = floor(js / R_DALLE + 0.5);
    vec3 cb = R_CBETON * (0.95 + 0.05 * hash11(kd * 1.7 + 3.0)) * (0.84 + 0.32 * grain) * (0.90 + 0.20 * rLow) * (1.0 - 0.10 * track);
    alb = mix(alb, cb, R_BETON);
    float fj = fws + fwd * R_BIAIS;
    float jo = (1.0 - smoothstep(0.010, 0.022 + fj * 1.2, dj)) * (1.0 - sat(fj * 3.0));
    float spa = smoothstep(0.60, 0.78, rnz(rsd * vec2(1.6, 1.1) + 11.0));
    jo = max(jo, (1.0 - smoothstep(0.03, 0.10 + fj, dj)) * spa * 0.7 * (1.0 - sat(fj * 2.0)));
    alb *= 1.0 - 0.60 * jo * R_BETON;
    gloss = mix(gloss, gloss * 0.55, R_BETON);
  }
  // <<< ROUTES

  float sgn = d < 0.0 ? 7.0 : 0.0;
  vec3 pr = hash32(vec2(floor(lane / 3.65) + sgn, floor(s / 11.0)));
  vec2 pq = vec2(mod(lane, 3.65), mod(s, 11.0)) - vec2(0.9 + pr.y * 1.9, 2.5 + pr.z * 6.0);
  float repair = step(0.90, pr.x) * rectAA(pq, vec2(0.5 + pr.z * 0.8, 1.2 + pr.y * 2.4), vec2(fwd + 0.18, fws + 0.35)) * step(lane, 7.1);      // CORRECTIFS rapiéçages plus rares, bords fondus
  alb = mix(alb, alb * 0.78 + vec3(0.002), repair * 0.7);
  gloss = mix(gloss, gloss * 0.65, repair);
  float crack = (1.0 - smoothstep(0.0, 0.010 + fwd * 0.6, abs(vnoise(vec2(d * 0.9 + 7.0, s * 0.5)) - 0.5))) * smoothstep(0.50, 0.68, vnoise(vec2(d * 0.11, s * 0.07)));
  alb *= 1.0 - 0.5 * crack;
  vec3 kr = hash32(vec2(floor(lane / 3.65) + sgn, floor(s / 37.0) + 11.0));
  float ks = fract(s / 37.0);
  float kx = mod(lane, 3.65) - (1.3 + kr.y) - (ks - 0.5) * (kr.z - 0.5) * 1.6;
  float skid = step(0.70, kr.x) * (lineAA(kx - 0.72, 0.10, fwd) + lineAA(kx + 0.72, 0.10, fwd)) * smoothstep(0.15, 0.40, ks) * (1.0 - smoothstep(0.55, 0.90, ks)) * step(lane, 7.0);
  alb *= 1.0 - 0.42 * skid * (0.6 + 0.4 * grain);
  float mk = floor((s + 13.0) / 53.0);
  float ms = mod(s + 13.0, 53.0) - 26.5;
  float md = mix(1.6, 5.9, hash11(mk)) * (hash11(mk + 0.5) > 0.5 ? 1.0 : -1.0);
  float mr = length(vec2(d - md, ms));
  float fwr = max(fwd, fws);
  float cover = 1.0 - smoothstep(0.36 - fwr, 0.36 + fwr, mr);
  float grid = step(0.5, fract((d - md) * 7.0)) * step(0.5, fract(ms * 7.0)) * (1.0 - sat(fwr * 8.0));
  alb = mix(alb, vec3(0.030, 0.029, 0.028) * (0.8 + 0.5 * grid), cover);
  alb = mix(alb, vec3(0.055), cover * smoothstep(0.30 - fwr, 0.30 + fwr, mr));
  gloss = mix(gloss, 0.85, cover);
  // caniveau en béton le long des bordures, avec ses grilles
  float gut = smoothstep(7.16 - fwd, 7.16 + fwd, lane);
  vec3 gcol = vec3(0.19, 0.18, 0.165) * (0.82 + 0.36 * grain) * (1.0 - 0.3 * lineAA(mod(s, 3.0) - 1.5, 0.012, fws));
  float grate = rectAA(vec2(lane - 7.38, mod(s, 40.0) - 20.0), vec2(0.16, 0.34), vec2(fwd, fws));
  gcol = mix(gcol, vec3(0.02) + 0.05 * step(0.5, fract(s * 13.0)) * (1.0 - sat(fws * 10.0)), grate);
  alb = mix(alb, gcol, gut);
  // >>> ROUTES vie de la chaussée : fissures colmatées au bitume, ornières huileuses, flaques, poussière / sable sur les bords et en voile
  if (R_SERP > 0.0) {
    vec2 q = rsd * vec2(0.85, 0.32);
    q += 0.45 * vec2(vnoise(R_G1 * rsd * 0.55), vnoise(R_G2 * rsd * 0.55 + 9.0));
    float n = rnz(q + 21.0);
    float ln = 1.0 - smoothstep(0.0, 0.018 + fwidth(n) * 1.3, abs(n - 0.5));
    float zone = smoothstep(0.52, 0.66, rfbm(rsd * vec2(0.05, 0.012) + 5.0) + 0.22 * R_SERP - 0.12);
    float sn = ln * zone * R_SERP * (1.0 - rFar) * step(lane, 7.05);
    alb = mix(alb, vec3(0.014, 0.013, 0.012), sn * 0.85);
    gloss = mix(gloss, 0.95, sn * 0.8);
  }
  float rOil = 0.0;
  if (R_ORN > 0.0) {
    rOil = exp(-pow((lc - 1.82) / 0.30, 2.0)) * (0.45 + 0.55 * smoothstep(0.35, 0.7, fbm2(R_G1 * rsd * vec2(0.6, 0.07) + 13.0))) * step(lane, 7.0);
    alb *= 1.0 - R_ORN * (0.32 * rOil + 0.10 * track);
    gloss = mix(gloss, 0.92, 0.45 * R_ORN * rOil);
  }
${wetRoad?`
  // Les creux se remplissent les premiers. Les pierres continuent à
  // dépasser sur le pourtour. Allonger les zones d'eau dans les ornières.
  float trough=.70*patches+.30*bed.g+.075*track+.08*rOil;
  float level=trough-.11*binder.r-.049*stone.r+.035*binder.a;
  float margin=min(.15,.03+.07*max(fwd,fws));
  rFlat=smoothstep(.589-margin,.589+margin,level)*R_FLAQ*step(lane,7.05);
  alb*=1.-.19*rFlat;
  gloss=mix(gloss,1.,rFlat);
`:''}
  if (R_PQ + R_VOILE > 0.0) { float eN = fbm2(R_G2 * rsd * vec2(0.45, 0.07) + 41.0);
    float eW = 7.3 - R_PL * (0.5 + 1.0 * eN);
    float cote = mix(1.0, step(0.0, d), R_PCOTE);
    float eb = smoothstep(eW - 0.45, eW + 0.30, lane) * cote * (0.55 + 0.45 * vnoise(R_G1 * rsd * 2.6 + 3.0));
    float pv = R_VOILE * smoothstep(0.42, 0.75, rfbm(R_G2 * rsd * vec2(0.10, 0.04) + 7.0)) * (1.0 - 0.6 * track);
    rPous = sat(R_PQ * eb + pv);
    alb = mix(alb, R_CPOUS * (0.85 + 0.30 * grain), rPous);
    gloss *= 1.0 - 0.85 * rPous;
  }
  gloss *= 1.0 - R_MAT;
  // <<< ROUTES

  // marquages
  // >>> ROUTES marquages de ce monde : axe (double jaune, tirets blancs, double blanc à bande verte, large jaune, terre-plein hachuré),
  // tirets, rives, usure ; aux carrefours : passages piétons avant le croisement, ligne d'arrêt ; marquages propres au niveau
  float wear = 1.0 - R_USURE * (1.0 - smoothstep(0.22, 0.7, rnz(vec2(d * 3.0, s * 0.9))));
  wear *= 1.0 - 0.75 * rPous;
  float fwm = fwd * ${PHONE_AA ? '0.95' : '0.8'};
  float ph = mod(s, R_TPAS);
  float dash = smoothstep(0.0, fws, ph) * (1.0 - smoothstep(R_TLON, R_TLON + fws, ph));
  dash = mix(dash, R_TLON / R_TPAS, sat(fws / 8.0));
  float yel = 0.0, vert = 0.0;
  if (R_AXE == 0) yel = max(lineAA(d - 0.17, 0.06, fwm), lineAA(d + 0.17, 0.06, fwm));
  else if (R_AXE == 1) yel = lineAA(d, 0.065, fwm) * dash;
  else if (R_AXE == 2) { yel = max(lineAA(d - 0.32, 0.07, fwm), lineAA(d + 0.32, 0.07, fwm)); vert = 1.0 - smoothstep(0.24 - fwd, 0.24 + fwd, abs(d)); }
  else if (R_AXE == 3) yel = lineAA(d, 0.10, fwm);
  else {
    yel = max(lineAA(d - 0.46, 0.065, fwm), lineAA(d + 0.46, 0.065, fwm));
    float hu = (s - d) / 2.2;
    float hb = lineAA((fract(hu) - 0.5) * 2.2, 0.075, fws + fwd) * 0.7;
    yel = max(yel, hb * (1.0 - smoothstep(0.39 - fwd, 0.39 + fwd, abs(d))) * (1.0 - sat(fws * 1.5)));
  }
  float wht = lineAA(lane - 3.65, 0.065, fwm) * dash;
  float edge = lineAA(lane - 6.95, 0.07, fwm) * 0.95;
  if (R_RIVE == 1 && R_NIVM != 3) { float pr = mod(s + 1.0, 4.0); edge *= mix(smoothstep(0.0, fws, pr) * (1.0 - smoothstep(3.0, 3.0 + fws, pr)), 0.75, sat(fws / 3.0)); }
  float cs = mod(s + 240.0, 480.0) - 240.0;
  // carrefour le plus proche : cj = écart en s au centre du croisement
  float rjn = floor(s / R_JCT + 0.5), cj = s - rjn * R_JCT, enJ = step(0.5, rjn);
  float zb = (1.0 - smoothstep(1.9, 1.9 + fws, abs(cs))) * (1.0 - smoothstep(7.0, 7.1, lane));
  zb *= 1.0 - enJ * step(abs(cj), 12.0);      // plus de passage piéton au milieu du croisement : il est reporté avant, de chaque côté
  float zq = enJ * (1.0 - smoothstep(1.4, 1.4 + fws, abs(abs(cj) - 7.6))) * (1.0 - smoothstep(7.0, 7.1, lane));
  zb = max(zb, zq);
  float zl = R_ZEB == 1 ? 0.30 : R_ZEB == 2 ? 0.22 : 0.25, zp = R_ZEB == 1 ? 1.25 : 1.2;
  zb *= 1.0 - smoothstep(zl - fwd / zp, zl + fwd / zp, abs(fract(d / zp) - 0.5));
  if (R_ZEB == 2) zb = max(zb, enJ * (lineAA(abs(cj) - 6.12, 0.08, fws) + lineAA(abs(cj) - 9.08, 0.08, fws)) * (1.0 - smoothstep(7.0, 7.1, lane)));
  zb *= 1.0 - sat(fwd / 0.9) * 0.6;
  // ligne d'arrêt de chaque sens (les files s'arrêtent à 9,5 m du centre)
  float arr = R_ARRET * enJ * (1.0 - smoothstep(0.20, 0.20 + fws, abs(abs(cj) - 9.75))) * step(0.0, -cj * d) * (1.0 - smoothstep(7.0, 7.1, lane)) * step(0.3, lane);
  float jau = 0.0;      // marquages jaunes du niveau
  { float u = R_NIVS - s;
    if (R_NIVM == 1) {      // bouche-carrefour : damier jaune en biais dans tout le croisement, et son cadre
      float bx = (1.0 - smoothstep(5.0, 5.0 + fws, abs(u))) * (1.0 - smoothstep(7.0, 7.1, lane));
      float h1 = lineAA((fract((s + d) / 2.6) - 0.5) * 2.6, 0.08, fws + fwd), h2 = lineAA((fract((s - d) / 2.6) - 0.5) * 2.6, 0.08, fws + fwd);
      float cad = max(lineAA(abs(u) - 4.9, 0.08, fws), lineAA(lane - 6.8, 0.08, fwm) * step(abs(u), 5.0));
      jau = max(jau, max(max(h1, h2) * (1.0 - sat(fws * 1.5)), cad) * bx);
    } else if (R_NIVM == 2) {      // chantier : voie de droite fermée, marquage provisoire jaune, ancienne ligne grattée
      float zc = smoothstep(10.0, 14.0, u) * (1.0 - smoothstep(205.0, 210.0, u));
      float dl = mix(7.0, 3.35, sat((205.0 - u) / 45.0));
      jau = max(jau, lineAA(d - dl, 0.08, fwm) * zc);
      float gratte = lineAA(d - 3.65, 0.22, fwm) * zc * step(0.0, d);
      alb = mix(alb, alb * 0.55 + vec3(0.012), gratte * 0.8);
      wht *= 1.0 - zc * step(0.0, d);
      edge *= 1.0 - zc * step(0.0, d) * 0.8;
    } else if (R_NIVM == 3) {      // digue : bandes rugueuses dans la bande verte de l'axe, sur 1 km
      float zr = 1.0 - smoothstep(700.0, 760.0, abs(u));
      float gv = lineAA((fract(s / 0.35) - 0.5) * 0.35, 0.07, fws) * (1.0 - sat(fws * 6.0));
      vert *= 1.0 - 0.45 * gv * zr;
    } else if (R_NIVM == 4) {      // anneau : dents de requin (cédez le passage) à l'entrée, de notre côté
      float y = (-u + 11.3) / 0.65;      // 0 : base des dents (côté anneau), 1 : pointe (vers nous)
      float x = (fract(d / 0.95) - 0.5) * 0.95;
      float dt = step(0.0, y) * step(y, 1.0) * (1.0 - smoothstep(0.24 * (1.0 - y) - fwd, 0.24 * (1.0 - y) + fwd, abs(x))) * step(0.4, d) * step(d, 7.0);
      zb = max(zb, dt);
      arr *= step(14.0, abs(u));
    }
  }
  alb = mix(alb, vec3(0.050, 0.092, 0.056) * (0.85 + 0.3 * grain), vert * 0.9);
  alb = mix(alb, R_CAXE, yel * wear * 0.92);
  alb = mix(alb, R_CVOIE, wht * wear);
  alb = mix(alb, R_CRIVE, edge * wear);
  alb = mix(alb, vec3(0.50, 0.49, 0.46), max(zb * 0.9, arr * 0.92) * wear);
  alb = mix(alb, vec3(0.52, 0.38, 0.06), jau * mix(1.0, wear, 0.5) * 0.92);
  if (R_VIBR > 0.0) {      // bande rugueuse sur l'accotement, juste au-delà de la rive
    float bz = smoothstep(7.05, 7.12, lane) * (1.0 - smoothstep(7.42, 7.5, lane));
    float gv = lineAA((fract(s / 0.32) - 0.5) * 0.32, 0.075, fws) * (1.0 - sat(fws * 6.0));
    alb *= 1.0 - 0.35 * bz * gv * R_VIBR;
  }
  float paint = max(max(yel, jau), max(wht, max(edge, max(zb, arr))));
  gloss = mix(gloss, 0.75, paint * 0.6);
  ${approach}
  // <<< ROUTES
  // >>> SOL détail de surface propre au monde (réglages D_* dans routes.js) : taches d'huile et gouttes au milieu des files, faïençage
  // dans les traces de roues, fissures longues au bord des lignes, traces de freinage avant les arrêts, avaloirs et salissure du
  // caniveau, voies ferrées en biais. Placés en cellules tirées au hasard (jamais de motif régulier), bruits tournés, et fondus au loin
  // (net : 1 de près, 0 quand un pixel couvre plus de 20 cm), pour ne pas scintiller.
  {
    float fwr = max(fwd, fws), net = 1.0 - sat(fwr * 5.0);
    float li = floor(lane / 3.65) + sgn;      // file (de chaque côté)
    float lx = mod(lane, 3.65) - 1.82;        // écart au milieu de la file
    // ancre : le point du niveau s'il est proche, sinon le carrefour le plus proche ; v > 0 avant l'arrêt, dans le sens de la file
    float uN = s - R_NIVS, uJ = s - floor(s / R_JCT + 0.5) * R_JCT;
    float auN = step(abs(uN), 90.0), ua = mix(uJ, uN, auN);
    float vA = d > 0.0 ? -ua : ua;
    float pres = max(step(R_JCT * 0.5, s) * (1.0 - smoothstep(30.0, 60.0, abs(uJ))), 1.0 - smoothstep(40.0, 90.0, abs(uN)));
    if (D_HUILE > 0.0 && lane < 7.0) {
      // grandes taches : une au plus par file et par tronçon de 7,5 m, forme ovale tournée, bord rongé par un bruit
      float k = floor(s / 7.5);
      vec3 h = hash32(vec2(li * 7.3 + 2.0, k)), h2 = hash32(vec2(k * 1.7 + 5.0, li * 3.1 + 9.0));
      if (h.x < D_HUILE * (0.25 + 0.75 * pres)) {
        vec2 q = vec2(lx - (h.y - 0.5) * 0.9, s - (k + 0.25 + 0.5 * h.z) * 7.5);
        float rad = 0.28 + 0.47 * h2.x * h2.x, an = h2.y * 6.2832;
        vec2 qr = mat2(cos(an), sin(an), -sin(an), cos(an)) * q;
        float r = length(qr / vec2(1.0, 0.75 + 0.4 * h2.z)) / rad;
        r += 0.30 * (rnz(qr * 2.6 / rad + h2.xy * 61.0) - 0.5) * (0.4 + 0.6 * net);
        float t = 1.0 - smoothstep(0.72, 1.0 + fwr / rad, r);
        float coeur = 1.0 - smoothstep(0.05, 0.65, r);
        alb = mix(alb, D_CHUILE * (0.9 + 0.3 * grain), t * (0.62 + 0.33 * coeur) * (0.7 + 0.3 * h2.z));
        gloss = mix(gloss, 0.95, t * 0.7);
      }
      // gouttes : petits points sombres semés dans l'axe de la file, plus serrés là où l'on attend
      float k2 = floor(s / 1.6);
      vec3 g = hash32(vec2(li * 3.9 + 11.0, k2));
      vec2 gq = vec2(lx - (g.y - 0.5) * 1.1, s - (k2 + 0.25 + 0.5 * g.z) * 1.6) * vec2(1.0, 0.55);
      float gr0 = 0.025 + 0.045 * g.z, gl0 = length(gq) + 0.03 * (vnoise(gq * 40.0 + g.xy * 9.0) - 0.5);
      float gd = 1.0 - smoothstep(gr0, gr0 + 0.03 + fwr, gl0);
      alb = mix(alb, D_CHUILE, gd * step(g.x, D_HUILE * 0.40 * pres) * net * (0.35 + 0.35 * g.y));
    }
    if (D_FISS > 0.0 && lane < 7.4 && net > 0.0 && uSunDisk > 0.5) {
      // faïençage : réseau de fissures (deux bruits tournés, déformés) par plaques, surtout dans les traces de roues
      float zone = smoothstep(0.55, 0.70, rfbm(rsd * vec2(0.07, 0.025) + 17.0) + 0.10 * D_FISS) * (0.30 + 0.70 * track) * D_FISS * net;
      if (zone > 0.0) {
        // écailles : cellules de Voronoï (graines tirées au hasard sur une maille tournée), bords tremblés ; e = distance au bord
        vec2 vq = R_G2 * rsd * 3.4;
        vq += 0.22 * vec2(vnoise(vq * 0.9 + 3.0), vnoise(vq * 0.9 + 8.0));
        vec2 ip = floor(vq), fp = fract(vq);
        float f1 = 9.0, f2 = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 o = vec2(float(i), float(j)), r = o + 0.08 + 0.84 * hash32(ip + o + 0.5).xy - fp;
          float dd = dot(r, r);
          if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
        }
        float e = sqrt(f2) - sqrt(f1);
        float l1 = 1.0 - smoothstep(0.035, 0.07 + fwidth(e) * 1.5, e);
        float fa = l1 * zone;
        alb *= 1.0 - 0.55 * fa;
        alb = mix(alb, alb * 1.12 + vec3(0.006), zone * 0.30 * smoothstep(0.1, 0.4, e) * (1.0 - smoothstep(0.4, 0.9, sqrt(f1))));      // le milieu des écailles s'éclaircit
      }
    }
    if (D_JOINT > 0.0 && net > 0.0 && uSunDisk > 0.5) {
      // fissures longues qui serpentent le long des lignes de voie et du bord de la chaussée, par tronçons
      float w = (vnoise(vec2(s * 0.40, li * 5.0)) - 0.5) * 0.20 + (vnoise(vec2(s * 2.3, li * 3.0 + 1.0)) - 0.5) * 0.05;
      float lj = min(abs(lane - 3.86 - w), abs(lane - 6.72 - w));
      float on = smoothstep(0.42, 0.60, vnoise(vec2(s * 0.05, li * 2.0 + 4.0)));
      float fl = (1.0 - smoothstep(0.004, 0.020 + fwd * 1.2, lj)) * on * D_JOINT * net;
      alb *= 1.0 - 0.6 * fl;
    }
    if (D_GOMME > 0.0 && lane < 7.0) {
      // traces de freinage : une paire par file avant l'arrêt (ligne d'arrêt ou point du niveau), parfois en pointillé (ABS)
      vec3 h = hash32(vec2(li * 5.1 + 1.0, floor(s / R_JCT + 0.5) * 1.3 + auN * 17.0));
      if (h.x < D_GOMME) {
        float v1 = mix(10.0, 13.0, h.y) - auN * 8.0, L = 7.0 + 16.0 * h.z;
        float x = lx - (h.y - 0.5) * 0.6 - (vA - v1) * (h.z - 0.5) * 0.05;
        float pa = lineAA(x - 0.78, 0.10, fwd) + lineAA(x + 0.78, 0.10, fwd);
        float le = smoothstep(v1, v1 + 0.6, vA) * (1.0 - smoothstep(v1 + L * 0.6, v1 + L, vA));
        float pointil = mix(1.0, step(0.35, fract(vA / 1.3)), step(0.7, h.x / D_GOMME) * (1.0 - sat(fws * 4.0)));
        alb *= 1.0 - 0.45 * sat(pa) * le * pointil * (0.75 + 0.25 * grain) * (1.0 - 0.5 * (vA - v1) / L);
      }
    }
    if (D_REGARD > 0.0) {
      // salissure du caniveau le long de la bordure, et avaloirs (grilles) tous les 25 à 40 m, de chaque côté
      float cr = smoothstep(7.05, 7.45, lane) * (0.6 + 0.4 * rnz(rsd * vec2(1.3, 0.4) + 2.0));
      alb = mix(alb, alb * 0.72 + vec3(0.006, 0.005, 0.004), cr * D_REGARD);
      float ka = floor(s / 32.0);
      vec3 h = hash32(vec2(ka, sgn + 3.0));
      vec2 aq = vec2(lane - 7.30, s - (ka + 0.2 + 0.6 * h.y) * 32.0);
      float gr = rectAA(aq, vec2(0.22, 0.42), vec2(fwd, fws)) * step(h.x, 0.75 * D_REGARD);
      float cadre = gr * (1.0 - rectAA(aq, vec2(0.17, 0.37), vec2(fwd, fws)));
      float barres = lineAA((fract(aq.y / 0.09) - 0.5) * 0.09, 0.022, fws) * (1.0 - sat(fws * 12.0));
      alb = mix(alb, mix(vec3(0.012), vec3(0.075, 0.07, 0.065), max(cadre, barres * 0.8)), gr);
      gloss = mix(gloss, 0.55, gr);
    }
    if (D_RAILS > 0.0) {
      // voie ferrée du port qui traverse la chaussée en biais (une voie double par bloc), dans un tablier de béton
      float u = s - (floor(s / R_JCT) + 0.5) * R_JCT - 28.0 - d * 0.21;
      float uu = u - 2.3 * sign(u);      // deux voies, à ±2,3 m de l'axe
      float fwu = fws + fwd * 0.21;
      float tab = 1.0 - smoothstep(4.0, 4.0 + fwu, abs(u));
      if (tab > 0.0) {
        alb = mix(alb, vec3(0.19, 0.185, 0.175) * (0.85 + 0.3 * grain) * (0.85 + 0.3 * rLow), tab * 0.85);
        alb *= 1.0 - 0.5 * lineAA(abs(u) - 4.0, 0.03, fwu) * net;
        float rail = lineAA(abs(uu) - 0.72, 0.036, fwu), gorge = lineAA(abs(uu) - 0.65, 0.03, fwu);
        alb = mix(alb, vec3(0.012), gorge * 0.9);
        alb = mix(alb, mix(vec3(0.24, 0.12, 0.06), vec3(0.46, 0.45, 0.44), 0.6 + 0.4 * grain), rail);
        gloss = mix(gloss, 0.95, rail);
        gloss = mix(gloss, gloss * 0.6, tab * (1.0 - rail));
      }
    }
  }
  // <<< SOL
  // >>> COMPLET plots rétroréfléchissants : sur l'axe (ambre) et sur les lignes de rive (blancs), tous les 12 m ; ils renvoient les phares
  float plS = mod(s + 6.0, 12.0) - 6.0;
  float plA = rectAA(vec2(d, plS), vec2(0.075, 0.055), vec2(fwd, fws)), plR = rectAA(vec2(lane - 6.95, plS), vec2(0.075, 0.055), vec2(fwd, fws));
  float plot = max(plA, plR) * (1.0 - sat(fws * 5.0)) * step(lane, 7.1) /* >>> ROUTES pas de plots dans certains mondes */ * R_PLOTS /* <<< ROUTES */;
  alb = mix(alb, vec3(0.42, 0.40, 0.36), plot);
  vec3 plC = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.55, 0.08), plA);
  // <<< COMPLET

  // Le liant sombre et les éclats de pierre ont des rugosités différentes.
  float paintMask=max(max(wht,yel),max(zb,max(edge,arr)))*wear;

  float pebbles=(stone.r*1.60+.62*binder.r+.19*stone.a)*stoneK;
  float grip=sat(1.0-pebbles*.35-.38*rFlat-.34*track-.31*paintMask);
  float joint=smoothstep(.16,.32,binder.a+.21*stone.r)*stoneK;
  alb*=max(.32,1.+pebbles*.83-joint*.30);
  alb*=1.-.46*paintMask*stoneK*step(.25,stone.a+.42*binder.r);
  gloss=sat(gloss+.15*binder.a+joint*.18-.09*grip);
  // L'alpha de la route représente simultanément la réponse au flou et
  // la continuité du film d'eau. Les carrosseries gardent leur propre alpha.
${wetRoad?`
  float water=sat(.10+.71*rFlat+.23*track+.53*smoothstep(.21,.70,level)+.43*binder.a+.23*stone.a+.29*joint-.13*paintMask);
  float filmWet=smoothstep(.23,.84,water)*${MONDE.id==='port'?'.72':'1.'};
  alb*=1.-.33*filmWet*(1.-.8*paintMask);
  gloss=mix(gloss*.83,.99,filmWet);
  grip*=1.-.75*filmWet;
`:`
  float water=sat(.15+.21*track+.44*patches+.44*binder.a-.16*paintMask);
  ` }
  ${MONDE.id==='canyon'?`
  // L'enrobé se fend au bord des ornières, la poussière s'y dépose.
  vec4 crust=texture(uRelief,metre*.14+bed.rg*.054);
  float frail=smoothstep(.28,.76,bed.g+.22*rPous);
  float lip=smoothstep(.044,.11,crust.b)*(1.-smoothstep(.11,.22,crust.b));
  float split=1.-smoothstep(.018,.082,crust.b);
  float openCrack=frail*stoneK*(1.-.83*paintMask)*(1.-smoothstep(.026,.18,max(fws,fwd)));
  alb*=1.+(.14*lip-.57*split+.17*(crust.a-.5))*openCrack;
  alb=mix(alb,vec3(.41,.193,.073)*(.87+.26*grain),smoothstep(4.45,7.64,lane)*smoothstep(.42,.75,bed.g)*.63);
  `:''}
  // ombres
  float shP = palmShadow(vec2(s, d), 0.0, sunL, tEl);
  float streetOcclusion=streetShade(vPos);
  shP=max(shP,.85*streetOcclusion);
  float shC = carShadows(vec2(s, d), 0.0, sunL, tEl);
  float vis = (1.0 - shP) * (1.0 - shC);
  float ao = (1.0 - 0.88 * carContact(vec2(s, d)))*(1.-.19*streetOcclusion);


  
  vec2 slope=(stone.gb*.108+binder.gb*.086)*stoneK*(.17+1.39*grip);
  ${roadNormal}
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis + ambient(N) * ao * (1.0 - 0.15 * shC));      // RÉALISME l'ombre d'une voiture ne coupe que le soleil (avant 0.38 du ciel en moins)

  // reflet rasant : le soleil et le ciel devant, les immeubles sombres côté ville
  float ndv = max(dot(N, V), 0.0);
  float Fr = (0.015 + 0.25 * pow(1.0 - ndv, 3.0)) * gloss;
  vec3 R = reflect(I, N);
  R.y = abs(R.y);
  float c = cos(vSDT.z), sn = sin(vSDT.z);
  float Rl = R.x * c - R.z * sn;
  vec3 Rr=vec3(Rl,R.y,R.z*c+R.x*sn);
  ${MONDE.id==='neon'?reflectedShops:`
  float bl = (1.-smoothstep(-.30,.10,Rl))*(1.-smoothstep(.08,.50,R.y));
  vec3 env = mix(skyBase(R), vec3(0.20, 0.17, 0.155), bl);
  float nearSun = pow(max(dot(R, uSunDir), 0.0), 5.0);
  env *= 1.0 - max(shP, shC) * (0.40 + 0.58 * nearSun);
  col = mix(col, env, Fr * ao);
  `}
  ${streetLights}
  vec3 Hh = normalize(V + uSunDir);
  float nh = max(dot(N, Hh), 0.0);
  // Les grains déjà filtrés du liant portent les reflets rasants.
  float speck=stoneK*smoothstep(.13,.29,stone.a+.46*binder.r);
  col += SUN_E * (pow(nh, 90.0) * 1.3 + pow(nh, 22.0) * 0.26) * gloss * vis * (0.25 + 0.75 * pow(1.0 - ndv, 2.0)) * (1.0 + 0.7 * speck);

  // >>> COMPLET les plots s'allument dans les phares (surtout la nuit), et brillent un peu au soleil rasant
  { float ahead = s - uHero.x; float nuitK = 1.0 - sat(SUN_E.g * 0.9);
    col += plC * plot * (0.04 + (0.25 + 2.6 * nuitK) * step(2.0, ahead) * exp(-ahead * 0.018) * exp(-abs(d - uHero.y) * 0.12)); }
  // <<< COMPLET
  // Deux optiques solidaires de la carrosserie. Le reflet étiré dépend
  // de l'angle de vue et du film d'eau. Une optique brisée ne laisse rien.
  if (abs(s-uHero.x) < 14.0 && abs(d-uHero.y) < 14.0) {
    vec2 dp = vec2(d-uHero.y,s-uHero.x), dir = vec2(sin(uHero.z),cos(uHero.z));
    float z = -dot(dp,dir) - 2.19;
    if (z > 0.0) {
      float x = dot(dp,vec2(dir.y,-dir.x));
      float lit = x < 0.0 ? uTail.x : uTail.y;
      float wet = min(1.0, max(rFlat, gloss*gloss));
      float rib = clamp(.73 + .49*grain + .97*binder.r + .71*stone.a, .18,1.48);
      float lat = abs(x) - 0.53 + (grain2-0.5)*0.13;
      float pool = exp(-lat*lat*5.6-z*z*0.65);
      float tail = exp(-abs(lat)*6.0-z*(1.9-1.46*wet));
      float k = lit * (uHero.w + 0.18 * (1.0-sat(SUN_E.g)));
      col += vec3(1.0, 0.032, 0.006) * k * rib * smoothstep(0.0,0.22,z)
        * (pool*0.16 + tail*wet*0.95*(1.0-ndv));
    }
  }
  ${roadLight}
  ${roadSpill}
  col += strikeLight(vPos, N, V, min(1.0, max(rFlat, gloss*gloss))) * (0.35 + 0.65*gloss);

  o = enc(applyHaze(col, I, dist), uQ>0.5?0.62+0.32*water:1.0);
}
`);      // MONDES : adapteRoad

export const RIGHT_FS = sideShader(1, COMMON) || (HEAD + COMMON + OCEAN + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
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
  float cosEl = length(uSunDir.xz);
  float fwd = max(fwidth(d), 1e-4), fws = max(fwidth(s), 1e-4);
  vec3 col;
  if (d < 19.25) {
    vec3 alb;
    float y = max(vPos.y, 0.0);
    if (d < 7.97) {
      alb = vec3(0.30, 0.285, 0.27) * (0.8 + 0.4 * vnoise(vec2(s * 2.0, d * 9.0 + vPos.y * 30.0)));
      alb *= mix(0.55, 1.0, smoothstep(0.02, 0.12, vPos.y));
    } else {
      vec2 uv = vec2(d - 7.95, s) / 2.8;
      vec2 cell = floor(uv), f = fract(uv);
      float tone = texture(uNoise, (cell + 0.5) / 256.0).g;
      float jx = smoothstep(0.0, 0.006 + fwd / 2.8, min(f.x, 1.0 - f.x));
      float jy = smoothstep(0.0, 0.006 + fws / 2.8, min(f.y, 1.0 - f.y));
      float joint = (1.0 - min(jx, jy)) * (1.0 - sat(max(fwd, fws) / 0.9));
      alb = vec3(0.50, 0.405, 0.355) * (0.93 + 0.12 * tone) * (0.88 + 0.24 * fbm2(vec2(d * 0.6, s * 0.25)));
      vec4 pebble=texture(uRelief,vec2(s*.182,d*.197));
      alb*=(.82+.35*pebble.g)*(1.-.32*joint);
      float pore=1.-smoothstep(.006,.073,pebble.b);
      alb*=1.-.25*pore*smoothstep(.51,.74,pebble.r);
      float far = sat(max(fwd, fws) * 1.6);
      float bord = max(1.0 - smoothstep(8.56 - fwd, 8.56 + fwd, d), smoothstep(18.16 - fwd, 18.16 + fwd, d));
      alb = mix(alb, vec3(0.37, 0.235, 0.185) * (0.9 + 0.2 * tone), bord * 0.85);
      float mb = smoothstep(11.5 - fwd, 11.5 + fwd, d) * (1.0 - smoothstep(14.5 - fwd, 14.5 + fwd, d));
      float wave = sin(s * 1.05 + sin(d * 1.9) * 1.7);
      float wm = smoothstep(-0.12 - fws * 2.0, 0.12 + fws * 2.0, wave);
      alb = mix(alb, mix(vec3(0.60, 0.55, 0.49), vec3(0.33, 0.215, 0.175), wm) * (0.9 + 0.2 * tone), mb * 0.55 * (1.0 - far));
      alb *= 1.0 - 0.16 * smoothstep(0.62, 0.80, vnoise(vec2(d, s) * 0.9)) - 0.25 * step(0.992, ntex(vec2(d, s) * 9.0).a) * (1.0 - far);
      // DrivePlus · fine turquoise and brass mosaic, registered to the promenade.
      if (uSunDisk>0.5 && mb>0.01 && far<0.95) {
        vec2 tile=vec2(s*8.0,(d-13.0)*8.0);
        tile.x+=0.5*mod(floor(tile.y),2.0);
        float mortar=1.0-smoothstep(0.016,0.064+max(fws,fwd)*7.0,max(abs(fract(tile.x)-0.5),abs(fract(tile.y)-0.5))-0.41);
        float tessera=0.80+0.29*hash21(floor(tile));
        float gold=1.0-smoothstep(0.031,0.046+fwd,abs(abs(d-13.0)-1.39));
        float ripple=1.0-smoothstep(0.06,0.14+fws,abs(wave));
        vec3 enamel=mix(vec3(0.048,0.26,0.26),vec3(0.76,0.54,0.23),gold);
        alb=mix(alb,enamel,max(gold,ripple)*mb*(1.0-far)*0.81);
        alb*=1.0+(tessera*(0.73+0.27*mortar)-1.0)*mb*(1.0-sat(14.0*max(fwd,fws)));
      }
      // bord mer de la promenade
      alb = mix(alb, vec3(0.34, 0.31, 0.28), smoothstep(18.75, 18.85, d));
      // jardinières des deux rangées de palmiers
      float kA = floor(s / 13.0 + 0.5);
      float sA = kA * 13.0 + (palmInfo(kA, 0.0).r - 0.5) * 4.0;
      vec2 qa = abs(vec2(d - 9.4, s - sA)) - vec2(0.80, 0.80);
      float da = max(qa.x, qa.y);
      float kB = floor(s / 21.0 + 0.5);
      float sB = kB * 21.0 + (palmInfo(kB, 1.0).r - 0.5) * 6.0;
      vec2 qb = abs(vec2(d - 17.2, s - sB)) - vec2(1.25, 2.6);
      float db = max(qb.x, qb.y);
      // CARREFOUR : pas de jardinière là où le palmier a été retiré
      if (sA > 480.0 && abs(mod(sA + 480.0, 960.0) - 480.0) < 12.0) da = 9.0;
      if (sB > 480.0 && abs(mod(sB + 480.0, 960.0) - 480.0) < 12.0) db = 9.0;
      // >>> CASSE palmier abattu : sa jardinière part avec lui
      if (palmInfo(kA, 0.0).a == 0.0) da = 9.0;
      if (palmInfo(kB, 1.0).a == 0.0) db = 9.0;
      // <<< CASSE
      float dp = min(da, db);
      float fwp = max(fwd, fws);
      vec3 grass = vec3(0.075, 0.10, 0.030) * (0.6 + 0.9 * vnoise(vec2(d, s) * 6.0));
      alb = mix(alb, vec3(0.36, 0.33, 0.30), 1.0 - smoothstep(0.12, 0.12 + fwp, dp));
      alb = mix(alb, grass, 1.0 - smoothstep(0.0, fwp, dp));
    }
    // >>> CARREFOUR la rue traverse la promenade jusqu'à la jetée : asphalte, ligne médiane, passage piéton
    {
      float cj = mod(s + 480.0, 960.0) - 480.0;
      float voie = (1.0 - smoothstep(5.15, 5.45, abs(cj))) * step(480.0, s);
      if (voie > 0.0) {
        vec3 asph = vec3(0.052, 0.049, 0.046) * (0.80 + 0.40 * vnoise(vec2(s * 1.7, d * 1.7))) * (0.86 + 0.28 * ntex(vec2(s, d) * 2.5).r);
        float med = (1.0 - smoothstep(0.05, 0.05 + fws, abs(cj))) * step(0.5, fract(d / 6.0)) * step(9.0, d);
        float zeb = step(12.2, d) * step(d, 15.0) * (1.0 - smoothstep(0.26 - fws, 0.26 + fws, abs(fract(cj / 1.1) - 0.5))) * (1.0 - smoothstep(4.6, 4.8, abs(cj)));
        asph = mix(asph, vec3(0.50, 0.49, 0.46), max(med * 0.85, zeb * 0.8));
        alb = mix(alb, asph, voie);
      }
    }
    // <<< CARREFOUR
    float vis = 1.0 - palmShadow(vec2(s, d), y, sunL, tEl);
    float visH = 1.0 - heroShadow(vec2(s, d), vPos.y, sunL, tEl);    // CASSE : ombre de la voiture du joueur sur la promenade
    float ndl = max(dot(Ng, uSunDir), 0.0);
    float local=streetShade(vPos);
    vis*=1.-local*.94;
    col = alb * (SUN_E * ndl * vis * visH + ambient(Ng) * (0.55 + 0.45 * visH)*(1.-local*.22));
    vec3 Hh = normalize(V + uSunDir);
    vec4 polish=texture(uGrain,vec2(s,d)*.397)-.5;
    vec3 tileN=normalize(Ng+vec3(polish.g,0.,polish.b)*.26);
    float glint=pow(max(dot(tileN,Hh),0.),81.)*(.096+.087*polish.a);
    col+=SUN_E*glint*vis*visH*step(7.97,d);
    col*=1.+polish.r*.26;
  } else {
    // plage puis eau
    float shore = 73.0 + 2.6 * sin(s * 0.021) + 1.6 * sin(s * 0.057 + 1.3);
    float wl = shore + 1.6 * sin(uTime * 0.6 + s * 0.035) + 0.6 * sin(uTime * 1.1 + s * 0.11);
    vec2 su = vec2(d, s);
    // Petits cordons apportés par la marée et grains isolés dans la lumière.
    vec4 sandBar=texture(uRelief,su*vec2(.067,.017));
    vec4 grit=texture(uGrain,su*.304)-.5;
    float detail=1.-smoothstep(.014,.098,max(fwd,fws));
    float ripple=sin((d*.91+s*.2)*29.+sandBar.g*6.)*detail;
    float wet=smoothstep(shore-7.35,shore-.6,d+1.83*(sandBar.r-.5));
    vec2 slope=(sandBar.rg-.5)*.102+grit.gb*.127+vec2(.021,.005)*ripple;
    vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 sl=vec3(sunL.x*cosEl,uSunDir.y,sunL.y*cosEl);
    float ndl=max(dot(N,sl),0.);
    vec3 sand=mix(vec3(.68,.511,.352),vec3(.23,.149,.113),wet);
    sand*=.706+.43*sandBar.g+.37*grit.r+.054*ripple;
    sand*=1.-.17*wet*smoothstep(.56,.77,sandBar.r);
    // Deux chemins irréguliers entre les passages du parapet et la mer.
    // Chaque empreinte a son propre talon, son creux et sa lèvre au soleil.
    if(uSunDisk>.5 && dist<38. && detail>.01){
      float reach=1.-smoothstep(14.,38.,dist);
      float along=mod(s,60.)-30.;
      vec2 across=vec2(d+.143*s,s*.985-d*.107);
      float track=mod(across.x+3.65,7.3)-3.65;
      float sector=floor((across.x+3.65)/7.3);
      float angle=sector*.726+across.y*.36;
      float cut=smoothstep(19.9,26.,d)*(1.-smoothstep(63.,72.,d));
      vec2 path=vec2(across.y,track-.51*sin(angle));
      if(abs(along)<3.){
        path=vec2(d,along-.82-.51*sin(.26*d));
      }
      float stride=floor(path.x/.637);
      float side=mod(stride,2.)*2.-1.;
      float kick=hash11(stride+137.*sector);
      vec2 foot=vec2(mod(path.x,.637)-.31,path.y-.097*side+.091*(kick-.5));
      foot.y+=.23*foot.x*side;
      float heel=length((foot+vec2(.083,0.))*vec2(17.,22.3));
      float toe=length((foot-vec2(.053,.01*side))*vec2(10.2,15.7));
      float r=min(heel,toe)+grit.r*.77;
      float mark=1.-smoothstep(.49,1.32,r);
      float bright=(1.-smoothstep(.06,.5,abs(r-1.24)))*smoothstep(-.04,.046,foot.y);
      sand*=1.+reach*cut*(.94-.56*kick)*(.19*bright-.42*mark);
      vec4 dunes=texture(uRelief,vec2(s*.224,d*.118)+.046*sandBar.rg);
      float roll=.26*(dunes.g-.51)+.19*(dunes.a-.47);
      sand*=1.+reach*(roll+grit.g*.23);
    }
    float visH = 1.0 - heroShadow(vec2(s, d), vPos.y, sunL, tEl);    // CASSE : ombre de la voiture du joueur sur le sable
    float local=streetShade(vPos);
    col = sand * (SUN_E * ndl * 1.1 * visH*(1.-.95*local) + ambient(vec3(0.0, 1.0, 0.0)) * (0.6 + 0.4 * visH)*(1.-.23*local));
    // Le film d'eau éclate le reflet du soleil en petites touches sur la plage.
    vec3 R=reflect(I,normalize(vec3(-slope.x*.59,1.,-slope.y*.59)));
    R.y=abs(R.y);
    vec3 dusk=skyBase(R);
    float sparkling=pow(max(dot(R,uSunDir),0.),683.);
    float fresnel=wet*(.042+.38*pow(1.-max(V.y,0.),4.));
    col=mix(col,dusk/(1.+.33*dusk)+SUN_E*sparkling*.91*visH*(1.-local),fresnel);
    float wd=d-wl+.91*(sandBar.r-.5);
    if(wd>-.74){
      vec2 washUV=vec2(s*.018,wd*.086+uTime*.037);
      vec4 surge=texture(uRelief,washUV+.24);
      vec4 bubbles=texture(uRelief,su*.244+vec2(.058,-.013)*uTime+.009*surge.rg);
      float crest=wd+.68*surge.g+.42*(bubbles.g-.5);
      float lace=1.-smoothstep(.052,.26,bubbles.b);
      float front=1.-smoothstep(.17,.76,abs(crest-.43));
      float recede=(1.-smoothstep(.14,2.84,abs(crest-.28)))*(.24+.76*lace);
      float incoming=sin(.776*wd+uTime*1.07+1.97*surge.r);
      float breaking=smoothstep(.881,.981,incoming+.39*(surge.g-.5))
                     *(1.-smoothstep(3.,24.,wd))*smoothstep(1.1,3.25,wd);
      float foam=max(front,recede)*(.36+.93*bubbles.g)+breaking*(.24+.55*lace+.26*surge.g);
      vec3 w=oceanShade(vPos,I,sat(wd*.042),sat(foam));
      col=mix(col,w,smoothstep(-.28,.24,crest)*max(sat(foam*1.45),sat(.49+wd*.13)));
    }
  }
  col+=strikeLight(vPos,Ng,V)*.29;
  o = enc(applyHaze(col, I, dist), 1.0);
}
`);      // MONDES : sideShader

export const LEFT_FS = sideShader(-1, COMMON) || (HEAD + COMMON + `
in vec3 vPos;
in vec3 vSDT;
out vec4 o;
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
  float cs = abs(mod(s + 240.0, 480.0) - 240.0);
  float street = 1.0 - smoothstep(6.6, 7.0, cs);
  float a = -d;
  vec3 alb;
  if (a < 7.97) {
    alb = vec3(0.30, 0.285, 0.27) * (0.8 + 0.4 * vnoise(vec2(s * 2.0, d * 9.0 + vPos.y * 30.0)));
    alb *= mix(0.55, 1.0, smoothstep(0.02, 0.12, vPos.y));
  } else if (a < 12.6) {
    vec2 uv = vec2(a - 7.95, s) / 1.55;
    vec2 cell = floor(uv), f = fract(uv);
    float tone = texture(uNoise, (cell + 0.5) / 256.0).b;
    float jx = smoothstep(0.0, 0.014 + fwd / 1.55, min(f.x, 1.0 - f.x));
    float jy = smoothstep(0.0, 0.014 + fws / 1.55, min(f.y, 1.0 - f.y));
    float joint = (1.0 - min(jx, jy)) * (1.0 - sat(max(fwd, fws) / 0.9));
    alb = vec3(0.44, 0.36, 0.33) * (0.86 + 0.22 * tone) * (0.84 + 0.32 * fbm2(vec2(d * 0.6, s * 0.25)));
    alb *= 1.0 - 0.38 * joint;
  } else if (a < 14.3) {
    alb = vec3(0.07, 0.095, 0.03) * (0.6 + 0.9 * vnoise(vec2(d, s) * 5.0));
  } else {
    float lot = vnoise(vec2(s * 0.035, d * 0.035));
    alb = mix(vec3(0.085, 0.082, 0.08), vec3(0.20, 0.185, 0.17), smoothstep(0.35, 0.65, lot));
    alb *= 0.8 + 0.4 * vnoise(vec2(d, s) * 0.8);
  }
  vec3 asph = vec3(0.040, 0.038, 0.037) * (0.75 + 0.5 * fbm2(vec2(d * 0.3, s * 0.3)));
  alb = mix(alb, asph, street);
  float vis = 1.0 - palmShadow(vec2(s, d), max(vPos.y, 0.0), sunL, tEl);
  float visH = 1.0 - heroShadow(vec2(s, d), vPos.y, sunL, tEl);      // CASSE : ombre de la voiture du joueur sur le trottoir
  float ndl = max(dot(Ng, uSunDir), 0.0);
  vec3 col = alb * (SUN_E * ndl * vis * visH + ambient(Ng) * (0.55 + 0.45 * visH));
  col*=1.-.41*streetShade(vPos);
  col+=strikeLight(vPos,Ng,V)*.29;
  o = enc(applyHaze(col, I, dist), 1.0);
}
`);      // MONDES : sideShader

export const OCEAN_VS = adapteOceanVS(HEAD + `
layout(location=0) in vec2 aPos;
uniform mat4 uViewProj;
uniform vec3 uCam;
out vec3 vPos;
void main(){
  vPos = vec3(uCam.x + aPos.x * 26000.0, -1.9, uCam.z + aPos.y * 26000.0);
  gl_Position = uViewProj * vec4(vPos, 1.0);
}
`);      // MONDES

export const OCEAN_FS = HEAD + COMMON + OCEAN + `
in vec3 vPos;
out vec4 o;
void main(){
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 col = oceanShade(vPos, I, 1.0, 0.0);
  o = enc(applyHaze(col, I, min(dist, 2600.0)), 1.0);
}
`;

export const SKY_VS = HEAD + `
out vec2 vNdc;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vNdc = p * 2.0 - 1.0;
  gl_Position = vec4(vNdc, 1.0, 1.0);
}
`;

export const SKY_FS = HEAD + COMMON + SKY + `
in vec2 vNdc;
uniform vec3 uCamR;
uniform vec3 uCamU;
uniform vec3 uCamF;
uniform vec2 uTanFov;
out vec4 o;
void main(){
  vec3 d = normalize(uCamF + uCamR * vNdc.x * uTanFov.x + uCamU * vNdc.y * uTanFov.y);
  vec3 col = d.y > 0.0 ? skyFull(d) : hazeColor(d);
  o = enc(col, 1.0);
}
`;
