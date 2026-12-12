// Post-production : halo lumineux, flou de vitesse, reflets d'objectif, étalonnage calé sur la vidéo, grain.
import { HEAD } from './sh_common.js';
// >>> MONDES
import { adaptePost } from './sh_mondes.js';
// <<< MONDES
// >>> ENV-B étalonnage et atmosphère par monde : chaque monde reçoit la même chaîne que la côte d'origine
// (voile du soleil, halo, lumière parasite, brume en profondeur, traînées d'objectif, halation, virage des ombres et des hautes
// lumières, noirs relevés, vignette, grain), réglée sur son ambiance. Valeurs figées dans le GLSL : rien de plus à envoyer par image.
import { MONDE } from './monde.js';
const V = a => 'vec3(' + a.map(x => x.toFixed(4)).join(', ') + ')';
const F = x => x.toFixed(4);
// wb : balance ; exp : exposition ; sat, curve : saturation, courbe en S ; lift, liftC : noirs (gain, couleur ajoutée) ;
// sh, hi : virage des ombres et des hautes lumières ; hz : couleur de la brume (unités de la scène), hzD : densité /m, hzS : renfort
// vers le soleil ; veil : voile du soleil (large, serré) ; bloom : gain du halo ; strk : traînées horizontales (force, teinte) ;
// hal : halation rouge ; vig, grain, ca : objectif.
const PM_BASE = { wb: [1.15, 1.0, 0.81], exp: 1, sat: 1.17, curve: 0.30, lift: 0.982, liftC: [0.016, 0.016, 0.018], sh: [1, 1, 1], hi: [1.035, 1.0, 0.925],
  hz: [0, 0, 0], hzD: 0, hzS: 0, hzSky: 0, hor: 0, veil: [0.035, 0.11], bloom: 1, strk: 0, strkC: [1, 1, 1], hal: 0, vig: 0.15, grain: 0.030, ca: 0.0022 };
const PM_MONDES = {
  // la côte d'origine (version en ligne) : voile du soleil plus fort, balance chaude, noirs relevés, halo plus large
  cote: { wb: [1.20, 1.0, 0.76], lift: 0.957, liftC: [0.040, 0.040, 0.042], veil: [0.085, 0.26], bloom: 1.2,
    hz: [0.55, 0.40, 0.24], hzD: 0.0016, hzS: 2.2, hzSky: 0.0, strk: 0.10, strkC: [1.0, 0.75, 0.45], hal: 0.10, vig: 0.17 },
  // nuit au néon : noirs violets, ombres froides, néons qui bavent et s'étirent, brume colorée par la ville
  neon: { wb: [1.0, 0.97, 1.10], exp: 1.08, sat: 1.22, curve: 0.34, lift: 0.965, liftC: [0.020, 0.010, 0.036], sh: [0.86, 0.96, 1.20], hi: [1.06, 0.98, 0.92],
    hz: [0.034, 0.014, 0.060], hzD: 0.0030, hzS: 0, hzSky: 0.08, veil: [0, 0], bloom: 1.9, strk: 0.55, strkC: [0.55, 0.75, 1.0], hal: 0.35, vig: 0.26, grain: 0.038, ca: 0.0030 },
  // crépuscule industriel : ombres sarcelle, hautes lumières orangées, brume rose de port
  port: { wb: [1.16, 1.0, 0.84], exp: 1.02, sat: 1.15, curve: 0.34, lift: 0.960, liftC: [0.030, 0.026, 0.040], sh: [0.84, 0.98, 1.16], hi: [1.08, 0.99, 0.86],
    hz: [0.52, 0.28, 0.26], hzD: 0.0036, hzS: 2.5, hor: 0.5, hzSky: 0.0, veil: [0.085, 0.26], bloom: 1.45, strk: 0.25, strkC: [1.0, 0.70, 0.40], hal: 0.18, vig: 0.20, grain: 0.034 },
  // coucher sur la mesa : poussière ocre en suspension, soleil qui embrase, ombres brunes
  canyon: { wb: [1.20, 1.0, 0.76], exp: 1.03, sat: 1.12, curve: 0.36, lift: 0.958, liftC: [0.040, 0.030, 0.026], sh: [0.94, 0.96, 1.06], hi: [1.06, 0.99, 0.88],
    hz: [0.62, 0.36, 0.18], hzD: 0.0018, hzS: 1.5, hzSky: 0.0, veil: [0.060, 0.20], bloom: 1.3, strk: 0.12, strkC: [1.0, 0.70, 0.40], hal: 0.12, vig: 0.19 },
  // matin clair sur le polder : perspective aérienne bleutée, soleil laiteux, couleurs franches mais douces
  // >>> DEMAIN-VISUEL polder net et riche : la brume additive (0.0070 /m, grise) noyait tout dans un voile laiteux à contre-jour ;
  // brume dorée trois fois plus légère, voile du soleil réduit, noirs plus profonds, couleurs plus franches. Avant :
  // wb [1.13, 1.0, 0.85], sat 1.16, curve 0.40, lift 0.962 + [0.030, 0.034, 0.042], hz [0.62, 0.58, 0.50], hzD 0.0070, hor 0.7, veil [0.085, 0.26], bloom 1.35
  polder: { wb: [1.16, 1.0, 0.82], exp: 1.0, sat: 1.24, curve: 0.42, lift: 0.958, liftC: [0.014, 0.016, 0.024], sh: [0.90, 0.97, 1.12], hi: [1.06, 1.0, 0.88],
    hz: [0.50, 0.33, 0.16], hzD: 0.0021, hzS: 2.2, hor: 0.28, hzSky: 0.0, veil: [0.050, 0.17], bloom: 1.25, strk: 0.06, strkC: [1.0, 0.85, 0.6], hal: 0.10, vig: 0.20 },
  // <<< DEMAIN-VISUEL
};
const PM = Object.assign({}, PM_BASE, PM_MONDES[MONDE.id] || (MONDE.nuit
  ? { veil: [0, 0], bloom: 1.6, strk: 0.40, strkC: [0.8, 0.8, 1.0], hal: 0.25, vig: 0.24, lift: 0.965, liftC: [0.016, 0.014, 0.030], sh: [0.9, 0.97, 1.12] }
  : { wb: [1.18, 1.0, 0.80], veil: [0.085, 0.26], bloom: 1.2, lift: 0.962, liftC: [0.032, 0.030, 0.032], hz: [0.45, 0.40, 0.34], hzD: 0.0018, hzS: 2.0, strk: 0.08, strkC: [1, 0.8, 0.55], hal: 0.08, vig: 0.18 }));
