// >>> ENGINS camions, bus, utilitaires et engins de chantier tracés au rayon dans leur boîte englobante, comme les voitures.
// Même éclairage que sh_car.js (soleil, ciel, reflets, ombres des palmiers, brume), formes propres à chaque type (uType, voir engins.js NUM).
// Repère : x à droite, y en haut, z vers l'avant ; origine au sol sous le centre de l'unité. Le sommet est CAR_VS (sh_car.js).
import { HEAD, COMMON } from './sh_common.js';
import { CAGE_GLSL } from './cage.js';      // CAGE
// Lettrage des livrées. 5 × 7 évite la confusion du A et du 9, ou du M
// et du H sur une remorque vue en oblique. Une ligne par entier de 5 bits.
const GLYPHES = {
  ' ': [0,0,0,0,0,0,0], '-': [0,0,0,31,0,0,0],
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31], M:[17,27,21,21,17,17,17],
  N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], 0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14],
  2:[14,17,1,2,4,8,31], 3:[30,1,1,14,1,1,30], 4:[2,6,10,18,31,2,2],
  5:[31,16,16,30,1,1,30], 6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8],
  8:[14,17,17,14,17,17,14], 9:[14,17,17,15,1,1,14]
};
const CLES = Object.keys(GLYPHES);
const bits = rows => rows.reduce((v,row,i) => v | (row << (5*i)),0);
// indices des mots (voir sh_engin : texte(q, mot, h))
export const MOTS = ['LOW SUN', 'TIDELINE', 'MESA CARGO', 'HARBOR', 'AMBER', 'COAST', 'FUEL', 'RESCUE 17', '12 HARBOR', '7 PIER', 'FIRE', 'LOW SUN FUEL', 'DUNE', '4 MESA', '17'];
const NMAX = 12;
const GL_SRC = `const ivec2 GLY[${CLES.length}] = ivec2[${CLES.length}](${CLES.map(k => 'ivec2('+bits(GLYPHES[k].slice(0,4))+','+bits(GLYPHES[k].slice(4))+')').join(', ')});
const int MOT[${MOTS.length * NMAX}] = int[${MOTS.length * NMAX}](${MOTS.map(w => [...w.padEnd(NMAX, ' ')].map(ch => Math.max(0, CLES.indexOf(ch))).join(', ')).join(', ')});
const int MOTL[${MOTS.length}] = int[${MOTS.length}](${MOTS.map(w => w.length).join(', ')});
`;
// <<< DÉTAILS

