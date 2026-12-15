import { SURFACES } from './sh_surfaces.js';
import { MONDE } from './monde.js';
import { STONE } from './sh_stone.js';
import {SHOP, WINDOWS} from './sh_shop.js';
// Boîtes instanciées (immeubles, murets, haies, parasols), palmiers, passants, ombres portées.
import { HEAD, COMMON } from './sh_common.js';
// >>> MONDES
import { adapteBox, adaptePalm } from './sh_mondes.js';
// <<< MONDES

export const BOX_VS = adapteBox(HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 iPosTh;
layout(location=3) in vec4 iSize;
layout(location=4) in vec4 iCol;
layout(location=5) in vec4 iRoad;
uniform mat4 uViewProj;
out vec3 vPos;
out vec3 vL;
out vec3 vNL;
out vec3 vN;
out vec2 vSD;
flat out vec4 vSize;
flat out vec4 vCol;
flat out vec3 vPar;
void main(){
  float th = iPosTh.w;
  vec3 fw = vec3(sin(th), 0.0, cos(th));
  vec3 rt = vec3(cos(th), 0.0, -sin(th));
  vec3 l = aPos * iSize.xyz;
  if (iSize.w > 8.5) l.xz *= (1.0 - aPos.y);
  // >>> DEMAIN-VOITURES boîtes lointaines des voitures : 31 caisse, 32 cabine en tronc de pyramide (pente avant et arrière iCol.a,
  // recul du pavillon iRoad.w, flancs rentrés), 33 châssis et roues. Leurs faces penchées gardent une vraie normale.
  vec3 nrmV = aNrm;
  if (iSize.w > 30.5 && iSize.w < 33.5) {
    l = aPos * iSize.xyz;
    if (iSize.w > 31.5 && iSize.w < 32.5) {
      float tx = iCol.a, tz = 0.24, shf = iRoad.w;
      l.x = l.x * (1.0 - tx * aPos.y) + shf * aPos.y;
      l.z *= 1.0 - tz * aPos.y;
      if (abs(aNrm.x) > 0.5) nrmV = normalize(vec3(aNrm.x, (0.5 * iSize.x * tx - aNrm.x * shf) / iSize.y, 0.0));
      else if (abs(aNrm.z) > 0.5) nrmV = normalize(vec3(0.0, 0.5 * iSize.z * tz / iSize.y, aNrm.z));
    }
  }
  // <<< DEMAIN-VOITURES
  vec3 wp = iPosTh.xyz + fw * l.x + vec3(0.0, l.y, 0.0) + rt * l.z;
  vPos = wp;
  vL = l;
  vNL = aNrm;
  vN = fw * aNrm.x + vec3(0.0, aNrm.y, 0.0) + rt * aNrm.z;
  vSD = vec2(iRoad.x + l.x, iRoad.y + l.z);
  vSize = iSize;
  if (iSize.w > 31.5 && iSize.w < 32.5) vN = fw * nrmV.x + vec3(0.0, nrmV.y, 0.0) + rt * nrmV.z;      // DEMAIN-VOITURES
  vCol = iCol;
  vPar = vec3(iRoad.z, iRoad.w, th);
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`);      // MONDES

export const BOX_FS = adapteBox(HEAD + COMMON + (MONDE.id==='canyon'?STONE:'') + `
in vec3 vPos;
in vec3 vL;
in vec3 vNL;
in vec3 vN;
in vec2 vSD;
flat in vec4 vSize;
flat in vec4 vCol;
flat in vec3 vPar;
uniform vec4 uFeux[3];      // carrefours proches : abscisse, feu du boulevard, feu de la rue transversale
uniform vec4 uTrous[8];     // CASSE : rez-de-chaussée cassés (abscisse, demi-largeur, haut, bas)
out vec4 o;

float rectM(vec2 p, vec2 lo, vec2 hi, vec2 fw){
  vec2 a = smoothstep(lo - fw, lo + fw, p);
  vec2 b = 1.0 - smoothstep(hi - fw, hi + fw, p);
  return a.x * a.y * b.x * b.y;
}
float lineM(float x, float hw, float fw){ return 1.0 - smoothstep(hw - fw, hw + fw, abs(x)); }

// >>> RÉALISME pièces derrière les fenêtres (« interior mapping ») : le rayon de vue entre dans une pièce en boîte
// (sol, plafond, murs, fond), avec meubles, rideaux ou stores, lampe allumée une fois sur cinq. Coût : seulement sur le verre.
vec3 gRoom = vec3(0.0);
float gRoomOn = 0.0;
float gVar = 1.0;      // écart de reflet d'un carreau à l'autre (1 : d'origine)
vec3 roomCol(vec2 c, vec2 h, vec3 d, float seed){
  // c : position dans la travée (centre 0), h : demi-taille de la pièce, d : rayon (le long de la façade, vertical, vers l'intérieur)
  d.z = max(d.z, 0.06);
  float D = 3.2 + 2.5 * fract(seed * 13.7);
  vec3 o = vec3(c, 0.0);
  float tx = (sign(d.x) * h.x - o.x) / (abs(d.x) > 1e-4 ? d.x : 1e-4);
  float ty = (sign(d.y) * h.y - o.y) / (abs(d.y) > 1e-4 ? d.y : 1e-4);
  float tz = D / d.z;
  float t = min(min(abs(tx), abs(ty)), tz);
  vec3 p = o + d * t;
  vec3 hs = hash32(vec2(seed * 91.0, 3.7));
  vec3 wall = mix(vec3(0.62, 0.57, 0.50), vec3(0.50, 0.58, 0.60), step(0.6, hs.x)) * (0.85 + 0.3 * hs.y);
  vec3 alb;
  float lum = 1.0;
  if (t == tz) {
    alb = wall * 0.92;
    // un meuble bas sombre et un cadre au mur du fond
    float sofa = step(p.y, -h.y + 0.85) * step(abs(p.x - (hs.z - 0.5) * h.x), h.x * 0.55);
    alb = mix(alb, mix(vec3(0.16, 0.10, 0.07), vec3(0.30, 0.32, 0.36), hs.y), sofa);
    float art = step(abs(p.x + (hs.z - 0.5) * h.x * 0.6), 0.45) * step(abs(p.y - 0.25), 0.32);
    alb = mix(alb, vec3(0.55, 0.28, 0.18) * (0.6 + 0.8 * hs.x), art * step(0.35, hs.z));
  } else if (abs(ty) < abs(tx)) {
    if (d.y < 0.0) { alb = mix(vec3(0.24, 0.15, 0.09), vec3(0.42, 0.40, 0.37), step(0.55, hs.z)); lum = 0.75; }
    else { alb = vec3(0.70, 0.68, 0.64); lum = 0.80; }
  } else {
    alb = wall;
  }
  float depth = p.z / D;
  vec3 L = vec3(0.30, 0.30, 0.31) * mix(1.25, 0.40, depth) * lum;      // jour qui entre par la fenêtre, faiblit vers le fond
  float lamp = step(0.80, fract(seed * 7.77));
  L += vec3(1.10, 0.74, 0.40) * lamp * (0.55 + 0.45 * smoothstep(-h.y, h.y, p.y)) * 0.55;
  vec3 c0 = alb * L;
  // rideau ou store au bord de la fenêtre, éclairé par derrière
  float kind = fract(seed * 3.31);
  if (kind < 0.30) {
    float cw = h.x * (0.25 + 0.5 * fract(seed * 5.3));
    float rid = step(h.x - cw, abs(c.x + d.x * (0.18 / d.z)));
    c0 = mix(c0, vec3(0.62, 0.58, 0.50) * (0.42 + 0.22 * sin(c.x * 22.0)) * (0.9 + lamp), rid);
  } else if (kind < 0.55) {
    float bl = step(h.y - (0.3 + 1.6 * fract(seed * 9.1)), c.y);
    c0 = mix(c0, vec3(0.55, 0.52, 0.46) * (0.40 + 0.12 * step(0.5, fract(c.y * 14.0))), bl);
  }
  return c0;
}
// Embrasure : la vitre est en retrait de r mètres. x : on voit la vitre (sinon le tableau de la fenêtre), y : ce point reçoit le soleil.
vec2 embrasure(vec2 q, vec2 lo, vec2 hi, vec3 d, vec3 sF, float r, vec2 fw){
  vec2 g = q + d.xy * (r / max(d.z, 0.05));
  float inG = rectM(g, lo, hi, fw);
  float lit = sF.z > 0.02 ? rectM(g + sF.xy * (r / sF.z), lo, hi, fw * 2.0) : 0.0;
  return vec2(inG, lit);
}
// <<< RÉALISME
vec3 glassCol(vec3 I, vec3 N, float seed, vec3 tint, float base){
  vec3 R = reflect(I, N);
  float ndv = max(dot(N, -I), 0.0);
  float F = base + (1.0 - base) * pow(1.0 - ndv, 4.0);
  vec3 refl = skyBase(normalize(vec3(R.x, abs(R.y) + 0.03, R.z)));
  refl = mix(refl, vec3(0.34, 0.30, 0.27), smoothstep(0.10, -0.02, R.y) * 0.8);
  refl = min(refl, vec3(3.2)) * mix(1.0 - 0.70 * gVar, 1.0, smoothstep(0.35, 0.75, fract(seed * 7.31)));      // RÉALISME gVar
  vec3 inside = mix(vec3(0.030, 0.034, 0.040), vec3(0.36, 0.31, 0.24), step(0.70, seed) * 0.6);
  if (gRoomOn > 0.0) inside = mix(inside, gRoom, gRoomOn);      // RÉALISME
  return mix(inside, refl * tint, F * 0.8);
}
vec3 accentCol(float i){
  i = floor(i + 0.5);
  if (i < 0.5) return vec3(0.79, 0.76, 0.70);
  if (i < 1.5) return vec3(0.72, 0.30, 0.30);
  if (i < 2.5) return vec3(0.25, 0.58, 0.55);
  if (i < 3.5) return vec3(0.80, 0.60, 0.22);
  if (i < 4.5) return vec3(0.33, 0.50, 0.72);
  return vec3(0.75, 0.42, 0.52);
}

${SHOP}
void main(){
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec3 N = normalize(vN);
  int style = int(vSize.w + 0.5);
  float W = vSize.x, H = vSize.y, Dp = vSize.z;
  vec3 base = vCol.rgb;
  // >>> RÉALISME enduits moins saturés (peinture de façade passée au soleil) : 22 % vers le gris, pour les immeubles
  if (vSize.w < 3.5) base = mix(vec3(dot(base, vec3(0.30, 0.55, 0.15))), base, 0.78);
  // <<< RÉALISME
  float seed = vCol.a;
  bool roof = vNL.y > 0.5;
  bool frontal = abs(vNL.z) > 0.5;
  float u = frontal ? vL.x + W * 0.5 : vL.z + Dp * 0.5;
  float faceW = frontal ? W : Dp;
  float y = vL.y;
  vec2 fw = vec2(max(fwidth(u), 1e-4), max(fwidth(y), 1e-4));
  float far = sat(max(fw.x, fw.y) * 1.3);          // 1 quand un pixel couvre près d'un mètre
  // >>> RÉALISME rayon de vue dans le repère de la façade : le long de u, vertical, vers l'intérieur
  vec3 fwA = vec3(sin(vPar.z), 0.0, cos(vPar.z)), rtA = vec3(cos(vPar.z), 0.0, -sin(vPar.z));
  vec3 dFac = frontal ? vec3(dot(I, fwA), I.y, -sign(vNL.z) * dot(I, rtA)) : vec3(dot(I, rtA), I.y, -sign(vNL.x) * dot(I, fwA));
  float roomK = uQ * uSunDisk * (1.0 - smoothstep(0.10, 0.35, max(fw.x, fw.y)));      // près seulement, et pas sur téléphone
  vec3 sFac = frontal ? vec3(dot(uSunDir, fwA), uSunDir.y, sign(vNL.z) * dot(uSunDir, rtA)) : vec3(dot(uSunDir, rtA), uSunDir.y, sign(vNL.x) * dot(uSunDir, fwA));
  float embK = 1.0 - smoothstep(0.06, 0.20, max(fw.x, fw.y));      // l'embrasure se fond au loin
  float tEl0 = sunTanEl() / max(sFac.z / length(uSunDir.xz), 0.2);      // ombre sous un appui : hauteur par mètre de saillie
  // <<< RÉALISME
  vec3 alb = base;
  float glass = 0.0;
  vec3 gcol = vec3(0.0);
  float occ = 1.0;
  float spec = 0.0;
  vec3 gEmisV = vec3(0.0);      // DEMAIN-VOITURES feux allumés des voitures lointaines

  // Enduit, pierre de soubassement, joints des travées. Mesures en mètres.
  if (style<=3 && dist<145.) {
    vec2 uv=roof?vL.xz:vec2(u,y);
    vec4 grit=texture(uGrain,uv*.281+seed)-.5;
    vec4 wash=texture(uGrain,uv*vec2(.102,.017)-seed)-.5;
    float damp=1.-smoothstep(0.,1.36,y);
    float exposure=1.-smoothstep(55.,145.,dist);
    base*=1.+exposure*(.27*grit.r+.18*grit.a+.42*wash.r-.21*damp);
    if(style<2 && !roof){
      float plinth=1.-smoothstep(1.08-fw.y,1.12+fw.y,y);
      float stone=1.-smoothstep(.004,.013+fw.y,abs(mod(y+.18,.36)-.18));
      float vertical=1.-smoothstep(.004,.012+fw.x,abs(mod(u+.58*floor(y/.36),1.16)-.58));
      float column=abs(mod(u+.87,1.74)-.87);
      float joint=lineM(column,.009,fw.x);
      float run=1.-smoothstep(.0,1.16,H-y);
      float weather=.86+.14*smoothstep(.0,.26,min(u,faceW-u));
      base*=mix(vec3(1.),vec3(.78,.758,.73),plinth);
      base*=mix(1.,weather*(1.-.22*max(stone,vertical)*plinth-.106*joint-.26*run*(.47+wash.a)),exposure*embK);
      N=normalize(N+vec3((frontal?fwA:rtA)*grit.g+vec3(0.,grit.b,0.))*.123*embK);
    }
  }
  if (style == 0 && !roof) {
    // petit immeuble pastel : bandeaux, casquettes blanches, fenêtres à cadre
    float fh = 3.3;
    float nfl = max(1.0, floor((H - 0.9) / fh + 0.5));
    float fl = min(floor(y / fh), nfl - 1.0);
    float fy = y - fl * fh;
    float par = step(nfl * fh, y);
    float nb = max(1.0, floor(faceW / 3.5 + 0.5));
    float bw = faceW / nb;
    float bi = floor(u / bw);
    float bu = u - (bi + 0.5) * bw;
    float hw = bw * 0.30;
    float w0 = fl < 0.5 ? 0.30 : 0.95;
    float w1 = fl < 0.5 ? 2.55 : 2.50;
    float win = rectM(vec2(bu, fy), vec2(-hw, w0), vec2(hw, w1), fw) * (1.0 - par);
    float frame = rectM(vec2(bu, fy), vec2(-hw - 0.09, w0 - 0.09), vec2(hw + 0.09, w1 + 0.09), fw) * (1.0 - par);
    float mull = max(lineM(bu, 0.028, fw.x), lineM(fy - (w0 + w1) * 0.5 - 0.30, 0.022, fw.y));
    float eb = rectM(vec2(u, fy), vec2(0.5, 2.64), vec2(faceW - 0.5, 2.84), fw) * (1.0 - par);
    float ebSh = rectM(vec2(u, fy), vec2(0.5, 2.36), vec2(faceW - 0.5, 2.64), fw * 2.0) * (1.0 - par);
    float sl = 0.0;
    for (int i = 0; i < 3; i++) sl += lineM(fy - (0.22 + 0.17 * float(i)), 0.035, fw.y);
    sl *= step(0.5, fl) * rectM(vec2(u, 0.5), vec2(faceW * 0.12, 0.0), vec2(faceW * 0.88, 1.0), vec2(fw.x, 1.0)) * (1.0 - par);
    sl *= 1.0 - far;
    alb = base * (0.90 + 0.20 * fbm2(vec2(u * 0.7, y * 0.7) + seed * 40.0));
    alb *= 1.0 - 0.14 * smoothstep(0.45, 1.0, vnoise(vec2(u * 1.6 + seed * 9.0, y * 0.22)));
    alb = mix(alb, accentCol(vPar.y), sat(sl) * 0.85);
    alb = mix(alb, vec3(0.80, 0.78, 0.74), max(frame - win, eb * 0.0));
    occ *= 1.0 - 0.62 * max(ebSh, eb);
    alb = mix(alb, vec3(0.82, 0.80, 0.76), smoothstep(H - 0.24 - fw.y, H - 0.24 + fw.y, y));
    alb *= mix(0.70, 1.0, smoothstep(0.35, 0.50, y));
    glass = win * (1.0 - mull * 0.92);
    // >>> RÉALISME vitre en retrait de 16 cm : tableau visible en biais, ombre portée du soleil dans l'embrasure, appui saillant
    if (embK > 0.0) {
      vec2 em = embrasure(vec2(bu, fy), vec2(-hw, w0), vec2(hw, w1), dFac, sFac, 0.16, fw);
      float tab = win * (1.0 - em.x) * embK;
      glass *= 1.0 - tab;
      alb = mix(alb, vec3(0.80, 0.78, 0.74), tab);
      occ *= mix(1.0, 0.25 + 0.75 * em.y, tab);
      float appui = rectM(vec2(bu, fy), vec2(-hw - 0.14, w0 - 0.17), vec2(hw + 0.14, w0 - 0.09), fw) * step(0.5, fl) * (1.0 - par);
      float sousAppui = rectM(vec2(bu, fy), vec2(-hw - 0.14, w0 - 0.17 - 0.30 * tEl0), vec2(hw + 0.14, w0 - 0.17), fw) * step(0.5, fl) * (1.0 - par);
      alb = mix(alb, vec3(0.84, 0.82, 0.78), appui * embK);
      occ *= 1.0 - 0.75 * sousAppui * embK;
      gcol *= 1.0;
    }
    // <<< RÉALISME
    float rs = smoothstep(hw - 0.36, hw - 0.20, bu) + smoothstep(w1 - 0.14, w1 - 0.02, fy);
    float gs = hash21(vec2(bi, fl) + seed * 71.0);
    if (roomK > 0.0) { gRoom = roomCol(vec2(bu, fy - fh * 0.5), vec2(bw * 0.5, fh * 0.5), dFac, gs); gRoomOn = roomK; }      // RÉALISME
    gcol = glassCol(I, N, gs, vec3(0.92, 0.97, 1.0), 0.10) * (1.0 - 0.45 * sat(rs));
    float shop = step(fl, 0.5) * step(0.45, hash21(vec2(bi, 7.0) + seed * 13.0));
    gcol = mix(gcol, vec3(1.55, 1.02, 0.50) * (0.55 + 0.45 * vnoise(vec2(bu * 5.0, fy * 3.0) + seed * 9.0)), max(shop * 0.72, step(0.90, gs) * step(0.5, fl) * 0.55));
    alb = mix(alb, vec3(0.80, 0.78, 0.74), win * mull);
  } else if (style == 1 && !roof) {
    // immeuble moyen : bandeaux vitrés, balcons filants en façade
    float fh = 3.2;
    float nfl = max(1.0, floor((H - 1.0) / fh + 0.5));
    float fl = min(floor(y / fh), nfl - 1.0);
    float fy = y - fl * fh;
    float par = step(nfl * fh, y);
    float nb = max(1.0, floor(faceW / 4.2 + 0.5));
    float bw = faceW / nb;
    float bi = floor(u / bw);
    float bu = u - (bi + 0.5) * bw;
    float win = rectM(vec2(bu, fy), vec2(-bw * 0.5 + 0.28, 0.95), vec2(bw * 0.5 - 0.28, 2.55), fw) * (1.0 - par);
    alb = base * (0.90 + 0.18 * fbm2(vec2(u * 0.5, y * 0.5) + seed * 40.0));
    alb *= 1.0 - 0.12 * smoothstep(0.45, 1.0, vnoise(vec2(u * 1.4 + seed * 9.0, y * 0.2)));
    glass = win * (1.0 - lineM(bu, 0.03, fw.x) * 0.9);
    // >>> RÉALISME baie en retrait de 22 cm
    if (embK > 0.0) {
      vec2 em = embrasure(vec2(bu, fy), vec2(-bw * 0.5 + 0.28, 0.95), vec2(bw * 0.5 - 0.28, 2.55), dFac, sFac, 0.22, fw);
      float tab = win * (1.0 - em.x) * embK;
      glass *= 1.0 - tab;
      alb = mix(alb, vec3(0.80, 0.78, 0.74), tab);
      occ *= mix(1.0, 0.25 + 0.75 * em.y, tab);
    }
    // <<< RÉALISME
    if (roomK > 0.0) { gRoom = roomCol(vec2(bu, fy - fh * 0.5), vec2(bw * 0.5, fh * 0.5), dFac, hash21(vec2(bi, fl) + seed * 71.0)); gRoomOn = roomK; }      // RÉALISME
    gcol = glassCol(I, N, hash21(vec2(bi, fl) + seed * 71.0), vec3(0.90, 0.96, 1.0), 0.12);
    if (frontal) {
      float slab = rectM(vec2(u, fy), vec2(0.4, -0.02), vec2(faceW - 0.4, 0.24), fw);
      float rail = rectM(vec2(u, fy), vec2(0.4, 0.24), vec2(faceW - 0.4, 1.20), fw);
      float bal = lineM(fract(u / 0.14) - 0.5, 0.16, fw.x / 0.14) * (1.0 - far);
      float topr = lineM(fy - 1.20, 0.035, fw.y);
      alb = mix(alb, vec3(0.80, 0.78, 0.74), max(slab, max(rail * bal * 0.75, topr * step(0.4, u) * step(u, faceW - 0.4))));
      glass *= 1.0 - max(slab, rail * 0.55);
      occ *= 1.0 - 0.40 * rectM(vec2(u, fy), vec2(0.4, 2.75), vec2(faceW - 0.4, 3.25), fw * 2.0);
    }
    alb = mix(alb, vec3(0.80, 0.78, 0.74), smoothstep(H - 0.3 - fw.y, H - 0.3 + fw.y, y));
    alb *= mix(0.72, 1.0, smoothstep(0.4, 0.6, y));
  } else if (style == 2 && !roof) {
    // tour de verre
    float fh = 3.6;
    float fl = floor(y / fh);
    float fy = y - fl * fh;
    float bw = 1.6;
    float bi = floor(u / bw);
    float bu = fract(u / bw) - 0.5;
    float mullV = lineM(bu, 0.035 / bw + 0.0, fw.x / bw) * (1.0 - far * 0.7);
    float span = 1.0 - smoothstep(0.85 - fw.y, 0.85 + fw.y, fy);
    float crown = smoothstep(H - 2.6 - fw.y, H - 2.6 + fw.y, y);
    float gs = hash21(vec2(bi, fl) + seed * 71.0);
    // >>> RÉALISME mur-rideau : carreaux moins en damier, pièces de 4,8 m derrière
    gVar = 0.40;
    if (roomK > 0.0) { gRoom = roomCol(vec2((fract(u / 4.8) - 0.5) * 4.8, fy - fh * 0.5), vec2(2.4, fh * 0.5), dFac, hash21(vec2(floor(u / 4.8), fl) + seed * 71.0)) * 0.8; gRoomOn = roomK; }
    // <<< RÉALISME
    vec3 g = glassCol(I, N, gs * 0.6, base * 1.25, 0.26);
    g = mix(g, g * 0.55 + base * 0.05, span);
    float frameH=lineM(fy-.86,.058,fw.y);
    float floorMask=lineM(fy-.17,.145,fw.y);
    float blind=step(.66,gs)*smoothstep(2.05+gs,2.12+gs,fy);
    float tint=hash21(vec2(floor(u/4.8),fl)+seed*13.);
    gcol = mix(g*(.79+.29*tint),vec3(.23,.221,.181),blind*.6);
    gcol*=1.-.37*span;
    float frame=max(mullV*.89,max(frameH*.96,floorMask*.82)*(1.-far));
    glass = (1.0 - frame) * (1.0 - crown);
    alb = mix(vec3(0.20, 0.21, 0.22), vec3(0.62, 0.61, 0.59), crown);
  } else if (style == 3 && !roof) {
    // tour à balcons blancs
    float fh = 3.3;
    float fl = floor(y / fh);
    float fy = y - fl * fh;
    float slab = 1.0 - smoothstep(0.34 - fw.y, 0.34 + fw.y, fy);
    float rail = rectM(vec2(0.5, fy), vec2(0.0, 0.34), vec2(1.0, 1.36), vec2(1.0, fw.y));
    float fin = lineM(mod(u + 1.5, 6.6) - 3.3, 0.24, fw.x);
    float gs = hash21(vec2(floor(u / 3.3), fl) + seed * 71.0);
    if (roomK > 0.0) { gRoom = roomCol(vec2((fract(u / 3.3) - 0.5) * 3.3, fy - 0.34 - (fh - 0.34) * 0.5), vec2(1.65, (fh - 0.34) * 0.5), dFac, gs); gRoomOn = roomK; }      // RÉALISME
    vec3 g = glassCol(I, N, gs, vec3(0.86, 0.96, 1.0), 0.14);
    alb = vec3(0.78, 0.765, 0.73) * (0.92 + 0.14 * fbm2(vec2(u * 0.4, y * 0.4)));
    if (frontal) {
      gcol = mix(g * 0.55, g * 1.05 + vec3(0.10, 0.13, 0.13), rail);
      glass = (1.0 - slab) * (1.0 - fin);
      occ *= 1.0 - 0.35 * smoothstep(2.6, 3.3, fy) * (1.0 - slab);
    } else {
      float win = rectM(vec2(fract(u / 4.4) * 4.4, fy), vec2(1.3, 1.0), vec2(3.1, 2.5), fw);
      gcol = g;
      glass = win;
    }
    alb = mix(alb, vec3(0.80, 0.78, 0.74), smoothstep(H - 1.2, H - 1.0, y));
  } else if (style <= 3) {
    alb = vec3(0.30, 0.29, 0.275) * (0.8 + 0.4 * vnoise(vL.xz * 0.5 + seed * 13.0));
  } else if (style == 7) {
    float n1 = vnoise(vec2(u, y) * 7.0 + seed * 31.0);
    float n2 = vnoise(vec2(u, y) * 23.0 + seed * 11.0);
    alb = vec3(0.040, 0.078, 0.024) * (0.45 + 1.1 * n1) * (0.7 + 0.6 * n2);
    alb = mix(alb, vec3(0.62, 0.20, 0.30), step(0.86, n2) * step(0.62, n1) * step(0.5, fract(seed * 5.0)));
    occ *= mix(0.55, 1.0, sat(y / max(H, 0.1)));
  } else if (style == 9) {
    float f = step(0.0, vL.x * vL.z);
    alb = mix(base, vec3(0.80, 0.78, 0.74), f * 0.9);
  } else if (style == 11) {
    if (roof) alb = base;
    else { alb = vec3(0.02); glass = 0.94; gcol = glassCol(I, N, 0.2, vec3(0.90, 0.95, 1.0), 0.14); }
  // >>> DEMAIN-VOITURES voitures lointaines : caisse vernie (reflet du ciel, épaule claire, bas de caisse sombre, baguette chromée),
  // roues dans leurs passages, calandre, phares et feux (allumés la nuit, et qui grossissent avec la distance au lieu de scintiller),
  // cabine vitrée à montants, pavillon peint. Tout en couleur finale : glass = 1.
  } else if (style >= 31 && style <= 33) {
    float X = vL.x, Y = vL.y, Z = vL.z, ax = abs(Z);
    float pxm = max(max(fw.x, fw.y), 0.002);
    bool cote = abs(vNL.z) > 0.5, avant = vNL.x > 0.5, arriere = vNL.x < -0.5;
    vec3 Rv = reflect(I, N);
    vec3 ciel = skyBase(normalize(vec3(Rv.x, abs(Rv.y) + 0.04, Rv.z)));
    ciel = mix(ciel, vec3(0.085, 0.078, 0.070), smoothstep(0.06, -0.06, Rv.y));
    float ndv = max(dot(N, -I), 0.0), Fr = 0.05 + 0.95 * pow(1.0 - ndv, 5.0);
    vec3 lum = SUN_E * max(dot(N, uSunDir), 0.0) + ambient(N);
    float sS = max(dot(Rv, uSunDir), 0.0);
    vec3 brille = SUN_E * (pow(sS, 300.0) * 6.0 + pow(sS, 30.0) * 0.25);
    vec3 chrome = ciel * 0.75 + brille;
    float kz = style == 32 ? 1.0 : vPar.y, ky = H / (style == 31 ? 0.62 : 0.30), yw = Y + (style == 31 ? 0.26 * ky : 0.0);
    vec3 cc;
    if (style == 32) {
      // cabine : vitres sur les quatre faces, montants et pavillon couleur caisse
      vec3 peint = base * lum * 0.8 + ciel * (0.06 + 0.5 * Fr) + brille * 0.6;
      if (roof) cc = peint;
      else {
        float yn = Y / H;
        float vit = smoothstep(0.08, 0.12, yn) * (1.0 - smoothstep(0.86, 0.92, yn));
        if (cote) {
          float u0 = (X - vPar.y * yn) / (0.5 * W * (1.0 - vCol.a * yn) + 1e-3);      // -1 arrière … 1 avant, à cette hauteur
          vit *= (1.0 - smoothstep(0.80, 0.90, abs(u0))) * mix(smoothstep(0.03, 0.06, abs(u0 + 0.12)), 1.0, sat(pxm * 8.0));      // montant milieu, fondu au loin
        } else vit *= 1.0 - smoothstep(0.84, 0.92, ax / (0.5 * Dp * (1.0 - 0.24 * yn)));
        vec3 vg = glassCol(I, N, 0.3, vec3(0.90, 0.95, 1.0), 0.10) * 0.85;
        cc = mix(peint, vg, vit);
      }
    } else if (style == 33) {
      cc = vec3(0.010) * lum;
    } else {
      // caisse : peinture vernie, métallisée selon vCol.a
      float metal = vCol.a;
      float yn = Y / H;
      vec3 env = mix(ciel, ciel * (base / max(max(base.r, max(base.g, base.b)), 0.02)) * 0.9, metal * 0.7);
      vec3 dif = base * lum * (1.0 - 0.35 * metal) * 0.50;      // même tenue que la peinture tracée au rayon (occlusion, angle)
      if (cote) dif *= mix(0.55, 1.08, smoothstep(0.15, 0.85, yn));      // bas de caisse rentré, épaule au soleil
      cc = dif + env * (0.04 + 0.80 * Fr) * (cote ? smoothstep(0.1, 0.9, yn) * 0.8 + 0.2 : 1.0) + brille;
      if (roof) cc *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.10, 0.5 * W - abs(X)));      // capot et malle s'arrondissent vers les bouts
      if (cote) {
        cc = mix(cc, chrome, (1.0 - smoothstep(0.012 - pxm, 0.012 + pxm, abs(yw - 0.585 * ky))) * 0.8);       // baguette
        cc = mix(cc, vec3(0.012) * lum, 1.0 - smoothstep(0.30 * ky - pxm, 0.30 * ky + pxm, yw));                 // bas de caisse
      }
      if (avant || arriere) {
        float zc = 0.5 * Dp;
        // pare-chocs chromé
        cc = mix(cc, chrome, (1.0 - smoothstep(0.040 * ky - pxm, 0.040 * ky + pxm, abs(yw - 0.455 * ky))) * step(ax, zc * 0.98));
        float rl = max(0.075 * ky, 1.3 * pxm), gain = pow(0.075 * ky / rl, 2.0);
        if (avant) {
          // calandre sombre à barrettes, phares ronds
          float gr = (1.0 - smoothstep(0.085 * ky, 0.085 * ky + pxm, abs(yw - 0.632 * ky))) * (1.0 - smoothstep(zc * 0.56, zc * 0.56 + pxm, ax));
          cc = mix(cc, chrome * 0.55, (1.0 - smoothstep(0.105 * ky, 0.105 * ky + pxm, abs(yw - 0.632 * ky))) * (1.0 - smoothstep(zc * 0.90, zc * 0.90 + pxm, ax)));     // entourage chromé
          cc = mix(cc, mix(vec3(0.012) * lum, chrome * 0.5, 0.30 * (0.5 + 0.5 * sin(yw * 160.0)) * (1.0 - sat(pxm * 40.0))), gr);
          float dl = length(vec2(ax - zc * 0.74, yw - 0.632 * ky));
          float ph = 1.0 - smoothstep(rl * 1.1 - pxm, rl * 1.1 + pxm, dl);
          cc = mix(cc, chrome * 0.9 + vec3(0.30, 0.29, 0.26) * lum * 0.35, ph);
          if (vPar.x > 0.5) gEmisV += vec3(1.0, 0.90, 0.72) * 3.2 * gain * ph;
        } else {
          float dl = length(vec2(ax - zc * 0.52, (yw - 0.70 * ky) * 1.0));
          float fe = 1.0 - smoothstep(rl * 1.25 - pxm, rl * 1.25 + pxm, dl);
          cc = mix(cc, vec3(0.20, 0.012, 0.010) * lum + brille * 0.5, fe);
          if (vPar.x > 0.5) gEmisV += vec3(1.0, 0.05, 0.02) * 1.5 * gain * fe;
          cc = mix(cc, vec3(0.50, 0.48, 0.38) * lum, (1.0 - smoothstep(0.16 * ky, 0.16 * ky + pxm, ax)) * (1.0 - smoothstep(0.045 * ky, 0.045 * ky + pxm, abs(yw - 0.345 * ky))));   // plaque
        }
      }
    }
    // roues : pneu, jante claire, passage de roue sombre (sur la caisse et le châssis)
    if (cote && style != 32) {
      float zr = min(abs(X - 1.40 * kz), abs(X + 1.42 * kz));
      float rr = length(vec2(zr, yw - 0.335 * ky)) / ky;
      if (style == 31) cc = mix(cc, vec3(0.008) * lum, 1.0 - smoothstep(0.40 - pxm, 0.40 + pxm, rr));
      cc = mix(cc, vec3(0.016) * lum, 1.0 - smoothstep(0.33 - pxm, 0.33 + pxm, rr));
      cc = mix(cc, vec3(0.12, 0.12, 0.125) * lum + ciel * 0.18, 1.0 - smoothstep(0.18 - pxm, 0.18 + pxm, rr));
    }
    alb = base * 0.5;
    glass = 1.0; gcol = cc;
  // <<< DEMAIN-VOITURES
  } else if (style == 10) {
    float rail=max(step(H-.07,y),step(y,.05));
    if(vPar.x>1.5 && H>2.1) {
      // Grillage losangé. Le détail disparaît progressivement avant que
      // les fils se mettent à scintiller derrière les voitures.
      vec2 grid=abs(fract(vec2(u+y*.73,u-y*.73)*5.6)-.5);
      float detail=1.-smoothstep(.036,.125,fw.x+fw.y);
      float bars=1.-step(.05*detail,min(grid.x,grid.y));
      float post=1.-step(.055,min(u,faceW-u));
      if(!roof && max(max(rail,bars),post)<.5)discard;
      alb=base*(.51+.43*max(bars,rail));
    } else {
      float per=max(.13,fw.x*5.);
      float bar=1.-smoothstep(.10,.15,abs(fract(u/per)-.5));
      if(!roof && max(bar,rail)<.5)discard;
      alb=base;
    }
  } else if (style == 8) {
    float st = abs(fract(vL.x / 0.62) - 0.5) * 2.0;
    alb = mix(base, vec3(0.80, 0.78, 0.74), smoothstep(0.5 - fw.x * 3.2, 0.5 + fw.x * 3.2, st));
  } else {
    alb = base * (0.90 + 0.2 * vnoise(vec2(u, y) * 2.5 + seed * 17.0));
    alb *= mix(0.80, 1.0, smoothstep(0.0, 0.35, y));
  }

  ${WINDOWS}
  // >>> CASSE rez-de-chaussée cassé : vitrine explosée (l'ouverture reste, noire) ou mur éventré (bord déchiqueté, maçonnerie à nu)
  if (style <= 1 && frontal && vNL.z > 0.5 && y < 3.6) {
    for (int i = 0; i < 8; i++) {
      vec4 t = uTrous[i];
      float du = abs(vSD.x - t.x);
      if (t.y <= 0.0 || du > t.y + 0.7) continue;
      float brut = step(t.w, -0.5);
      float nz = (vnoise(vec2(vSD.x, y) * 1.9 + seed * 7.0) - 0.5) * 0.7 + (vnoise(vec2(vSD.x, y) * 6.0) - 0.5) * 0.18;
      float e = max(du - t.y, max(y - t.z, t.w - y)) + nz * brut;
      if (e < 0.0) {
        // l'intérieur : sombre, un peu de lumière au sol près de l'ouverture, des éclats restés dans le cadre
        float dent = (1.0 - brut) * step(0.72, vnoise(vec2(vSD.x * 9.0, y * 2.5) + seed * 3.0)) * smoothstep(-0.30, -0.02, e);
        alb = mix(vec3(0.010, 0.010, 0.011) + vec3(0.05, 0.04, 0.03) * smoothstep(0.9, 0.0, y), vec3(0.20, 0.24, 0.24), dent);
        glass = 0.0; occ = 1.0;
      } else if (e < 0.26 && brut > 0.5) {
        float k = 1.0 - e / 0.26;
        alb = mix(alb, vec3(0.30, 0.20, 0.15) * (0.6 + 0.8 * vnoise(vec2(vSD.x, y) * 11.0)), k);
        glass *= 1.0 - k;
      }
    }
  }
  // <<< CASSE
  vec2 sunL = sunLocal(vPar.z);
  float tEl = sunTanEl();
  float ndl = max(dot(N, uSunDir), 0.0);
  float vis = 1.0;
  if (ndl > 0.0 && vSD.y < 8.0) vis = 1.0 - palmShadow(vSD, vPos.y, sunL, tEl);
  if(style<=3 && vPos.y<11. && vSD.y<0. && dist<66.)vis*=1.-.81*streetShade(vPos+N*.11);
  float aoG = mix(0.78, 1.0, smoothstep(0.0, 2.5, vPos.y));
  vec3 col = alb * (SUN_E * ndl * vis * occ + ambient(N) * aoG * mix(0.7, 1.0, occ));
  col = mix(col, gcol, sat(glass));
  col += gEmisV;      // DEMAIN-VOITURES
  ${SURFACES}
  if(uStrike.w>0. && style!=5)col+=strikeLight(vPos,N,-I)*(.21+.42*glass);
  if (style == 5) {
    col = base * 5.0;
    // >>> CARREFOUR feu tricolore vivant (vPar.x = 1 : feu du boulevard, 2 : feu de la rue transversale)
    if (vPar.x > 0.5) {
      float S = floor(vSD.x / 960.0 + 0.5) * 960.0;
      vec2 etat = vec2(2.0);
      for (int i = 0; i < 3; i++) if (abs(uFeux[i].x - S) < 1.0 && abs(vSD.x - S) < 20.0) etat = uFeux[i].yz;
      float e = vPar.x < 1.5 ? etat.x : etat.y;
      col = (e > 1.5 ? vec3(0.10, 1.0, 0.45) : (e > 0.5 ? vec3(1.0, 0.55, 0.05) : vec3(1.0, 0.07, 0.04))) * 5.0;
    }
    // <<< CARREFOUR
  }
  o = enc(applyHaze(col, I, dist), 1.0);
}
`);      // MONDES

// >>> ARBRES palmiers : tronc annelé, fuselé, un peu courbe ; palmes plus fournies ; noix de coco ; et tout ce qu'il faut pour les abattre
// (cassure déchiquetée, souche, tronc qui tombe et fléchit, couronne qui s'écrase, palmes détachées).
// Un palmier debout ne fournit que iPosH et iPar : les autres attributs d'instance valent alors (0, 0, 0, 1).
export const PALM_VS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec2 aUV;
layout(location=3) in float aKind;
layout(location=4) in vec4 iPosH;
layout(location=5) in vec4 iPar;
layout(location=6) in vec4 iFall;     // sens de la flexion dans le repère du palmier (x, z) ; mode : 0 debout, 1 tronc abattu et sa couronne, 2 souche, 3 palme détachée ; hauteur du sol sous la couronne
layout(location=7) in vec4 iQuat;     // orientation du morceau abattu (x, y, z, w)
layout(location=8) in vec4 iBase;     // position du bout cassé (ou de la palme détachée) ; hauteur de la cassure au-dessus du pied
layout(location=9) in vec4 iEtat;     // flexion du tronc, écrasement de la couronne, frémissement des palmes, traînée des palmes (palme détachée : x = fondu)
layout(location=10) in vec4 iPlus;    // part des palmes déjà détachées, graine, 1 si les noix sont tombées, cambrure du tronc
uniform mat4 uViewProj;
uniform float uTime;
out vec3 vPos;
out vec3 vN;
out vec2 vUV;
out float vKind;                      // kind du sommet + 4 × mode + 16 × graine (sur 64 valeurs)
out vec2 vCut;                        // tronc : hauteur dans la zone d'éclats (m) ; palmes : fondu. Puis hauteur relative le long du tronc.
// (peu de sorties, et aucune marquée « flat » : sur une puce à tuiles, chaque flottant sorti par sommet se paie)
const float ECL = 0.20;               // demi-hauteur de la zone d'éclats autour de la cassure (comme ECLAT dans casse.js)
vec3 rotq(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float rayon(float h){ return mix(0.205, 0.108, pow(h, 0.85)) + 0.11 * exp(-h * 16.0) + 0.05 * smoothstep(0.90, 0.97, h); }
vec2 courbe(float h, vec2 lean, float rot){ return lean * pow(h, 1.7) + vec2(cos(rot * 5.0), sin(rot * 5.0)) * (0.75 * h * (1.0 - h)); }
void main(){
  float H = iPosH.w, rot = iPar.x, sc = iPar.w, mode = iFall.z, hc = iBase.w;
  vec2 lean = iPar.yz;
  float c = cos(rot), s = sin(rot);
  float kc = floor(aKind + 0.01), fi = fract(aKind + 0.001) * 64.0;
  vec3 pl, n, wp;                     // position et normale au repos, par rapport au pied
  vec2 cut = vec2(kc < 0.5 ? 99.0 : 1.0, 0.0);
  vec2 uv = aUV;
  bool vide = false;                  // sommet escamoté
  float tt = 1.0;                     // position le long du morceau qui tombe : 0 à la cassure, 1 au sommet
  if (mode > 2.5) {
    // palme détachée : elle tourne autour de son milieu et ondule en planant
    vec3 p = (aPos - iPosH.xyz) * sc;
    float u = aUV.y - 0.5;
    p.y += sin(uTime * 4.3 + iPlus.y * 40.0 + aUV.y * 2.0) * iEtat.z * u * u * 2.4;
    wp = iBase.xyz + rotq(iQuat, p);
    wp.y = max(wp.y, iFall.w + 0.03 + 0.05 * abs(aUV.x) + 0.10 * fract(aUV.y * 2.3 + iPlus.y * 7.0));
    n = rotq(iQuat, aNrm);
    vide = kc < 0.5 || kc > 2.5;
    cut.x = iEtat.x;
  } else {
    if (kc < 0.5) {
      float cap = aPos.y < -0.5 ? 1.0 : aPos.y > 1.5 ? 2.0 : 0.0;
      float h0 = mode > 0.5 && mode < 1.5 ? (hc - ECL) / H : 0.0, h1 = mode > 1.5 ? (hc + ECL) / H : 1.0;
      float hh = mix(h0, h1, clamp(aPos.y, 0.0, 1.0));
      if (cap > 0.5) {
        // bouchon : le cœur du bois, en retrait dans la zone d'éclats ; il n'existe que du côté de la cassure
        vide = mode < 0.5 || (mode < 1.5) != (cap < 1.5);
        float ctr = step(dot(aPos.xz, aPos.xz), 0.25);
        hh = (mode < 1.5 ? hc + ECL * 0.45 : hc - ECL * 0.45) / H;
        float rr = rayon(hh) * 0.985;
        vec2 bend = courbe(hh, lean, rot);
        pl = vec3(aPos.x * rr + bend.x, hh * H - ctr * ECL * (mode < 1.5 ? 0.9 : 0.45), aPos.z * rr + bend.y);
        n = vec3(aPos.x * 0.6, cap < 1.5 ? -1.0 : 1.0, aPos.z * 0.6);
        uv = aPos.xz;
      } else {
        float rr = rayon(hh);
        vec2 bend = courbe(hh, lean, rot);
        pl = vec3(aPos.x * rr + bend.x, hh * H, aPos.z * rr + bend.y);
        n = vec3(aPos.x, 0.0, aPos.z);
        uv = vec2(aUV.x, hh * H);
        if (mode > 0.5) cut.x = hh * H - (hc - ECL);
      }
      cut.y = hh;
      tt = clamp((hh * H - hc) / max(H - hc, 0.1), 0.0, 1.0);
    } else {
      vec3 p = aPos * sc;
      float u2 = aUV.y * aUV.y;
      if (kc < 2.5) {
        p.y += sin(uTime * 1.4 + rot * 7.0 + aUV.y * 2.5) * 0.11 * u2 * sc;
        if (mode > 0.5) {
          // frémissement : chaque palme vibre à sa façon après le choc
          p.y += sin(uTime * 27.0 + fi * 2.1) * iEtat.z * 0.22 * u2 * sc;
          p.xz += vec2(cos(fi * 1.3), sin(fi * 1.3)) * (sin(uTime * 21.0 + fi * 3.7) * iEtat.z * 0.16 * u2 * sc);
          vide = fract(fi * 0.618 + iPlus.y) < iPlus.x;
        }
      } else vide = iPlus.z > 0.5;
      vec3 pr = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
      if (mode > 0.5 && kc < 2.5) pr.xz -= iFall.xy * (iEtat.w * u2 * 3.2 * sc);      // les palmes traînent derrière la couronne qui tombe
      pl = vec3(lean.x, H, lean.y) + pr;
      n = vec3(aNrm.x * c - aNrm.z * s, aNrm.y, aNrm.x * s + aNrm.z * c);
      if (mode > 1.5) vide = true;
    }
    if (mode > 0.5 && mode < 1.5) {
      // morceau abattu : il tourne d'un bloc autour de son bout cassé, fléchit (bout qui fouette) et se cambre (milieu qui plie)
      vec2 b0 = courbe(hc / H, lean, rot);
      float L = H - hc;
      vec3 rel = pl - vec3(b0.x, hc, b0.y);
      rel.xz += iFall.xy * (L * (iEtat.x * tt * tt + iPlus.w * 4.0 * tt * (1.0 - tt)));
      wp = iBase.xyz + rotq(iQuat, rel);
      n = rotq(iQuat, n);
      if (kc > 0.5 && kc < 2.5) {
        // couronne : au sol, les palmes du dessus s'affaissent et s'étalent, celles du dessous s'écrasent
        vec3 cw = iBase.xyz + rotq(iQuat, vec3(lean.x - b0.x + iFall.x * L * iEtat.x, L, lean.y - b0.y + iFall.y * L * iEtat.x));
        vec3 off = wp - cw;
        float k = iEtat.y, up = max(off.y, 0.0);
        float dy = up * k * (0.20 + 0.50 * aUV.y * sqrt(aUV.y));              // le pied de la palme tient, son bout retombe en arc
        off.xz += normalize(off.xz + vec2(1e-3)) * (dy * 0.55);
        off.y -= dy + 0.22 * k * aUV.y * aUV.y * sc;
        wp = cw + off;
        wp.y = max(wp.y, iFall.w + 0.04 + 0.26 * fract(fi * 0.37 + aUV.y * 2.3) - 0.03 * abs(aUV.x));
      }
    } else wp = iPosH.xyz + pl;
  }
  if (vide) wp = vec3(0.0);
  vPos = wp;
  vN = n;
  vUV = uv;
  vKind = aKind + 4.0 * mode + 16.0 * floor(fract(iPlus.y) * 64.0);
  vCut = cut;
  gl_Position = vide ? vec4(2.0, 2.0, 2.0, 1.0) : uViewProj * vec4(wp, 1.0);
}
`;