// <<< ENV-B

export const FS_VS = HEAD + `
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const CODEC = `
uniform float uLdr;
vec3 dec(vec3 c){ return uLdr > 0.5 ? c * c * 16.0 : c; }
vec3 encB(vec3 c){ return uLdr > 0.5 ? sqrt(min(c * 0.0625, 1.0)) : c; }
`;

// Réduction. Au premier passage, ne garde que les fortes lumières.
export const DOWN_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uFirst;
out vec4 o;
void main(){
  vec3 a = dec(texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb);
  vec3 b = dec(texture(uTex, vUv + uTexel * vec2(1.0, -1.0)).rgb);
  vec3 c = dec(texture(uTex, vUv + uTexel * vec2(-1.0, 1.0)).rgb);
  vec3 d = dec(texture(uTex, vUv + uTexel * vec2(1.0, 1.0)).rgb);
  vec3 s;
  if (uFirst > 0.5) {
    // moyenne pondérée : évite les points blancs qui clignotent
    float wa = 1.0 / (1.0 + max(a.r, max(a.g, a.b))), wb = 1.0 / (1.0 + max(b.r, max(b.g, b.b)));
    float wc = 1.0 / (1.0 + max(c.r, max(c.g, c.b))), wd = 1.0 / (1.0 + max(d.r, max(d.g, d.b)));
    s = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);
    float l = max(s.r, max(s.g, s.b));
    s *= smoothstep(1.3, 4.0, l);
    s = min(s, vec3(48.0));
  } else {
    s = (a + b + c + d) * 0.25;
  }
  o = vec4(encB(s), 1.0);
}
`;