export const ENGIN_FS = HEAD + COMMON + `
uniform mat4 uViewProj;
uniform vec3 uCarPos;
uniform mat3 uCarRot;
uniform vec3 uBoxC;
uniform vec3 uBoxH;
uniform vec4 uCarRoad;    // s, d, cap de la route, angle des roues
uniform vec4 uCarState;   // frein, gyrophares (0/1), vitesse, rotation de la toupie
uniform vec3 uPaint;      // couleur principale
uniform vec3 uPaint2;     // couleur secondaire (bandes, cabine, marquages)
uniform float uType;
uniform float uTir;       // tirage propre au véhicule
uniform float uPhares;    // 1 : phares et feux allumés (nuit, pluie)
uniform highp samplerCube uEnv;
uniform float uEnvOn;
uniform float uDmgOn;
uniform vec4 uDmgA, uDmgB, uDmgC, uDmgD;   // enfoncements : position locale, profondeur
uniform vec4 uDmgR;                        // leur étalement (1 / m²)
uniform float uSuie;      // 0 propre … 1 calciné
uniform float uVitre;     // 0 intactes, 1 étoilées, 2 tombées
in vec3 vWorld;
out vec4 o;

float smin2(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float gMat = 0.0, gD = 1e9, gPx = 0.002;
void U(float d, float m){ if (d < gD) { gD = d; gMat = m; } }
float sdB(vec3 p, vec3 c, vec3 b, float r){ vec3 q = abs(p - c) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
// cylindre d'axe x (roue), centre c, rayon r, demi-largeur w
float sdCylX(vec3 p, vec3 c, float r, float w){ vec3 q = p - c; vec2 d = abs(vec2(length(q.yz), q.x)) - vec2(r, w); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
// cylindre d'axe z, entre z0 et z1
float sdCylZ(vec3 p, vec2 cxy, float r, float z0, float z1){ vec2 d = vec2(length(p.xy - cxy) - r, abs(p.z - 0.5 * (z0 + z1)) - 0.5 * (z1 - z0)); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float bord(float d){ return sat(d / gPx + 0.5); }
float trait(float d, float w){ return sat((w - abs(d)) / gPx + 0.5) * min(1.0, 2.0 * w / gPx); }
float raies(float x, float plein, float pas){ float f = gPx / pas; return mix(sat((plein * 0.5 - abs(fract(x) - 0.5)) / f + 0.5), plein, sat(f * 2.2 - 0.5)); }
// >>> DÉTAILS
${GL_SRC}
// q : position dans le cadre du mot (x dans le sens de lecture depuis le début, y depuis le bas), h : hauteur des lettres. Couverture 0..1.
float texte(vec2 q, int w, float h){
  float u = h / 7.0; vec2 g = q / u;
  if (g.y < 0.0 || g.y >= 7.0 || g.x < 0.0) return 0.0;
  int ci = int(floor(g.x / 6.0));
  if (ci >= MOTL[w]) return 0.0;
  float lx = g.x - float(ci) * 6.0;
  if (lx >= 5.0) return 0.0;
  int row = 6 - int(g.y), col = 4 - int(lx);
  ivec2 glyph = GLY[MOT[w * 12 + ci]];
  int rows = row < 4 ? glyph.x : glyph.y;
  float b = float((rows >> ((row % 4)*5 + col)) & 1);
  return mix(b, 0.34, smoothstep(0.58, 1.50, gPx / u));
}
float largeur(int w, float h){ return (float(MOTL[w]) * 6.0 - 1.0) * h / 7.0; }
// mot centré en (c.x, c.y) (c.y : milieu des lettres) dans un repère de lecture (u, y)
float texteC(float u, float y, vec2 c, int w, float h){ return texte(vec2(u - c.x + 0.5 * largeur(w, h), y - c.y + 0.5 * h), w, h); }
// cabines avancées : zc, hz, plancher, toit (voir les appels de cabine() dans map)
vec4 cabP(float t){
  if (t > 3.5 && t < 4.5) return vec4(2.05, 1.12, 1.00, 3.70);
  if (t > 5.5 && t < 6.5) return vec4(4.12, 1.0, 0.95, 3.25);
  if (t > 6.5 && t < 7.5) return vec4(4.92, 1.0, 0.95, 3.15);
  if (t > 7.5 && t < 8.5) return vec4(3.62, 1.12, 0.92, 3.00);
  if (t > 9.5) return vec4(3.72, 0.78, 0.95, 3.05);
  return vec4(0.0);
}
float rect(vec2 q, vec2 c, vec2 h){ vec2 d = abs(q - c) - h; return max(d.x, d.y); }
// <<< DÉTAILS

// Matières : 0 peinture, 1 peinture 2, 2 vitre, 3 chrome, 4 pneu, 5 jante, 6 noir (châssis, plastique), 7 phare, 8 feu arrière,
// 9 citerne polie, 10 gyrophare, 11 aluminium mat, 12 toupie, 13 plaque orange de danger, 14 acier usé (godet)

// une roue (pneu + jante), côté donné par le signe de x ; double : roues jumelées
void roue(vec3 p, float x, float z, float r, float w, float jum){
  vec3 c = vec3(x, r, z);
  float d = sdCylX(p, c, r, w);
  if (jum > 0.5) d = min(d, sdCylX(p, c - vec3(sign(x) * (w * 2.0 + 0.02), 0.0, 0.0), r, w));
  if (d < gD) {
    float rr = length((p - c).yz);
    gD = d; gMat = (rr < r * 0.6 && abs(p.x) > abs(x) - 0.02) ? 5.0 : 4.0;
  }
}
// passage de roue : on creuse la caisse
float creux(float d, vec3 p, float z, float r){ return max(d, -(length(vec2(p.y - r * 0.92, p.z - z)) - r - 0.10)); }

// Cabine avancée (camions) : centre en z = zc, demi-longueur hz, plancher h0, toit h1, demi-largeur W, matière m
void cabine(vec3 p, float zc, float hz, float h0, float h1, float W, float m){
  float yc = 0.5 * (h0 + h1), hy = 0.5 * (h1 - h0), zf = zc + hz, ax = abs(p.x);
  // caisse de cabine, le haut se resserre un peu (pavillon), la face se couche légèrement au-dessus de la ceinture
  float d = sdB(p, vec3(0.0, yc, zc), vec3(W, hy, hz), 0.14);
  d = max(d, (p.z - zf) + max(p.y - (h0 + 1.0), 0.0) * 0.12);
  d = max(d, (ax - W) + max(p.y - (h1 - 0.9), 0.0) * 0.10);
  U(d, m);
  // pare-brise : légèrement en saillie de la face, cadre noir autour
  float yw = h1 - 0.78, zw = zf - max(yw - (h0 + 1.0), 0.0) * 0.12;
  vec3 qw = vec3(p.x, p.y - yw, (p.z - zw) + (p.y - yw) * 0.12);
  U(sdB(qw, vec3(0.0, 0.0, 0.004), vec3(W - 0.10, 0.50, 0.035), 0.05), 6.0);
  U(sdB(qw, vec3(0.0, 0.0, 0.020), vec3(W - 0.17, 0.44, 0.030), 0.04), 2.0);
  U(sdB(qw, vec3(0.0, 0.47, 0.028), vec3(W - 0.17, 0.05, 0.03), 0.01), 6.0);              // bande pare-soleil
  // vitres latérales (portière) et déflecteur
  U(sdB(vec3(ax, p.yz), vec3(W - 0.06 - (h1 - 0.9 - h0) * 0.0, h1 - 0.80, zf - 0.62), vec3(0.08, 0.38, 0.48), 0.04), 2.0);
  // calandre : cadre, lames chromées
  U(sdB(p, vec3(0.0, h0 + 0.58, zf + 0.012), vec3(W * 0.60, 0.34, 0.03), 0.03), 15.0);
  // pare-chocs, phares longs, clignotants
  U(sdB(p, vec3(0.0, h0 - 0.06, zf + 0.06), vec3(W - 0.02, 0.18, 0.10), 0.06), 3.0);
  U(sdB(vec3(ax, p.yz), vec3(W - 0.40, h0 + 0.22, zf + 0.025), vec3(0.30, 0.085, 0.03), 0.03), 7.0);
  U(sdB(vec3(ax, p.yz), vec3(W - 0.06, h0 + 0.22, zf - 0.05), vec3(0.05, 0.08, 0.08), 0.02), 7.3);
  // feux de gabarit sur le pavillon
  U(sdB(vec3(mod(p.x + 0.35, 0.35) - 0.175, p.y - h1 - 0.03, p.z - zf + 0.12), vec3(0.0), vec3(0.06, 0.03, 0.04), 0.015) + max(ax - W * 0.7, 0.0), 7.3);
  // rétroviseurs sur bras
  U(sdB(vec3(ax, p.yz), vec3(W + 0.24, h1 - 0.70, zf - 0.18), vec3(0.05, 0.26, 0.09), 0.03), 6.0);
  U(sdCap(vec3(ax, p.yz), vec3(W - 0.02, h1 - 0.55, zf - 0.25), vec3(W + 0.22, h1 - 0.55, zf - 0.18), 0.02), 3.0);
  // marchepieds, poignée
  U(sdB(vec3(ax, p.yz), vec3(W - 0.08, h0 - 0.30, zf - hz * 0.9), vec3(0.14, 0.035, 0.30), 0.02), 11.0);
  U(sdB(vec3(ax, p.yz), vec3(W - 0.08, h0 + 0.12, zf - hz * 0.9), vec3(0.14, 0.035, 0.30), 0.02), 11.0);
  U(sdCap(vec3(ax, p.yz), vec3(W + 0.03, h0 + 0.5, zf - hz * 1.75), vec3(W + 0.03, h0 + 1.5, zf - hz * 1.75), 0.022), 3.0);
}

// >>> CAGE engins : la cage des voitures, dans le repère mis à l'échelle de la caisse (uCageS : x, y, z, centre en z)
${CAGE_GLSL}
uniform vec4 uCageS;
vec3 cageOffE(vec3 p){ return cageOff(vec3(p.x * uCageS.x, p.y * uCageS.y, (p.z - uCageS.w) * uCageS.z)); }
// <<< CAGE
// Une composante par impact, sans tableau local de vec4 (erreur S0032 sur mobile).
vec4 dentDistances(vec3 p) {
  vec3 a = p - uDmgA.xyz, b = p - uDmgB.xyz;
  vec3 c = p - uDmgC.xyz, d = p - uDmgD.xyz;
  return vec4(dot(a,a), dot(b,b), dot(c,c), dot(d,d)) * uDmgR;
}
vec4 dentDepths() { return vec4(uDmgA.w, uDmgB.w, uDmgC.w, uDmgD.w); }
float map(vec3 p){
  /* >>> CAGE */ if (uCage2.w > 0.5) { p -= cageOffE(p - cageOffE(p)); } /* <<< CAGE */
  gD = 1e9; gMat = 0.0;
  float t = uType, ax = abs(p.x);
  if (t < 1.5) {
    // pick-up
    float d = sdB(p, vec3(0.0, 0.78, 0.0), vec3(0.98, 0.31, 2.78), 0.14);
    d = creux(d, p, 1.78, 0.42); d = creux(d, p, -1.82, 0.42);
    d = max(d, -sdB(p, vec3(0.0, 1.10, -1.62), vec3(0.90, 0.20, 1.10), 0.04));      // la benne
    U(d, 0.0);
    U(max(sdB(p, vec3(0.0, 1.47, 0.40), vec3(0.90, 0.40, 1.00), 0.14), (p.y - 1.10) * 0.55 + (p.z - 1.36)), 0.0);   // cabine, pare-brise couché
    U(max(sdB(p, vec3(0.0, 1.50, 0.42), vec3(0.905, 0.27, 0.86), 0.05), (p.y - 1.10) * 0.55 + (p.z - 1.38)), 2.0);
    U(sdB(p, vec3(0.0, 0.55, 2.80), vec3(0.98, 0.10, 0.06), 0.05), 3.0);
    U(sdB(p, vec3(0.0, 0.58, -2.80), vec3(0.98, 0.10, 0.06), 0.05), 3.0);
    U(sdB(p, vec3(0.0, 0.86, 2.77), vec3(0.78, 0.10, 0.03), 0.02), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.74, 0.88, 2.78), vec3(0.15, 0.07, 0.03), 0.02), 7.0);
    U(sdB(vec3(ax, p.yz), vec3(0.86, 0.90, -2.78), vec3(0.08, 0.13, 0.03), 0.02), 8.0);
    U(sdB(p, vec3(0.0, 1.30, -0.62), vec3(0.95, 0.05, 0.05), 0.02), 6.0);            // arceau
    roue(p, sign(p.x) * 0.86, 1.78, 0.42, 0.14, 0.0); roue(p, sign(p.x) * 0.86, -1.82, 0.42, 0.14, 0.0);
  } else if (t < 2.5) {
    // fourgon
    float d = sdB(p, vec3(0.0, 1.50, -0.52), vec3(1.02, 1.10, 2.43), 0.12);
    d = min(d, max(sdB(p, vec3(0.0, 0.88, 2.30), vec3(1.0, 0.48, 0.66), 0.18), p.z - 2.95));      // DÉTAILS : le capot était coupé à l'envers (il n'en restait qu'une plaque)
    d = smin2(d, max(sdB(p, vec3(0.0, 1.55, 1.70), vec3(1.0, 0.75, 0.40), 0.20), (p.y - 1.40) * 0.85 + (p.z - 2.05)), 0.10);
    d = creux(d, p, 2.0, 0.38); d = creux(d, p, -1.92, 0.38);
    U(d, 0.0);
    U(max(sdB(p, vec3(0.0, 1.78, 1.72), vec3(0.96, 0.40, 0.42), 0.06), (p.y - 1.40) * 0.85 + (p.z - 2.07)), 2.0);
    U(sdB(vec3(ax, p.yz), vec3(1.02, 1.80, 1.30), vec3(0.01, 0.32, 0.36), 0.03), 2.0);
    U(sdB(p, vec3(0.0, 0.52, 2.93), vec3(1.0, 0.14, 0.08), 0.06), 6.0);
    U(sdB(p, vec3(0.0, 0.45, -2.97), vec3(1.0, 0.10, 0.04), 0.04), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.72, 0.96, 2.95), vec3(0.18, 0.07, 0.02), 0.02), 7.0);
    U(sdB(vec3(ax, p.yz), vec3(0.94, 0.95, -2.95), vec3(0.06, 0.20, 0.02), 0.02), 8.0);
    U(sdB(vec3(ax, p.yz), vec3(1.10, 1.62, 1.55), vec3(0.04, 0.18, 0.07), 0.03), 6.0);
    /* >>> DÉTAILS */ U(sdB(vec3(ax, p.yz), vec3(1.03, 0.98, -0.45), vec3(0.025, 0.05, 2.35), 0.02), 6.0); /* <<< DÉTAILS */
    roue(p, sign(p.x) * 0.88, 2.0, 0.38, 0.13, 0.0); roue(p, sign(p.x) * 0.88, -1.92, 0.38, 0.13, 0.0);
  } else if (t < 3.5) {
    // bus
    float d = sdB(p, vec3(0.0, 1.78, 0.0), vec3(1.27, 1.42, 5.98), 0.22);
    d = creux(d, p, 3.95, 0.50); d = creux(d, p, -3.35, 0.50);
    U(d, 0.0);
    U(sdB(vec3(ax, p.yz), vec3(1.272, 2.18, -0.10), vec3(0.01, 0.52, 5.55), 0.04), 2.0);       // bandeau vitré
    U(sdB(p, vec3(0.0, 2.10, 5.985), vec3(1.15, 0.85, 0.01), 0.06), 2.0);                        // pare-brise
    U(sdB(p, vec3(0.0, 2.45, -5.985), vec3(1.05, 0.40, 0.01), 0.05), 2.0);
    U(sdB(vec3(ax, p.yz), vec3(1.272, 1.45, 4.85), vec3(0.012, 1.0, 0.55), 0.03), 2.0);         // porte avant
    U(sdB(p, vec3(0.0, 0.60, 6.02), vec3(1.25, 0.20, 0.06), 0.06), 6.0);
    U(sdB(p, vec3(0.0, 0.60, -6.02), vec3(1.25, 0.20, 0.06), 0.06), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.95, 0.95, 6.0), vec3(0.20, 0.08, 0.02), 0.02), 7.0);
    U(sdB(vec3(ax, p.yz), vec3(1.08, 1.05, -6.0), vec3(0.10, 0.22, 0.02), 0.02), 8.0);
    U(sdB(p, vec3(0.0, 2.92, 5.97), vec3(0.90, 0.11, 0.02), 0.02), 7.5);                         // girouette lumineuse
    U(sdB(p, vec3(0.0, 3.24, -1.0), vec3(0.95, 0.10, 1.40), 0.08), 11.0);                        // climatisation
    U(sdB(vec3(ax, p.yz), vec3(1.40, 2.30, 5.70), vec3(0.04, 0.26, 0.07), 0.03), 6.0);
    roue(p, sign(p.x) * 1.04, 3.95, 0.50, 0.16, 0.0); roue(p, sign(p.x) * 1.0, -3.35, 0.50, 0.15, 1.0);
  } else if (t < 4.5) {
    // tracteur de semi-remorque
    cabine(p, 2.05, 1.12, 1.00, 3.70, 1.25, 0.0);
    U(sdB(p, vec3(0.0, 3.80, 1.75), vec3(1.15, 0.14, 0.75), 0.12), 0.0);                       // déflecteur
    U(sdB(p, vec3(0.0, 0.86, -0.6), vec3(0.56, 0.26, 2.6), 0.05), 6.0);                         // longerons
    U(sdB(p, vec3(0.0, 1.17, -1.75), vec3(0.85, 0.06, 0.70), 0.05), 6.0);                       // sellette
    U(sdCylZ(vec3(ax, p.yz), vec2(0.95, 0.82), 0.30, -0.25, 0.85), 3.0);                         // réservoirs
    U(sdCap(vec3(ax, p.yz), vec3(1.05, 1.20, 0.86), vec3(1.05, 4.15, 0.86), 0.09), 3.0);         // cheminées
    U(sdB(vec3(ax, p.yz), vec3(1.0, 1.05, -2.25), vec3(0.32, 0.06, 0.55), 0.04), 6.0);          // garde-boue
    U(sdB(vec3(ax, p.yz), vec3(0.85, 0.80, -3.15), vec3(0.22, 0.12, 0.04), 0.02), 8.0);
    roue(p, sign(p.x) * 1.0, 2.20, 0.52, 0.16, 0.0); roue(p, sign(p.x) * 1.02, -2.25, 0.52, 0.15, 1.0);
    // >>> DÉTAILS bavettes derrière les roues jumelées, avertisseurs sur le pavillon
    if (p.z < -2.6) U(sdB(vec3(ax, p.yz), vec3(1.0, 0.56, -2.95), vec3(0.26, 0.30, 0.012), 0.01), 6.0);
    if (p.y > 3.5) U(sdCap(vec3(ax, p.yz), vec3(0.42, 3.80, 2.62), vec3(0.42, 3.80, 3.02), 0.045), 3.0);
    // <<< DÉTAILS
  } else if (t < 5.5) {
    // remorque fourgon
    U(sdB(p, vec3(0.0, 2.66, 0.0), vec3(1.27, 1.39, 6.8), 0.06), 0.0);
    U(sdB(p, vec3(0.0, 1.12, -0.6), vec3(0.52, 0.16, 6.0), 0.04), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(1.20, 0.88, 0.2), vec3(0.03, 0.36, 3.6), 0.02), 6.0);            // jupes
    U(sdB(vec3(ax, p.yz), vec3(1.0, 0.65, 4.55), vec3(0.06, 0.62, 0.10), 0.03), 11.0);          // béquilles
    U(sdB(p, vec3(0.0, 0.95, -6.75), vec3(1.25, 0.14, 0.08), 0.03), 6.0);                       // butoir
    U(sdB(vec3(ax, p.yz), vec3(0.95, 1.06, -6.82), vec3(0.18, 0.08, 0.03), 0.02), 8.0);
    roue(p, sign(p.x) * 1.02, -4.40, 0.52, 0.15, 1.0); roue(p, sign(p.x) * 1.02, -5.62, 0.52, 0.15, 1.0);
    // >>> DÉTAILS
    if (p.z < -5.9) {
      // portes arrière : quatre barres de verrouillage chromées, poignées ; bavettes derrière l'essieu
      U(sdCap(vec3(abs(ax - 0.635) - 0.315, p.y, p.z), vec3(0.0, 1.50, -6.84), vec3(0.0, 3.92, -6.84), 0.022), 3.0);
      U(sdB(vec3(abs(ax - 0.635) - 0.315, p.y, p.z), vec3(0.07, 2.15, -6.85), vec3(0.08, 0.025, 0.02), 0.01), 3.0);
      U(sdB(vec3(ax, p.yz), vec3(1.0, 0.56, -6.28), vec3(0.26, 0.30, 0.012), 0.01), 6.0);
    }
    if (ax > 1.15 && p.y < 1.6) U(max(sdB(vec3(ax - 1.285, p.y - 1.33, mod(p.z + 6.0, 3.0) - 1.5), vec3(0.0), vec3(0.02, 0.035, 0.06), 0.01), abs(p.z) - 6.2), 7.3);
    // <<< DÉTAILS
  } else if (t < 6.5) {
    // camion-citerne
    cabine(p, 4.12, 1.0, 0.95, 3.25, 1.24, 1.0);
    U(sdB(p, vec3(0.0, 0.86, -0.6), vec3(0.56, 0.26, 4.5), 0.05), 6.0);
    // la citerne : section elliptique, fonds bombés
    vec3 q = p - vec3(0.0, 2.08, 0.0);
    float zc = clamp(q.z, -4.05, 2.90);
    float e = length(vec3(q.x, q.y * 1.08, q.z - zc)) - 1.16;
    U(e, 9.0);
    U(max(max(abs(length(vec2(q.x, q.y * 1.08)) - 1.18) - 0.02, abs(mod(q.z + 4.05 - 0.865, 1.73) - 0.865) - 0.05), max(q.z - 2.6, -3.75 - q.z)), 3.0);      // cerclages
    U(sdB(p, vec3(0.0, 3.30, -0.6), vec3(0.32, 0.05, 3.4), 0.02), 11.0);                         // passerelle
    U(sdB(vec3(ax, p.yz), vec3(1.24, 2.10, -0.6), vec3(0.01, 0.20, 0.30), 0.02), 13.0);          // plaques orange
    U(sdB(p, vec3(0.0, 1.90, -5.22), vec3(0.30, 0.20, 0.01), 0.02), 13.0);
    U(sdB(vec3(ax, p.yz), vec3(1.05, 0.95, -3.75), vec3(0.30, 0.06, 0.60), 0.04), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.85, 0.90, -5.15), vec3(0.18, 0.12, 0.04), 0.02), 8.0);
    roue(p, sign(p.x) * 1.0, 4.00, 0.52, 0.16, 0.0); roue(p, sign(p.x) * 1.02, -3.20, 0.52, 0.15, 1.0); roue(p, sign(p.x) * 1.02, -4.30, 0.52, 0.15, 1.0);
    // >>> DÉTAILS échelle à l'arrière de la cuve, coffre à vannes sous le flanc
    if (p.z < -4.9) {
      U(sdCap(vec3(ax - 0.25, p.y, p.z), vec3(0.0, 0.95, -5.27), vec3(0.0, 3.12, -5.27), 0.024), 3.0);
      U(max(sdB(vec3(p.x, mod(p.y - 0.95, 0.30) - 0.15, p.z + 5.27), vec3(0.0), vec3(0.25, 0.016, 0.016), 0.008), max(0.95 - p.y, p.y - 3.1)), 3.0);
    }
    if (ax > 0.8 && p.y < 1.4) U(sdB(vec3(ax, p.yz), vec3(1.02, 1.06, -1.2), vec3(0.16, 0.20, 0.85), 0.03), 11.0);
    // <<< DÉTAILS
  } else if (t < 7.5) {
    // porte-voitures (les voitures portées sont dessinées à part)
    cabine(p, 4.92, 1.0, 0.95, 3.15, 1.24, 0.0);
    U(sdB(p, vec3(0.0, 1.06, -1.15), vec3(1.25, 0.09, 4.85), 0.03), 11.0);                       // plancher bas
    U(sdB(p, vec3(0.0, 2.63, -1.15), vec3(1.25, 0.07, 4.85), 0.03), 11.0);                       // plancher haut
    vec3 qp = vec3(ax - 1.20, p.y - 1.86, mod(p.z + 6.0, 2.42) - 1.21);
    U(max(sdB(qp, vec3(0.0), vec3(0.06, 0.78, 0.07), 0.02), abs(p.z + 1.15) - 4.85), 0.0);       // montants
    U(sdB(vec3(ax, p.yz), vec3(1.20, 3.32, -1.15), vec3(0.05, 0.05, 4.85), 0.02), 0.0);          // lisse haute
    U(sdB(vec3(ax, p.yz), vec3(1.20, 1.95, -1.15), vec3(0.04, 0.04, 4.85), 0.02), 11.0);         // lisse médiane
    U(sdB(p, vec3(0.0, 0.80, -1.0), vec3(0.56, 0.22, 4.9), 0.05), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.85, 0.85, -6.02), vec3(0.18, 0.12, 0.04), 0.02), 8.0);
    roue(p, sign(p.x) * 1.04, 4.65, 0.50, 0.16, 0.0); roue(p, sign(p.x) * 1.02, -3.75, 0.50, 0.15, 1.0); roue(p, sign(p.x) * 1.02, -4.85, 0.50, 0.15, 1.0);
    // >>> DÉTAILS vérins du pont haut, rampes relevées à l'arrière
    if (ax > 0.95) {
      U(sdCap(vec3(ax, p.yz), vec3(1.12, 1.18, -3.2), vec3(1.12, 2.55, -2.55), 0.055), 3.0);
      U(sdCap(vec3(ax, p.yz), vec3(1.12, 1.18, 1.6), vec3(1.12, 2.55, 2.25), 0.055), 3.0);
    }
    if (p.z < -5.4) { vec3 qr = vec3(ax - 0.72, p.y - 1.30, p.z + 5.80); qr.yz = mat2(0.80, -0.60, 0.60, 0.80) * qr.yz; U(sdB(qr, vec3(0.0), vec3(0.26, 0.025, 0.34), 0.01), 11.0); }
    // <<< DÉTAILS
  } else if (t < 8.5) {
    // camion de pompiers
    cabine(p, 3.62, 1.12, 0.92, 3.00, 1.24, 0.0);
    float d = sdB(p, vec3(0.0, 1.92, -1.12), vec3(1.24, 1.02, 3.62), 0.08);
    d = creux(d, p, -3.2, 0.52);
    U(d, 0.0);
    U(sdB(vec3(ax, p.yz), vec3(1.245, 1.92, -1.12), vec3(0.01, 0.74, 3.30), 0.02), 11.0);         // rideaux des coffres
    U(sdB(vec3(ax, p.yz), vec3(1.25, 1.05, -1.12), vec3(0.012, 0.08, 3.60), 0.02), 1.0);          // bande blanche
    // échelle : deux longerons, des barreaux
    vec3 qe = vec3(ax - 0.40, p.y - 3.18, p.z + 0.4);
    U(sdB(qe, vec3(0.0), vec3(0.04, 0.10, 4.3), 0.02), 11.0);
    U(max(sdB(vec3(p.x, p.y - 3.18, mod(p.z + 4.7, 0.36) - 0.18), vec3(0.0), vec3(0.40, 0.022, 0.022), 0.01), abs(p.z + 0.4) - 4.3), 11.0);
    U(sdB(p, vec3(0.0, 3.06, 3.62), vec3(0.85, 0.07, 0.14), 0.05), 10.0);                         // rampe de gyrophares
    U(sdB(vec3(ax, p.yz), vec3(0.95, 0.86, -4.76), vec3(0.18, 0.12, 0.04), 0.02), 8.0);
    roue(p, sign(p.x) * 1.0, 3.42, 0.52, 0.16, 0.0); roue(p, sign(p.x) * 1.02, -3.2, 0.52, 0.15, 1.0);
    /* >>> DÉTAILS marchepied arrière */ if (p.z < -4.3) U(sdB(p, vec3(0.0, 0.62, -4.70), vec3(1.05, 0.05, 0.14), 0.02), 11.0); /* <<< DÉTAILS */
  } else if (t < 9.5) {
    // chargeuse
    float d = sdB(p, vec3(0.0, 1.62, -2.2), vec3(1.10, 0.78, 1.85), 0.20);
    d = creux(d, p, -2.38, 0.85);
    U(d, 0.0);
    U(sdB(p, vec3(0.0, 1.95, -3.98), vec3(0.95, 0.50, 0.08), 0.04), 6.0);                         // grille du moteur
    U(sdB(p, vec3(0.0, 2.92, -0.75), vec3(0.76, 0.72, 0.78), 0.05), 6.0);                         // cabine : montants noirs
    U(sdB(p, vec3(0.0, 2.95, -0.75), vec3(0.77, 0.62, 0.66), 0.03), 2.0);
    U(sdB(p, vec3(0.0, 3.68, -0.75), vec3(0.86, 0.05, 0.86), 0.03), 0.0);                         // toit
    U(sdB(p, vec3(0.0, 1.25, 0.6), vec3(0.62, 0.36, 1.15), 0.10), 0.0);                           // châssis avant
    U(sdCap(vec3(ax, p.yz), vec3(0.72, 2.20, 0.10), vec3(0.72, 1.10, 3.05), 0.16), 0.0);          // bras
    U(sdCap(vec3(ax, p.yz), vec3(0.30, 1.55, 0.6), vec3(0.30, 1.85, 2.3), 0.09), 3.0);            // vérins
    float g = sdB(p, vec3(0.0, 0.78, 3.46), vec3(1.35, 0.60, 0.56), 0.10);
    g = max(g, -sdB(p, vec3(0.0, 0.98, 3.70), vec3(1.25, 0.55, 0.52), 0.08));                     // le godet est creux
    U(g, 14.0);
    roue(p, sign(p.x) * 1.05, 1.42, 0.85, 0.30, 0.0); roue(p, sign(p.x) * 1.05, -2.38, 0.85, 0.30, 0.0);
    // >>> DÉTAILS dents du godet, corps des vérins, gyrophare orange, échappement
    if (p.z > 3.8) U(max(sdB(vec3(mod(p.x + 1.35, 0.30) - 0.15, p.y - 0.24, p.z - 4.06), vec3(0.0), vec3(0.05, 0.03, 0.06), 0.01), ax - 1.28), 14.0);
    U(sdCap(vec3(ax, p.yz), vec3(0.30, 1.56, 0.62), vec3(0.30, 1.68, 1.35), 0.135), 6.0);
    if (p.y > 3.6) U(sdCap(p, vec3(0.55, 3.74, -0.40), vec3(0.55, 3.78, -0.40), 0.06), 10.0);
    if (p.z < -2.4) U(sdCap(p, vec3(0.62, 2.30, -2.95), vec3(0.62, 3.30, -2.95), 0.06), 6.0);
    // <<< DÉTAILS
  } else {
    // bétonnière
    cabine(p, 3.72, 0.78, 0.95, 3.05, 1.24, 1.0);
    U(sdB(p, vec3(0.0, 0.96, -0.4), vec3(0.56, 0.30, 4.0), 0.05), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.80, 1.50, 2.25), vec3(0.08, 0.55, 0.10), 0.03), 11.0);           // berceaux
    U(sdB(vec3(ax, p.yz), vec3(0.70, 1.60, -3.35), vec3(0.08, 0.60, 0.10), 0.03), 11.0);
    // la toupie : fuseau incliné qui s'affine vers l'arrière
    vec3 a = vec3(0.0, 2.25, 2.35), b = vec3(0.0, 2.95, -3.55), ba = b - a, pa = p - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float rr = 1.16 * (1.0 - 0.55 * pow(h, 2.2)) * (0.55 + 0.45 * smoothstep(0.0, 0.12, h));
    U((length(pa - ba * h) - rr) * 0.8, 12.0);
    U(sdCap(p, vec3(0.0, 2.95, -3.6), vec3(0.0, 2.0, -4.35), 0.18), 11.0);                         // goulotte
    U(sdB(vec3(ax, p.yz), vec3(1.0, 0.95, -3.1), vec3(0.30, 0.06, 0.95), 0.04), 6.0);
    U(sdB(vec3(ax, p.yz), vec3(0.85, 0.90, -4.45), vec3(0.18, 0.12, 0.04), 0.02), 8.0);
    roue(p, sign(p.x) * 1.0, 3.60, 0.52, 0.16, 0.0); roue(p, sign(p.x) * 1.02, -2.55, 0.52, 0.15, 1.0); roue(p, sign(p.x) * 1.02, -3.65, 0.52, 0.15, 1.0);
    // >>> DÉTAILS trémie de chargement au-dessus de l'ouverture, échelle d'accès
    if (p.z < -3.2) {
      float tr = sdCap(p, vec3(0.0, 3.18, -3.62), vec3(0.0, 3.52, -3.92), 0.30);
      U(max(tr, -sdCap(p, vec3(0.0, 3.30, -3.70), vec3(0.0, 3.62, -3.98), 0.24)), 11.0);
      vec3 ql = vec3(p.x - 0.85, p.y, p.z + 4.42 - (p.y - 0.95) * 0.136);
      U(max(sdB(vec3(abs(ql.x) - 0.18, ql.y, ql.z), vec3(0.0, 2.12, 0.0), vec3(0.022, 1.17, 0.022), 0.01), 0.0), 3.0);
      U(max(sdB(vec3(ql.x, mod(ql.y - 0.95, 0.32) - 0.16, ql.z), vec3(0.0), vec3(0.18, 0.016, 0.016), 0.008), max(1.0 - p.y, p.y - 3.25)), 3.0);
    }
    // <<< DÉTAILS
  }
  // enfoncements, comme sur les voitures
  if (uDmgOn > 0.5) {
    vec4 u = dentDistances(p);
    vec4 depth = dentDepths() * 0.9 * exp(-u * u);
    gD += depth.x;
    gD += depth.y;
    gD += depth.z;
    gD += depth.w;
  }
  return gD;
}
// Pondération des quatre enfoncements, une seule fois au point de surface.
vec4 closestDent(vec3 p) {
  vec4 q = dentDistances(p);
  vec4 weight = dentDepths() / (1.0 + q*q);
  vec4 hit = vec4(0.0);
  if (weight.x > hit.w) hit = vec4(uDmgA.xyz, weight.x);
  if (weight.y > hit.w) hit = vec4(uDmgB.xyz, weight.y);
  if (weight.z > hit.w) hit = vec4(uDmgC.xyz, weight.z);
  if (weight.w > hit.w) hit = vec4(uDmgD.xyz, weight.w);
  return hit;
}
vec3 envL(vec3 R, float lod){
  if (uEnvOn > 0.5) { vec3 e = textureLod(uEnv, R, lod).rgb; if (uLdr > 0.5) e = e * e * 16.0; return e; }
  if (R.y > 0.0) return skyBase(R);
  return mix(vec3(0.040, 0.038, 0.036), hazeColor(R), smoothstep(-0.10, 0.0, R.y) * 0.6);
}
vec3 envE(vec3 R){ return envL(R, 0.0); }

void main(){
  vec3 rdW = normalize(vWorld - uCam);
  vec3 ro = (uCam - uCarPos) * uCarRot;
  vec3 rd = rdW * uCarRot;
  vec3 inv = 1.0 / rd;
  vec3 t0 = (uBoxC - uBoxH - ro) * inv, t1 = (uBoxC + uBoxH - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float tN = max(max(tn.x, tn.y), max(tn.z, 0.0));
  float tF = min(min(tf.x, tf.y), tf.z);
  if (tN >= tF) discard;
  float t = tN, dHit = 0.0;
  bool hit = false;
  for (int i = 0; i < 110; i++) {
    float dd = map(ro + rd * t);
    if (dd < 0.0015 * (1.0 + t * 0.03)) { hit = true; dHit = dd; break; }
    t += dd * 0.92 * (uCage2.w > 0.5 ? uCage2.z : 1.0);      // CAGE : pas prudent dans l'espace déformé
    if (t > tF) break;
  }
  if (!hit) discard;
  vec3 p = ro + rd * t;
  { vec3 fw = fwidth(p); gPx = 0.5 * (fw.x + fw.y + fw.z) + 1e-5; }
  float m = gMat;
  vec3 n = normalize(vec3(map(p + vec3(0.003, 0.0, 0.0)), map(p + vec3(0.0, 0.003, 0.0)), map(p + vec3(0.0, 0.0, 0.003))) - dHit);
  vec3 nW = normalize(uCarRot * n);
  vec3 wp = uCarPos + uCarRot * p;
  float ax = abs(p.x);
  vec3 V = -rdW;
  float ndv = max(dot(nW, V), 0.0);
  vec3 R = reflect(rdW, nW);
  float F = 0.05 + 0.95 * pow(1.0 - ndv, 5.0);
  vec2 sunL = sunLocal(uCarRoad.z);
  float vis = 1.0 - palmShadow(vec2(uCarRoad.x + p.z, uCarRoad.y + p.x), p.y, sunL, sunTanEl());
  float ndl = max(dot(nW, uSunDir), 0.0);
  float a1 = map(p + n * 0.06) / 0.9, a2 = map(p + n * 0.25) / 0.9;
  float ao = sat(1.0 - (max(0.06 - a1, 0.0) * 5.0 + max(0.25 - a2, 0.0) * 1.6));
  ao *= mix(0.45, 1.0, smoothstep(0.1, 0.9, p.y));
  vec3 lum = SUN_E * ndl * vis + ambient(nW) * ao;
  float spec = pow(max(dot(R, uSunDir), 0.0), 600.0) * 40.0 + pow(max(dot(R, uSunDir), 0.0), 50.0) * 0.8;
  vec3 env = envE(R);
  float id = fract(uTir * 7.31);
  vec3 col;
  vec4 impact = vec4(0.0);
  if (m < 2.5 && uDmgOn > 0.5) impact = closestDent(p);
  if (m < 1.5) {
    // >>> DÉTAILS tôle peinte : livrées (4 par type, tirées par véhicule), joints de panneaux, nervures en relief, bandes
    // réfléchissantes, marquages ; la salissure et la rouille sont ajoutées plus bas, pour toutes les matières de caisse
    vec3 base = m < 0.5 ? uPaint : uPaint2;
    vec3 autre = m < 0.5 ? uPaint2 : uPaint;                 // couleur de contraste de la livrée
    float joint = 0.0;
    vec3 nb = n;
    int liv = int(floor(id * 4.0));
    float sd = p.x >= 0.0 ? 1.0 : -1.0;
    float ul = sd * p.z;                                     // sens de lecture sur un flanc (repère main gauche : l'avant est à droite de qui regarde le flanc droit)
    float clair = dot(base, vec3(0.3, 0.55, 0.15));
    vec3 encre = clair > 0.25 ? vec3(0.012, 0.013, 0.015) : vec3(0.80, 0.78, 0.72);      // lettres lisibles sur la teinte de fond
    vec4 cb = cabP(uType);
    float enCab = cb.y > 0.0 && abs(p.z - cb.x) < cb.y + 0.08 && p.y > cb.z - 0.3 ? 1.0 : 0.0;
    if (enCab > 0.5) {
      float zf = cb.x + cb.y;
      if (ax > 1.10) {
        // portière : contour, poignée, bandes de la livrée, nom sur la porte
        float z0 = zf - 1.60, z1 = zf - 0.14, y0 = cb.z + 0.04, y1 = cb.w - 0.28;
        joint = max(joint, trait(max(max(z0 - p.z, p.z - z1), max(y0 - p.y, p.y - y1)), 0.006));
        joint = max(joint, step(rect(vec2(p.z, p.y), vec2(z0 + 0.30, cb.z + 1.02), vec2(0.11, 0.025)), 0.0));
        if (liv == 0) base = mix(base, autre, max(step(abs(p.y - cb.z - 0.55), 0.03), step(abs(p.y - cb.z - 0.68), 0.03)));
        else if (liv == 1) base = mix(base, autre, step(abs(p.y - cb.z - 0.62 - (p.z - cb.x) * 0.22), 0.13));
        else if (liv == 2) base = mix(base, autre, step(p.y, cb.z + 0.42));
        int wn = uType > 7.5 && uType < 8.5 ? 7 : (liv == 1 ? 1 : (liv == 2 ? 2 : (liv == 3 ? 3 : 0)));
        float tx = texteC(ul, p.y, vec2(sd * (z0 + z1) * 0.5, cb.z + 1.32), wn, 0.13);
        base = mix(base, encre, tx * step(abs(p.z - 0.5 * (z0 + z1)), 0.72));
      }
      if (uType > 7.5 && uType < 8.5 && p.z > zf - 0.05) base = mix(base, vec3(0.85, 0.82, 0.74), texteC(-p.x, p.y, vec2(0.0, cb.w - 0.16), 10, 0.12));
    }
    if (uType < 1.5) {
      // pick-up : portière, jonc chromé, bas de caisse deux tons, benne nervurée, hayon
      if (ax > 0.9) {
        joint = max(joint, trait(max(max(0.22 - p.z, p.z - 1.28), max(0.52 - p.y, p.y - 1.74)), 0.005));
        base = mix(base, vec3(0.55, 0.56, 0.58), trait(p.y - 1.02, 0.012));
      }
      if (liv != 1) base = mix(base, vec3(0.045, 0.046, 0.05), step(p.y, 0.62));
      if (ax < 0.92 && p.z < -0.50 && p.y < 1.10 && p.y > 0.80) { base *= 0.45; joint = max(joint, raies(p.x / 0.22, 0.25, 0.22) * step(p.y, 0.86) * 0.6); }
      if (p.z < -2.74) { joint = max(joint, trait(p.y - 1.06, 0.005)); base = mix(base, encre, texteC(p.x, p.y, vec2(0.0, 0.86), 12, 0.11)); }
    } else if (uType < 2.5) {
      // fourgon : portière, porte coulissante, portes arrière, livrée
      if (ax > 0.98) {
        joint = max(joint, trait(max(max(1.42 - p.z, p.z - 2.35), max(0.58 - p.y, p.y - 2.30)), 0.005));
        joint = max(joint, trait(max(max(0.12 - p.z, p.z - 1.34), max(0.50 - p.y, p.y - 2.40)), 0.005));
        if (liv == 0) { base = mix(base, autre, step(abs(p.y - 1.18), 0.06)); base = mix(base, autre, texteC(ul, p.y, vec2(-sd * 0.7, 1.62), 4, 0.46)); }
        else if (liv == 1) base = mix(base, autre, step(p.y, 0.85 + 0.55 * sat((p.z + 2.95) / 4.9)));
        else if (liv == 2) { base = mix(base, autre, step(abs(p.y - 2.24), 0.035) + step(abs(p.y - 2.14), 0.018)); base = mix(base, autre, texteC(ul, p.y, vec2(-sd * 0.7, 1.55), 12, 0.34)); }
      }
      if (p.z < -2.9) { joint = max(joint, trait(p.x, 0.006)); joint = max(joint, step(rect(vec2(ax, p.y), vec2(0.12, 1.45), vec2(0.03, 0.09)), 0.0)); }
      if (p.z > 2.0 && ax < 0.98) joint = max(joint, trait(p.y - 1.33 + (p.z - 2.0) * 0.4, 0.004) * step(p.y, 1.36));      // capot
    } else if (uType < 3.5) {
      // bus : livrée, bas de caisse en caoutchouc, ligne du bas des vitres, nom de la ligne, numéro à l'arrière, grille moteur
      if (liv == 0) base = mix(base, uPaint2, step(0.85, p.y) * step(p.y, 1.20) * step(1.2, ax));
      else if (liv == 1) base = mix(base, uPaint2, step(p.y, 0.70 + 0.95 * sat((1.0 - p.z) / 7.0)) * step(1.2, ax));
      else if (liv == 2) base = mix(base, uPaint2, step(p.y, 1.25));
      else base = mix(base, uPaint2, step(2.78, p.y) + step(abs(p.y - 1.05), 0.03) * step(1.2, ax));
      if (liv == 0) base = mix(base, uPaint2, trait(p.y - 1.29, 0.012) * step(1.2, ax));
      joint = trait(fract((p.z + 6.0) / 1.5) * 1.5 - 0.75, 0.004) * step(1.2, ax) * step(p.y, 1.62);
      joint = max(joint, trait(p.y - 1.64, 0.008) * step(1.2, ax));
      base = mix(base, vec3(0.03), step(p.y, 0.47));
      if (ax > 1.2) base = mix(base, encre, texteC(ul, p.y, vec2(sd * 3.2, 1.45), 5, 0.24));
      if (p.z < -5.9) {
        joint = max(joint, raies(p.y / 0.06, 0.4, 0.06) * step(abs(p.y - 1.05), 0.32) * step(ax, 0.9));
        base = mix(base, encre, texteC(p.x, p.y, vec2(0.0, 1.62), liv == 1 ? 9 : (liv == 2 ? 13 : 8), 0.12));
      }
    } else if (uType > 4.5 && uType < 5.5) {
      // remorque fourgon : montants en relief, lisses en aluminium rivetées, bande réfléchissante, portes arrière, livrées
      if (ax > 1.2 && p.y > 1.27) {
        float rr = fract((p.z + 6.8) / 0.62) * 0.62;
        float post = sat(1.0 - abs(rr - 0.05) / 0.05) * step(1.47, p.y) * step(p.y, 3.92);
        nb.z += (rr < 0.05 ? 0.55 : -0.55) * post * sd;
        joint = max(joint, trait(rr - 0.002, 0.003) * 0.6 * step(1.47, p.y) * step(p.y, 3.92));
        if (liv == 0) { base = mix(base, autre, step(abs(p.y - 1.80), 0.05)); base = mix(base, autre, texteC(ul, p.y, vec2(0.0, 2.75), 0, 0.95)); }
        else if (liv == 1) { base = mix(base, autre, step(1.62, p.y) * step(p.y, 2.02)); base = mix(base, autre, texteC(ul, p.y, vec2(0.0, 2.85), 1, 0.70)); }
        else if (liv == 2) { base = mix(base, autre, step(p.y, 1.6 + 1.9 * pow(sat((p.z + 6.8) / 13.6), 2.0))); base = mix(base, autre, texteC(ul, p.y, vec2(sd * 1.0, 3.35), 2, 0.48)); }
        else {
          float rc = length(vec2(ul + 1.25, p.y - 3.05));
          base = mix(base, autre, max(trait(rc - 0.32, 0.05), step(rc, 0.16)));
          base = mix(base, autre, texteC(ul, p.y, vec2(0.75, 3.05), 3, 0.55));
        }
        // lisses haute et basse : aluminium, rivets
        float rail = max(step(3.92, p.y), step(p.y, 1.47));
        base = mix(base, vec3(0.40, 0.41, 0.42), rail);
        float rv = length(vec2((fract(p.z / 0.155) - 0.5) * 0.155, min(abs(p.y - 3.98), abs(p.y - 1.37))));
        joint = max(joint, sat((0.011 - rv) / gPx + 0.5) * 0.7);
        // bande réfléchissante rouge et blanche juste au-dessus de la lisse basse
        if (p.y > 1.49 && p.y < 1.57) base = mix(vec3(0.55, 0.035, 0.02), vec3(0.78, 0.77, 0.72), step(0.5, fract(p.z / 0.9)));
      }
      if (p.z < -6.74) {
        joint = max(joint, trait(p.x, 0.008) + trait(ax - 0.62, 0.004) * 0.0);
        // charnières, cadre réfléchissant, petit nom sur la porte droite
        float ch = step(rect(vec2(ax, mod(p.y - 1.75, 0.78)), vec2(1.10, 0.39), vec2(0.07, 0.055)), 0.0) * step(p.y, 3.7);
        joint = max(joint, ch * 0.9);
        float cadre = max(step(abs(p.y - 1.44), 0.04), step(abs(ax - 1.205), 0.035) * step(1.4, p.y));
        if (cadre > 0.5) base = mix(vec3(0.55, 0.035, 0.02), vec3(0.78, 0.77, 0.72), step(0.5, fract((p.x + p.y) / 0.5)));
        base = mix(base, autre, texteC(p.x, p.y, vec2(0.62, 3.55), liv == 1 ? 1 : (liv == 2 ? 2 : (liv == 3 ? 3 : 0)), 0.14));
      }
    } else if (uType > 7.5 && uType < 8.5) {
      // pompiers : damier rouge et jaune (sur la bande blanche), filet doré et nom en haut des coffres
      if (m > 0.5 && p.y < 1.25 && ax > 1.2) base = mix(vec3(0.62, 0.025, 0.02), vec3(0.95, 0.72, 0.03), mod(floor(p.z / 0.30) + floor((p.y - 0.97) / 0.08), 2.0));
      if (m < 0.5 && ax > 1.2 && p.z < 2.6) {
        base = mix(base, vec3(0.78, 0.58, 0.18), step(abs(p.y - 2.70), 0.018));
        base = mix(base, vec3(0.86, 0.84, 0.78), texteC(ul, p.y, vec2(sd * -1.12, 2.82), 7, 0.13));
      }
      joint = max(joint, trait(fract((p.z + 4.7) / 1.1) * 1.1 - 0.55, 0.006) * step(1.2, ax) * step(1.2, p.y) * step(p.z, 2.5));
    } else if (uType > 8.5 && uType < 9.5) {
      // chargeuse : rayures de danger sur le contrepoids, filet noir, nom sur le capot
      if (p.z < -3.95 && p.y < 1.45) base = mix(vec3(0.85, 0.62, 0.05), vec3(0.015), step(0.5, fract((p.x + p.y) / 0.32)));
      if (ax > 1.0 && p.z < -0.3) { base = mix(base, vec3(0.015), step(abs(p.y - 2.12), 0.025)); base = mix(base, vec3(0.015), texteC(ul, p.y, vec2(sd * -2.3, 1.78), 4, 0.22)); }
      joint = max(joint, trait(p.y - 1.86, 0.005) * step(1.0, ax) * step(p.z, -0.4));
    } else {
      // tracteur, citerne, porte-voitures, bétonnière : déjà traités par la cabine
    }
    vec3 lumB = lum;
    if (nb != n) { vec3 nW2 = normalize(uCarRot * normalize(nb)); lumB = SUN_E * max(dot(nW2, uSunDir), 0.0) * vis + ambient(nW2) * ao; }
    vec3 c = base * lumB * (1.0 - 0.75 * joint);
    float cc = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    col = c + env * cc * 0.85 * ao * (1.0 - 0.5 * joint) + SUN_E * spec * vis * 0.9;
    if (impact.w > 0.022) {
      vec3 v = p-impact.xyz;
      vec2 uv = abs(n.x)>0.5 ? v.zy : v.xy;
      uv.y += uv.x * (id-0.5)*0.32;
      float scrape = vnoise(uv*vec2(2.7,48.0)+id*7.1)*0.62 + vnoise(uv*vec2(18.0,97.0))*0.38;
      float contact = smoothstep(0.022,0.18,impact.w);
      col *= 1.0 - 0.17*contact;
      col = mix(col,0.32*lum+0.22*env, contact*smoothstep(0.55,0.77,scrape)*(1.0-smoothstep(0.01,0.05,gPx)));
    }
    // <<< DÉTAILS
  } else if (m < 2.5) {
    // vitre : reflet, habitacle sombre ; brisée : étoilée
    vec3 inside = vec3(0.012, 0.013, 0.015) * (ambient(nW) + SUN_E * 0.2);
    // >>> DÉTAILS vitres teintées : habitacle un peu lisible (sièges), montants et traverse du bus, essuie-glaces
    inside = vec3(0.020, 0.024, 0.026) * (ambient(nW) + SUN_E * 0.25) * (0.8 + 0.4 * step(fract(p.z / 0.9), 0.55) * step(p.y, 2.05) * step(uType, 3.5) * step(2.5, uType));
    col = inside + env * (0.10 + 0.85 * F) + SUN_E * spec * vis;
    float cadreV = 0.0;
    if (uType > 2.5 && uType < 3.5 && abs(n.x) > 0.5) cadreV = max(trait(fract((p.z + 5.55) / 1.38) * 1.38 - 0.69, 0.05), trait(p.y - 2.42, 0.018));
    col = mix(col, vec3(0.02, 0.02, 0.022) * lum + env * 0.05 * F, cadreV);
    // <<< DÉTAILS
    if (uVitre > 0.5 && impact.w > 0.006) {
      // Le choc éclate la baie voisine, en gardant ses montants.
      vec3 delta = p-impact.xyz;
      vec2 o = abs(n.x)>0.5 ? delta.zy : delta.xy;
      o.y -= 0.43;
      float rr = length(o);
      float a = atan(o.y, o.x + 1e-6) * 1.91 + id + 0.24*vnoise(o*18.0);
      float ray = 1.0 - smoothstep(0.0, 0.010 + rr*0.01, abs(fract(a + hash21(vec2(floor(a), id))*0.3)-0.5) * rr * 2.2);
      float r = rr + 0.05*vnoise(o*21.0+id);
      float rond = trait(r - 0.16, 0.006) + trait(r - 0.38, 0.007) * 0.7;
      float k = max(ray,rond)*(1.0-smoothstep(0.2,1.04,rr)) + 0.35*(1.0-smoothstep(0.0,0.12,rr));
      float extent = smoothstep(0.006,0.063,impact.w)*(1.0-cadreV);
      col = mix(col,vec3(0.55,0.57,0.58)*(lum+0.15)+env*0.2, sat(k)*extent*0.8);
      if (uVitre>1.5) col = mix(col,inside,extent*(1.0-smoothstep(0.18,0.35,r)));
    }
  } else if (m < 3.5) {
    col = env * vec3(0.78, 0.78, 0.80) * ao + SUN_E * spec * vis + vec3(0.04) * lum;
  } else if (m < 4.5) {
    // pneu : flanc mat, sculptures (crampons en chevrons pour la chargeuse)
    float r = length(p.yz - vec2(p.y > 0.0 ? 0.0 : 0.0));
    float pave = uType > 8.5 && uType < 9.5 ? raies(atan(p.y - 0.85, p.z) * 9.0 / 6.2832 + ax * 1.2 + uCarRoad.w * 1.43, 0.45, 0.3) : 1.0;
    col = vec3(0.022, 0.022, 0.024) * lum * (0.6 + 0.4 * pave) + env * 0.025 * F;
  } else if (m < 5.5) {
    // jante : acier peint clair, écrous
    col = mix(vec3(0.42, 0.42, 0.40), uPaint2 * 0.6 + 0.2, step(9.5, uType)) * lum + env * 0.25 * F + SUN_E * spec * vis * 0.5;
  } else if (m < 6.5) {
    col = vec3(0.022, 0.022, 0.024) * lum + env * 0.04 * F;
  } else if (m < 7.6) {
    // phares ; 7.3 : clignotants et feux de gabarit, orange ; 7.5 : girouette du bus
    col = vec3(0.6, 0.6, 0.58) * lum * 0.4 + env * 0.5 * F;
    col += vec3(1.0, 0.92, 0.78) * (0.12 + 4.0 * uPhares);
    if (m > 7.2 && m < 7.4) col = vec3(0.55, 0.22, 0.02) * lum * 0.8 + vec3(1.0, 0.45, 0.05) * (0.05 + 2.0 * uPhares) + env * 0.3 * F;
    // >>> DÉTAILS girouette : nom de la ligne en diodes orange
    if (m > 7.45) {
      int liv = int(floor(id * 4.0));
      float tx = texteC(-p.x, p.y, vec2(0.0, 2.92), liv == 1 ? 9 : (liv == 2 ? 13 : 8), 0.15);
      vec2 dg = fract(vec2(p.x, p.y) / 0.03) - 0.5;
      col = vec3(0.012) + vec3(1.0, 0.55, 0.10) * (0.5 + 2.5 * uPhares) * tx * smoothstep(0.5, 0.3, length(dg));
    }
    // <<< DÉTAILS
  } else if (m < 8.5) {
    col = vec3(0.19, 0.010, 0.010) * lum + vec3(1.0, 0.045, 0.02) * (0.02 + 0.85 * uPhares + 5.5 * uCarState.x);
    col += env * 0.2 * F;
  } else if (m < 9.5) {
    // citerne inox poli : grand reflet net
    // inox brossé : le reflet s'étire le long de la cuve ; on y lit l'horizon (ciel clair au-dessus, rue sombre au-dessous)
    float brosse = 0.96 + 0.04 * vnoise(vec2(atan(p.x, p.y - 2.08) * 40.0, p.z * 0.6));
    vec3 Rh = normalize(vec3(R.x, R.y * 0.6 + 0.10, R.z));
    vec3 envB = mix(envL(R, 5.0), envL(Rh, 2.0), 0.6);
    float ciel = smoothstep(-0.02, 0.06, Rh.y);
    vec3 fill = mix(ambient(vec3(0.0, -1.0, 0.0)) * 0.5, ambient(vec3(0.0, 1.0, 0.0)) * 2.0 + SUN_E * 0.06, ciel) * (0.6 + 0.4 * ao);
    col = vec3(0.50, 0.51, 0.52) * lum * brosse + (envB * 0.55 + fill * 0.45) * vec3(0.72, 0.74, 0.77) * (0.45 + 0.55 * F) + SUN_E * spec * vis * 0.8;
    // >>> DÉTAILS bande peinte à la couleur de la cabine, nom en lettres claires (sauf une livrée : cuve nue, nom sombre)
    {
      int liv = int(floor(id * 4.0));
      float qy = p.y - 2.08, sd = p.x >= 0.0 ? 1.0 : -1.0;
      if (ax > 0.55 && p.z > -4.05 && p.z < 2.9) {
        float bande = step(0.12, qy) * step(qy, 0.48) * step(float(liv), 2.5);
        col = mix(col, uPaint * lum + env * F * 0.4, bande);
        float tx = texteC(sd * p.z, qy, vec2(sd * -0.6, 0.30), liv == 3 ? 6 : 11, 0.22);
        col = mix(col, (liv == 3 ? vec3(0.015) : vec3(0.82, 0.80, 0.74)) * lum, tx);
      }
    }
    // <<< DÉTAILS
  } else if (m < 10.5) {
    // gyrophares : rouge et blanc qui tournent
    float ph = fract(uTime * 2.2 + step(0.0, p.x) * 0.5);
    vec3 c0 = p.x > 0.0 ? vec3(1.0, 0.05, 0.03) : vec3(1.0, 0.92, 0.85);
    if (uType > 8.5 && uType < 9.5) { c0 = vec3(1.0, 0.42, 0.02); ph = fract(uTime * 1.6 + atan(p.x - 0.55, p.z + 0.40) / 6.2832); }      // DÉTAILS
    col = c0 * (0.25 + uCarState.y * 9.0 * smoothstep(0.55, 0.45, abs(ph - 0.5) * 2.0 - 0.2)) + env * 0.3 * F;
  } else if (m < 11.5) {
    col = vec3(0.34, 0.35, 0.36) * lum + env * 0.18 * F + SUN_E * spec * vis * 0.3;
    if (uType > 7.5 && uType < 8.5 && ax > 1.2) col *= 0.75 + 0.25 * raies(p.y / 0.05, 0.75, 0.05);      // rideaux à lames
    // >>> DÉTAILS coffres des pompiers : séparations et poignées ; plateaux du porte-voitures : tôle perforée
    if (uType > 7.5 && uType < 8.5 && ax > 1.2) {
      float zl = fract((p.z + 4.42) / 1.65) * 1.65;
      col *= 1.0 - 0.8 * max(trait(zl - 0.02, 0.025), step(rect(vec2(zl, p.y), vec2(0.82, 1.30), vec2(0.16, 0.025)), 0.0));
    }
    if (uType > 6.5 && uType < 7.5 && abs(n.y) > 0.6) col *= 1.0 - 0.6 * step(length(fract(p.xz / 0.12) - 0.5), 0.22) * sat(0.03 / max(gPx, 1e-4) - 1.0);
    // <<< DÉTAILS
  } else if (m < 12.5) {
    // toupie : bandes en spirale, qui tournent
    float ang = atan(p.x, p.y - 2.6);
    float sp = fract((ang / 6.2832) * 2.0 + p.z * 0.24 + uCarState.w);
    vec3 base = mix(uPaint, uPaint2, step(0.80, sp));      // DÉTAILS : spirales fines plutôt que deux grands aplats
    col = base * lum + env * (0.04 + 0.9 * F) * 0.8 + SUN_E * spec * vis * 0.7;
    /* >>> DÉTAILS béton séché vers l'ouverture */ col = mix(col, vec3(0.42, 0.41, 0.38) * lum, smoothstep(0.62, 0.78, vnoise(vec2(atan(p.x, p.y - 2.6) * 3.0, p.z * 2.5)) * 0.5 + vnoise(p.xz * 14.0 + p.y * 3.0) * 0.3 + sat((-p.z - 2.0) / 2.0) * 0.45) * 0.8 * step(p.z, -0.5)); /* <<< DÉTAILS */
  } else if (m < 13.5) {
    col = vec3(0.70, 0.22, 0.02) * lum;
    col = mix(col, vec3(0.01) * lum, trait(p.y - 2.10 + step(p.z, -5.0) * 0.20, 0.006));
  } else if (m > 14.5) {
    // calandre : lames chromées horizontales sur fond noir, liseré
    float lame = raies(p.y / 0.085, 0.42, 0.085);
    col = mix(vec3(0.012) * lum, env * vec3(0.75, 0.75, 0.77) * ao + SUN_E * spec * vis, lame);
  } else {
    float use = vnoise(p.xz * 9.0) * 0.6 + vnoise(p.yz * 23.0) * 0.4;
    col = mix(uPaint * 0.8, vec3(0.22, 0.20, 0.18), smoothstep(0.35, 0.75, use) * step(p.y, 1.2)) * lum + env * 0.06 * F;
  }
  // >>> DÉTAILS salissure : poussière remontant du bas, coulures verticales, rouille sur les tôles et le châssis ; propre à chaque véhicule
  if (m < 1.5 || (m > 5.5 && m < 6.5) || (m > 10.5 && m < 11.5) || (m > 13.5 && m < 14.5)) {
    float sale = 0.35 + 0.65 * fract(id * 13.7);
    float bas = 1.0 - smoothstep(0.25, 1.15 + 0.55 * vnoise(vec2(p.z * 1.3, p.x)), p.y);
    float coul = smoothstep(0.62, 0.86, vnoise(vec2((p.z + p.x) * 7.0, p.y * 0.55))) * (1.0 - smoothstep(0.6, 3.6, p.y));
    col = mix(col, vec3(0.14, 0.115, 0.085) * lum, sat(bas * 0.62 + coul * 0.28) * sale);
    float rouille = smoothstep(0.70, 0.88, vnoise(p.zy * 5.0 + p.x) * 0.7 + vnoise(p.zy * 19.0) * 0.3) * (1.0 - smoothstep(0.4, 1.6, p.y)) * sale;
    col = mix(col, vec3(0.20, 0.075, 0.025) * lum, rouille * 0.7);
  }
  // <<< DÉTAILS
  // suie d'un engin qui a brûlé
  if (uSuie > 0.0) col = mix(col, vec3(0.012, 0.011, 0.010) * (lum * 0.6 + 0.1), uSuie * (0.6 + 0.4 * vnoise(p.xz * 3.0 + p.y)));
  if (n.y < -0.6) col *= mix(0.15, 1.0, smoothstep(0.35, 1.30, wp.y));
  vec4 cp = uViewProj * vec4(wp, 1.0);
  gl_FragDepth = clamp(cp.z / cp.w * 0.5 + 0.5, 0.0, 1.0);
  col += strikeLight(wp, nW, V);
  o = enc(applyHaze(col, rdW, length(wp - uCam)), 1.0);
}
`;
// <<< ENGINS