export const PALM_FS = adaptePalm(HEAD + COMMON + `
in vec3 vPos;
in vec3 vN;
in vec2 vUV;
in float vKind;
in vec2 vCut;
out vec4 o;
// Ligne de déchirure autour du tronc (0 à 0,40 m) : des dents inégales. La souche garde ce que le tronc abattu perd.
float dent(float a, float g){
  float x = a * 9.0, k = floor(x), f = fract(x);
  float d = hash11(k * 7.3 + g * 91.0) * (1.0 - abs(2.0 * f - 1.0));
  x = a * 23.0; k = floor(x); f = fract(x);
  d = d * 0.62 + 0.20 * hash11(k * 3.1 + g * 57.0) * (1.0 - abs(2.0 * f - 1.0)) + 0.18 * vnoise(vec2(a * 5.0, g * 37.0));
  return d * 0.40;
}
void main(){
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  if (dist < 3.4 && hash21(gl_FragCoord.xy) > (dist - 1.5) / 1.9) discard;      // CASSE : la caméra suit la voiture entre les palmiers, un tronc qui la frôle s'efface
  vec3 N = normalize(vN);
  float g64 = floor(vKind * 0.0625 + 0.0005), km = vKind - 16.0 * g64, graine = g64 / 64.0;
  float mode = floor(km * 0.25 + 0.001), kl = km - 4.0 * mode, kc = floor(kl + 0.01);
  vec3 col;
  if (kc < 0.5) {
    vec3 alb;
    float frais = 0.0, ombre = 1.0;
    if (mode > 0.5 && dot(N, I) > 0.0) { N = -N; frais = 1.0; ombre = 0.62; }      // on voit l'intérieur du tronc cassé
    if (kl > 0.1) {
      // cœur du bois mis à nu : clair, fibreux, piqué de points sombres
      float r = length(vUV);
      float pts = smoothstep(0.50, 0.75, vnoise(vUV * 21.0 + graine * 40.0));
      alb = mix(vec3(0.60, 0.46, 0.27), vec3(0.72, 0.60, 0.40), vnoise(vUV * 5.0 + graine * 9.0)) * (1.0 - 0.45 * pts) * (0.72 + 0.28 * smoothstep(1.0, 0.55, r));
    } else {
      float hm = vUV.y, an = vUV.x;
      if (mode > 0.5) {
        float e = vCut.x - dent(an, graine);
        if (mode > 1.5) e = -e;
        if (e < 0.0) discard;
        frais = max(frais, 1.0 - smoothstep(0.0, 0.035, e));                       // tranche claire au bord de la déchirure
      }
      // écorce : des anneaux serrés (les cicatrices des palmes), des fibres, un pied plus sombre, du vert-de-gris sous la couronne
      float w = vnoise(vec2(an * 16.0, hm * 1.3));
      float ph = hm * (7.5 + 3.5 * vCut.y) + (w - 0.5) * 0.45;
      float fr = fract(ph), id = floor(ph);
      float net = 1.0 - sat(fwidth(ph) * 1.6);                                     // au loin les anneaux se fondent
      float lip = mix(0.84, smoothstep(0.0, 0.22, fr) * (1.0 - smoothstep(0.86, 1.0, fr)), net);
      alb = vec3(0.35, 0.300, 0.245) * (0.88 + 0.22 * hash11(id * 1.7 + graine * 13.0) * net);
      alb *= 0.70 + 0.30 * lip;
      alb *= 0.78 + 0.44 * vnoise(vec2(an * 44.0, hm * 2.4));
      alb = mix(alb, alb * vec3(0.78, 0.88, 0.66), smoothstep(0.82, 1.0, vCut.y) * 0.6);
      alb *= mix(0.72, 1.0, smoothstep(0.0, 0.07, vCut.y)) * mix(1.0, 0.62, smoothstep(0.93, 1.0, vCut.y));
      if (mode < 0.5 || mode > 1.5) N = normalize(N + vec3(0.0, (fr - 0.45) * 0.55 * net, 0.0));      // debout, chaque anneau fait un léger bourrelet
      if (frais > 0.0) alb = mix(alb, vec3(0.66, 0.52, 0.31) * (0.62 + 0.6 * vnoise(vec2(an * 70.0, hm * 6.0))), frais);
    }
    float ndl = max(dot(N, uSunDir), 0.0);
    col = alb * (SUN_E * ndl + ambient(N)) * ombre;
  } else if (kc > 2.5) {
    // noix de coco : vertes ou brunes, à l'ombre de la couronne
    float hn = hash11(vUV.x * 71.0 + 3.0);
    vec3 alb = mix(vec3(0.150, 0.095, 0.045), vec3(0.150, 0.170, 0.050), step(0.45, hn)) * (0.8 + 0.4 * vnoise(vPos.xy * 30.0));
    float ndl = max(dot(N, uSunDir), 0.0);
    vec3 Hh = normalize(uSunDir - I);
    col = alb * (SUN_E * ndl * 0.8 + ambient(N) * 0.7) + SUN_E * pow(max(dot(N, Hh), 0.0), 30.0) * 0.05 * ndl;
  } else {
    float u = vUV.x, v = vUV.y;
    float au = abs(u);
    if (vCut.x < 0.999 && hash21(gl_FragCoord.xy + 17.0) > vCut.x) discard;       // palme détachée qui s'efface
    float fid = floor((kl - kc) * 64.0 + 0.5), hv = hash11(fid * 3.7 + 1.3);
    float fl = v * 40.0 + au * 3.0;
    // contour de la palme, folioles inégales et pointues
    float prof = (sin(PI * pow(v, 0.72)) * 0.96 + 0.04) * (0.80 + 0.20 * hash11(floor(fl) + fid * 31.0));
    float e = sat(au / max(prof, 0.05));
    float tri = abs(fract(fl) - 0.5) * 2.0;
    float t0 = mix(0.12, 0.60, e * e);
    float comb = smoothstep(t0, t0 + 0.22, tri);
    comb = mix(comb, 0.92 - 0.50 * e * e, sat(fwidth(fl) * 1.5));
    float edge = 1.0 - smoothstep(prof - 0.06, prof, au);
    float rachis = 1.0 - smoothstep(0.03, 0.07, au);
    float a = edge * max(comb, rachis);
    if (a < 0.5) discard;
    if (dot(N, -I) < 0.0) N = -N;
    vec3 alb = mix(vec3(0.045, 0.080, 0.020), vec3(0.105, 0.140, 0.035), v) * (0.80 + 0.40 * hv);
    alb = mix(alb, vec3(0.150, 0.135, 0.035), smoothstep(0.72, 1.0, hv) * 0.45 + smoothstep(0.70, 1.0, e) * 0.22);      // palmes plus jaunes, pointes qui sèchent
    alb = mix(alb, vec3(0.115, 0.085, 0.045) * (0.80 + 0.40 * hv), step(1.5, kc));
    alb = mix(alb, vec3(0.135, 0.140, 0.050), rachis * 0.6);
    float ndl = abs(dot(N, uSunDir));
    float back = pow(max(dot(I, uSunDir), 0.0), 3.0);
    col = alb * (SUN_E * (ndl * 0.70 + back * 0.32 + pow(max(dot(I, uSunDir), 0.0), 9.0) * 0.40 * smoothstep(0.55, 1.0, e)) + ambient(N) * 0.55);
    vec3 Hh = normalize(uSunDir - I);
    col += SUN_E * pow(max(dot(N, Hh), 0.0), 26.0) * 0.14 * (0.6 + 0.8 * tri);
    // Les folioles sont plus fines aux pointes. Les nervures filtrent
    // le contre-jour, y compris sur les feuilles détachées lors d'un choc.
    float vein=(1.-smoothstep(.052,.34,fwidth(fl)))*(.5-.5*cos(fl*6.283));
    float transmit=back*(.25+.75*e)*(1.-rachis)*(.63+.37*hv);
    col*=1.+.32*vein-.16*tri;
    col+=vec3(.187,.152,.021)*transmit*SUN_E*(.71+.29*tri);
    col *= mix(0.40, 1.0, smoothstep(0.0, 0.45, v));
  }
  o = enc(applyHaze(col, I, dist), 1.0);
}
`);      // MONDES
// <<< ARBRES