// Agrandissement en tente, ajouté au niveau courant.
export const UP_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uTex;     // niveau plus petit, déjà cumulé
uniform sampler2D uTex2;    // niveau courant
uniform vec2 uTexel;
uniform float uSpread;
out vec4 o;
void main(){
  vec2 t = uTexel;
  vec3 s = dec(texture(uTex, vUv).rgb) * 4.0;
  s += dec(texture(uTex, vUv + vec2(t.x, 0.0)).rgb) * 2.0 + dec(texture(uTex, vUv - vec2(t.x, 0.0)).rgb) * 2.0;
  s += dec(texture(uTex, vUv + vec2(0.0, t.y)).rgb) * 2.0 + dec(texture(uTex, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  s += dec(texture(uTex, vUv + t).rgb) + dec(texture(uTex, vUv - t).rgb);
  s += dec(texture(uTex, vUv + vec2(t.x, -t.y)).rgb) + dec(texture(uTex, vUv + vec2(-t.x, t.y)).rgb);
  s /= 16.0;
  vec3 cur = dec(texture(uTex2, vUv).rgb);
  o = vec4(encB(cur + s * uSpread), 1.0);
}
`;

export const COMPOSITE_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uVP;          // point de fuite, en uv
uniform float uBlur;
uniform vec3 uSunUv;       // position du soleil en uv, visibilité
uniform float uAspect;
uniform float uExposure;
uniform float uBloomK;
uniform float uRays;
uniform float uTime;
// >>> PROFONDEUR de champ des plans de crash
uniform highp sampler2D uDepth;
uniform vec3 uDof;         // distance de mise au point (m), ouverture (0 : tout est net), rayon maximal du flou (en hauteur d'image)
float zLin(vec2 uv){ float d = texture(uDepth, uv).r * 2.0 - 1.0; return 20800.0 / (26000.4 - d * 25999.6); }
float cocDe(float z){ return min(uDof.z, uDof.y * abs(z - uDof.x) / (z * uDof.x)); }
// <<< PROFONDEUR
// >>> RÉALISME occlusion ambiante calculée à mi-résolution (AO_FS), lissée ici en respectant les bords (profondeur)
uniform float uAo;
uniform sampler2D uAoTex;
float aoLisse(vec2 uv){
  vec2 t = 1.0 / vec2(textureSize(uAoTex, 0));
  float z0 = zLin(uv), s = 0.0, w = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 q = uv + vec2(float(i), float(j)) * t * 1.25;
    float wz = exp(-abs(zLin(q) - z0) / (0.04 * z0 + 0.05)) * (i == 0 && j == 0 ? 2.0 : 1.0);
    s += texture(uAoTex, q).r * wz; w += wz;
  }
  return s / max(w, 1e-4);
}
// <<< RÉALISME
out vec4 o;

vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main(){
  vec2 uv = vUv;
  vec4 c0 = texture(uScene, uv);
  vec3 col = dec(c0.rgb);
  vec2 dir = uv - uVP;
  float amt = uBlur * c0.a * smoothstep(0.06, 0.60, length(dir * vec2(uAspect, 1.0)));
  if (amt > 0.0006) {
    vec3 acc = col;
    float ws = 1.0;
    for (int i = 1; i <= 6; i++) {
      float f = float(i) / 6.0;
      vec4 s = texture(uScene, uv - dir * amt * f);
      float w = s.a * (1.0 - 0.10 * float(i));
      acc += dec(s.rgb) * w;
      ws += w;
    }
    col = acc / ws;
  }
  // >>> PROFONDEUR de champ : comme une longue focale ouverte, le sujet est net, le fond et le premier plan fondent
  if (uDof.y > 0.0) {
    float z = zLin(uv), c = cocDe(z);
    if (c > 0.0011) {
      vec3 acc = col;
      float ws = 1.0, a0 = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      for (int i = 1; i <= 12; i++) {
        float r = sqrt(float(i) / 12.0) * c, an = float(i) * 2.39996 + a0;
        vec2 q = uv + vec2(cos(an) / uAspect, sin(an)) * r;
        float zs = zLin(q);
        float w = zs >= z - 0.15 ? 1.0 : clamp(cocDe(zs) / max(r, 1e-4), 0.0, 1.0);      // ce qui est devant et net ne bave pas sur le fond
        acc += dec(texture(uScene, q).rgb) * w; ws += w;
      }
      col = acc / ws;
    }
  }
  // <<< PROFONDEUR
  // >>> RÉALISME
  if (uAo > 0.0) { float a = aoLisse(uv); col *= mix(1.0, a, 0.85); if (uAo > 4.0) col = vec3(a * a) * 1.2; }      // ao=5 : affiche le terme seul
  // <<< RÉALISME
  // >>> ENV-B brume en profondeur éclairée par le soleil, halo renforcé, halation, traînées d'objectif
  vec3 blm = dec(texture(uBloom, uv).rgb);
  { float zS = zLin(uv);
    float fogT = (1.0 - exp(-zS * ${F(PM.hzD)})) * (zS > 20000.0 ? ${F(PM.hzSky)} : 1.0);
    vec2 sdh = (uv - uSunUv.xy) * vec2(uAspect, 1.0);
    float sunW = uSunUv.z * exp(-length(sdh) * 2.2);
    col += ${V(PM.hz)} * fogT * (1.0 + ${F(PM.hzS)} * sunW);
    // lueur d'horizon au bout de la route (là où la côte a son soleil)
    col += ${V(PM.hz)} * ${F(PM.hor)} * exp(-abs(uv.y - uVP.y) * 7.0) * exp(-abs(uv.x - uVP.x) * uAspect * 1.4); }
  col += blm * uBloomK * ${F(PM.bloom)};
  col += blm * vec3(1.0, 0.30, 0.10) * uBloomK * ${F(PM.hal * 3.0)};
  if (${F(PM.strk)} > 0.0) {
    vec3 st = vec3(0.0);
    for (int i = 1; i <= 6; i++) { float f = float(i) * float(i) * 0.0085; float w = exp(-float(i) * 0.45);
      st += (min(dec(texture(uBloom, uv + vec2(f, 0.0)).rgb), vec3(6.0)) + min(dec(texture(uBloom, uv - vec2(f, 0.0)).rgb), vec3(6.0))) * w; }
    col += st * ${V(PM.strkC)} * uBloomK * ${F(PM.strk)};
  }
  // <<< ENV-B

  // rayons du soleil entre les palmiers
  vec2 toSun = uSunUv.xy - uv;
  vec3 rays = vec3(0.0);
  float wr = 0.0;
  for (int i = 1; i <= 10; i++) {
    float f = float(i) / 10.0;
    float w = 1.0 - f * 0.65;
    rays += min(dec(texture(uBloom, uv + toSun * f * 0.92).rgb), vec3(2.5)) * w;
    wr += w;
  }
  col += rays / wr * uRays * uSunUv.z * smoothstep(1.1, 0.10, length(toSun * vec2(uAspect, 1.0)));

  // voile et reflets d'objectif du soleil
  vec2 sd = (uv - uSunUv.xy) * vec2(uAspect, 1.0);
  float sr = length(sd);
  col += vec3(1.0, 0.86, 0.66) * uSunUv.z * (${F(PM.veil[0])} * exp(-sr * 2.0) + ${F(PM.veil[1])} * exp(-sr * 6.5));      // ENV-B voile par monde (RÉALISME : 0.035 et 0.11 ; côte en ligne : 0.085 et 0.26)
  vec2 gd = vec2(0.5) - uSunUv.xy;
  vec2 g1 = (uv - (uSunUv.xy + gd * 1.52)) * vec2(uAspect, 1.0);
  vec2 g2 = (uv - (uSunUv.xy + gd * 1.86)) * vec2(uAspect, 1.0);
  vec2 g3 = (uv - (uSunUv.xy + gd * 2.25)) * vec2(uAspect, 1.0);
  col += vec3(0.35, 0.55, 0.25) * uSunUv.z * 0.060 * (1.0 - smoothstep(0.010, 0.016, length(g1)));
  col += vec3(0.55, 0.40, 0.20) * uSunUv.z * 0.035 * (1.0 - smoothstep(0.022, 0.034, length(g2)));
  col += vec3(0.25, 0.35, 0.55) * uSunUv.z * 0.022 * (1.0 - smoothstep(0.045, 0.070, length(g3)));

  // étalonnage : exposition, balance chaude, courbe de film, noirs relevés
  col *= uExposure * ${F(PM.exp)};      // ENV-B exposition par monde
  // >>> ENV-B balance, saturation, courbe, virage et noirs par monde (RÉALISME : 1.15, 1.0, 0.81 ; 1.17 ; 0.30 ; 0.982 et +0.016)
  col *= ${V(PM.wb)};
  col = aces(col);
  col = pow(col, vec3(1.0 / 2.2));
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, ${F(PM.sat)});
  col = mix(col, col * col * (3.0 - 2.0 * col), ${F(PM.curve)});
  col *= mix(${V(PM.sh)}, vec3(1.0), smoothstep(0.0, 0.45, l));
  col *= mix(vec3(1.0), ${V(PM.hi)}, smoothstep(0.45, 1.0, l));
  col = col * ${F(PM.lift)} + ${V(PM.liftC)};
  // <<< ENV-B
  o = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}
`;

export const FINAL_FS = adaptePost(HEAD + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uTime;
uniform float uAspect;
out vec4 o;
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 uv = vUv;
  vec2 px = uTexel;
  float lM = texture(uTex, uv).a;
  float lNW = texture(uTex, uv + vec2(-1.0, -1.0) * px).a;
  float lNE = texture(uTex, uv + vec2(1.0, -1.0) * px).a;
  float lSW = texture(uTex, uv + vec2(-1.0, 1.0) * px).a;
  float lSE = texture(uTex, uv + vec2(1.0, 1.0) * px).a;
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rcp, -8.0, 8.0) * px;
  vec3 rgbA = 0.5 * (texture(uTex, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uTex, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture(uTex, uv - dir * 0.5).rgb + texture(uTex, uv + dir * 0.5).rgb);
  float lB = dot(rgbB, vec3(0.299, 0.587, 0.114));
  vec3 col = (lB < lMin || lB > lMax) ? rgbA : rgbB;

  float lC = dot(col, vec3(0.299, 0.587, 0.114));
  col *= clamp(1.0 + (lC - (lNW + lNE + lSW + lSE) * 0.25) * 1.15 / max(lC, 0.06), 0.72, 1.40);

  // légère aberration chromatique vers les bords
  vec2 c = uv - 0.5;
  float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0));
  float ca = ${F(PM.ca)} * r2;      // ENV-B
  col.r = mix(col.r, texture(uTex, uv + c * ca).r, 0.85);
  col.b = mix(col.b, texture(uTex, uv - c * ca).b, 0.85);

  col *= 1.0 - ${F(PM.vig)} * smoothstep(0.30, 1.25, r2);      // ENV-B vignette par monde
  float g = hash21(gl_FragCoord.xy + fract(uTime * 7.13) * vec2(113.0, 57.0)) - 0.5;
  col += g * ${F(PM.grain)} * (1.0 - 0.5 * lM);      // ENV-B grain par monde
  o = vec4(col, 1.0);
}
`);      // MONDES : pluie, neige, éclairs

// >>> RÉALISME occlusion ambiante à l'écran (façon « Alchemy AO ») : position et normale reconstruites depuis la profondeur,
// 10 échantillons sur un disque de 1,1 m, à mi-résolution, seulement en qualité haute.
export const AO_FS = HEAD + `
in vec2 vUv;
uniform highp sampler2D uDepth;
uniform vec2 uTanXY;
uniform float uAo;
out vec4 o;
float zLin(vec2 uv){ float d = texture(uDepth, uv).r * 2.0 - 1.0; return 20800.0 / (26000.4 - d * 25999.6); }
vec3 vPosAt(vec2 q){ float z = zLin(q); return vec3((q * 2.0 - 1.0) * uTanXY * z, z); }
float ssao(vec2 uv){
  vec3 P = vPosAt(uv);
  if (P.z > 600.0) return 1.0;
  vec2 px = vec2(1.0) / vec2(textureSize(uDepth, 0));
  vec3 px1 = vPosAt(uv + vec2(px.x, 0.0)) - P, px2 = P - vPosAt(uv - vec2(px.x, 0.0));
  vec3 py1 = vPosAt(uv + vec2(0.0, px.y)) - P, py2 = P - vPosAt(uv - vec2(0.0, px.y));
  vec3 dx = abs(px1.z) < abs(px2.z) ? px1 : px2, dy = abs(py1.z) < abs(py2.z) ? py1 : py2;
  vec3 N = normalize(cross(dx, dy));
  if (dot(N, P) > 0.0) N = -N;
  const float R = 1.1;
  float rUv = R / (2.0 * uTanXY.y * P.z);
  rUv = clamp(rUv, 3.0 * px.y, 0.09);
  float a0 = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float occ = 0.0;
  for (int i = 0; i < 10; i++) {
    float f = (float(i) + 0.5) / 10.0;
    float an = a0 + float(i) * 2.39996;
    vec2 q = uv + vec2(cos(an) * uTanXY.y / uTanXY.x, sin(an)) * rUv * sqrt(f);
    vec3 v = vPosAt(q) - P;
    float vv = dot(v, v);
    occ += max(dot(v, N) - 0.02 * P.z * 0.05 - 0.03, 0.0) / (vv + 0.02) * (1.0 - smoothstep(R * R * 0.6, R * R * 1.6, vv));
  }
  return pow(clamp(1.0 - min(uAo, 1.0) * 1.6 * occ / 10.0, 0.0, 1.0), 1.5);
}
void main(){ vec2 fs = vec2(textureSize(uDepth, 0)); o = vec4(ssao((floor(gl_FragCoord.xy) * 2.0 + 0.5) / fs), 0.0, 0.0, 1.0); }      // centre d'un texel de profondeur (lecture au plus proche)
`;
// <<< RÉALISME
