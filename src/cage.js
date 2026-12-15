// >>> CAGE cage de déformation persistante : la forme d'ensemble de la caisse, en plus des zones de froissement et des bosses.
// Idée (pas de code repris) : github.com/aphix/crush-stream. Chaque face de la caisse a une loi de résistance F = W·(y0 + k·d + q·d²)
// (W poids du véhicule, d profondeur déjà écrasée). Un choc ne fait céder la face que si l'effort qu'il porte dépasse sa résistance
// du moment ; l'énergie qui reste fait avancer d, pour toujours, choc après choc. Les profondeurs des faces deviennent des paramètres
// de forme : châssis plié en banane (flancs), pavillon écrasé de travers et caisse vrillée (toit), nez qui plonge et capot qui se
// soulève en accordéon (avant), queue qui s'affaisse (arrière). Ils déforment l'espace de la carrosserie : le même champ de
// déplacement sert au tracé (sh_car.js, déplacement inverse), au maillage du joueur (sh_carmesh.js, déplacement direct) et à la
// forme de collision (crash_phys.js), pour qu'on se touche là où on se voit. Rien n'est calculé hors des chocs. ?cage=0 coupe tout.
//
// Pour les engins (à brancher par la fusion, sh_engin.js n'est pas touché ici) : cageCede(X, face, E, info) marche pour tout corps
// qui a X.m et X.dm ; dans le nuanceur d'engin, ajouter CAGE_GLSL, les uniformes uCage0..2 (posés par cagePose), et au début de la
// distance : `if (uCage2.w > 0.5) p -= cageOff(p - cageOff(p));`, et multiplier le PAS de la marche (pas la distance : sinon des
// éclats au contact) par uCage2.z, comme sh_car.js. Côté collision, crash_phys.js carSdf a une branche engin : y faire le même déplacement. Les longueurs de l'engin changent :
// passer à cageOff des z mis à l'échelle (p.z * 2.3 / demi-longueur) suffit pour une première version.

export const CAGE_ON = new URLSearchParams(location.search).get('cage') === '1';      // RETOUR-EN-LIGNE : la déformation d'ensemble est coupée (les bosses d'origine suffisent, et la caisse ne sort plus de sa boîte) ; ?cage=1 pour la revoir

// >>> CAGE engins : même cage que les voitures, dans un repère mis à l'échelle de la caisse de l'engin (x : demi-largeur → 0,95 ;
// y : hauteur → 1,30 ; z : demi-longueur → 2,3, centrée). Les déplacements restent en mètres. R : raideur sur le poids (un bus et une
// remorque se cabossent, une chargeuse reste raide), C : profondeurs maxi ; par face si besoin (avant, arriere, gauche, droite, toit).
export const CAGE_TYPES = {
  defaut:     { R: 1.0,  C: 1.0 },
  pickup:     { R: 0.9,  C: 1.0 },
  fourgon:    { R: 0.7,  C: 1.15 },
  bus:        { R: 0.45, C: 1.35, toit: 1.2 },
  semi:       { R: 1.1,  C: 0.85, toit: 0.7 },          // la cabine du tracteur
  remorque:   { R: 0.40, C: 1.45 },                      // caisse de tôle : elle se plie, la cabine se déforme à part (corps séparé)
  citerne:    { R: 0.55, C: 1.25, toit: 1.4 },           // la cuve s'écrase et se fend (le feu fait le reste)
  porte:      { R: 0.75, C: 1.0, toit: 0.6 },
  pompiers:   { R: 0.85, C: 1.0 },
  chargeuse:  { R: 3.2,  C: 0.35 },                      // engin de chantier : presque rien
  betonniere: { R: 1.5,  C: 0.7 },
};
export function cageEchelle(g) {
  if (!g._cs) { const hl = Math.max(0.5, (g.z1 - g.z0) * 0.5); g._cs = [0.95 / Math.max(0.5, g.hx), 1.30 / Math.max(0.8, g.hy), 2.3 / hl, (g.z0 + g.z1) * 0.5]; }
  return g._cs;
}
// le déplacement en un point (x, y, z) du repère de l'engin
export function cageOffE(C, g, x, y, z, o) {
  const S = cageEchelle(g);
  return cageOff(C, x * S[0], y * S[1], (z - S[3]) * S[2], o);
}
// <<< CAGE

// y0 : effort de cession à vide (en poids du véhicule) ; k, q : durcissement ; cap : profondeur maxi (m) ; part : part de l'énergie
// du choc que la structure d'ensemble prend (le reste est déjà pris par les froissements et les bosses).
const FACES = {      // 9 déc. : Lovis veut l'effet doublé → limites ×2 et résistances baissées (y0 ÷2, k ÷4, q ÷8) pour que l'écrasement y arrive
  avant:  { y0: 12, k: 30, q: 52, cap: 0.45, part: 0.22 },
  arriere:{ y0: 10, k: 28, q: 48, cap: 0.28, part: 0.22 },
  gauche: { y0: 4.5, k: 15, q: 28, cap: 0.55, part: 0.55 },
  droite: { y0: 4.5, k: 15, q: 28, cap: 0.55, part: 0.55 },
  toit:   { y0: 1.1, k: 5.5, q: 11, cap: 0.48, part: 0.85 },
};
const COURSE = 0.20;      // course d'un choc (m) : effort moyen estimé = 2E / course