export const PEOPLE_VS = HEAD + `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 iPosH;
layout(location=2) in vec4 iPar;
uniform mat4 uViewProj;
uniform vec3 uCamR;
uniform float uTime;
uniform float uBuildTime;
uniform vec3 uCam;
uniform float uVolume;      // PIETONS : en deçà de cette distance, le passant est dessiné en volume ailleurs
out vec3 vPos;
out vec2 vUV;
flat out vec4 vInfo;
void main(){
  float h = iPosH.w, th = iPar.z;
  vec3 fw = vec3(sin(th), 0.0, cos(th));
  vec3 base = iPosH.xyz + fw * iPar.y * (uTime - uBuildTime);
  vec3 r = normalize(vec3(uCamR.x, 0.0, uCamR.z));
  vec3 wp = base + r * (aQ.x * 0.36 * h) + vec3(0.0, aQ.y * h * 1.06, 0.0);
  vPos = wp;
  vUV = vec2(aQ.x * 0.36, aQ.y * 1.06);
  vInfo = vec4(iPar.x, iPar.y, dot(fw, r) * sign(iPar.y + 1e-5), iPar.w);
  gl_Position = uViewProj * vec4(wp, 1.0);
  if (uVolume > 0.0 && distance(base.xz, uCam.xz) < uVolume && iPar.w > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);      // PIETONS
}
`;

export const PEOPLE_FS = HEAD + COMMON + `
in vec3 vPos;
in vec2 vUV;
flat in vec4 vInfo;
uniform vec3 uCamR;
out vec4 o;
float sdCap(vec2 p, vec2 a, vec2 b, float r){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
void main(){
  vec2 p = vUV;
  float seed = vInfo.x;
  float walking = step(0.05, abs(vInfo.y));
  float ph = uTime * (4.4 + 2.0 * fract(seed * 7.3)) * walking + seed * 40.0;
  float sw = sin(ph) * 0.075 * abs(vInfo.z) * walking;
  float fv = (1.0 - abs(vInfo.z)) * walking;
  float lift = (sin(ph) * 0.5 + 0.5) * walking;
  p.y -= abs(cos(ph)) * 0.010 * walking;
  p.x -= sin(ph) * 0.011 * fv;
  float head = length(p - vec2(sw * 0.1, 0.925)) - 0.058;
  float torso = sdCap(p, vec2(0.0, 0.60), vec2(sw * 0.08, 0.80), 0.084);
  float hip = sdCap(p, vec2(-0.03, 0.53), vec2(0.03, 0.53), 0.070);
  float legA = sdCap(p, vec2(-0.036, 0.50), vec2(-0.040 + sw, 0.035 + 0.050 * lift), 0.043);
  float legB = sdCap(p, vec2(0.036, 0.50), vec2(0.040 - sw, 0.035 + 0.050 * (1.0 - lift)), 0.043);
  float armA = sdCap(p, vec2(-0.107, 0.79), vec2(-0.128 - sw * 0.7, 0.50 + 0.028 * sin(ph) * fv), 0.028);
  float armB = sdCap(p, vec2(0.107, 0.79), vec2(0.128 + sw * 0.7, 0.50 - 0.028 * sin(ph) * fv), 0.028);
  float arms = min(armA, armB);
  float legs = min(legA, legB);
  float body = min(min(head, torso), min(hip, min(legs, arms)));
  float fwp = fwidth(p.y) * 1.1;
  if (body > fwp * 0.5) discard;
  vec3 h3 = hash32(vec2(seed * 91.0, seed * 17.0));
  vec3 skin = mix(vec3(0.40, 0.25, 0.17), vec3(0.17, 0.095, 0.06), h3.x);
  float pk = fract(seed * 13.7) * 7.0;
  vec3 shirt = pk < 1.0 ? vec3(0.62, 0.60, 0.56) : pk < 2.0 ? vec3(0.05, 0.07, 0.13) : pk < 3.0 ? vec3(0.40, 0.17, 0.12) : pk < 4.0 ? vec3(0.30, 0.42, 0.50)
    : pk < 5.0 ? vec3(0.06, 0.06, 0.06) : pk < 6.0 ? vec3(0.48, 0.40, 0.22) : vec3(0.20, 0.33, 0.27);
  vec3 pants = mix(vec3(0.04, 0.05, 0.08), vec3(0.34, 0.31, 0.25), h3.y);
  float dT = min(torso, hip);
  float mn = min(min(head, dT), min(arms, legs));
  vec3 alb;
  if (head <= mn + 1e-4) alb = p.y > 0.938 ? mix(vec3(0.03, 0.025, 0.02), vec3(0.20, 0.14, 0.08), h3.z) : skin;
  else if (dT <= mn + 1e-4) alb = shirt;
  else if (arms <= mn + 1e-4) alb = p.y > 0.67 ? shirt : skin;
  else alb = (p.y > 0.29 || h3.z > 0.5) ? pants : skin;
  if (p.y < 0.05) alb = vec3(0.05, 0.045, 0.04);
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 I = toF / dist;
  vec2 g = vec2(dFdx(body), dFdy(body));
  vec2 nb = g / max(length(g), 1e-6);
  vec3 r = normalize(vec3(uCamR.x, 0.0, uCamR.z));
  vec2 Ls = normalize(vec2(dot(uSunDir, r), uSunDir.y) + 1e-4);
  float rim = (1.0 - smoothstep(0.0, 0.016, -body)) * smoothstep(0.35, 0.9, dot(nb * vec2(1.0, -1.0), Ls));
  float facing = max(dot(-I, uSunDir), 0.0);
  vec3 col = alb * (ambient(vec3(0.0, 0.3, 0.0)) * 0.62 + SUN_E * (0.04 + 0.20 * facing) + SUN_E * rim * 0.75);
  o = enc(applyHaze(col, I, dist), 0.30);
}
`;