export function cageNeuve() {
  return { d: { avant: 0, arriere: 0, gauche: 0, droite: 0, toit: 0 }, zg: 0, zd: 0, toitG: 0, toitD: 0, vrille: 0, nez: 0, nezX: 0, queue: 0, pas: 1, on: false };
}
const U = (F, d) => F.y0 * d + F.k * d * d / 2 + F.q * d * d * d / 3;      // énergie stockée / W

// Le choc d'énergie E (J) sur la face `face` du corps X. info : { z (m, le long de la caisse), cote (-1 gauche, 1 droit), biais (-1…1) }.
// Renvoie la profondeur gagnée (m).
export function cageCede(X, face, E, info = {}) {
  if (!CAGE_ON || !X.dm || !(E > 0)) return 0;
  if (window.__cageLog) window.__cageLog.push([face, Math.round(E), info.cote || 0]);      // essais
  const C = X.dm.cage || (X.dm.cage = cageNeuve()), F0 = FACES[face];
  // >>> CAGE engins : raideur (R, sur le poids) et profondeur maxi (C) propres au type, voir CAGE_TYPES
  const T = X.eng ? CAGE_TYPES[X.eng] || CAGE_TYPES.defaut : null, F = T ? { y0: F0.y0, k: F0.k, q: F0.q, cap: F0.cap * T.C * (T[face] || 1), part: F0.part } : F0;
  // <<< CAGE
  const W = (X.m || 1400) * 9.81 * (T ? T.R : 1), d0 = C.d[face];
  if (d0 >= F.cap) return 0;
  // seuil : l'effort du choc doit dépasser la résistance actuelle de la face
  const effort = 2 * E / COURSE, resiste = W * (F.y0 + F.k * d0 + F.q * d0 * d0);
  if (effort <= resiste) return 0;
  // la part d'énergie au-delà du seuil fait avancer d (Newton sur U, croissante)
  const cible = U(F, d0) + F.part * E * (1 - resiste / effort) / W;
  let d = d0 + 0.02;
  for (let i = 0; i < 8; i++) { const f = U(F, d) - cible, fp = F.y0 + F.k * d + F.q * d * d; d -= f / fp; if (d < d0) d = d0; }
  d = Math.min(F.cap, d);
  const g = d - d0;
  if (g < 1e-4) return 0;
  C.d[face] = d;
  if (face === 'avant') { C.nez = d; C.nezX += ((info.biais || 0) * d * 0.55 - C.nezX) * 0.6; }
  else if (face === 'arriere') C.queue = d;
  else if (face === 'gauche') { C.zg = d0 > 0 ? (C.zg * d0 + (info.z || 0) * g) / d : (info.z || 0); }
  else if (face === 'droite') { C.zd = d0 > 0 ? (C.zd * d0 + (info.z || 0) * g) / d : (info.z || 0); }
  else if (face === 'toit') {
    const s = info.cote || 0;      // le coin qui touche s'écrase plus ; la caisse vrille dans le sens du roulé
    if (s > 0) C.toitD = Math.min(F.cap, C.toitD + g * 1.3); else if (s < 0) C.toitG = Math.min(F.cap, C.toitG + g * 1.3);
    else { C.toitD += g * 0.5; C.toitG += g * 0.5; }
    C.vrille = Math.max(-0.10, Math.min(0.10, C.vrille + s * g * 0.30));
    if (T) C.vrille *= 0.35;      // CAGE engins : un châssis de camion vrille peu
  }
  // pas de marche du tracé : le champ déforme l'espace, la distance doit rester prudente
  const gl = C.d.gauche, dr = C.d.droite;
  C.pas = 1 / (1 + 1.4 * (gl + dr) + 1.2 * Math.abs(C.toitG - C.toitD) + 0.6 * (C.toitG + C.toitD) + 2.4 * Math.abs(C.vrille) + 1.8 * C.nez + 1.2 * Math.abs(C.nezX) + 1.6 * C.queue);
  C.on = true;
  X.dm.any = true;
  return g;
}