export const CARD_VS = HEAD + `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 iBase;
layout(location=2) in vec4 iPar;
uniform mat4 uViewProj;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uBuildTime;
out vec2 vQ;
out float vA;
void main(){
  float th = iPar.w;
  vec3 fw = vec3(sin(th), 0.0, cos(th));
  vec3 base = iBase.xyz + fw * iPar.z * (uTime - uBuildTime);
  vec2 sh = -normalize(uSunDir.xz);
  vec3 dir = vec3(sh.x, 0.0, sh.y);
  vec3 perp = vec3(-sh.y, 0.0, sh.x);
  float u = aQ.x * 0.5 + 0.5;
  vec3 wp = base + dir * (u * iBase.w) + perp * (aQ.y * iPar.x * 0.5);
  wp.y += 0.035;
  vQ = vec2(u, aQ.y);
  vA = iPar.y;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

export const CARD_FS = HEAD + `
in vec2 vQ;
in float vA;
out vec4 o;
void main(){
  float a = (1.0 - smoothstep(0.25, 1.0, abs(vQ.y))) * smoothstep(0.0, 0.03, vQ.x) * (1.0 - smoothstep(0.70, 1.0, vQ.x));
  a *= mix(1.0, 0.55, vQ.x);
  o = vec4(0.0, 0.0, 0.0, a * vA);
}
`;

export const BIRD_VS = HEAD + `
layout(location=0) in vec2 aQ;
uniform mat4 uViewProj;
uniform vec3 uCam;
uniform vec3 uCamR;
uniform vec3 uCamU;
uniform float uTime;
uniform float uHeading;
out vec2 vQ;
out float vFlap;
out vec3 vPos;
float h1(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main(){
  float id = float(gl_InstanceID);
  float a = h1(id * 3.1), b = h1(id * 7.7 + 1.0), c = h1(id * 12.9 + 2.0);
  float t = uTime * (0.10 + 0.08 * a) + id * 2.4;
  // vol en grands cercles lents, du côté de la mer, devant la voiture
  vec2 fw = vec2(sin(uHeading), cos(uHeading)), rt = vec2(cos(uHeading), -sin(uHeading));
  float ahead = 70.0 + 260.0 * b + 45.0 * sin(t), side = 30.0 + 70.0 * a + 35.0 * cos(t * 1.3);
  vec3 center = vec3(uCam.x + fw.x * ahead + rt.x * side, 16.0 + 26.0 * c + 4.0 * sin(t * 2.1), uCam.z + fw.y * ahead + rt.y * side);
  float size = 0.75 + 0.35 * c;
  vec3 wp = center + uCamR * aQ.x * size + uCamU * aQ.y * size * 0.5;
  vQ = aQ;
  vFlap = sin(uTime * (5.0 + 3.0 * a) + id * 1.7);
  vPos = wp;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

export const BIRD_FS = HEAD + COMMON + `
in vec2 vQ;
in float vFlap;
in vec3 vPos;
out vec4 o;
void main(){
  float w = abs(vQ.x);
  float wingY = (0.15 + 0.55 * vFlap) * w * (1.25 - w) - 0.10;
  float th = mix(0.16, 0.05, w);
  float fwy = fwidth(vQ.y);
  if (abs(vQ.y - wingY) > th + fwy * 0.5 || w > 0.98) discard;
  vec3 toF = vPos - uCam;
  float dist = length(toF);
  vec3 col = vec3(0.30, 0.28, 0.26) * (ambient(vec3(0.0, 1.0, 0.0)) + SUN_E * 0.35);
  o = enc(applyHaze(col, toF / dist, dist), 1.0);
}
`;