// Le champ de déplacement, en JS (le même que CAGE_GLSL). p dans le repère de la voiture (x à droite, y en haut depuis le sol, z vers l'avant).
const ex = (z, c, w) => { const t = (z - c) / w; return Math.exp(-t * t); };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function cageOff(C, x, y, z, o) {
  const wl = ss(0.9, -0.9, x), wr = 1 - wl;
  // flancs : la tôle rentre, et le châssis plie en banane (l'autre flanc suit à 40 %) ; plus fort à hauteur de portière
  const ceinture = 0.55 + 0.45 * ex(y, 0.62, 0.40);
  const bl = C.d.gauche * ex(z, C.zg, 1.25) * ceinture, br = C.d.droite * ex(z, C.zd, 1.25) * ceinture;
  let ox = bl * (0.40 + 0.60 * wl) - br * (0.40 + 0.60 * wr), oy = 0, oz = 0;
  // pavillon écrasé d'un côté : il descend et se couche vers le côté écrasé
  const top = ss(0.80, 1.35, y);
  oy -= top * (C.toitG * wl + C.toitD * wr);
  ox += top * (C.toitD - C.toitG) * 0.35;
  // nez qui plonge, capot qui se soulève en accordéon au milieu, nez poussé de côté
  const fz = ss(0.5, 2.45, z);
  oy -= C.nez * fz * fz * 0.9;
  oy += C.nez * 0.55 * ex(z, 1.55, 0.22) * ss(0.60, 0.95, y) * (1 - ss(0.55, 0.95, Math.abs(x)));
  ox += C.nezX * fz * fz;
  // queue qui s'affaisse
  const rz = ss(-0.8, -2.45, z);
  oy -= C.queue * rz * rz * 0.8;
  // vrille autour de l'axe de la caisse
  if (C.vrille) {
    const a = C.vrille * Math.max(-1, Math.min(1, z / 2.3)), qx = x, qy = y - 0.7, c = Math.cos(a), s = Math.sin(a);
    ox += qx * c - qy * s - qx; oy += qx * s + qy * c - qy;
  }
  o[0] = ox; o[1] = oy; o[2] = oz;
  return o;
}

// Uniformes du nuanceur (12 nombres) : uCage0 (gauche : profondeur, z ; droite : profondeur, z), uCage1 (toit gauche, toit droit,
// vrille, nez), uCage2 (nez de côté, queue, pas, 1 si active).
export function cagePose(prog, X) {
  if (!CAGE_ON) return;
  /* >>> CAGE engins : échelle du repère */ if (X && X.g) { const S = cageEchelle(X.g); prog.set('uCageS', S[0], S[1], S[2], S[3]); } /* <<< CAGE */
  const C = X && X.dm && X.dm.cage;
  if (!C || !C.on || window.__cageVue === 0) { prog.set('uCage2', 0, 0, 1, 0); return; }      // __cageVue = 0 : essais avant/après sur la même scène
  const M = window.__cageMask === undefined ? 15 : window.__cageMask;      // essais : 1 flancs, 2 toit, 4 nez, 8 queue
  const K = window.__cageK || 1, f = M & 1 ? K : 0, t = M & 2 ? K : 0, n = M & 4 ? K : 0, q = M & 8 ? K : 0;
  prog.set('uCage0', C.d.gauche * f, C.zg, C.d.droite * f, C.zd);
  prog.set('uCage1', C.toitG * t, C.toitD * t, C.vrille * t, C.nez * n);
  prog.set('uCage2', C.nezX * n, C.queue * q, window.__cagePas || C.pas, 1);
}

// Un état constant permet au pilote d'éliminer la déformation optionnelle
// de chaque pas du tracé lorsque le jeu utilise seulement les bosses.
export const CAGE_GLSL = !CAGE_ON ? `
const vec4 uCage2 = vec4(0.0, 0.0, 1.0, 0.0);
vec3 cageOff(vec3 p){ return vec3(0.0); }
` : `
uniform vec4 uCage0;      // CAGE flanc gauche : profondeur, z ; flanc droit : profondeur, z
uniform vec4 uCage1;      // CAGE pavillon gauche, pavillon droit, vrille, nez qui plonge
uniform vec4 uCage2;      // CAGE nez de côté, queue, pas de marche, 1 si active
float cageEx(float z, float c, float w){ float t = (z - c) / w; return exp(-t * t); }
vec3 cageOff(vec3 p){
  float wl = smoothstep(0.9, -0.9, p.x), wr = 1.0 - wl;
  float ceinture = 0.55 + 0.45 * cageEx(p.y, 0.62, 0.40);
  float bl = uCage0.x * cageEx(p.z, uCage0.y, 1.25) * ceinture, br = uCage0.z * cageEx(p.z, uCage0.w, 1.25) * ceinture;
  vec3 o = vec3(bl * (0.40 + 0.60 * wl) - br * (0.40 + 0.60 * wr), 0.0, 0.0);
  float top = smoothstep(0.80, 1.35, p.y);
  o.y -= top * (uCage1.x * wl + uCage1.y * wr);
  o.x += top * (uCage1.y - uCage1.x) * 0.35;
  float fz = smoothstep(0.5, 2.45, p.z);
  o.y -= uCage1.w * fz * fz * 0.9;
  o.y += uCage1.w * 0.55 * cageEx(p.z, 1.55, 0.22) * smoothstep(0.60, 0.95, p.y) * (1.0 - smoothstep(0.55, 0.95, abs(p.x)));
  o.x += uCage2.x * fz * fz;
  float rz = smoothstep(-0.8, -2.45, p.z);
  o.y -= uCage2.y * rz * rz * 0.8;
  if (uCage1.z != 0.0) {
    float a = uCage1.z * clamp(p.z / 2.3, -1.0, 1.0), c = cos(a), s = sin(a);
    vec2 q = vec2(p.x, p.y - 0.7);
    o.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c) - q;
  }
  return o;
}
`;
// <<< CAGE
