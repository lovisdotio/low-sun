// >>> MONDES
// Les trois nouveaux mondes, côté JavaScript : tracé de la route, profils du sol des deux côtés, hauteur du sol et murs (pour la
// conduite hors route, le crash et la casse), surfaces, décor (avec ses objets cassables), passants, voitures garées.
// Tout reste dans le repère de la route (abscisse s, écart d : positif à droite, côté ouvert ; négatif à gauche, côté bâti ou rocheux).
// MX vaut null pour la côte d'origine : world.js garde alors son propre code.
import { MONDE } from './monde.js';
import { NIVR } from './routes.js';      // DEMAIN-CARREFOURS : point d'un niveau pris en milieu de bloc

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function hashN(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function snoise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hashN(i) * (1 - u) + hashN(i + 1) * u) * 2 - 1; }
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const lin = (hex) => [0, 2, 4].map(i => Math.pow(parseInt(hex.slice(i + 1, i + 3), 16) / 255, 2.2));
const JCT = MONDE.JCT;
const CFG2 = { palmA: MONDE.palmA, palmB: MONDE.palmB };      // rangées d'arbres du monde (comme CFG de world.js)
const jctDist = (s) => { const j = Math.round(s / JCT); return j < 1 ? 1e9 : Math.abs(s - j * JCT); };
const jctNear = (s) => Math.max(1, Math.round(s / JCT)) * JCT;
const pick = (rng, a) => a[Math.floor(rng() * a.length)];
// interpolation linéaire d'un profil [d0, y0, d1, y1, …] (d croissant à droite, décroissant à gauche)
function interp(P, K, d) {
  const sg = P[2] >= P[0] ? 1 : -1;
  if ((d - P[0]) * sg <= 0) return P[1];
  for (let j = 0; j < K - 1; j++) {
    const a = P[j * 2], b = P[j * 2 + 2];
    if ((d - b) * sg <= 0) return b === a ? P[j * 2 + 3] : lerp(P[j * 2 + 1], P[j * 2 + 3], (d - a) / (b - a));
  }
  return P[K * 2 - 1];
}
const NEON = [[1.0, 0.16, 0.50], [0.10, 0.85, 1.0], [1.0, 0.55, 0.10], [0.62, 0.30, 1.0], [0.25, 1.0, 0.55], [1.0, 0.20, 0.18]];
const GRIS = [0.30, 0.30, 0.29], METAL = [0.07, 0.075, 0.08], BLANC = lin('#efeae0'), BOIS = lin('#7a5a3c');

// Mobilier commun : lampadaire (fût, bras, tête lumineuse au-dessus de la route), potence de feux d'un carrefour.
function lampadaire(w, s, d, y, sens, nuit, type = 'lampadaire') {
  w.objet(type, s, d);
  w.addBox(s, d, y, 0.16, 7.6, 0.16, 6, [0.08, 0.085, 0.09], 0.3);
  w.addBox(s, d - sens * 0.95, y + 7.5, 0.12, 0.12, 2.0, 6, [0.08, 0.085, 0.09], 0.3);
  w.addBox(s, d - sens * 1.85, y + 7.38, 0.34, 0.12, 0.60, nuit ? 5 : 6, nuit ? [0.55, 0.40, 0.22] : [0.55, 0.54, 0.50], 0.3);
  w.objet();
}
function feux(w, S) {
  for (const side of [-1, 1]) {
    const sp = S + 8.6 * side * -1;
    w.objet('feu', sp, 8.45 * side);
    w.addBox(sp, 8.45 * side, 0.16 * (side > 0 ? 1 : 0), 0.20, 6.3, 0.20, 6, METAL, 0.2);
    w.addBox(sp, 4.85 * side, 6.05, 0.14, 0.14, 7.2, 6, METAL, 0.2);
    for (const dd of [5.5, 1.9]) {
      w.addBox(sp, dd * side, 5.05, 0.30, 1.0, 0.34, 6, [0.035, 0.035, 0.035], 0.2);
      w.addBox(sp + 0.17 * side, dd * side, 5.12, 0.04, 0.20, 0.20, 5, [0.10, 1.0, 0.45], 0.2, 1);
    }
  }
  w.objet();
}
// Ponton carrossable dans l'axe de la rue transversale (tablier à y = 0, de d0 à 143 m, plate-forme au bout) : le chemin des voitures
// qui traversent. pil(s, d) donne le pied des piliers.
function ponton(w, S, d0, gris, garde, pil, lampe, deco) {
  const L = 143.2 - d0, dm = d0 + L / 2;
  w._jetee = true;
  w.addBox(S, dm, -0.42, 10.6, 0.42, L, 6, gris, 0.35);
  for (const o of [-5.15, 5.15]) {
    w.addBox(S + o, dm, 0.0, 0.30, 0.14, L, 6, [0.46, 0.44, 0.41], 0.4);
    w.addBox(S + o, dm, 0.14, 0.05, 0.95, L, 10, garde, 0.5);
  }
  for (let d = d0 + 8; d < 140; d += 14) for (const o of [-4.5, 4.5]) { const y0 = pil(S + o, d); if (y0 < -0.6) w.addBox(S + o, d, y0, 0.55, -0.42 - y0, 0.55, 6, [0.22, 0.21, 0.20], 0.3); }
  for (let i = 0; i * 20 + d0 + 10 < 140; i++) {
    const o = i % 2 ? -4.85 : 4.85, d = d0 + 10 + i * 20;
    w.objet('lampe', S + o, d);
    w.addBox(S + o, d, 0.14, 0.10, 4.4, 0.10, 6, [0.08, 0.085, 0.09], 0.3);
    w.addBox(S + o * 0.94, d, 4.5, 0.34, 0.30, 0.34, 5, lampe, 0.3);
  }
  w.objet();
  for (let d = d0 + 5; d < 142; d += 6) w.addBox(S, d, 0.0, 0.12, 0.012, 2.6, 6, [0.50, 0.49, 0.46], 0.4);
  const de = 143.2 + 11;
  w.addBox(S, de, -0.42, 30, 0.42, 22, 6, gris, 0.35);
  for (const [o, q] of [[-13, -9], [13, -9], [-13, 9], [13, 9], [0, 9]]) { const y0 = pil(S + o, de + q); if (y0 < -0.6) w.addBox(S + o, de + q, y0, 0.6, -0.42 - y0, 0.6, 6, [0.22, 0.21, 0.20], 0.3); }
  for (const o of [-14.9, 14.9]) w.addBox(S + o, de, 0.0, 0.05, 1.0, 22, 10, garde, 0.5);
  w.addBox(S, de + 10.9, 0.0, 30, 1.0, 0.05, 10, garde, 0.5);
  for (const o of [-10.2, 10.2]) w.addBox(S + o, de - 10.9, 0.0, 9.4, 1.0, 0.05, 10, garde, 0.5);
  if (deco) deco(de);
  w._jetee = false;
}
// sol et murs des pontons (mêmes cotes que la jetée de la côte)
function solPonton(s, d) { const jd = jctDist(s); return (jd < 5.3 && d < 143.2) || (jd < 15 && d >= 143.2 && d < 165.2); }
function murPonton(s, d, d0) {
  const jd = jctDist(s);
  if (jd > 16) return 0;
  let m = 0;
  if (d > d0 + 0.4 && d < 143.3 && jd > 4.95 && jd < 5.35) m = 1.1;
  if (d >= 143.1 && d < 165.3) {
    if (jd > 14.7 && jd < 15.1) m = 1.0;
    if (d < 143.5 && jd > 5.35 && jd < 15.1) m = 1.0;
    if (d > 164.9 && jd < 15.1) m = 1.0;
  }
  return m;
}
// passants qui marchent le long d'une bande (d0..d1), clés stables
function marcheurs(w, time, G, graine, n, d0, d1, yFn, kBase, vit = 1) {
  /* >>> COMPLET plus de monde à pied en qualité haute */ n = Math.round(n * (typeof window !== 'undefined' && window.__qual === 0 ? 1 : 1.35)); /* <<< COMPLET */
  const g0 = Math.floor(w.sStart / G), g1 = Math.floor(w.sEnd / G);
  for (let g = g0; g <= g1; g++) {
    const rng = mulberry32(g * 331 + graine);
    for (let i = 0; i < n; i++) {
      const u0 = rng() * G, seed = rng(), h = 1.56 + rng() * 0.34, lat = rng();
      const sp = (1.05 + rng() * 0.6) * (rng() < 0.5 ? 1 : -1) * (rng() < 0.1 ? 2.3 : 1) * vit;
      const s = g * G + (((u0 + sp * time) % G) + G) % G;
      if (s < w.sStart + 2 || s > w.sEnd - 2) continue;
      const d = lerp(d0, d1, lat), k = kBase + g * 8192 + i * 4;
      w.addPieton(k, s, d, yFn(s, d), h, seed, sp);
      if (seed > 0.6) w.addPieton(k + 1, s + 0.2, d + (d1 > d0 ? 0.62 : -0.62), yFn(s, d), 1.56 + seed * 0.3, seed * 0.77 + 0.11, sp);
    }
  }
}
// voitures garées le long du bord gauche (mêmes places que la côte : clé k, crash.parkedGone)
function garees(w, out, ok, seuil = 0.55) {
  const p = w.p;
  for (let k = Math.floor((p.s - 40) / 6.6); k <= Math.floor((p.s + 1460) / 6.6); k++) {
    if (hashN(k * 3.17 + 11) > seuil) continue;
    const s = k * 6.6 + 3.3;
    if (w.crash && w.crash.parkedGone.has(k)) continue;
    if (!ok(s)) continue;
    out.push({ s, d: -6.40 + (hashN(k * 1.3) - 0.5) * 0.18, paint: Math.floor(hashN(k * 7.7) * 8), shape: Math.floor(hashN(k * 5.1) * 4) });
  }
  return out;
}

// =====================================================================================================================
// NEON BAY : une avenue de nuit, presque droite, des tours éclairées à gauche, une voie express sur pilotis à droite au-dessus d'une
// esplanade, puis le quai et la baie. Carrefours à feux tous les 480 m, rues transversales tous les 120 m.
// =====================================================================================================================
const NB = {
  RK: 9, LK: 7, facades: true, poussiere: [0.30, 0.29, 0.30], boue: [0.10, 0.10, 0.12],
  curv(s, th) {
    const on = smooth(300, 520, s);
    let k = on * 0.0027 * snoise1(s / 610 + 2.3);
    k *= smooth(45, 115, jctDist(s));
    const e = th / 0.35; k -= 0.0030 * e * e * e;
    return clamp(k, -0.0042, 0.0042);
  },
  cs(s) { return Math.abs(((s + 60) % 120 + 120) % 120 - 60); },          // distance à la rue transversale la plus proche
  curbH(s) { return 0.16 * smooth(6.0, 9.0, this.cs(s)); },
  _R: new Float64Array(18), _L: new Float64Array(14),
  prof(side, s) {
    if (side > 0) {
      const P = this._R, fr = smooth(5.0, 11.0, jctDist(s));
      const v = [7.6, 0, 7.6, 0.16, 7.97, 0.16, 13, 0.16, 27, 0.16, 33.3, 0.16, 33.5, 0.16, 33.55, -2.8, 220, -4.0];
      for (let i = 0; i < 18; i++) P[i] = v[i];
      for (let j = 1; j <= 6; j++) P[j * 2 + 1] *= fr;
      return P;
    }
    const P = this._L, ch = this.curbH(s);
    const v = [-7.6, 0, -7.6, 1, -7.97, 1, -13.6, 1, -14.2, 1, -60, 1, -1300, 1];
    for (let i = 0; i < 14; i++) P[i] = i % 2 ? v[i] * ch : v[i];
    return P;
  },
  sol(w, s, d) {
    if (d > 7.6) {
      const fr = smooth(5.0, 11.0, jctDist(s));
      if (d < 33.5) return 0.16 * fr * smooth(7.6, 7.75, d);
      if (solPonton(s, d)) return 0;
      return d < 33.56 ? lerp(0.16 * fr, -2.8, (d - 33.5) / 0.06) : -2.8;
    }
    if (d < -7.6) return this.curbH(s) * smooth(7.6, 7.75, -d);
    return 0;
  },
  mur(w, s, d) {
    if (d < -14.0) return this.cs(s) < 7 ? 0 : 30;
    if (d > 15.2 && d < 24.8) {                                            // piliers de la voie express
      const u = Math.abs(((s % 32) + 32) % 32 - 16);
      if (u < 0.6 && (Math.abs(d - 16) < 0.6 || Math.abs(d - 24) < 0.6) && jctDist(s) > 12) return 10;
    }
    if (d > 33.0 && d < 33.45 && jctDist(s) > 6) return 1.0;               // garde-corps du quai
    if (d > 33.5) return murPonton(s, d, 33.5);
    return 0;
  },
  surface(w, s, d) { return d > 33.56 && !solPonton(s, d) ? 3 : 0; },
  plafond(s, d) { return d > 12.9 && d < 27.1 ? 10.0 : 1e9; },
  genLeft(w, b) {
    const rng = mulberry32(b * 9973 + 171), S0 = b * 120, dF = -14.2, nuit = true;
    const PIERRE = [lin('#3a3638'), lin('#2c2f36'), lin('#4a3c36'), lin('#2a2a2e'), lin('#5a4a44'), lin('#363c44')];
    let s = S0 + 10 + rng() * 2;
    for (let g = 0; g < 8 && s < S0 + 104; g++) {
      let wd = 16 + rng() * 14; if (s + wd > S0 + 110) wd = S0 + 110 - s;
      if (wd < 10) break;
      const sc = s + wd / 2, floors = 2 + Math.floor(rng() * 3), H = floors * 3.3 + 0.9, depth = 13 + rng() * 4, col = pick(rng, PIERRE), seed = rng();
      w.objet('immeuble', sc, dF);
      w.addBox(sc, dF - depth / 2, 0, wd, H, depth, rng() < 0.5 ? 0 : 1, col, seed, floors, Math.floor(rng() * 6));
      w.objet();
      // enseignes : bandeau lumineux au-dessus de la vitrine, enseigne en drapeau verticale, néons
      w.objet('enseigne', sc, dF);
      const nc = pick(rng, NEON);
      w.addBox(sc + (rng() - 0.5) * wd * 0.3, dF + 0.06, 3.0, wd * (0.45 + rng() * 0.35), 0.5, 0.08, 5, nc.map(c => c * 0.55), 0.5);
      w.objet('neon', sc, dF);
      if (rng() < 0.85) {
        const ns = sc + (rng() - 0.5) * wd * 0.6, hh = 3.5 + rng() * 5.5, c2 = pick(rng, NEON);
        w.addBox(ns, dF + 0.9, 3.8, 0.16, hh, 1.5, 18, c2, rng());
        w.addBox(ns, dF + 0.3, 3.8 + hh * 0.5, 0.08, 0.08, 0.6, 6, METAL, 0.2);
      }
      w.objet('auvent', sc, dF);
      if (rng() < 0.5) w.addBox(sc + (rng() - 0.5) * wd * 0.3, dF + 0.85, 2.45, wd * 0.5, 0.12, 1.6, 8, pick(rng, [lin('#5a1830'), lin('#14384a'), lin('#3a1850')]), rng());
      w.objet();
      // tour derrière le socle
      if (rng() < 0.8) {
        const tf = 14 + Math.floor(rng() * 30), st = rng() < 0.55 ? 2 : 3, TH = tf * (st === 2 ? 3.6 : 3.3) + 2, td = 16 + rng() * 10;
        const tc = st === 2 ? pick(rng, [lin('#2a3a4a'), lin('#3a3044'), lin('#24343a'), lin('#40404a')]) : lin('#8a8890');
        w.addBox(sc, dF - depth - 2 - td / 2, 0, wd * 0.9, TH, td, st, tc, rng(), tf, 0);
        if (rng() < 0.6) w.addBox(sc, dF - depth - 2 - td / 2, TH, 0.3, 6 + rng() * 8, 0.3, 6, METAL, 0.2);
        if (rng() < 0.7) w.addBox(sc, dF - depth - 2.2, TH - 3 - rng() * 6, wd * 0.6, 2.2, 0.2, 18, pick(rng, NEON), rng());
      }
      w.addBox(sc + (rng() - 0.5) * wd * 0.5, dF - depth * 0.4, H, 2.0, 1.4, 2.0, 6, [0.12, 0.12, 0.13], rng());
      s += wd + 0.6 + rng() * 1.5;
    }
    // troisième ligne : très hautes tours, feux d'obstacle
    for (let i = 0; i < 2; i++) {
      const sc = S0 + rng() * 120, tf = 30 + Math.floor(rng() * 34), H = tf * 3.5 + 2, st = rng() < 0.6 ? 2 : 3;
      const dc = -70 - rng() * 140;
      w.addBox(sc, dc, 0, 24 + rng() * 16, H, 22 + rng() * 10, st, st === 2 ? pick(rng, [lin('#24303e'), lin('#30283c'), lin('#2c3c40')]) : lin('#7a7880'), rng(), tf, 0);
      w.addBox(sc, dc, H, 0.5, 14, 0.5, 6, METAL, 0.2);
      w.addBox(sc, dc, H + 14, 0.7, 0.7, 0.7, 5, [1.0, 0.05, 0.03], 0.2);
    }
    // trottoir : parcmètres, bornes, lampadaires, abribus
    for (let s2 = Math.ceil(S0 / 8) * 8; s2 < S0 + 120; s2 += 8) {
      if (this.cs(s2) < 11) continue;
      const y = this.curbH(s2);
      w.objet('parcmetre', s2 + 2, -8.18);
      w.addBox(s2 + 2, -8.18, y, 0.07, 1.12, 0.07, 6, METAL, 0.3);
      w.addBox(s2 + 2, -8.18, y + 1.12, 0.17, 0.24, 0.13, 5, [0.05, 0.25, 0.12], 0.3);
      w.objet('borne', s2 + 5, -8.35);
      if (((s2 / 8) % 7 + 7) % 7 === 3) w.addBox(s2 + 5, -8.35, y, 0.26, 0.64, 0.26, 6, [0.42, 0.05, 0.04], 0.3);
      w.objet();
    }
    for (let s2 = Math.ceil(S0 / 40) * 40; s2 < S0 + 120; s2 += 40) if (this.cs(s2 + 6) > 12) lampadaire(w, s2 + 6, -8.35, this.curbH(s2 + 6), -1, nuit);
    if (((b % 2) + 2) % 2 === 1) {
      const s2 = S0 + 30, y = this.curbH(s2);
      w.objet('abribus', s2, -9.3);
      for (const o of [-1.9, 1.9]) w.addBox(s2 + o, -8.9, y, 0.08, 2.4, 0.08, 6, METAL, 0.2);
      w.addBox(s2, -9.1, y + 2.4, 4.3, 0.10, 1.7, 6, [0.14, 0.15, 0.16], 0.2);
      w.addBox(s2, -9.75, y + 0.3, 4.0, 2.0, 0.05, 18, [0.85, 0.80, 0.95], 0.37);
      w.addBox(s2, -9.5, y, 2.6, 0.45, 0.40, 6, BOIS, 0.3);
      w.addPerson(s2 - 0.6, -9.2, y, 1.7, 0.31 + (b % 7) * 0.09, 0);
      w.addPerson(s2 + 1.1, -9.0, y, 1.62, 0.77 - (b % 5) * 0.11, 0);
      w.objet();
    }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) feux(w, S);
  },
  genRight(w, b) {
    const rng = mulberry32(b * 7127 + 55), S0 = b * 120, BETON = [0.16, 0.155, 0.15];
    // voie express sur pilotis : tablier en tronçons de 20 m, parapets à bande lumineuse, piliers, lampadaires
    for (let i = 0; i < 6; i++) {
      const s = S0 + i * 20 + 10;
      if (jctDist(s) < 14) {
        // au carrefour, le tablier passe au-dessus de la rue : mêmes boîtes, sans piliers
      }
      w.addBox(s, 20, 10.0, 20.4, 1.5, 14, 6, BETON, 0.3);
      w.addBox(s, 13.1, 11.5, 20.4, 1.05, 0.3, 6, [0.20, 0.20, 0.21], 0.4);
      w.addBox(s, 26.9, 11.5, 20.4, 1.05, 0.3, 6, [0.20, 0.20, 0.21], 0.4);
      w.addBox(s, 12.92, 11.92, 20.4, 0.10, 0.04, 5, [0.10, 0.65, 1.0], 0.4);
      w.addBox(s, 12.96, 9.95, 20.4, 0.08, 0.06, 5, [1.0, 0.18, 0.55], 0.4);
      w.addBox(s, 20, 11.5, 20.4, 0.01, 0.15, 6, [0.5, 0.5, 0.48], 0.4);
    }
    for (let s = Math.ceil(S0 / 32) * 32 + 16; s < S0 + 120; s += 32) {
      if (jctDist(s) < 12) continue;
      for (const d of [16, 24]) w.addBox(s, d, 0.16, 1.2, 9.9, 1.2, 6, [0.19, 0.185, 0.18], 0.3);
      w.addBox(s, 20, 8.6, 1.6, 1.4, 10.4, 6, [0.17, 0.165, 0.16], 0.3);
    }
    for (let s = Math.ceil(S0 / 30) * 30 + 15; s < S0 + 120; s += 30) {
      w.addBox(s, 13.3, 12.5, 0.12, 4.5, 0.12, 6, METAL, 0.3);
      w.addBox(s, 14.0, 16.9, 0.12, 0.12, 1.5, 6, METAL, 0.3);
      w.addBox(s, 14.6, 16.8, 0.5, 0.12, 0.3, 5, [0.75, 0.48, 0.22], 0.3);
    }
    // >>> ENV-A la voie express vit : voitures qui filent dans les deux sens (feux rouges vers l'avant, phares vers nous), un bus de nuit
    for (let i = 0; i < 4; i++) {
      const sd = rng(), sens = i < 2 ? 1 : -1, d = sens > 0 ? 16.6 + (i & 1) * 3.2 : 23.4 - (i & 1) * 3.2, v = (15 + rng() * 9) * sens, y = 11.5;
      const caisse = pick(rng, [[0.05, 0.05, 0.06], [0.30, 0.04, 0.05], [0.55, 0.45, 0.06], [0.06, 0.12, 0.22], [0.40, 0.40, 0.42]]);
      const bus = rng() < 0.12, L = bus ? 11 : 4.3, Hh = bus ? 3.0 : 1.35;
      w.addBox(S0 + 60, d, y, L, Hh, 1.85, 24, caisse, sd, v, 120);
      if (bus) w.addBox(S0 + 60, d - 0.94, y + 1.2, 10, 1.0, 0.02, 24, [3.0, 2.4, 1.4], sd, v, 120);
      w.addBox(S0 + 60 - sens * L * 0.5, d, y + 0.55, 0.06, 0.22, 1.6, 24, [6.0, 0.25, 0.12], sd, v, 120);
      w.addBox(S0 + 60 + sens * L * 0.5, d, y + 0.55, 0.06, 0.20, 1.5, 24, [6.0, 5.6, 4.6], sd, v, 120);
    }
    // guirlande d'ampoules entre les lampes du quai, qui respire doucement
    for (let i = 0; i < 6; i++) {
      const s = S0 + i * 20 + 10; if (jctDist(s) < 16) continue;
      for (let k = 0; k < 8; k++) { const t = (k + 0.5) / 8; w.addBox(s - 10 + t * 20, 32.9, 3.9 - 0.8 * Math.sin(Math.PI * t), 0.14, 0.14, 0.14, 25, pick(rng, [[1.0, 0.70, 0.40], [1.0, 0.30, 0.55], [0.35, 0.85, 1.0]]), rng(), 0.3, -1); }
    }
    // <<< ENV-A
    // grand panneau publicitaire lumineux sur la voie express, un bloc sur trois
    if (((b % 3) + 3) % 3 === 1) {
      const s = S0 + 40 + rng() * 40;
      w.addBox(s, 25, 12.5, 0.3, 4, 0.3, 6, METAL, 0.2);
      w.addBox(s, 24.4, 15.8, 14, 5.2, 0.3, 18, pick(rng, NEON), rng());
    }
    // trottoir : lampadaires au bord de la route, bancs, corbeilles, bornes de vélos
    for (let s = Math.ceil(S0 / 40) * 40 + 26; s < S0 + 120; s += 40) if (jctDist(s) > 12) lampadaire(w, s, 8.45, 0.16, 1, true);
    for (let i = 0; i < 3; i++) {
      const s = S0 + 10 + i * 40 + rng() * 10;
      if (jctDist(s) < 14) continue;
      w.objet('banc', s, 12.2);
      w.addBox(s, 12.1, 0.16, 1.9, 0.46, 0.50, 6, BOIS, rng());
      w.addBox(s, 12.38, 0.16, 1.9, 0.92, 0.08, 6, BOIS, rng());
      w.objet('corbeille', s + 2.2, 12.2);
      w.addBox(s + 2.2, 12.2, 0.16, 0.5, 0.85, 0.5, 6, [0.08, 0.10, 0.12], rng());
      w.objet();
    }
    // esplanade sous la voie express : échoppes lumineuses, bornes, jardinières
    if (rng() < 0.85) {
      const s = S0 + 20 + rng() * 80;
      if (jctDist(s) > 18) {
        const c = pick(rng, NEON);
        w.objet('kiosque', s, 20);
        w.addBox(s, 20, 0.16, 4.0, 2.6, 2.6, 6, [0.14, 0.13, 0.14], 0.6);
        w.addBox(s, 18.6, 2.2, 4.2, 0.12, 1.0, 8, [0.55, 0.06, 0.18], 0.4);
        w.addBox(s, 18.66, 2.8, 3.6, 0.6, 0.08, 18, c, rng());
        w.addBox(s, 18.7, 0.95, 3.4, 0.9, 0.05, 5, c.map(x => x * 0.25 + 0.15), 0.4);
        w.objet();
        for (let i = 0; i < 3; i++) w.addPerson(s - 1.4 + i * 1.3, 17.6, 0.16, 1.6 + rng() * 0.25, rng(), 0);
      }
    }
    for (let i = 0; i < 4; i++) {
      const s = S0 + 8 + i * 30 + rng() * 8;
      if (jctDist(s) < 14) continue;
      w.objet('bac', s, 28.5);
      w.addBox(s, 28.5, 0.16, 2.4, 0.6, 1.2, 6, [0.20, 0.19, 0.19], 0.4);
      w.addBox(s, 28.5, 0.76, 2.2, 0.7, 1.0, 7, [0.30, 0.12, 0.35], rng());
      w.objet();
    }
    // quai : garde-corps, bites d'amarrage, lampadaires bas, bateaux à quai
    for (let i = 0; i < 6; i++) {
      const s = S0 + i * 20 + 10;
      if (jctDist(s) < 16) continue;
      w.addBox(s, 33.25, 0.16, 19.6, 1.0, 0.05, 10, [0.55, 0.56, 0.58], 0.5);
    }
    for (let i = 0; i < 5; i++) {
      const s = S0 + i * 24 + 9;
      if (jctDist(s) < 14) continue;
      w.objet('lampe', s, 32.6);
      w.addBox(s, 32.6, 0.16, 0.10, 3.5, 0.10, 6, METAL, 0.3);
      w.addBox(s, 32.6, 3.62, 0.36, 0.36, 0.36, 5, [0.70, 0.60, 0.45], 0.3);
      w.objet();
    }
    if (rng() < 0.7) {
      const s = S0 + 15 + rng() * 90, d = 38 + rng() * 4;
      if (jctDist(s) > 30) {
        w.objet('bateau', s, d);
        w.addBox(s, d, -2.1, 11, 1.4, 3.4, 6, rng() < 0.5 ? BLANC : [0.06, 0.08, 0.12], 0.4);
        w.addBox(s - 1, d, -0.7, 5, 1.6, 2.6, 6, [0.85, 0.85, 0.82], 0.4);
        w.addBox(s - 1, d - 1.32, -0.3, 4.2, 0.6, 0.05, 5, [0.9, 0.7, 0.45], 0.4);
        w.addBox(s + 2, d, -0.7, 0.08, 9, 0.08, 6, [0.7, 0.7, 0.7], 0.4);
        w.addBox(s + 2, d, 8.1, 0.25, 0.25, 0.25, 5, [1.0, 1.0, 0.9], 0.4);
        w.objet();
      }
    }
    // bouées lumineuses et bateaux au loin
    if (rng() < 0.6) { const s = S0 + rng() * 120, d = 90 + rng() * 300; w.addBox(s, d, -1.9, 0.6, 1.6, 0.6, 5, rng() < 0.5 ? [1, 0.1, 0.05] : [0.1, 1, 0.3], 0.3); }
    if (rng() < 0.4) {
      const s = S0 + rng() * 120, d = 300 + rng() * 700;
      w.addBox(s, d, -2.2, 40, 4, 8, 6, [0.05, 0.05, 0.06], 0.3);
      w.addBox(s - 8, d, 1.8, 14, 6, 7, 6, [0.07, 0.07, 0.08], 0.3);
      for (let i = 0; i < 6; i++) w.addBox(s - 13 + i * 2.2, d - 3.55, 4.6, 0.8, 0.5, 0.05, 5, [0.9, 0.75, 0.5], 0.3);
    }
    // ponton du carrefour
    if (((b % 4) + 4) % 4 === 0 && b >= 4) {
      const S = S0;
      ponton(w, S, 33.5, [0.10, 0.10, 0.11], [0.60, 0.62, 0.66], () => -4.0, [0.70, 0.30, 0.85], (de) => {
        w.addBox(S, de + 5.5, 0.0, 12, 3.4, 7, 6, [0.12, 0.12, 0.14], 0.6);
        w.addBox(S, de + 1.95, 2.5, 11.4, 0.7, 0.1, 18, [0.1, 0.85, 1.0], 0.71);
        w.addBox(S, de + 1.9, 0.9, 10, 1.3, 0.06, 5, [0.55, 0.40, 0.25], 0.4);
        for (let i = 0; i < 5; i++) w.addPerson(S - 9 + i * 4.5, de - 6 + i * 0.7, 0.0, 1.6 + i * 0.05, 0.13 + i * 0.17, 0);
      });
    }
  },
  genPeople(w, time) {
    marcheurs(w, time, 2400, 7, 300, -8.4, -11.8, (s) => this.curbH(s), 0);
    marcheurs(w, time, 2400, 19, 200, 8.6, 12.6, () => 0.16, 3000000);
    marcheurs(w, time, 2400, 29, 140, 14.5, 31.5, () => 0.16, 6000000, 0.8);
  },
  parkedNear(w, out) { return garees(w, out, (s) => this.cs(s) > 10 && jctDist(s) > 13); },
};

// =====================================================================================================================
// HIGHPASS : une route de col en lacets, accrochée à une falaise (à gauche), au-dessus d'un alpage qui descend vers un lac glaciaire
// (à droite). Glissières, sapins, chalets, galeries pare-avalanche ; au carrefour, un belvédère sur pilotis au-dessus du vide.
// =====================================================================================================================
const AL = {
  RK: 12, LK: 16, maxArbres: 1100, penche: 0.25, poussiere: [0.80, 0.82, 0.84], boue: [0.20, 0.22, 0.12],
  curv(s, th) {
    if (s < 220) return 0;
    const L = 330, u = (s - 220) / L, i = Math.floor(u), f = u - i;
    const A = 0.0068 + 0.0052 * hashN(i * 7.13 + 2), sg = i % 2 ? 1 : -1;
    let k = sg * A * Math.pow(Math.sin(Math.PI * f), 2);
    k *= smooth(70, 150, jctDist(s));
    const e = th / 1.1; k -= 0.006 * e * e * e;
    return clamp(k, -0.0128, 0.0128);
  },
  curbH() { return 0.10; },
  hc(s) { return 0.72 + 0.56 * (snoise1(s / 230 + 7.7) * 0.5 + 0.5); },
  pente(s) { return 0.85 + 0.30 * (snoise1(s / 410 + 1.9) * 0.5 + 0.5); },
  // galerie pare-avalanche : 76 m tous les 1920 m (au milieu d'une boucle)
  galerie(s) { const u = ((s - 1380) % 1920 + 1920) % 1920; return s > 1000 && u < 76 ? 1 : 0; },
  _R: new Float64Array(24), _L: new Float64Array(32),
  prof(side, s) {
    if (side > 0) {
      const P = this._R, k = this.pente(s);
      const v = [7.6, 0, 7.6, 0.10, 8.2, 0.10, 9.1, 0.05, 9.6, -0.15, 13, -1.6, 22, -5.0, 38, -11, 65, -20, 110, -32, 170, -43, 300, -50];
      for (let i = 0; i < 24; i++) P[i] = v[i];
      for (let j = 4; j < 12; j++) P[j * 2 + 1] *= j < 11 ? k : 1;
      return P;
    }
    const P = this._L, h = this.hc(s), nl = smooth(7, 16, jctDist(s));
    const v = [-7.6, 0, -8.3, 0.10, -9.4, 0.18, -10.3, 2.2, -11.1, 4.6, -12, 7, -13.4, 10.5, -15, 14, -17.8, 19, -21, 24, -26, 31, -32, 38, -42, 48, -55, 58, -110, 88, -260, 140];
    for (let i = 0; i < 32; i++) P[i] = v[i];
    for (let j = 3; j < 16; j++) { P[j * 2 + 1] *= h * nl * (1 + 0.08 * snoise1(s / 17 + j * 5.1)); if (j > 8) P[j * 2] -= 1.0 * (snoise1(s / 23 + j * 2.7) + 1) * j / 10; }
    return P;
  },
  sol(w, s, d) {
    if (d > 7.6) {
      if (solPonton(s, d)) return 0;
      return interp(this.prof(1, s), this.RK, d);
    }
    if (d < -7.6) return interp(this.prof(-1, s), this.LK, d);
    return 0;
  },
  mur(w, s, d) {
    if (d < -10.0 && jctDist(s) > 7.5) return 14;
    if (this.galerie(s) && d > 8.75 && d < 9.25 && Math.abs(((s % 7) + 7) % 7 - 3.5) < 0.3) return 6;
    if (d > 9.0) return murPonton(s, d, 9.0);
    return 0;
  },
  surface(w, s, d) {
    if (d > 9.3 && !solPonton(s, d)) return this.sol(w, s, d) < MONDE.oceanY + 0.2 ? 3 : 1;
    return 0;
  },
  arbreIci(w, row, s) { return !this.galerie(s) || row; },
  plafond(s, d) { return this.galerie(s) && d > -10.5 && d < 9.4 ? 6.0 : 1e9; },
  genLeft(w, b) {
    const rng = mulberry32(b * 4513 + 9), S0 = b * 120;
    // balises à neige au bord gauche, panneaux à chevrons à l'extérieur des virages à droite
    for (let s = Math.ceil(S0 / 25) * 25; s < S0 + 120; s += 25) {
      if (jctDist(s) < 10) continue;
      w.objet('balise', s, -8.05);
      w.addBox(s, -8.05, 0.10, 0.07, 1.9, 0.07, 8, [0.85, 0.30, 0.04], 0.5);
      w.objet();
    }
    for (let s = S0 + 6; s < S0 + 120; s += 18) {
      const a = w.road.at(s, w._a);
      if (a.k > 0.0055 && jctDist(s) > 20) {
        w.objet('panneau', s, -8.6);
        w.addBox(s, -8.6, 0.10, 0.08, 1.1, 0.08, 6, METAL, 0.3);
        w.addBox(s, -8.55, 1.1, 0.06, 0.62, 0.9, 17, [0.85, 0.65, 0.05], 0.5);
        w.objet();
      }
    }
    // rochers tombés au pied de la falaise, blocs en saillie dans la paroi
    for (let i = 0; i < 4; i++) {
      const s = S0 + rng() * 120;
      if (jctDist(s) < 14) continue;
      const r = 0.6 + rng() * 1.4;
      w.addBox(s, -10.0 - r * 0.4, 0.05, r * 2.2, r * 1.3, r * 1.8, 12, [0.15, 0.145, 0.14], rng());
    }
    for (let i = 0; i < 5; i++) { rng(); rng(); rng(); rng(); rng(); }      // (blocs en saillie retirés : ils faisaient carton)
    // sapins sur le haut de la falaise et sur ses vires
    for (let i = 0; i < 9; i++) {
      const s = S0 + rng() * 120, d = -36 - rng() * 120;
      const y = interp(this.prof(-1, s), this.LK, d);
      w.addPalm(s, d, y - 0.5, 9 + rng() * 10, rng() * 6.28, 0, 0, 0.9 + rng() * 0.5);
    }
    // galerie pare-avalanche : toit sur la route, piliers côté vallée
    if (this.galerie(S0) || this.galerie(S0 + 119)) {
      for (let s = S0 + 2; s < S0 + 120; s += 7) {
        if (!this.galerie(s)) continue;
        w.addBox(s + 3.5, -0.6, 6.0, 7.05, 1.0, 20.2, 6, [0.42, 0.41, 0.39], 0.3);
        w.addBox(s + 3.5, -0.6, 7.0, 7.05, 0.6, 20.6, 7, [0.07, 0.10, 0.04], rng());
        const sp = Math.floor(s / 7) * 7 + 3.5;
        w.addBox(sp, 9.0, 0.10, 0.6, 5.9, 0.6, 6, [0.46, 0.45, 0.43], 0.3);
        w.addBox(s + 3.5, 9.0, 5.4, 7.05, 0.6, 0.7, 6, [0.44, 0.43, 0.41], 0.3);
      }
    }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) {
      feux(w, S);
      // fontaine et vieux mur dans l'entaille de la falaise
      for (const o of [-9, 9]) w.addBox(S + o, -20, 0, 4, 3.2, 14, 12, [0.46, 0.42, 0.38], 0.4);
    }
  },
  genRight(w, b) {
    const rng = mulberry32(b * 6151 + 3), S0 = b * 120, ROUGE = lin('#7a2a1c');
    // glissière : tronçons de 4 m (lisse + poteau), cassables ; interrompue au carrefour et sous la galerie
    for (let s = S0; s < S0 + 120; s += 4) {
      if (jctDist(s + 2) < 9 || this.galerie(s + 2)) continue;
      w.objet('glissiere', s + 2, 8.7);
      w.addBox(s + 2, 8.72, 0.42, 4.05, 0.34, 0.10, 16, [0.62, 0.63, 0.64], 0.9);
      w.addBox(s + 0.2, 8.82, 0.10, 0.12, 0.70, 0.12, 6, [0.30, 0.30, 0.31], 0.3);
      w.objet();
    }
    for (let s = Math.ceil(S0 / 25) * 25 + 12; s < S0 + 120; s += 25) {
      if (jctDist(s) < 10) continue;
      w.objet('balise', s, 9.25);
      w.addBox(s, 9.25, interp(this.prof(1, s), this.RK, 9.25), 0.07, 1.9, 0.07, 8, [0.85, 0.30, 0.04], 0.5);
      w.objet();
    }
    for (let s = S0 + 3; s < S0 + 120; s += 16) {
      const a = w.road.at(s, w._a);
      if (a.k < -0.0055 && jctDist(s) > 20 && !this.galerie(s)) {
        w.objet('panneau', s, 9.0);
        w.addBox(s, 9.05, 0.75, 0.06, 0.62, 0.9, 17, [0.85, 0.65, 0.05], 0.5);
        w.objet();
      }
    }
    const solD = (s, d) => interp(this.prof(1, s), this.RK, d);
    // granges et chalets sur l'alpage, murets de pierres sèches, bottes de foin
    if (rng() < 0.55) {
      const s = S0 + 20 + rng() * 80, d = 28 + rng() * 50, y = solD(s, d);
      if (jctDist(s) > 40) {
        const wd = 7 + rng() * 5, dp = 6 + rng() * 3, H = 3.2 + rng() * 1.5;
        w.objet('grange', s, d);
        w.addBox(s, d, y - 2.5, wd + 0.4, 2.7, dp + 0.4, 12, [0.48, 0.46, 0.43], 0.4);
        w.addBox(s, d, y + 0.2, wd, H, dp, 13, lin('#5a3c24'), rng());
        w.addBox(s, d, y + 0.2 + H, wd + 1.4, 2.6, dp + 1.6, 14, [0.20, 0.18, 0.17], rng());
        w.objet();
      }
    }
    for (let i = 0; i < 3; i++) {
      if (rng() > 0.5) continue;
      const s = S0 + rng() * 120, d = 15 + rng() * 40, y = solD(s, d);
      if (jctDist(s) < 20) continue;
      w.objet('botte', s, d);
      w.addBox(s, d, y - 0.1, 1.5, 1.3, 1.5, 7, [0.55, 0.45, 0.22], rng());
      w.objet();
    }
    if (rng() < 0.6) {
      const s = S0 + rng() * 90, d = 14 + rng() * 10;
      for (let j = 0; j < 8; j++) {
        const sj = s + j * 3.2, y = solD(sj, d + j * 0.4);
        if (jctDist(sj) < 14) continue;
        w.objet('barriere', sj, d + j * 0.4);
        w.addBox(sj, d + j * 0.4, y, 0.12, 1.1, 0.12, 6, BOIS, 0.3);
        w.addBox(sj + 1.6, d + j * 0.4, y + 0.85, 3.2, 0.10, 0.06, 6, BOIS, 0.3);
        w.addBox(sj + 1.6, d + j * 0.4, y + 0.45, 3.2, 0.10, 0.06, 6, BOIS, 0.3);
      }
      w.objet();
    }
    // forêt de sapins sur la pente, en bouquets
    const n = 10 + Math.floor(rng() * 14);
    for (let i = 0; i < n; i++) {
      const s = S0 + rng() * 120, d = 25 + Math.pow(rng(), 0.7) * 140;
      if (jctDist(s) < 12 && d < 150) continue;
      if (snoise1(s / 90 + d / 70) < -0.25) continue;
      w.addPalm(s, d, solD(s, d) - 0.3, 10 + rng() * 12, rng() * 6.28, 0, 0, 0.85 + rng() * 0.55);
    }
    // voiliers sur le lac
    if (rng() < 0.35) {
      const s = S0 + rng() * 120, d = 260 + rng() * 500;
      w.addBox(s, d, MONDE.oceanY - 0.1, 6, 0.9, 2, 6, BLANC, 0.4);
      w.addBox(s, d, MONDE.oceanY + 0.8, 2.6, 7, 0.1, 9, BLANC, 0.4);
    }
    // village et belvédère au carrefour
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      const S = S0;
      ponton(w, S, 9.0, [0.30, 0.29, 0.28], [0.30, 0.22, 0.14], (s, d) => solD(s, d), [0.95, 0.80, 0.55], (de) => {
        w.addBox(S - 6, de + 4, 0, 0.12, 6.5, 0.12, 6, [0.8, 0.8, 0.8], 0.3);
        w.addBox(S - 5.3, de + 4, 5.4, 1.4, 0.9, 0.04, 6, ROUGE, 0.3);
        w.addBox(S + 6, de + 6, 0, 0.12, 1.1, 0.12, 6, METAL, 0.3);
        w.addBox(S + 6, de + 6, 1.1, 0.25, 0.25, 0.7, 6, [0.15, 0.30, 0.22], 0.3);
        for (let i = 0; i < 6; i++) w.addPerson(S - 10 + i * 4, de + 3 + (i % 2) * 3, 0, 1.58 + i * 0.05, 0.21 + i * 0.13, 0);
      });
      // chalets du village, de part et d'autre de la rue du belvédère
      for (const [o, d] of [[-24, 18], [24, 20], [-36, 34], [38, 36], [-20, 48], [26, 56]]) {
        const s = S + o + (rng() - 0.5) * 4, y = solD(s, d), wd = 9 + rng() * 4, dp = 8 + rng() * 3, H = 5.5 + rng() * 2.5;
        w.objet('chalet', s, d);
        w.addBox(s, d, y - 4, wd + 0.6, 4.3, dp + 0.6, 12, [0.52, 0.50, 0.47], 0.4);
        w.addBox(s, d, y + 0.3, wd, H, dp, 13, lin('#6a4528'), rng());
        w.addBox(s, d, y + 0.3 + H, wd + 1.8, 3.4, dp + 2.0, 14, [0.24, 0.22, 0.21], rng());
        w.addBox(s, d - dp * 0.5 - 0.6, y + 2.6, wd * 0.8, 0.12, 1.2, 6, BOIS, 0.4);
        w.addBox(s, d - dp * 0.5 - 1.15, y + 2.7, wd * 0.8, 0.9, 0.05, 10, BOIS, 0.4);
        w.objet();
      }
      // chapelle
      { const s = S + 52, d = 24, y = solD(s, d);
        w.addBox(s, d, y - 3, 9, 3.2, 16, 12, [0.52, 0.50, 0.47], 0.4);
        w.addBox(s, d, y + 0.2, 7.5, 7.5, 13, 6, [0.86, 0.84, 0.80], 0.3);
        w.addBox(s, d, y + 7.7, 8.5, 3.6, 14, 14, [0.30, 0.22, 0.20], 0.3);
        w.addBox(s, d - 7.2, y + 0.2, 3.2, 14, 3.2, 6, [0.86, 0.84, 0.80], 0.3);
        w.addBox(s, d - 7.2, y + 14.2, 3.6, 5, 3.6, 14, [0.25, 0.30, 0.26], 0.3); }
    }
  },
  genPlus(w, sStart, sEnd) { /* rien de plus */ },
  genPeople(w, time) {
    marcheurs(w, time, 2400, 11, 60, 9.15, 9.35, (s, d) => interp(this.prof(1, s), this.RK, d), 0, 0.8);
    // promeneurs et pique-niques sur l'alpage
    const g0 = Math.floor(w.sStart / 2400), g1 = Math.floor(w.sEnd / 2400);
    for (let g = g0; g <= g1; g++) {
      const rng = mulberry32(g * 97 + 5);
      for (let i = 0; i < 120; i++) {
        const s = g * 2400 + rng() * 2400, d = 16 + rng() * 60, seed = rng(), h = 1.5 + rng() * 0.36, walk = rng() < 0.3 ? (rng() < 0.5 ? 0.9 : -0.9) : 0;
        if (s < w.sStart + 2 || s > w.sEnd - 2) continue;
        w.addPieton(g * 8192 + 4096 + i, s, d, interp(this.prof(1, s), this.RK, d), h, seed, walk);
      }
    }
    // villageois autour du carrefour
    const S = jctNear(w.p.s + 200);
    const rng = mulberry32(S * 3 + 1);
    for (let i = 0; i < 26; i++) {
      const s = S - 60 + rng() * 120, d = 10 + rng() * 30;
      if (s < w.sStart + 2 || s > w.sEnd - 2 || jctDist(s) < 6) continue;
      w.addPieton(9000000 + S + i, s, d, interp(this.prof(1, s), this.RK, d), 1.55 + rng() * 0.3, rng(), (rng() - 0.5) * 2);
    }
  },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 130, 0.5); },
};

// =====================================================================================================================
// RED MESA : une nationale du désert au coucher du soleil, longues lignes droites et grandes courbes, une paroi de canyon en grès
// à gauche, la plaine et ses mesas à droite ; tous les 960 m, un pont en arc franchit une gorge où coule une rivière.
// Au carrefour, une station-service et une entaille dans la paroi.
// =====================================================================================================================
const CA = {
  RK: 11, LK: 12, maxArbres: 520, poussiere: [0.62, 0.36, 0.22], boue: [0.30, 0.18, 0.11],
  pont(s) { return Math.floor(s / JCT) * JCT + JCT / 2; },
  gorge(s) { if (s < 300) return 0; const B = this.pont(s); return 1 - smooth(16, 48, Math.abs(s - B) + 5 * snoise1(s / 37)); },
  curv(s, th) {
    const on = smooth(260, 520, s);
    let k = on * 0.0032 * snoise1(s / 880 + 1.3);
    k *= smooth(80, 160, jctDist(s)) * smooth(110, 210, Math.abs(s - this.pont(s)));
    const e = th / 0.6; k -= 0.004 * e * e * e;
    return clamp(k, -0.0048, 0.0048);
  },
  curbH() { return 0; },
  W(s) { return 30 + 15 * snoise1(s / 260 + 4) + 3.5 * snoise1(s / 23 + 1.7); },
  hc(s) { return 0.75 + 0.55 * (snoise1(s / 330 + 9.1) * 0.5 + 0.5); },
  _R: new Float64Array(22), _L: new Float64Array(24),
  prof(side, s) {
    const g = this.gorge(s);
    if (side > 0) {
      const P = this._R;
      const v = [7.6, 0, 8.9, 0, 9.0, -0.12, 9.05, -0.18, 14, -0.3, 30, -0.2, 60, 0.4, 110, 1.6, 180, 4, 280, 9, 600, 22];
      for (let i = 0; i < 22; i++) P[i] = v[i];
      for (let j = 4; j < 11; j++) P[j * 2 + 1] += (1.2 + j * 0.5) * snoise1(s / (40 + j * 12) + j * 1.7);      // dunes et ondulations de la plaine
      if (g > 0) { P[5] = lerp(P[5], -1.9, g); for (let j = 3; j < 11; j++) P[j * 2 + 1] = lerp(P[j * 2 + 1], -36 + j * 0.3, g * (j < 9 ? 1 : 0.7)); }
      return P;
    }
    const P = this._L, Wd = this.W(s), h = this.hc(s), nl = smooth(8, 18, jctDist(s));
    const v = [-7.6, 0, -8.9, 0, -9.0, -0.12, -9.05, -0.18, -13, -0.25, -Wd + 2, 0.1, -Wd, 0.4, -Wd - 4, 9, -Wd - 10, 28, -Wd - 20, 52, -Wd - 45, 78, -520, 96];
    for (let i = 0; i < 24; i++) P[i] = v[i];
    for (let j = 7; j < 12; j++) { P[j * 2 + 1] *= h * nl * (1 + 0.16 * snoise1(s / 17 + j * 3.1)); P[j * 2] -= 3 * (snoise1(s / 29 + j * 1.3) + 1); }
    if (g > 0) { P[5] = lerp(P[5], -1.9, g); for (let j = 3; j < 12; j++) P[j * 2 + 1] = lerp(P[j * 2 + 1], -36 + j * 0.3, g * (j < 10 ? 1 : 0.6)); }
    return P;
  },
  sol(w, s, d) {
    if (Math.abs(d) <= 7.6) return 0;
    if (d > 0 && solPonton(s, d) && this.gorge(s) < 0.05) return 0;
    if (Math.abs(d) < 8.95 && this.gorge(s) > 0) return 0;
    return d > 0 ? interp(this.prof(1, s), this.RK, d) : interp(this.prof(-1, s), this.LK, d);
  },
  mur(w, s, d) {
    if (d < -(this.W(s) + 1.5) && jctDist(s) > 8.5) return 40;
    if (this.gorge(s) > 0.3 && Math.abs(d) > 8.55 && Math.abs(d) < 8.95) return 1.1;
    return 0;
  },
  surface(w, s, d) {
    if (Math.abs(d) < 9.05) return 0;
    if (this.sol(w, s, d) < MONDE.oceanY + 0.3) return 3;
    return solPonton(s, d) && this.gorge(s) < 0.05 ? 0 : 1;
  },
  arbreOk(row, s) { return jctDist(s) < 120 || hashN(Math.floor(s / 7) + row * 13) < 0.06; },
  arbreIci(w, row, s) { return this.gorge(s) < 0.01; },
  genLeft(w, b) {
    const rng = mulberry32(b * 3011 + 77), S0 = b * 120, VERT = [0.10, 0.17, 0.07];
    // cactus, broussailles, rochers sur le plancher du canyon
    for (let i = 0; i < 10; i++) {
      const s = S0 + rng() * 120, Wd = this.W(s), d = -10.5 - rng() * (Wd - 12);
      if (this.gorge(s) > 0.02 || jctDist(s) < 12) continue;
      const y = interp(this.prof(-1, s), this.LK, d), t = rng();
      if (t < 0.35) {
        const h = 2.2 + rng() * 3.5;
        w.objet('cactus', s, d);
        w.addBox(s, d, y, 0.55, h, 0.55, 15, VERT, rng());
        if (rng() < 0.8) { w.addBox(s + 0.7, d, y + h * 0.45, 0.9, 0.35, 0.35, 15, VERT, rng()); w.addBox(s + 1.05, d, y + h * 0.45, 0.36, h * 0.35, 0.36, 15, VERT, rng()); }
        if (rng() < 0.6) { w.addBox(s - 0.6, d, y + h * 0.3, 0.7, 0.3, 0.3, 15, VERT, rng()); w.addBox(s - 0.9, d, y + h * 0.3, 0.32, h * 0.3, 0.32, 15, VERT, rng()); }
      } else if (t < 0.75) {
        w.objet('haie', s, d);
        w.addBox(s, d, y - 0.05, 1.2 + rng() * 1.6, 0.5 + rng() * 0.6, 1.0 + rng() * 1.2, 7, [0.28, 0.24, 0.14], rng());
      } else {
        const r = 0.5 + rng() * 1.1;
        w.objet('rocher', s, d);
        w.addBox(s, d, y - 0.2, r * 2, r * 1.2, r * 1.6, 12, [0.50, 0.24, 0.14], rng());
      }
      w.objet();
    }
    // éboulis au pied de la paroi
    for (let i = 0; i < 4; i++) {
      const s = S0 + rng() * 120, Wd = this.W(s), d = -Wd - 1 - rng() * 3;
      if (this.gorge(s) > 0.02 || jctDist(s) < 16) continue;
      const r = 1.5 + rng() * 3;
      w.addBox(s, d, -0.2, r * 2.4, r * 1.4, r * 2, 12, [0.52, 0.25, 0.15], rng());
    }
    // poteaux de clôture et vieux panneau publicitaire
    for (let s = Math.ceil(S0 / 9) * 9; s < S0 + 120; s += 9) {
      if (this.gorge(s) > 0.02 || jctDist(s) < 14) continue;
      w.objet('barriere', s, -10.2);
      w.addBox(s, -10.2, -0.25, 0.10, 1.25, 0.10, 6, [0.30, 0.22, 0.15], 0.3);
      w.objet();
    }
    if (((b % 5) + 5) % 5 === 2) {
      const s = S0 + 60, d = -16;
      if (this.gorge(s) < 0.02) {
        w.objet('panneauPub', s, d);
        for (const o of [-3.5, 3.5]) w.addBox(s + o, d, -0.25, 0.25, 6.5, 0.25, 6, [0.28, 0.20, 0.14], 0.3);
        w.addBox(s, d, 3.4, 9, 3.6, 0.2, 18, [1.0, 0.45, 0.15], 0.83);
        w.objet();
      }
    }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) feux(w, S);
  },
  genRight(w, b) {
    const rng = mulberry32(b * 8191 + 13), S0 = b * 120, VERT = [0.10, 0.17, 0.07];
    const solD = (s, d) => interp(this.prof(1, s), this.RK, d);
    // poteaux électriques en bois et leurs fils
    for (let s = Math.ceil(S0 / 55) * 55; s < S0 + 120; s += 55) {
      if (this.gorge(s) > 0.02 || this.gorge(s + 55) > 0.02 || jctDist(s) < 14) continue;
      const y = solD(s, 14);
      w.objet('poteau', s, 14);
      w.addBox(s, 14, y, 0.28, 10.5, 0.28, 6, [0.24, 0.17, 0.11], 0.3);
      w.addBox(s, 14, y + 9.6, 0.2, 0.2, 3.2, 6, [0.24, 0.17, 0.11], 0.3);
      w.objet();
      for (const o of [-1.3, 0, 1.3]) for (let i = 1; i < 11; i++) {
        const t = i / 11;
        w.addBox(s + 55 * t, 14 + o, y + 9.85 - 2.2 * Math.sin(Math.PI * t), 5.0, 0.03, 0.03, 6, [0.02, 0.02, 0.02], 0.5);
      }
    }
    // cactus, broussailles, rochers sur la plaine
    for (let i = 0; i < 14; i++) {
      const s = S0 + rng() * 120, d = 10.5 + Math.pow(rng(), 0.8) * 110;
      if (this.gorge(s) > 0.02 || (jctDist(s) < 50 && d < 60)) continue;
      const y = solD(s, d), t = rng();
      if (t < 0.3) {
        const h = 2.4 + rng() * 4;
        w.objet('cactus', s, d);
        w.addBox(s, d, y, 0.6, h, 0.6, 15, VERT, rng());
        if (rng() < 0.85) { w.addBox(s + 0.75, d, y + h * 0.5, 1.0, 0.38, 0.38, 15, VERT, rng()); w.addBox(s + 1.1, d, y + h * 0.5, 0.4, h * 0.36, 0.4, 15, VERT, rng()); }
        if (rng() < 0.6) { w.addBox(s - 0.65, d, y + h * 0.35, 0.8, 0.34, 0.34, 15, VERT, rng()); w.addBox(s - 1.0, d, y + h * 0.35, 0.36, h * 0.3, 0.36, 15, VERT, rng()); }
      } else if (t < 0.8) {
        w.objet('haie', s, d);
        w.addBox(s, d, y - 0.05, 1.0 + rng() * 1.8, 0.45 + rng() * 0.6, 1.0 + rng() * 1.4, 7, [0.30, 0.26, 0.15], rng());
      } else {
        const r = 0.6 + rng() * 1.4;
        w.objet('rocher', s, d);
        w.addBox(s, d, y - 0.25, r * 2, r * 1.3, r * 1.7, 12, [0.55, 0.27, 0.16], rng());
      }
      w.objet();
    }
    // mesas et buttes au loin : blocs empilés de grès
    if (rng() < 0.8) {
      const s = S0 + rng() * 120, d = 160 + rng() * 420, y = solD(s, Math.min(d, 590)), H = 40 + rng() * 90, L = 60 + rng() * 140, D = 40 + rng() * 90;
      w.addBox(s, d, y - 2, L * 1.25, H * 0.35, D * 1.25, 12, [0.50, 0.25, 0.15], rng());
      w.addBox(s, d, y - 2 + H * 0.35, L, H * 0.5, D, 12, [0.56, 0.28, 0.16], rng());
      w.addBox(s, d, y - 2 + H * 0.85, L * 0.92, H * 0.15, D * 0.9, 12, [0.62, 0.40, 0.26], rng());
    }
    if (rng() < 0.35) {
      const s = S0 + rng() * 120, d = 120 + rng() * 140, y = solD(s, d), H = 25 + rng() * 40, r = 6 + rng() * 8;
      w.addBox(s, d, y - 1, r * 2.2, H * 0.4, r * 2.2, 12, [0.50, 0.25, 0.15], rng());
      w.addBox(s, d, y - 1 + H * 0.4, r, H * 0.6, r, 12, [0.58, 0.30, 0.17], rng());
    }
    // pont en arc sur la gorge
    const B = this.pont(S0 + 60);
    if (B >= S0 && B < S0 + 120 && B > 300) {
      const BET = [0.50, 0.44, 0.38];
      for (let i = -6; i < 6; i++) {
        const s = B + i * 10 + 5;
        w.addBox(s, 0, -1.95, 10.05, 1.9, 17.4, 6, BET, 0.3);
        for (const sg of [-1, 1]) {
          w.addBox(s, 8.75 * sg, 0, 10.05, 1.05, 0.06, 10, [0.62, 0.60, 0.56], 0.5);
          w.addBox(s, 8.75 * sg, -0.2, 10.05, 0.25, 0.35, 6, [0.60, 0.55, 0.48], 0.4);
        }
      }
      // l'arc : voussoirs le long d'une parabole, et les montants qui portent le tablier
      // arc continu : poutres inclinées (style 19) qui suivent la parabole, montants tous les 9 m
      for (let i = 0; i < 24; i++) {
        const u0 = i / 24 * 2 - 1, u1 = (i + 1) / 24 * 2 - 1, um = (u0 + u1) / 2, s = B + um * 46;
        const y = (u) => -33 + 29 * (1 - u * u), pente = (y(u1) - y(u0)) / (92 / 24);
        for (const dd of [-5.5, 5.5]) {
          w.addBox(s, dd, y(um) - 1.0, 92 / 24 + 0.06, 2.0, 1.6, 19, BET, 0.4, pente, 0);
          if (i % 2 === 1 && y(um) < -3.5) w.addBox(s, dd, y(um) + 0.8, 0.8, -1.95 - y(um) - 0.8, 0.8, 6, BET, 0.4);
        }
      }
      for (const sg of [-1, 1]) w.addBox(B + sg * 50, 0, -36, 6, 34.2, 18, 12, [0.52, 0.26, 0.16], 0.5);
      for (const o of [-40, -20, 0, 20, 40]) {
        w.objet('lampe', B + o, 8.6);
        w.addBox(B + o, 8.6, 0, 0.10, 5.5, 0.10, 6, METAL, 0.3);
        w.addBox(B + o, 8.0, 5.45, 0.3, 0.14, 1.2, 6, METAL, 0.3);
        w.objet();
      }
    }
    // station-service et diner au carrefour
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      const S = S0;
      ponton(w, S, 9.05, [0.30, 0.22, 0.16], [0.40, 0.30, 0.22], (s, d) => solD(s, d), [1.0, 0.75, 0.45]);
      const c0 = S + 34, dc = 22;
      w._jetee = true;
      w.addBox(c0, dc, 0, 26, 0.2, 18, 6, [0.20, 0.19, 0.18], 0.4);
      w.addBox(c0, dc, 5.2, 24, 0.9, 14, 6, [0.85, 0.82, 0.78], 0.3);
      w.addBox(c0, dc, 6.1, 24.2, 0.6, 14.2, 18, [1.0, 0.25, 0.12], 0.21);
      w.addBox(c0, dc, 5.15, 22, 0.06, 12, 5, [0.75, 0.70, 0.60], 0.3);
      for (const [o, q] of [[-9, -4], [9, -4], [-9, 4], [9, 4]]) w.addBox(c0 + o, dc + q, 0, 0.5, 5.2, 0.5, 6, [0.8, 0.78, 0.74], 0.3);
      for (const o of [-6, 0, 6]) {
        w.objet('pompe', c0 + o, dc);
        w.addBox(c0 + o, dc, 0.2, 1.0, 0.25, 2.6, 6, [0.5, 0.48, 0.45], 0.3);
        w.addBox(c0 + o, dc, 0.45, 0.6, 1.6, 0.9, 6, [0.75, 0.12, 0.08], 0.3);
        w.addBox(c0 + o, dc - 0.46, 1.4, 0.4, 0.3, 0.02, 5, [0.9, 0.8, 0.5], 0.3);
        w.objet();
      }
      w.addBox(c0 + 4, dc + 16, 0, 22, 4.6, 10, 0, lin('#d8c8a8'), 0.4, 1, 3);
      w.addBox(c0 + 4, dc + 10.9, 4.6, 12, 1.4, 0.2, 18, [0.1, 0.85, 1.0], 0.55);
      w.addBox(c0 - 16, dc - 6, 0, 0.6, 14, 0.6, 6, [0.8, 0.78, 0.74], 0.3);
      w.addBox(c0 - 16, dc - 6, 14, 5, 4, 0.4, 18, [1.0, 0.45, 0.1], 0.93);
      for (let i = 0; i < 5; i++) w.addPerson(c0 - 8 + i * 3.5, dc + 8 + (i % 2), 0.2, 1.6 + i * 0.05, 0.27 + i * 0.11, 0);
      // >>> ENV-A enseigne du diner qui clignote, flèche lumineuse, guirlande d'ampoules sous l'auvent
      w.addBox(c0 - 16, dc - 6.25, 18.2, 4.2, 0.9, 0.2, 25, [1.0, 0.18, 0.30], 0.1, 0.9, 0.55);
      w.addBox(c0 - 16, dc - 6.25, 12.6, 3.0, 0.7, 0.2, 25, [0.15, 0.9, 1.0], 0.6, 1.4, 0.5);
      for (let i = 0; i < 12; i++) w.addBox(c0 - 11 + i * 2, dc - 7.1, 5.0, 0.18, 0.18, 0.18, 25, [1.0, 0.75, 0.40], i * 0.37, 0.25, -1);
      w._jetee = false;
    }
    // >>> ENV-A éolienne de pompage (roue à pales qui tourne, queue, réservoir), cheminées de fées (colonnes de grès coiffées), vautours posés
    if (rng() < 0.45) {
      const s = S0 + 20 + rng() * 80, d = 26 + rng() * 60;
      if (this.gorge(s) < 0.01 && !(jctDist(s) < 50 && d < 60)) {
        const y = solD(s, d), H = 9 + rng() * 3, v = 1.1 + rng() * 0.8, ph = rng() * 3;
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.addBox(s + a * 1.2, d + b * 1.2, y, 0.14, H, 0.14, 6, [0.30, 0.26, 0.22], 0.3);
        for (let k = 1; k < 4; k++) w.addBox(s, d, y + k * H / 4, 2.6, 0.08, 2.6, 10, [0.30, 0.26, 0.22], 0.5);
        for (let k = 0; k < 6; k++) w.addBox(s, d - 1.2, y + H + 0.3, 4.6, 0.32, 0.05, 23, [0.62, 0.60, 0.55], 0.2, v, ph + k * Math.PI / 6);
        w.addBox(s, d - 1.15, y + H + 0.15, 0.5, 0.5, 0.5, 6, [0.25, 0.22, 0.20], 0.3);
        w.addBox(s, d + 1.4, y + H + 0.25, 0.1, 0.1, 3.0, 6, [0.25, 0.22, 0.20], 0.3);
        w.addBox(s, d + 3.0, y + H - 0.4, 0.05, 1.4, 1.6, 6, [0.62, 0.58, 0.50], 0.3);
        w.addBox(s + 6, d + 2, y, 4.2, 2.2, 4.2, 22, [0.42, 0.40, 0.36], 0.3);
      }
    }
    for (let i = 0; i < 2; i++) if (rng() < 0.5) {
      const s = S0 + rng() * 120, d = 35 + rng() * 120;
      if (this.gorge(s) > 0.01 || (jctDist(s) < 50 && d < 70)) continue;
      const y = solD(s, d), H = 10 + rng() * 14, r = 2.2 + rng() * 1.6;
      w.addBox(s, d, y - 0.5, r * 2.6, H * 0.3, r * 2.4, 12, [0.52, 0.25, 0.15], rng());
      w.addBox(s, d, y - 0.5 + H * 0.3, r * 1.4, H * 0.45, r * 1.3, 12, [0.60, 0.32, 0.18], rng());
      w.addBox(s, d, y - 0.5 + H * 0.75, r * 0.9, H * 0.2, r * 0.85, 12, [0.66, 0.40, 0.24], rng());
      w.addBox(s, d, y - 0.5 + H * 0.95, r * 2.2, H * 0.08 + 0.8, r * 2.0, 12, [0.36, 0.20, 0.13], rng());
    }
    // <<< ENV-A
  },
  genPeople(w, time) {
    const S = jctNear(w.p.s + 200), rng = mulberry32(S * 5 + 3);
    for (let i = 0; i < 18; i++) {
      const s = S + 10 + rng() * 60, d = 12 + rng() * 30;
      if (s < w.sStart + 2 || s > w.sEnd - 2) continue;
      w.addPieton(9100000 + S + i, s, d, 0.1, 1.55 + rng() * 0.3, rng(), (rng() - 0.5) * 2.2);
    }
    // curieux au bord des gorges, randonneurs sur le bas-côté
    const B = this.pont(w.p.s + 300), r2 = mulberry32(B * 7 + 1);
    for (let i = 0; i < 10; i++) {
      const s = B + (r2() < 0.5 ? -1 : 1) * (52 + r2() * 12), d = (r2() < 0.5 ? 1 : -1) * (11 + r2() * 14);
      if (s < w.sStart + 2 || s > w.sEnd - 2) continue;
      w.addPieton(9200000 + B + i, s, d, this.sol(w, s, d), 1.55 + r2() * 0.3, r2(), 0);
    }
    marcheurs(w, time, 2400, 41, 25, 9.4, 10.4, (s, d) => this.sol(w, s, d), 0, 0.9);
  },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 110 && this.gorge(s) < 0.01, 0.5); },
};

// =====================================================================================================================
// SECONDE SÉRIE : six mondes de plus. Outils communs d'abord.
// =====================================================================================================================
// tracé générique : bruit lissé d'amplitude A et de période P, droit aux carrefours (et ailleurs si plat(s) > 0), cap ramené vers 0
function trace(s, th, A, P, off, lim, rappel, plat = null) {
  const on = smooth(260, 520, s);
  let k = on * A * snoise1(s / P + off);
  k *= smooth(60, 140, jctDist(s));
  if (plat) k *= 1 - plat(s);
  const e = th / rappel; k -= 0.004 * e * e * e;
  return clamp(k, -lim, lim);
}
// des arbres posés sur le sol, au hasard dans une bande
function foret(w, M, S0, rng, n, d0, d1, h0, h1, ok = null) {
  for (let i = 0; i < n; i++) {
    const s = S0 + rng() * 120, d = lerp(d0, d1, Math.pow(rng(), 0.8)), h = lerp(h0, h1, rng()), r = rng(), sc = 0.85 + rng() * 0.5;
    if (jctDist(s) < 12 && Math.abs(d) < 150) continue;
    if (ok && !ok(s, d)) continue;
    w.addPalm(s, d, M.sol(w, s, d) - 0.3, h, r * 6.28, 0, 0, sc);
  }
}
const remplir = (P, v) => { for (let i = 0; i < v.length; i++) P[i] = v[i]; return P; };

// ---------------------------------------------------------------------------------------------------------------------
// MISTWOOD : route de forêt sinueuse, sous la pluie, à l'aube, dans le brouillard
// ---------------------------------------------------------------------------------------------------------------------
const BR = {
  RK: 11, LK: 11, maxArbres: 1300, penche: 0.2, poussiere: [0.20, 0.17, 0.12], boue: [0.10, 0.08, 0.06],
  curv(s, th) { return trace(s, th, 0.0060, 330, 1.1, 0.0078, 0.8); },
  curbH() { return 0; },
  _R: new Float64Array(22), _L: new Float64Array(22),
  prof(side, s) {
    const fl = smooth(6, 14, jctDist(s)), P = side > 0 ? this._R : this._L;
    remplir(P, side > 0 ? [7.6, 0, 8.9, 0.02, 9.0, 0, 9.6, -0.55, 10.6, -0.6, 11.4, -0.2, 14, 0.4, 30, 1.8, 60, 4, 120, 9, 300, 22]
      : [-7.6, 0, -8.9, 0.02, -9.0, 0, -9.6, -0.55, -10.6, -0.6, -11.4, -0.2, -14, 0.8, -30, 4, -60, 10, -120, 22, -300, 48]);
    for (let j = 3; j < 11; j++) P[j * 2 + 1] = (P[j * 2 + 1] + (j > 5 ? (j - 4) * 0.8 * snoise1(s / 70 + j * 1.9 + side) : 0)) * fl;
    return P;
  },
  sol(w, s, d) { if (Math.abs(d) <= 7.6) return 0; return interp(this.prof(d > 0 ? 1 : -1, s), 11, d); },
  mur() { return 0; },
  surface(w, s, d) { return Math.abs(d) > 8.9 ? 1 : 0; },
  genLeft(w, b) { this.cote(w, b, -1); const S = Math.round((b * 120 + 60) / JCT) * JCT; if (S >= b * 120 && S < b * 120 + 120 && S >= JCT) feux(w, S); },
  genRight(w, b) {
    this.cote(w, b, 1);
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      // poste forestier au carrefour : cabane, piles de grumes, pick-up
      const S = b * 120, rng = mulberry32(b * 77);
      for (const [o, dd] of [[-22, 16], [24, 18]]) {
        const s = S + o, y = this.sol(w, s, dd);
        w.objet('chalet', s, dd);
        w.addBox(s, dd, y - 0.6, 9, 0.8, 7, 12, [0.22, 0.22, 0.20], 0.3);
        w.addBox(s, dd, y + 0.2, 8, 3.4, 6, 13, lin('#4a3220'), rng());
        w.addBox(s, dd, y + 3.6, 9.6, 2.6, 7.6, 14, [0.12, 0.13, 0.11], rng());
        w.objet();
      }
      for (let i = 0; i < 6; i++) { const s = S - 40 + i * 2.2, y = this.sol(w, s, 22); w.objet('tonneau', s, 22); w.addBox(s, 22, y, 1.0, 0.95, 7, 6, [0.30, 0.20, 0.12], 0.4); w.addBox(s + 1.1, 22, y + 0.85, 1.0, 0.95, 7, 6, [0.34, 0.23, 0.14], 0.4); w.objet(); }
    }
  },
  cote(w, b, sg) {
    const rng = mulberry32(b * 911 + (sg > 0 ? 3 : 7)), S0 = b * 120;
    foret(w, this, S0, rng, 22, sg * 22, sg * 130, 14, 28);
    foret(w, this, S0, rng, 4, sg * 12.5, sg * 20, 6, 12);
    // balises à catadioptre, fougères, rochers moussus, troncs couchés, panneau « gibier »
    for (let s = Math.ceil(S0 / 50) * 50 + (sg > 0 ? 25 : 0); s < S0 + 120; s += 50) {
      if (jctDist(s) < 10) continue;
      w.objet('balise', s, sg * 8.75);
      w.addBox(s, sg * 8.75, 0.0, 0.10, 1.1, 0.10, 6, [0.75, 0.75, 0.72], 0.4);
      w.addBox(s, sg * 8.75 - sg * 0.06, 0.85, 0.04, 0.16, 0.08, 5, [1.0, 0.45, 0.05], 0.4);
      w.objet();
    }
    for (let i = 0; i < 9; i++) {
      const s = S0 + rng() * 120, d = sg * (11.5 + rng() * 25), y = this.sol(w, s, d), t = rng();
      if (jctDist(s) < 12) continue;
      if (t < 0.55) { w.objet('haie', s, d); w.addBox(s, d, y - 0.1, 1.4 + rng() * 1.6, 0.6 + rng() * 0.5, 1.2 + rng() * 1.4, 7, [0.10, 0.16, 0.06], rng()); }
      else if (t < 0.8) { const r = 0.6 + rng() * 1.2; w.objet('rocher', s, d); w.addBox(s, d, y - 0.3, r * 2, r * 1.2, r * 1.7, 12, [0.16, 0.17, 0.14], rng()); }
      else { w.objet('barriere', s, d); w.addBox(s, d, y, 6 + rng() * 6, 0.6, 0.6, 6, [0.20, 0.14, 0.09], rng()); }
      w.objet();
    }
    if (rng() < 0.2) { const s = S0 + rng() * 120; if (jctDist(s) > 20) { w.objet('panneau', s, sg * 9.1); w.addBox(s, sg * 9.1, 0, 0.08, 1.6, 0.08, 6, METAL, 0.3); w.addBox(s, sg * 9.05, 1.6, 0.05, 0.75, 0.75, 6, [0.85, 0.65, 0.05], 0.4); w.objet(); } }
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 13, 40, 8.2, 8.8, () => 0.02, 0, 0.9); marcheurs(w, time, 2400, 17, 30, -8.2, -8.8, () => 0.02, 3000000, 0.9); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 120, 0.45); },
};

// ---------------------------------------------------------------------------------------------------------------------
// LANTERN HOLLOW : la grand-rue d'un village sous la neige, de nuit ; guirlandes, lanternes, parc, patinoire, marché
// ---------------------------------------------------------------------------------------------------------------------
const NG = {
  RK: 10, LK: 7, facades: true, poussiere: [0.85, 0.87, 0.92], boue: [0.55, 0.56, 0.60],
  curv(s, th) { return trace(s, th, 0.0026, 520, 4.4, 0.004, 0.4); },
  cs(s) { return Math.abs(((s + 60) % 120 + 120) % 120 - 60); },
  curbH(s) { return 0.16 * smooth(6.0, 9.0, this.cs(s)); },
  _R: new Float64Array(20), _L: new Float64Array(14),
  prof(side, s) {
    if (side > 0) {
      const P = remplir(this._R, [7.6, 0, 7.6, 0.16, 7.97, 0.16, 12.6, 0.16, 13, 0.45, 16, 0.5, 40, 0.9, 90, 3, 200, 14, 500, 60]), fr = smooth(5.0, 11.0, jctDist(s));
      for (let j = 1; j < 10; j++) P[j * 2 + 1] *= j < 4 ? fr : fr * (1 + (j > 5 ? 0.3 * snoise1(s / 150 + j) : 0));
      return P;
    }
    const P = this._L, ch = this.curbH(s), v = [-7.6, 0, -7.6, 1, -7.97, 1, -13.6, 1, -14.2, 1, -60, 1, -1300, 1];
    for (let i = 0; i < 14; i++) P[i] = i % 2 ? v[i] * ch : v[i];
    return P;
  },
  sol(w, s, d) {
    if (d > 7.6) return interp(this.prof(1, s), 10, d);
    if (d < -7.6) return this.curbH(s) * smooth(7.6, 7.75, -d);
    return 0;
  },
  mur(w, s, d) { return d < -14.0 ? (this.cs(s) < 7 ? 0 : 30) : 0; },
  surface(w, s, d) { return d > 12.6 ? 1 : 0; },
  genLeft(w, b) {
    const rng = mulberry32(b * 6007 + 19), S0 = b * 120, dF = -14.2;
    const MURS = [lin('#6a2a22'), lin('#3e4a5a'), lin('#5a4630'), lin('#2f4a3a'), lin('#7a6a58'), lin('#4a3048')];
    let s = S0 + 10 + rng() * 2;
    for (let g = 0; g < 8 && s < S0 + 104; g++) {
      let wd = 10 + rng() * 9; if (s + wd > S0 + 110) wd = S0 + 110 - s;
      if (wd < 7) break;
      const sc = s + wd / 2, floors = 2 + Math.floor(rng() * 2), H = floors * 3.0 + 0.6, depth = 11 + rng() * 3, pierre = rng() < 0.45, col = pierre ? [0.42, 0.40, 0.37] : pick(rng, MURS);
      w.objet('immeuble', sc, dF);
      w.addBox(sc, dF - depth / 2, 0, wd, H, depth, pierre ? 21 : 13, col, rng(), 1, 0);
      w.objet();
      w.addBox(sc, dF - depth / 2, H, wd + 0.8, 3.6 + rng() * 1.5, depth + 1.0, 14, [0.30, 0.18, 0.14], rng());
      w.objet('enseigne', sc, dF);
      if (rng() < 0.75) w.addBox(sc, dF + 0.06, 2.6, wd * 0.55, 0.45, 0.08, 18, pick(rng, [[1.0, 0.62, 0.25], [1.0, 0.85, 0.6], [0.95, 0.25, 0.20], [0.40, 0.85, 0.50]]), rng());
      w.objet('auvent', sc, dF);
      if (rng() < 0.5) w.addBox(sc, dF + 0.85, 2.3, wd * 0.6, 0.12, 1.5, 8, pick(rng, [lin('#7a1c1c'), lin('#1c4a2a'), lin('#2a2a5a')]), rng());
      w.objet();
      // vitrine éclairée au rez-de-chaussée
      w.addBox(sc, dF + 0.04, 0.5, wd * 0.6, 1.8, 0.05, 5, [0.75, 0.48, 0.22], 0.3);
      // couronne de sapin sur la porte, guirlande de façade
      if (rng() < 0.5) for (let i = 0; i < 10; i++) w.addBox(sc - wd * 0.4 + i * wd * 0.08, dF + 0.15, H - 0.2 - 0.25 * Math.sin(Math.PI * i / 9), 0.10, 0.10, 0.10, 5, pick(rng, [[1, 0.6, 0.2], [1, 0.2, 0.15], [0.3, 1, 0.4], [0.5, 0.6, 1]]), 0.5);
      s += wd + 0.3 + rng();
    }
    for (let i = 0; i < 2; i++) {
      const sc = S0 + rng() * 120, d = -45 - rng() * 120;
      w.addBox(sc, d, 0, 12, 7, 10, 13, pick(rng, MURS), rng(), 1, 0);
      w.addBox(sc, d, 7, 13, 4.5, 11, 14, [0.3, 0.2, 0.15], rng());
    }
    for (let s2 = Math.ceil(S0 / 30) * 30 + 5; s2 < S0 + 120; s2 += 30) if (this.cs(s2) > 9) lampadaire(w, s2, -8.35, this.curbH(s2), -1, true);
    // guirlandes en travers de la rue
    for (let s2 = Math.ceil(S0 / 30) * 30 + 12; s2 < S0 + 120; s2 += 30) {
      if (jctDist(s2) < 10) continue;
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, d = -8.3 + 16.6 * t, y = 6.4 - 1.3 * Math.sin(Math.PI * t);
        w.addBox(s2, d, y, 0.13, 0.13, 0.13, 5, [[1.0, 0.55, 0.15], [1.0, 0.15, 0.12], [0.25, 0.9, 0.35], [0.45, 0.55, 1.0]][i % 4], 0.5);
        if (i < 16) w.addBox(s2, d + 0.52, y - 0.05, 0.02, 0.02, 1.05, 6, [0.03, 0.03, 0.03], 0.5);
      }
    }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) feux(w, S);
  },
  genRight(w, b) {
    const rng = mulberry32(b * 3301 + 23), S0 = b * 120;
    for (let s2 = Math.ceil(S0 / 30) * 30 + 20; s2 < S0 + 120; s2 += 30) if (jctDist(s2) > 10) lampadaire(w, s2, 8.45, 0.16, 1, true);
    // bancs enneigés, bonshommes de neige
    for (let i = 0; i < 2; i++) {
      const s = S0 + 15 + i * 55 + rng() * 10;
      if (jctDist(s) < 14) continue;
      w.objet('banc', s, 12.0); w.addBox(s, 12.0, 0.16, 1.9, 0.46, 0.5, 6, BOIS, rng()); w.addBox(s, 12.0, 0.62, 1.9, 0.08, 0.55, 6, [0.85, 0.87, 0.92], 0.5); w.objet();
    }
    if (rng() < 0.6) {
      const s = S0 + rng() * 120, d = 16 + rng() * 14, y = this.sol(w, s, d);
      if (jctDist(s) > 16) {
        w.objet('bonhomme', s, d);
        w.addBox(s, d, y, 1.1, 1.0, 1.1, 6, [0.85, 0.87, 0.92], 0.5); w.addBox(s, d, y + 0.95, 0.8, 0.75, 0.8, 6, [0.85, 0.87, 0.92], 0.5); w.addBox(s, d, y + 1.65, 0.55, 0.55, 0.55, 6, [0.85, 0.87, 0.92], 0.5);
        w.addBox(s, d - 0.3, y + 1.85, 0.08, 0.08, 0.35, 6, [0.8, 0.3, 0.05], 0.5); w.addBox(s, d, y + 2.2, 0.6, 0.06, 0.6, 6, [0.05, 0.05, 0.05], 0.5); w.addBox(s, d, y + 2.25, 0.36, 0.4, 0.36, 6, [0.05, 0.05, 0.05], 0.5);
        w.objet();
      }
    }
    // lumières dans les sapins du parc (rangée B)
    for (let k = Math.ceil(S0 / CFG2.palmB.sp); k * CFG2.palmB.sp < S0 + 120; k++) {
      const p = w.palm(1, k);
      if (jctDist(p.s) < 12 || hashN(k * 1.7) < 0.35) continue;
      const y0 = this.sol(w, p.s, p.d);
      for (let i = 0; i < 18; i++) {
        const t = i / 18, an = i * 2.4, r = 2.6 * (1 - t) + 0.3, y = y0 + p.h - 7.2 + t * 7.0;
        w.addBox(p.s + Math.cos(an) * r, p.d + Math.sin(an) * r, y, 0.14, 0.14, 0.14, 5, [[1, 0.7, 0.3], [1, 0.25, 0.2], [0.35, 1, 0.45], [0.5, 0.6, 1]][i % 4], 0.5);
      }
    }
    // patinoire et marché de nuit au carrefour
    if (((b % 4) + 4) % 4 === 0 && b >= 4) {
      const S = S0;
      w._jetee = true;
      w.addBox(S + 34, 30, 0.45, 30, 0.08, 20, 6, [0.55, 0.62, 0.72], 0.3);
      for (const o of [-15, 15]) w.addBox(S + 34 + o, 30, 0.45, 0.2, 0.9, 20, 6, [0.8, 0.82, 0.86], 0.3);
      for (const o of [-10, 10]) w.addBox(S + 34, 30 + o, 0.45, 30, 0.9, 0.2, 6, [0.8, 0.82, 0.86], 0.3);
      for (let i = 0; i < 8; i++) w.addPerson(S + 24 + (i % 4) * 6 + (i > 3 ? 2 : 0), 25 + (i > 3 ? 8 : 2), 0.55, 1.55 + i * 0.03, 0.13 + i * 0.1, 0);
      for (let i = 0; i < 5; i++) {
        const s = S - 40 + i * 7;
        w.objet('stand', s, 16);
        w.addBox(s, 16, 0.4, 5.2, 2.4, 3, 13, lin('#5a3a22'), 0.4 + i * 0.1);
        w.addBox(s, 16, 2.8, 6.0, 1.6, 3.8, 14, [0.25, 0.10, 0.08], 0.5);
        w.addBox(s, 14.45, 1.6, 4.6, 0.6, 0.06, 5, [0.95, 0.62, 0.30], 0.4);
        w.objet();
        w.addPerson(s, 13.6, 0.16, 1.6 + i * 0.04, 0.2 + i * 0.15, 0);
      }
      w._jetee = false;
    }
  },
  genPeople(w, time) {
    marcheurs(w, time, 2400, 31, 220, -8.4, -11.8, (s) => this.curbH(s), 0, 0.8);
    marcheurs(w, time, 2400, 37, 140, 8.6, 12.2, () => 0.16, 3000000, 0.8);
    marcheurs(w, time, 2400, 43, 60, 15, 40, (s, d) => this.sol(w, s, d), 6000000, 0.7);
  },
  parkedNear(w, out) { return garees(w, out, (s) => this.cs(s) > 10 && jctDist(s) > 13); },
};

// ---------------------------------------------------------------------------------------------------------------------
// CORAL CAUSEWAY : une digue à travers un lagon turquoise, à midi ; un pont tous les 960 m, une île-village à chaque carrefour
// ---------------------------------------------------------------------------------------------------------------------
const LG = {
  RK: 11, LK: 11, maxArbres: 700, poussiere: [0.85, 0.80, 0.68], boue: [0.60, 0.58, 0.50],
  pont(s) { return Math.floor(s / JCT) * JCT + JCT / 2; },
  gorge(s) { return s < 300 ? 0 : 1 - smooth(22, 36, Math.abs(s - this.pont(s))); },
  ile(s) { return 1 - smooth(55, 130, jctDist(s)); },
  curv(s, th) { return trace(s, th, 0.0024, 1100, 2.0, 0.0035, 0.5, (x) => this.gorge(x) > 0 ? 1 : 1 - smooth(80, 160, Math.abs(x - this.pont(x)))); },
  curbH() { return 0; },
  _R: new Float64Array(22), _L: new Float64Array(22),
  prof(side, s) {
    const P = side > 0 ? this._R : this._L, sg = side, i = this.ile(s), g = this.gorge(s);
    const D = [7.6, 8.4, 8.9, 9.0, 9.05, 12, 16, 30, 70, 160, 500];
    const Y = [0, 0.05, 0.0, -0.1, -0.15, -1.4, -2.8, -3.6, -4.2, -4.8, -6];
    const YI = [0, 0.05, 0.0, -0.05, -0.1, 0.3, 0.5, 0.6, 0.4, -1.6, -6];
    for (let j = 0; j < 11; j++) {
      let y = lerp(Y[j], YI[j], i);
      // îlots de sable au loin
      if (j >= 8 && j <= 9) { const k = Math.floor(s / 260), u = s / 260 - k; if (hashN(k * 3.3 + sg * 7) > 0.62) y = lerp(y, 0.9, Math.pow(Math.sin(Math.PI * u), 2)); }
      if (g > 0 && j >= 2) y = lerp(y, j === 2 ? 0 : j === 3 ? -1.2 : -3.5, g);
      P[j * 2] = sg * D[j]; P[j * 2 + 1] = y;
    }
    return P;
  },
  sol(w, s, d) {
    if (Math.abs(d) <= 7.6) return 0;
    if (Math.abs(d) < 8.95 && this.gorge(s) > 0) return 0;
    return interp(this.prof(d > 0 ? 1 : -1, s), 11, d);
  },
  mur(w, s, d) { return this.gorge(s) > 0.3 && Math.abs(d) > 8.55 && Math.abs(d) < 8.95 ? 1.0 : 0; },
  surface(w, s, d) { if (Math.abs(d) < 8.95) return 0; return this.sol(w, s, d) < MONDE.oceanY + 0.15 ? 3 : 1; },
  arbreOk(row, s) { return row === 0 ? hashN(Math.floor(s / 22) * 1.3) < 0.7 : true; },
  arbreIci(w, row, s) { return this.gorge(s) < 0.01 && (row === 0 || this.ile(s) > 0.3 || this.sol(w, s, CFG2.palmB.d) > 0.2); },
  genLeft(w, b) { this.cote(w, b, -1); const S = Math.round((b * 120 + 60) / JCT) * JCT; if (S >= b * 120 && S < b * 120 + 120 && S >= JCT) feux(w, S); },
  genRight(w, b) {
    this.cote(w, b, 1);
    const S0 = b * 120, B = this.pont(S0 + 60);
    if (B >= S0 && B < S0 + 120 && B > 300) {
      const BET = [0.72, 0.70, 0.66];
      for (let i = -4; i < 4; i++) {
        const s = B + i * 10 + 5;
        w.addBox(s, 0, -1.95, 10.05, 1.9, 17.6, 6, BET, 0.3);
        for (const sg of [-1, 1]) { w.addBox(s, 8.75 * sg, 0, 10.05, 1.0, 0.06, 10, [0.85, 0.85, 0.82], 0.5); w.addBox(s, 8.75 * sg, -0.2, 10.05, 0.25, 0.35, 6, BET, 0.4); }
      }
      for (let i = -3; i <= 3; i++) for (const dd of [-6, 0, 6]) w.addBox(B + i * 10, dd, -6, 1.0, 4.1, 1.0, 6, [0.6, 0.58, 0.54], 0.4);
    }
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      // village de l'île : maisons pastel, palmiers, marché
      const S = S0, rng = mulberry32(b * 41);
      const PAST = ['#e9a39c', '#a4dab4', '#9bd4cc', '#f0da94', '#f3c096', '#f6f2ea'].map(lin);
      for (const [o, dd] of [[-30, 18], [28, 17], [-48, 30], [46, 32], [-20, -18], [26, -20], [-44, -30], [50, -28]]) {
        const s = S + o, y = this.sol(w, s, dd);
        w.objet('chalet', s, dd);
        w.addBox(s, dd, y, 8, 3.4, 7, 0, pick(rng, PAST), rng(), 1, Math.floor(rng() * 6));
        w.addBox(s, dd, y + 3.4, 9, 2.4, 8, 14, [0.62, 0.52, 0.34], rng());
        w.objet();
      }
      for (let i = 0; i < 20; i++) { const s = S + (rng() - 0.5) * 220, d = (rng() < 0.5 ? -1 : 1) * (14 + rng() * 80), y = this.sol(w, s, d); if (y > 0.1 && jctDist(s) > 10) w.addPalm(s, d, y, 7 + rng() * 6, rng() * 6.28, (rng() - 0.5) * 2, (rng() - 0.5) * 2, 0.8 + rng() * 0.3); }
    }
  },
  cote(w, b, sg) {
    const rng = mulberry32(b * 1201 + (sg > 0 ? 11 : 5)), S0 = b * 120;
    // îlots : palmiers, parasols, transats ; pilotis des bungalows sur l'eau
    for (let i = 0; i < 26; i++) {
      const s = S0 + rng() * 120, d = sg * (35 + rng() * 140), y = this.sol(w, s, d);
      if (y > 0.25) {
        if (rng() < 0.6) w.addPalm(s, d, y, 7 + rng() * 6, rng() * 6.28, (rng() - 0.5) * 2.4, (rng() - 0.5) * 2.4, 0.8 + rng() * 0.3);
        else { w.objet('parasol', s, d); w.addBox(s, d, y, 0.05, 2.0, 0.05, 6, [0.5, 0.5, 0.5], 0.1); w.addBox(s, d, y + 1.95, 2.4, 0.55, 2.4, 9, pick(rng, [[0.85, 0.30, 0.25], [0.95, 0.75, 0.25], [0.2, 0.55, 0.6], [0.95, 0.93, 0.88]]), rng()); w.objet(); }
      }
    }
    if (rng() < 0.45) {
      const s = S0 + 20 + rng() * 80, d = sg * (28 + rng() * 25);
      if (jctDist(s) > 140 && this.gorge(s) < 0.01) {
        w.objet('bungalow', s, d);
        for (const [a, c] of [[-2.4, -2], [2.4, -2], [-2.4, 2], [2.4, 2]]) w.addBox(s + a, d + c, -4, 0.3, 4.4, 0.3, 6, [0.35, 0.28, 0.20], 0.3);
        w.addBox(s, d, 0.4, 6.4, 0.25, 5.6, 6, [0.50, 0.38, 0.26], 0.3);
        w.addBox(s, d, 0.65, 5, 2.6, 4.2, 13, lin('#8a6a48'), rng());
        w.addBox(s, d, 3.25, 6.6, 2.6, 5.8, 14, [0.62, 0.50, 0.30], rng());
        w.objet();
        // passerelle vers la digue
        const n = Math.floor((Math.abs(d) - 3 - 9.5) / 4);
        for (let i = 0; i < n; i++) w.addBox(s, sg * (9.5 + i * 4 + 2), 0.3, 1.4, 0.15, 4.05, 6, [0.50, 0.38, 0.26], 0.3);
      }
    }
    // kayaks, bouées, voiliers au loin, pêcheurs sur l'enrochement
    if (rng() < 0.5) { const s = S0 + rng() * 120, d = sg * (14 + rng() * 10); w.objet('kayak', s, d); w.addBox(s, d, MONDE.oceanY - 0.05, 3.8, 0.35, 0.7, 6, pick(rng, [[0.9, 0.35, 0.1], [0.95, 0.8, 0.1], [0.15, 0.6, 0.85]]), 0.4); w.objet(); }
    if (rng() < 0.6) { const s = S0 + rng() * 120, d = sg * (60 + rng() * 300); w.addBox(s, d, MONDE.oceanY - 0.3, 7, 1.0, 2.2, 6, BLANC, 0.4); w.addBox(s + 0.5, d, MONDE.oceanY + 0.7, 3.4, 9, 0.12, 9, BLANC, 0.4); }
    if (rng() < 0.35) { const s = S0 + rng() * 120; if (this.gorge(s) < 0.01 && jctDist(s) > 30) w.addPerson(s, sg * 10.2, this.sol(w, s, sg * 10.2), 1.62, rng(), 0); }
    for (let s = Math.ceil(S0 / 40) * 40 + (sg > 0 ? 20 : 0); s < S0 + 120; s += 40) {
      if (jctDist(s) < 12 || this.gorge(s) > 0.01) continue;
      w.objet('balise', s, sg * 8.6);
      w.addBox(s, sg * 8.6, 0.02, 0.12, 0.9, 0.12, 8, [0.9, 0.9, 0.88], 0.5);
      w.objet();
    }
  },
  genPeople(w, time) {
    const S = jctNear(w.p.s + 200), rng = mulberry32(S * 3 + 9);
    for (let i = 0; i < 40; i++) {
      const s = S - 90 + rng() * 180, d = (rng() < 0.5 ? -1 : 1) * (12 + rng() * 60);
      const y = this.sol(w, s, d);
      if (s < w.sStart + 2 || s > w.sEnd - 2 || y < 0.05 || jctDist(s) < 6) continue;
      w.addPieton(9300000 + S + i, s, d, y, 1.55 + rng() * 0.3, rng(), rng() < 0.5 ? 0 : (rng() - 0.5) * 2);
    }
    marcheurs(w, time, 2400, 47, 30, 8.4, 8.85, () => 0.02, 0, 0.8);
  },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 90, 0.5); },
};

// ---------------------------------------------------------------------------------------------------------------------
// IRON DOCKS : la route du port, au crépuscule ; conteneurs, entrepôts et mâts d'éclairage à gauche, portiques et cargos à droite
// ---------------------------------------------------------------------------------------------------------------------
const PO = {
  RK: 9, LK: 6, poussiere: [0.30, 0.29, 0.28], boue: [0.12, 0.12, 0.12],
  curv(s, th) {
    if (s < 300) return 0;
    const L = 700, u = s / L, i = Math.floor(u), f = u - i;
    let k = (i % 2 ? 1 : -1) * 0.0052 * Math.pow(Math.sin(Math.PI * clamp((f - 0.35) / 0.3, 0, 1)), 2);
    k *= smooth(70, 150, jctDist(s));
    const e = th / 0.7; k -= 0.004 * e * e * e;
    return clamp(k, -0.006, 0.006);
  },
  curbH() { return 0.15; },
  _R: new Float64Array(18), _L: new Float64Array(12),
  prof(side, s) {
    const fr = smooth(5.0, 11.0, jctDist(s));
    if (side > 0) { const P = remplir(this._R, [7.6, 0, 7.6, 0.15, 7.97, 0.15, 12, 0.15, 12.2, 0.02, 39.9, 0.02, 40.0, 0.02, 40.05, -3.4, 300, -6]); for (let j = 1; j < 4; j++) P[j * 2 + 1] *= fr; return P; }
    const P = remplir(this._L, [-7.6, 0, -7.6, 0.15, -7.97, 0.15, -9.5, 0.15, -9.7, 0.02, -400, 0.02]); for (let j = 1; j < 4; j++) P[j * 2 + 1] *= fr; return P;
  },
  sol(w, s, d) {
    if (Math.abs(d) <= 7.6) return 0;
    if (d > 40 && solPonton(s, d)) return 0;
    return interp(this.prof(d > 0 ? 1 : -1, s), d > 0 ? 9 : 6, d);
  },
  grue(s) { const c = Math.floor(s / 120) * 120 + 60; return [c - 9, c + 9]; },
  mur(w, s, d) {
    if (d < -12.0 && jctDist(s) > 6) return 3;
    if (d > 15 && d < 35 && jctDist(Math.floor(s / 120) * 120 + 60) > 40) { for (const c of this.grue(s)) if (Math.abs(s - c) < 0.8 && (Math.abs(d - 16) < 0.8 || Math.abs(d - 34) < 0.8)) return 20; }
    if (d > 40) return murPonton(s, d, 40);
    return 0;
  },
  surface(w, s, d) { return d > 40.05 && !solPonton(s, d) ? 3 : 0; },
  arbreOk() { return false; },
  genLeft(w, b) {
    const rng = mulberry32(b * 2711 + 31), S0 = b * 120;
    const COUL = [[0.42, 0.10, 0.06], [0.08, 0.18, 0.40], [0.10, 0.30, 0.18], [0.35, 0.36, 0.38], [0.60, 0.30, 0.06], [0.70, 0.70, 0.68], [0.45, 0.35, 0.10]];
    // clôture grillagée
    for (let i = 0; i < 6; i++) { const s = S0 + i * 20 + 10; if (jctDist(s) < 16) continue; w.addBox(s, -12.15, 0.02, 20, 2.4, 0.05, 10, [0.45, 0.47, 0.50], 0.5); }
    // piles de conteneurs, par travées
    for (let r = 0; r < 6; r++) {
      const d = -18 - r * 14;
      for (let s = S0 + 2; s < S0 + 118; s += 12.6) {
        if (jctDist(s + 6) < 10 || rng() < 0.18) continue;
        const n = 1 + Math.floor(rng() * 4);
        for (let k = 0; k < n; k++) for (const o of [-1.35, 1.35]) w.addBox(s + 6.1, d + o, 0.02 + k * 2.6, 12.2, 2.58, 2.44, 20, pick(rng, COUL), rng());
      }
    }
    // mâts d'éclairage
    for (let s = Math.ceil((S0 - 30) / 60) * 60 + 30; s < S0 + 120; s += 60) {
      w.addBox(s, -15, 0, 0.6, 24, 0.6, 6, [0.40, 0.40, 0.42], 0.3);
      w.addBox(s, -15, 24, 3.2, 0.8, 1.2, 5, [1.0, 0.70, 0.40], 0.3);
      w.addBox(s, -15, 25.2, 0.35, 0.35, 0.35, 25, [1.0, 0.10, 0.04], rng(), 0.5, 0.35);      // ENV-A feu d'obstacle
    }
    // >>> ENV-A cavaliers (chariots-cavaliers) qui roulent entre les piles, gyrophare orange ; réfrigérés : petites lampes vertes
    for (let r = 0; r < 2; r++) if (rng() < 0.6) {
      const d = -25 - r * 28, sd = rng(), v = 2.2 + rng() * 1.5, Lb = 120;
      const pos = [[0, 6.5, 0.0, 10.6, 0.5, 5.0, 24, [0.80, 0.55, 0.06]], [0, 13.6, 0.0, 6.0, 1.6, 0.7, 24, [0.80, 0.55, 0.06]]];
      w.addBox(S0 + 60, d - 2.6, 0, 6.0, 13.6, 0.6, 24, [0.80, 0.55, 0.06], sd, v, Lb);
      w.addBox(S0 + 60, d + 2.6, 0, 6.0, 13.6, 0.6, 24, [0.80, 0.55, 0.06], sd, v, Lb);
      w.addBox(S0 + 60, d, 12.8, 6.2, 1.4, 5.8, 24, [0.75, 0.50, 0.05], sd, v, Lb);
      w.addBox(S0 + 60 + 2.0, d - 2.2, 11.2, 1.8, 1.6, 1.4, 24, [0.12, 0.13, 0.14], sd, v, Lb);
      w.addBox(S0 + 60, d, 14.2, 0.5, 0.4, 0.5, 24, [5.0, 2.0, 0.2], sd, v, Lb);
      w.addBox(S0 + 60, d, 6.0, 12.2, 2.58, 2.44, 24, pick(rng, COUL), sd, v, Lb);
      if (pos.length < 0) break;
    }
    for (let i = 0; i < 6; i++) { const s = S0 + 4 + rng() * 112, d = -18 - Math.floor(rng() * 4) * 14 + 2.6; if (jctDist(s) > 12) w.addBox(s, d, 0.8 + Math.floor(rng() * 3) * 2.6, 0.12, 0.12, 0.05, 5, [0.2, 1.0, 0.35], 0.3); }
    // <<< ENV-A
    // entrepôts au fond, cheminée et torchère au loin
    for (let i = 0; i < 2; i++) { const s = S0 + 30 + i * 60, d = -120 - rng() * 40; w.addBox(s, d, 0, 55, 14 + rng() * 6, 30, 22, pick(rng, [[0.35, 0.37, 0.40], [0.42, 0.30, 0.22], [0.25, 0.32, 0.35]]), rng()); }
    if (rng() < 0.3) { const s = S0 + rng() * 120, d = -250 - rng() * 200; w.addBox(s, d, 0, 4, 60, 4, 6, [0.5, 0.48, 0.46], 0.3); w.addBox(s, d, 58, 4.2, 2, 4.2, 6, [0.6, 0.1, 0.05], 0.3); }
    for (let s2 = Math.ceil(S0 / 40) * 40 + 6; s2 < S0 + 120; s2 += 40) if (jctDist(s2) > 12) lampadaire(w, s2, -8.35, 0.15, -1, true);
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) {
      feux(w, S);
      // guérite et barrière de l'entrée du terminal
      w.addBox(S - 9, -14, 0, 2.6, 2.8, 2.6, 0, [0.85, 0.82, 0.76], 0.3, 1, 2);
      w.addBox(S + 6, -13, 0.9, 0.2, 0.2, 10, 8, [0.85, 0.15, 0.1], 0.4);
    }
  },
  genRight(w, b) {
    const rng = mulberry32(b * 4441 + 37), S0 = b * 120;
    for (let s2 = Math.ceil(S0 / 40) * 40 + 26; s2 < S0 + 120; s2 += 40) if (jctDist(s2) > 12) lampadaire(w, s2, 8.45, 0.15, 1, true);
    // bites d'amarrage sur le quai
    for (let s = S0 + 8; s < S0 + 120; s += 24) { if (jctDist(s) < 16) continue; w.objet('bitte', s, 39); w.addBox(s, 39, 0.02, 0.6, 0.8, 0.6, 6, [0.08, 0.08, 0.09], 0.3); w.objet(); }
    // portique à conteneurs
    if (jctDist(S0 + 60) > 40) {
      const C = pick(rng, [[0.55, 0.10, 0.06], [0.12, 0.28, 0.55], [0.75, 0.55, 0.10]]);
      const [a, c] = this.grue(S0 + 60);
      for (const s of [a, c]) for (const d of [16, 34]) w.addBox(s, d, 0.02, 1.4, 34, 1.4, 6, C, 0.4);
      for (const s of [a, c]) w.addBox(s, 25, 30, 1.6, 2.0, 22, 6, C, 0.4);
      w.addBox(S0 + 60, 47, 34, 4, 2.2, 90, 6, C, 0.4);
      w.addBox(S0 + 60, 26, 36.2, 10, 5, 8, 6, [0.8, 0.8, 0.78], 0.4);
      w.addBox(S0 + 60, 9, 34, 6, 4, 8, 6, [0.25, 0.25, 0.27], 0.4);
      for (let i = 0; i < 8; i++) w.addBox(S0 + 60, 12 + i * 10, 33.8, 0.4, 0.3, 0.4, 5, [1.0, 0.25, 0.1], 0.3);
      w.addBox(S0 + 60, 50, 31, 3, 1.2, 3, 6, [0.2, 0.2, 0.2], 0.4);
      // >>> ENV-A le portique travaille : chariot, câbles, palonnier et conteneur qui vont et viennent au-dessus du quai et du navire ;
      // feux d'obstacle qui clignotent au bout de la flèche et au sommet ; projecteurs sous la poutre
      { const sd = rng(), v = -(0.10 + rng() * 0.08), A = -26, cc = pick(rng, [[0.42, 0.10, 0.06], [0.08, 0.18, 0.40], [0.60, 0.30, 0.06], [0.70, 0.70, 0.68]]);
        w.addBox(S0 + 60, 47, 32.6, 5.5, 1.6, 6, 24, [0.75, 0.74, 0.70], sd, v, A);
        for (const o of [-1.8, 1.8]) w.addBox(S0 + 60 + o, 47, 17.2, 0.08, 15.4, 0.08, 24, [0.12, 0.12, 0.12], sd, v, A);
        w.addBox(S0 + 60, 47, 16.4, 12.6, 0.7, 2.7, 24, [0.75, 0.55, 0.08], sd, v, A);
        w.addBox(S0 + 60, 47, 13.8, 12.2, 2.58, 2.44, 24, cc, sd, v, A);
        w.addBox(S0 + 60, 47, 32.2, 0.9, 0.35, 0.9, 24, [6.0, 4.6, 3.0], sd, v, A); }
      for (const d of [-0.5, 93]) w.addBox(S0 + 60, d, 35.6, 0.6, 0.6, 0.6, 25, [1.0, 0.10, 0.04], rng(), 0.55, 0.3);
      for (const s of [a, c]) w.addBox(s, 16, 34.2, 0.5, 0.5, 0.5, 25, [1.0, 0.10, 0.04], rng(), 0.55, 0.3);
      for (let i = 0; i < 3; i++) w.addBox(S0 + 60, 18 + i * 14, 32.8, 1.4, 0.25, 0.8, 5, [1.0, 0.85, 0.6], 0.3);
      // <<< ENV-A
    }
    // cargo à quai : coque, conteneurs en pontée, château éclairé
    const navire = ((Math.floor(b / 3) % 3) + 3) % 3 !== 2;
    if (navire && jctDist(S0 + 60) > 50) {
      const coque = pick(mulberry32(Math.floor(b / 3) * 7 + 1), [[0.06, 0.07, 0.08], [0.35, 0.06, 0.05], [0.05, 0.14, 0.25]]);
      w.addBox(S0 + 60, 58, -6, 120.2, 12, 26, 6, coque, 0.4);
      w.addBox(S0 + 60, 58, 5.6, 120.2, 0.4, 26.2, 6, [0.55, 0.10, 0.06], 0.4);
      const COUL = [[0.42, 0.10, 0.06], [0.08, 0.18, 0.40], [0.10, 0.30, 0.18], [0.35, 0.36, 0.38], [0.60, 0.30, 0.06], [0.70, 0.70, 0.68]];
      for (let s = S0 + 2; s < S0 + 118; s += 12.6) for (let r = 0; r < 8; r++) { const n = 1 + Math.floor(rng() * 5); w.addBox(s + 6.1, 47.5 + r * 3, 6, 12.2, n * 2.6, 2.44, 20, pick(rng, COUL), rng()); }
      if (((b % 3) + 3) % 3 === 2) { w.addBox(S0 + 100, 58, 6, 14, 18, 22, 0, [0.88, 0.88, 0.86], 0.4, 5, 0); w.addBox(S0 + 100, 58, 24, 4, 8, 4, 6, [0.15, 0.15, 0.15], 0.4); }
      // >>> ENV-A hublots allumés le long de la coque, feux de pont, feu de mât qui clignote
      for (let s = S0 + 4; s < S0 + 118; s += 3.2) if (rng() < 0.55) w.addBox(s, 44.9, 1.6 + (rng() < 0.3 ? 1.6 : 0), 0.45, 0.45, 0.05, 5, [0.95, 0.70, 0.40], 0.3);
      for (let s = S0 + 10; s < S0 + 118; s += 26) { w.addBox(s, 46, 6, 0.15, 7, 0.15, 6, METAL, 0.3); w.addBox(s, 46.4, 12.9, 0.7, 0.3, 0.5, 5, [1.0, 0.85, 0.6], 0.3); }
      if (((b % 3) + 3) % 3 === 2) { w.addBox(S0 + 100, 58, 33, 0.5, 0.5, 0.5, 25, [1.0, 1.0, 0.95], 0.2, 0.8, 0.12); w.addBox(S0 + 92, 45.5, 12, 6, 0.4, 0.1, 5, [0.9, 0.7, 0.45], 0.3); }
      // <<< ENV-A
    }
    if (((b % 8) + 8) % 8 === 0 && b >= 8) ponton(w, S0, 40.05, [0.14, 0.14, 0.15], [0.75, 0.62, 0.10], () => -4.0, [1.0, 0.65, 0.35]);
    // >>> ENV-A un cavalier qui longe le quai entre les pieds des portiques, gyrophare ; panneaux d'écoutille empilés ; ballast jaune et noir
    if (rng() < 0.5 && jctDist(S0 + 60) > 70) {
      const d = 25, sd = rng(), v = -(2.5 + rng() * 1.5), Lb = 120;
      for (const o of [-2.6, 2.6]) w.addBox(S0 + 60, d + o, 0, 6.0, 13.6, 0.6, 24, [0.80, 0.55, 0.06], sd, v, Lb);
      w.addBox(S0 + 60, d, 12.8, 6.2, 1.4, 5.8, 24, [0.75, 0.50, 0.05], sd, v, Lb);
      w.addBox(S0 + 60 - 2.0, d - 2.2, 11.2, 1.8, 1.6, 1.4, 24, [0.12, 0.13, 0.14], sd, v, Lb);
      w.addBox(S0 + 60, d, 14.2, 0.5, 0.4, 0.5, 24, [5.0, 2.0, 0.2], sd, v, Lb);
      w.addBox(S0 + 60, d, 6.0, 12.2, 2.58, 2.44, 24, pick(rng, [[0.42, 0.10, 0.06], [0.08, 0.18, 0.40], [0.10, 0.30, 0.18]]), sd, v, Lb);
    }
    if (rng() < 0.5) { const s = S0 + 10 + rng() * 100; if (jctDist(s) > 30) for (let k = 0; k < 3; k++) w.addBox(s, 37, k * 0.9, 14, 0.9, 4.5, 6, [0.20, 0.24, 0.30], rng()); }
    for (let i = 0; i < 3; i++) { const s = S0 + 15 + i * 40; if (jctDist(s) > 20) { w.objet('borne', s, 13.0); w.addBox(s, 13.0, 0, 0.9, 0.9, 0.9, 17, [0.85, 0.65, 0.05], 0.5); w.objet(); } }
    // <<< ENV-A
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 53, 50, 8.5, 11.6, () => 0.15, 0, 0.9); marcheurs(w, time, 2400, 59, 30, -8.5, -9.3, () => 0.15, 3000000, 0.9); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14, 0.30); },
};

// ---------------------------------------------------------------------------------------------------------------------
// AMBER VALE : petite route de campagne en lacets doux à travers les vignes d'automne ; un pont de pierre sur la rivière tous les 960 m
// ---------------------------------------------------------------------------------------------------------------------
const AU = {
  RK: 11, LK: 10, maxArbres: 700, poussiere: [0.40, 0.30, 0.20], boue: [0.20, 0.14, 0.10],
  pont(s) { return Math.floor(s / JCT) * JCT + JCT / 2; },
  gorge(s) { return s < 300 ? 0 : 1 - smooth(12, 26, Math.abs(s - this.pont(s))); },
  curv(s, th) { return trace(s, th, 0.0064, 300, 0.7, 0.0085, 0.9, (x) => 1 - smooth(70, 140, Math.abs(x - this.pont(x)))); },
  curbH() { return 0; },
  colline(s) { return 0.75 + 0.5 * (snoise1(s / 380 + 2.2) * 0.5 + 0.5); },
  _R: new Float64Array(22), _L: new Float64Array(20),
  prof(side, s) {
    const g = this.gorge(s), fl = smooth(6, 14, jctDist(s)), h = this.colline(s);
    const P = side > 0 ? remplir(this._R, [7.6, 0, 8.9, 0, 9.0, -0.15, 9.05, -0.2, 9.8, -0.35, 11.5, 0, 30, 3, 60, 8, 110, 16, 200, 28, 500, 55])
      : remplir(this._L, [-7.6, 0, -8.9, 0, -9.0, -0.15, -9.05, -0.2, -9.8, -0.35, -11.5, 0, -30, 1.5, -70, 5, -150, 12, -400, 30]);
    const K = side > 0 ? 11 : 10;
    for (let j = 5; j < K; j++) P[j * 2 + 1] = (P[j * 2 + 1] * h + (j > 6 ? 1.5 * snoise1(s / 90 + j * 2.3 + side) : 0)) * fl;
    if (g > 0) for (let j = 2; j < K; j++) P[j * 2 + 1] = lerp(P[j * 2 + 1], j === 2 ? -1.6 : -6.0, g * (j < K - 2 ? 1 : 0.5));
    return P;
  },
  sol(w, s, d) {
    if (Math.abs(d) <= 7.6) return 0;
    if (Math.abs(d) < 8.95 && this.gorge(s) > 0) return 0;
    return interp(this.prof(d > 0 ? 1 : -1, s), d > 0 ? 11 : 10, d);
  },
  mur(w, s, d) { return this.gorge(s) > 0.3 && Math.abs(d) > 8.5 && Math.abs(d) < 8.95 ? 1.0 : 0; },
  surface(w, s, d) { if (Math.abs(d) < 9.0) return 0; return this.sol(w, s, d) < MONDE.oceanY + 0.15 ? 3 : 1; },
  arbreIci(w, row, s) { return this.gorge(s) < 0.01; },
  genLeft(w, b) {
    const rng = mulberry32(b * 5101 + 61), S0 = b * 120, PIER = [0.52, 0.45, 0.36];
    // muret de pierres sèches le long du pré, mélèzes isolés, ferme
    for (let i = 0; i < 6; i++) { const s = S0 + i * 20 + 10; if (jctDist(s) < 14 || this.gorge(s) > 0.01) continue; w.objet('muretJ', s, -10.6); w.addBox(s, -10.6, this.sol(w, s, -10.6) - 0.1, 19.6, 0.9, 0.55, 21, PIER, rng(), 0); w.objet(); }
    foret(w, this, S0, rng, 5, -14, -120, 12, 20, (s) => this.gorge(s) < 0.01);
    if (rng() < 0.35) {
      const s = S0 + 30 + rng() * 60, d = -30 - rng() * 30, y = this.sol(w, s, d);
      if (jctDist(s) > 60 && this.gorge(s) < 0.01) {
        w.objet('grange', s, d);
        w.addBox(s, d, y - 1, 14, 7.5, 9, 21, PIER, rng(), 1);
        w.addBox(s, d, y + 6.5, 15, 3.4, 10, 14, [0.55, 0.22, 0.12], rng());
        w.objet();
      }
    }
    if (rng() < 0.25) { const s = S0 + rng() * 120, d = -16 - rng() * 30, y = this.sol(w, s, d); if (jctDist(s) > 30 && this.gorge(s) < 0.01) { w.objet('tracteur', s, d); w.addBox(s, d, y + 0.6, 3.2, 1.4, 1.8, 6, [0.15, 0.35, 0.12], 0.4); w.addBox(s - 0.6, d, y + 2.0, 1.4, 1.3, 1.4, 11, [0.15, 0.35, 0.12], 0.4); for (const [a, c] of [[-1.1, -1.0], [-1.1, 1.0]]) w.addBox(s + a, d + c, y, 1.6, 1.6, 0.5, 6, [0.03, 0.03, 0.03], 0.4); w.objet(); } }
    // clocher au loin sur la colline
    if (((b % 9) + 9) % 9 === 4) { const s = S0 + 60, d = -180, y = this.sol(w, s, d); w.addBox(s, d, y - 2, 6, 22, 6, 21, PIER, 0.4, 1); w.addBox(s, d, y + 20, 6.6, 7, 6.6, 14, [0.50, 0.22, 0.12], 0.4); }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) feux(w, S);
    this.pontPierre(w, b);
  },
  genRight(w, b) {
    const rng = mulberry32(b * 8831 + 67), S0 = b * 120;
    // tonneaux et caisses au bout des rangs, vendangeurs dans les vignes
    if (rng() < 0.6) { const s = S0 + rng() * 120, d = 12.5; if (jctDist(s) > 14 && this.gorge(s) < 0.01) for (let i = 0; i < 3; i++) { w.objet('tonneau', s + i * 1.1, d); w.addBox(s + i * 1.1, d, this.sol(w, s, d), 0.9, 1.1, 0.9, 6, [0.35, 0.20, 0.10], 0.4); w.objet(); } }
    for (let i = 0; i < 4; i++) { const s = S0 + rng() * 120, d = 16 + rng() * 50; if (jctDist(s) < 14 || this.gorge(s) > 0.01) continue; w.addPerson(s, d, this.sol(w, s, d), 1.5 + rng() * 0.3, rng(), 0); }
    if (rng() < 0.35) { const s = S0 + rng() * 120, d = 40 + rng() * 60; if (this.gorge(s) < 0.01) { const y = this.sol(w, s, d); w.addBox(s, d, y - 1, 10, 6, 8, 21, [0.62, 0.52, 0.38], rng(), 1); w.addBox(s, d, y + 5, 11, 3, 9, 14, [0.55, 0.22, 0.12], rng()); } }
    // village au carrefour : maisons de pierre, fontaine
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      const S = S0;
      for (const [o, dd] of [[-24, 16], [24, 18], [-26, -18], [28, -20], [-46, 26], [48, -30]]) {
        const s = S + o, y = this.sol(w, s, dd);
        w.objet('chalet', s, dd);
        w.addBox(s, dd, y - 1.2, 10, 7.2, 8, 21, [0.58, 0.50, 0.38], rng(), 1);
        w.addBox(s, dd, y + 6, 11, 3.2, 9, 14, [0.55, 0.24, 0.13], rng());
        w.objet();
      }
      w.addBox(S + 14, 12.5, 0, 2.4, 0.8, 2.4, 21, [0.6, 0.55, 0.48], 0.4);
    }
  },
  pontPierre(w, b) {
    const S0 = b * 120, B = this.pont(S0 + 60);
    if (!(B >= S0 && B < S0 + 120 && B > 300)) return;
    const PIER = [0.55, 0.48, 0.38];
    w.addBox(B, 0, -1.95, 34, 1.9, 17.6, 21, PIER, 0.4);
    for (const sg of [-1, 1]) { w.objet('muretJ', B, sg * 8.75); w.addBox(B, sg * 8.75, 0, 34, 1.0, 0.45, 21, PIER, 0.6); w.objet(); }
    // l'arc : intrados en poutres inclinées, tympans pleins au-dessus
    const N = 16;
    for (let i = 0; i < N; i++) {
      const u0 = i / N * 2 - 1, u1 = (i + 1) / N * 2 - 1, um = (u0 + u1) / 2, sm = B + um * 16;
      const y = (u) => -1.9 - 4.0 * u * u, pente = (y(u1) - y(u0)) / (32 / N);
      w.addBox(sm, 0, y(um) - 0.6, 32 / N + 0.05, 0.6, 17.4, 19, [0.50, 0.44, 0.35], 0.5, pente, 0);
      for (const sg of [-1, 1]) w.addBox(sm, sg * 8.4, Math.max(y(u0), y(u1)), 32 / N + 0.05, -1.95 - Math.max(y(u0), y(u1)), 0.8, 21, PIER, 0.3);
    }
    for (const sg of [-1, 1]) w.addBox(B + sg * 17.5, 0, -6.5, 3.5, 4.6, 18, 21, PIER, 0.5);
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 71, 40, -8.2, -8.8, () => 0, 0, 0.8); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 100, 0.5); },
};

// ---------------------------------------------------------------------------------------------------------------------
// STORM FLATS : une ligne droite sans fin sur un désert de sel, l'orage qui gronde ; flaques en miroir, poteaux, un motel au carrefour
// ---------------------------------------------------------------------------------------------------------------------
const SE = {
  RK: 8, LK: 8, poussiere: [0.80, 0.80, 0.78], boue: [0.55, 0.55, 0.53],
  curv(s, th) { return trace(s, th, 0.0007, 2000, 3.3, 0.0012, 0.3); },
  curbH() { return 0; },
  _R: new Float64Array(16), _L: new Float64Array(16),
  prof(side, s) {
    const P = side > 0 ? this._R : this._L, D = [7.6, 8.4, 9.5, 20, 80, 300, 1200, 4000], Y = [0, -0.06, -0.22, -0.25, -0.24, -0.23, -0.22, -0.2];
    for (let j = 0; j < 8; j++) { P[j * 2] = side * D[j]; P[j * 2 + 1] = Y[j] + (j >= 3 ? 0.05 * snoise1(s / 37 + j * 3.1 + side * 5) : 0); }
    return P;
  },
  sol(w, s, d) { if (Math.abs(d) <= 7.6) return 0; return interp(this.prof(d > 0 ? 1 : -1, s), 8, d); },
  mur() { return 0; },
  surface(w, s, d) { return Math.abs(d) > 9.5 && this.sol(w, s, d) < MONDE.oceanY ? 2 : 0; },
  arbreOk() { return false; },
  genLeft(w, b) { this.cote(w, b, -1); const S = Math.round((b * 120 + 60) / JCT) * JCT; if (S >= b * 120 && S < b * 120 + 120 && S >= JCT) feux(w, S); },
  genRight(w, b) {
    this.cote(w, b, 1);
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      // motel isolé et sa pompe, enseigne lumineuse, château d'eau
      const S = b * 120;
      w._jetee = true;
      w.addBox(S + 30, 24, -0.2, 34, 3.6, 9, 0, [0.80, 0.74, 0.62], 0.4, 1, 4);
      w.addBox(S + 30, 24, 3.4, 35, 0.4, 10, 6, [0.25, 0.22, 0.20], 0.4);
      w.addBox(S + 8, 16, -0.2, 0.5, 11, 0.5, 6, METAL, 0.3);
      w.addBox(S + 8, 16, 9, 6, 2.6, 0.4, 18, [1.0, 0.25, 0.35], 0.77);
      w.objet('pompe', S + 18, 13); w.addBox(S + 18, 13, -0.2, 0.6, 1.8, 0.9, 6, [0.75, 0.12, 0.08], 0.3); w.objet();
      for (const [a, c] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) w.addBox(S - 30 + a, 40 + c, -0.2, 0.3, 12, 0.3, 6, METAL, 0.3);
      w.addBox(S - 30, 40, 11.8, 5, 4.5, 5, 6, [0.55, 0.55, 0.55], 0.3);
      w._jetee = false;
    }
  },
  cote(w, b, sg) {
    const rng = mulberry32(b * 7001 + (sg > 0 ? 1 : 2)), S0 = b * 120;
    // poteaux télégraphiques et leurs fils (côté droit), bornes kilométriques, carcasses
    if (sg > 0) for (let s = Math.ceil(S0 / 60) * 60; s < S0 + 120; s += 60) {
      if (jctDist(s) < 14) continue;
      w.objet('poteau', s, 13); w.addBox(s, 13, -0.25, 0.26, 9.5, 0.26, 6, [0.20, 0.15, 0.10], 0.3); w.addBox(s, 13, 8.6, 0.18, 0.18, 2.6, 6, [0.20, 0.15, 0.10], 0.3); w.objet();
      for (const o of [-1.0, 1.0]) for (let i = 1; i < 12; i++) { const t = i / 12; w.addBox(s + 60 * t, 13 + o, 8.85 - 1.8 * Math.sin(Math.PI * t), 5.0, 0.025, 0.025, 6, [0.02, 0.02, 0.02], 0.5); }
    }
    for (let s = Math.ceil(S0 / 100) * 100 + (sg > 0 ? 50 : 0); s < S0 + 120; s += 100) { if (jctDist(s) < 10) continue; w.objet('balise', s, sg * 8.9); w.addBox(s, sg * 8.9, -0.1, 0.12, 1.2, 0.12, 6, [0.85, 0.85, 0.82], 0.4); w.addBox(s, sg * 8.9, 0.9, 0.13, 0.18, 0.13, 5, [0.9, 0.5, 0.1], 0.4); w.objet(); }
    if (rng() < 0.08) { const s = S0 + rng() * 120, d = sg * (30 + rng() * 80); w.objet('rocher', s, d); w.addBox(s, d, -0.2, 4.4, 0.9, 1.8, 6, [0.30, 0.16, 0.08], 0.4); w.addBox(s - 0.3, d, 0.6, 2.2, 0.6, 1.6, 6, [0.28, 0.15, 0.08], 0.4); w.objet(); }
    if (rng() < 0.15) { const s = S0 + rng() * 120, d = sg * (20 + rng() * 40); w.addPerson(s, d, -0.2, 1.65, rng(), 0); }
  },
  genPeople(w, time) { },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 60, 0.4); },
};

// >>> COMPLET cinq mondes de plus (Terrace Rise, Ember Coast, Tulip Polder, Glass District, Aurora Reach). Mêmes outils, même route plate.
// virage franc : une courbe en bosse de demi-longueur L (plateau p), d'angle total ang, centrée en c, de signe sg
function virage(u, p, L, ang) { const a = Math.abs(u); if (a > L) return 0; const r = L - p; return (ang / (2 * p + r)) * (1 - smooth(p, L, a)); }
// lampe de rue simple (fût, tête), pour les mondes de jour
function borneLumineuse(w, s, d, y, col) { w.objet('lampe', s, d); w.addBox(s, d, y, 0.12, 3.6, 0.12, 6, [0.06, 0.06, 0.065], 0.3); w.addBox(s, d, y + 3.6, 0.30, 0.25, 0.30, 5, col, 0.3); w.objet(); }

// ---------------------------------------------------------------------------------------------------------------------
// TERRACE RISE : rizières en terrasses noyées, brume du lever du soleil ; la route serpente à flanc de colline
// ---------------------------------------------------------------------------------------------------------------------
const TR = {
  RK: 22, LK: 22, maxArbres: 600, penche: 1.4, poussiere: [0.36, 0.30, 0.22], boue: [0.20, 0.17, 0.12],
  curv(s, th) { return trace(s, th, 0.0072, 260, 4.2, 0.0098, 0.9); },
  curbH() { return 0; },
  _R: new Float64Array(44), _L: new Float64Array(44),
  // terrasses : marches de 6 à 9 m, hauteur 1,1 à 1,6 m, bord qui ondule doucement avec s
  prof(side, s) {
    const P = side > 0 ? this._R : this._L, sg = side, fl = smooth(6, 16, jctDist(s));
    const base = [7.6, 0, 8.9, 0, 9.0, -0.12, 10.2, -0.35, 11.0, -0.30];
    for (let i = 0; i < 10; i++) P[i] = i % 2 ? base[i] : sg * base[i];
    let d = 11.0, y = -0.3, j = 5;
    for (let k = 0; j < 21; k++) {
      const w = 7.2 + 1.6 * snoise1(s / 90 + k * 1.7 + sg) + 1.2 * snoise1(s / 410 + k * 0.9 + sg * 3);
      const x = 1.1 + 0.5 * hashN(k * 7.3 + sg), h = sg > 0 ? -x : 0.75 * x;
      d += 0.35; y += h * fl; P[j * 2] = sg * d; P[j * 2 + 1] = y; j++;
      if (j >= 21) break;
      d += w; P[j * 2] = sg * d; P[j * 2 + 1] = y; j++;
    }
    P[42] = sg * 900; P[43] = y + (sg > 0 ? -40 : 22) * fl;
    return P;
  },
  sol(w, s, d) { if (Math.abs(d) <= 7.6) return 0; return interp(this.prof(d > 0 ? 1 : -1, s), 22, d); },
  mur() { return 0; },
  surface(w, s, d) { const a = Math.abs(d); if (a < 9.0) return 0; return a > 11.4 ? 2 : 1; },
  arbreOk(row, s) { return hashN(Math.floor(s / 40) * 2.7 + row) < (row ? 0.35 : 0.55); },
  genLeft(w, b) { this.cote(w, b, -1); const S = Math.round((b * 120 + 60) / JCT) * JCT; if (S >= b * 120 && S < b * 120 + 120 && S >= JCT) feux(w, S); },
  genRight(w, b) {
    this.cote(w, b, 1);
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      // hameau sur pilotis au carrefour : maisons de bois, toits de tuiles sombres, grenier, étals
      const S = b * 120, rng = mulberry32(b * 313);
      for (const [o, dd] of [[-26, 16], [24, 17], [-30, -17], [30, -18], [-50, 26], [52, -28]]) {
        const s = S + o, y = this.sol(w, s, dd);
        w.objet('chalet', s, dd);
        for (const [a, c] of [[-3.5, -2.5], [3.5, -2.5], [-3.5, 2.5], [3.5, 2.5]]) w.addBox(s + a, dd + c, y - 2, 0.35, 3.2, 0.35, 6, [0.22, 0.15, 0.09], 0.3);
        w.addBox(s, dd, y + 1.2, 8, 2.8, 6, 13, lin('#6a4a2c'), rng());
        w.addBox(s, dd, y + 4.0, 10, 2.6, 8, 14, [0.10, 0.10, 0.11], rng());
        w.objet();
      }
      for (let i = 0; i < 3; i++) { const s = S + 12 + i * 4.5; w.objet('stand', s, 10.4); w.addBox(s, 10.4, this.sol(w, s, 10.4), 3.2, 0.9, 1.4, 6, BOIS, 0.4); w.addBox(s, 10.4, 2.1, 3.6, 0.10, 2.0, 8, pick(rng, [lin('#c0392b'), lin('#2e86ab'), lin('#e1a43a')]), rng()); for (const o of [-1.6, 1.6]) w.addBox(s + o, 10.4, 0, 0.06, 2.1, 0.06, 6, METAL, 0.3); w.objet(); }
    }
  },
  cote(w, b, sg) {
    const rng = mulberry32(b * 4441 + (sg > 0 ? 9 : 4)), S0 = b * 120;
    // poteaux électriques en bois, fils
    if (sg < 0) for (let s = Math.ceil(S0 / 45) * 45; s < S0 + 120; s += 45) {
      if (jctDist(s) < 14) continue;
      const y = this.sol(w, s, -10.4);
      w.objet('poteau', s, -10.4); w.addBox(s, -10.4, y, 0.24, 8.5, 0.24, 6, [0.22, 0.16, 0.10], 0.3); w.addBox(s, -10.4, y + 7.8, 0.14, 0.14, 1.8, 6, [0.22, 0.16, 0.10], 0.3); w.objet();
      for (let i = 1; i < 9; i++) { const t = i / 9; w.addBox(s + 45 * t, -10.4, y + 8.0 - 1.2 * Math.sin(Math.PI * t), 5.0, 0.025, 0.025, 6, [0.02, 0.02, 0.02], 0.5); }
    }
    // bornes de bord de route à bande rouge
    for (let s = Math.ceil(S0 / 30) * 30 + (sg > 0 ? 15 : 0); s < S0 + 120; s += 30) {
      if (jctDist(s) < 10) continue;
      w.objet('balise', s, sg * 9.4); w.addBox(s, sg * 9.4, this.sol(w, s, sg * 9.4), 0.16, 0.9, 0.16, 6, [0.82, 0.80, 0.76], 0.4); w.addBox(s, sg * 9.4, this.sol(w, s, sg * 9.4) + 0.6, 0.17, 0.12, 0.17, 6, [0.6, 0.06, 0.04], 0.4); w.objet();
    }
    // abris de paille, meules, épouvantails, gens dans l'eau des rizières, bananiers (palmiers bas)
    for (let i = 0; i < 7; i++) {
      const s = S0 + rng() * 120, d = sg * (13 + rng() * 60), y = this.sol(w, s, d), t = rng();
      if (jctDist(s) < 14) continue;
      if (t < 0.25) { w.objet('botte', s, d); w.addBox(s, d, y, 1.5, 1.3, 1.5, 9, [0.55, 0.45, 0.22], rng()); w.addBox(s, d, y + 1.3, 1.7, 1.0, 1.7, 14, [0.48, 0.40, 0.20], rng()); w.objet(); }
      else if (t < 0.45) { w.objet('stand', s, d); for (const [a, c] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) w.addBox(s + a, d + c, y, 0.12, 2.0, 0.12, 6, [0.30, 0.22, 0.12], 0.3); w.addBox(s, d, y + 2.0, 4.2, 1.2, 3.4, 14, [0.50, 0.42, 0.24], rng()); w.objet(); }
      else if (t < 0.8) { w.addPerson(s, d, y + 0.02, 1.5 + rng() * 0.25, rng(), 0); if (rng() < 0.5) w.addPerson(s + 1.8, d + sg, y + 0.02, 1.5 + rng() * 0.25, rng(), 0); }
      else { w.objet('barriere', s, d); w.addBox(s, d, y, 0.12, 1.7, 0.12, 6, [0.30, 0.22, 0.12], 0.3); w.addBox(s, d, y + 1.3, 0.1, 0.1, 1.3, 6, [0.30, 0.22, 0.12], 0.3); w.addBox(s, d, y + 1.1, 0.4, 0.6, 0.3, 7, [0.6, 0.3, 0.1], rng()); w.objet(); }
    }
    foret(w, this, S0, rng, 3, sg * 70, sg * 220, 9, 16);
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 31, 30, -9.2, -9.8, (s, d) => this.sol(w, s, d), 0, 0.8); marcheurs(w, time, 2400, 37, 22, 9.2, 9.8, (s, d) => this.sol(w, s, d), 3000000, 0.8); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 80, 0.4); },
};

// ---------------------------------------------------------------------------------------------------------------------
// EMBER COAST : côte volcanique au crépuscule ; sable noir et mer sombre à droite, champs de lave fissurés et rougeoyants à gauche,
// chenal de lave qui longe la route, cendres qui tombent
// ---------------------------------------------------------------------------------------------------------------------
const EM = {
  RK: 11, LK: 12, maxArbres: 300, poussiere: [0.10, 0.09, 0.09], boue: [0.06, 0.05, 0.05],
  curv(s, th) { return trace(s, th, 0.0045, 480, 7.7, 0.0062, 0.6); },
  curbH() { return 0; },
  _R: new Float64Array(22), _L: new Float64Array(24),
  prof(side, s) {
    const fl = smooth(6, 14, jctDist(s));
    if (side > 0) {
      const P = remplir(this._R, [7.6, 0, 8.9, 0, 9.0, -0.12, 10.6, -0.3, 13.5, -0.7, 20, -1.6, 34, -2.4, 52, -3.0, 80, -4.0, 200, -7, 900, -12]);
      for (let j = 4; j < 9; j++) P[j * 2 + 1] = P[j * 2 + 1] + 0.3 * snoise1(s / 60 + j);
      return P;
    }
    const P = remplir(this._L, [-7.6, 0, -8.9, 0, -9.0, -0.1, -10.6, -0.25, -14, 0.4, -24, 1.2, -36, 0.8, -38.5, -1.4, -47.5, -1.4, -50, 1.0, -120, 6, -900, 40]);
    for (let j = 4; j < 12; j++) if (j < 7 || j > 9) P[j * 2 + 1] = (P[j * 2 + 1] + 1.2 * snoise1(s / 45 + j * 2.1) * (j > 9 ? 3 : 1)) * fl;
    const cv = smooth(5, 9, jctDist(s));      // au carrefour, le chenal passe dessous : la rue reste à niveau
    for (let j = 7; j <= 9; j++) P[j * 2 + 1] *= cv;
    return P;
  },
  sol(w, s, d) { if (Math.abs(d) <= 7.6) return 0; return interp(this.prof(d > 0 ? 1 : -1, s), d > 0 ? 11 : 12, d); },
  // le chenal de lave est une fosse : on y tombe, on n'y roule pas
  mur(w, s, d) { return d < -37.5 && d > -48.5 && jctDist(s) > 8 ? 2.0 : 0; },
  surface(w, s, d) { if (Math.abs(d) < 9.0) return 0; if (d > 0) return this.sol(w, s, d) < MONDE.oceanY + 0.1 ? 3 : 1; return 1; },
  arbreOk(row, s) { return hashN(Math.floor(s / 40) * 5.1 + row) < 0.25; },
  genLeft(w, b) {
    const rng = mulberry32(b * 6121 + 3), S0 = b * 120;
    // pont sur le chenal de lave aux carrefours, garde-fous
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) {
      feux(w, S);
      w._jetee = true;
      w.addBox(S, -43, -0.42, 10.4, 0.42, 12, 6, [0.20, 0.19, 0.18], 0.3);
      for (const o of [-5.1, 5.1]) w.addBox(S + o, -43, 0, 0.12, 1.0, 12, 10, [0.30, 0.30, 0.30], 0.4);
      w._jetee = false;
    }
    // coulées figées : blocs de basalte, cheminées fumantes (pierre et rougeoiement), panneaux de danger
    for (let i = 0; i < 10; i++) {
      const s = S0 + rng() * 120, d = -12 - rng() * 22, y = this.sol(w, s, d), r = 0.5 + rng() * 1.6;
      if (jctDist(s) < 12) continue;
      w.objet('rocher', s, d); w.addBox(s, d, y - 0.3, r * 2.2, r * 1.1, r * 1.6, 12, [0.06, 0.055, 0.055], rng()); w.objet();
      if (rng() < 0.18) w.addBox(s, d, y + r * 0.8, r * 0.5, 0.18, r * 0.5, 5, [1.0, 0.28, 0.04].map(c => c * 0.6), rng());
    }
    for (let i = 0; i < 2; i++) {
      const s = S0 + rng() * 120, d = -55 - rng() * 120, y = this.sol(w, s, d), h = 3 + rng() * 5;
      w.addBox(s, d, y - 0.5, 4, h, 4, 12, [0.07, 0.06, 0.06], rng());
      w.addBox(s, d, y + h - 0.5, 1.6, 0.4, 1.6, 5, [1.0, 0.30, 0.05], rng());
    }
    if (rng() < 0.45) { const s = S0 + rng() * 120; if (jctDist(s) > 20) { w.objet('panneau', s, -9.4); w.addBox(s, -9.4, 0, 0.08, 1.7, 0.08, 6, METAL, 0.3); w.addBox(s, -9.35, 1.7, 0.05, 0.8, 0.8, 17, [0.95, 0.55, 0.05], 0.4); w.objet(); } }
    // glissière côté chenal
    for (let i = 0; i < 6; i++) { const s = S0 + i * 20 + 10; if (jctDist(s) < 14) continue; const y = this.sol(w, s, -10.0); w.objet('glissiere', s, -10.0); w.addBox(s, -10.0, y + 0.45, 20.2, 0.32, 0.06, 16, [0.50, 0.50, 0.50], 0.5); for (let k = 0; k < 5; k++) w.addBox(s - 10 + k * 4 + 2, -10.0, y, 0.10, 0.75, 0.10, 6, METAL, 0.3); w.objet(); }
  },
  genRight(w, b) {
    const rng = mulberry32(b * 7333 + 8), S0 = b * 120;
    // lampadaires de la promenade, bancs, barques tirées sur le sable noir, cabanes de pêcheurs, observatoire au carrefour
    for (let s = Math.ceil(S0 / 40) * 40 + 20; s < S0 + 120; s += 40) if (jctDist(s) > 12) lampadaire(w, s, 9.6, this.sol(w, s, 9.6), 1, true);
    for (let i = 0; i < 3; i++) {
      const s = S0 + rng() * 120, d = 22 + rng() * 14, y = this.sol(w, s, d);
      if (jctDist(s) < 14) continue;
      if (rng() < 0.6) { w.objet('bateau', s, d); w.addBox(s, d, y, 4.6, 0.8, 1.6, 6, pick(rng, [lin('#b03a2e'), lin('#e8e2d0'), lin('#2a5c8a')]), rng()); w.addBox(s, d, y + 0.8, 4.0, 0.1, 1.4, 6, BOIS, 0.3); w.objet(); }
      else { w.objet('banc', s, 10.6); w.addBox(s, 10.6, this.sol(w, s, 10.6), 1.8, 0.45, 0.5, 6, BOIS, 0.3); w.objet(); }
    }
    if (((b % 8) + 8) % 8 === 0 && b >= 8) {
      const S = S0;
      for (const [o, dd] of [[-28, 18], [30, 20]]) { const y = this.sol(w, S + o, dd); w.objet('chalet', S + o, dd); w.addBox(S + o, dd, y - 0.5, 10, 4.2, 7, 22, [0.12, 0.12, 0.13], rng()); w.addBox(S + o, dd, y + 3.7, 11, 0.5, 8, 6, [0.08, 0.08, 0.08], 0.4); w.objet(); }
      w.addBox(S - 60, 40, this.sol(w, S - 60, 40) - 1, 8, 14, 8, 21, [0.18, 0.17, 0.17], 0.5, 1);
      w.addBox(S - 60, 40, this.sol(w, S - 60, 40) + 13, 9, 3, 9, 14, [0.10, 0.10, 0.11], 0.5);
      w.addBox(S - 60, 40, this.sol(w, S - 60, 40) + 16, 0.9, 0.9, 0.9, 5, [1.0, 0.85, 0.5], 0.5);
    }
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 41, 26, 9.4, 10.4, (s, d) => this.sol(w, s, d), 0, 0.8); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 70, 0.3); },
};

// ---------------------------------------------------------------------------------------------------------------------
// TULIP POLDER : printemps, matin lavé par la pluie ; longues lignes droites coupées de virages à angle droit, canal à droite,
// champs de tulipes en bandes, moulins, peupliers
// ---------------------------------------------------------------------------------------------------------------------
// >>> ENV-A moulin à vent dont les ailes tournent (style 23 : rotor animé dans le vertex shader), éolienne à trois pales
function moulinEnvA(w, s, d, y, rng, k = 1) {
  const hub = y + 15 * k, sg = d < 0 ? 1 : -1, dv = d + sg * 3.75 * k;
  w.objet('grange', s, d);
  w.addBox(s, d, y, 7.4 * k, 4 * k, 7.4 * k, 21, [0.40, 0.24, 0.17], rng(), 0);
  w.addBox(s, d, y + 4 * k, 6.6 * k, 9.8 * k, 6.6 * k, 27, pick(rng, [lin('#3c3530'), lin('#2f3a2e'), lin('#3a2f2a')]), rng());
  w.addBox(s, d, y + 13.6 * k, 5.0 * k, 2.6 * k, 5.0 * k, 14, [0.16, 0.14, 0.13], rng());
  w.addBox(s, d, y + 4.1 * k, 8.8 * k, 0.18, 8.8 * k, 6, BOIS, 0.3);
  w.addBox(s, d + sg * 3.3 * k, y + 1.2 * k, 1.4, 2.4, 0.2, 6, [0.10, 0.16, 0.10], 0.3);
  w.objet();
  const v = 0.42 + rng() * 0.25, ph = rng() * 3.14, L = 10.5 * k;
  for (let i = 0; i < 2; i++) {
    w.addBox(s, dv, hub - 0.18, 2 * L, 0.36, 0.26, 23, [0.30, 0.22, 0.15], 0.2, v, ph + i * Math.PI / 2);
    w.addBox(s, dv + sg * 0.16, hub - 0.95, 2 * L * 0.94, 1.9, 0.05, 23, [0.55, 0.50, 0.42], i ? 0.93 : 0.83, v, ph + i * Math.PI / 2);
  }
  w.addBox(s, dv - sg * 0.1, hub - 0.5, 1.0, 1.0, 1.0, 6, [0.12, 0.11, 0.10], 0.3);
}
function eolienneEnvA(w, s, d, y, H, rng) {
  const sg = d < 0 ? 1 : -1, ph = rng() * 6.28, v = 0.9 + rng() * 0.4, R = H * 0.48;
  w.addBox(s, d, y, 3.0, H, 3.0, 6, [0.86, 0.86, 0.84], 0.3);
  w.addBox(s, d + sg * 0.8, y + H - 1.3, 3.0, 3.0, 9.0, 6, [0.88, 0.88, 0.86], 0.3);
  w.addBox(s, d + sg * 5.2, y + H - 1.2, 2.4, 2.4, 2.4, 6, [0.82, 0.82, 0.80], 0.3);
  for (let i = 0; i < 3; i++) w.addBox(s, d + sg * 5.6, y + H - 0.9, R, 1.8, 0.7, 23, [0.92, 0.92, 0.90], 0.1, v, 10 + ph + i * 2.0944);
  w.addBox(s, d + sg * 0.8, y + H + 1.7, 0.5, 0.5, 0.5, 25, [1.0, 0.08, 0.04], 0.3, 0.5, 0.25);
}
// <<< ENV-A
const PL = {
  RK: 13, LK: 9, maxArbres: 700, penche: 0.15, poussiere: [0.30, 0.26, 0.18], boue: [0.16, 0.13, 0.09],
  curv(s, th) {
    if (s < 380) return 0;
    const k = Math.floor((s - 480) / 960 + 0.5), u = s - (k * 960 + 480), sg = (k & 1) ? 1 : -1;      // un virage à 90° à mi-chemin entre deux carrefours
    return sg * virage(u, 45, 65, Math.PI / 2);
  },
  curbH() { return 0; },
  _R: new Float64Array(26), _L: new Float64Array(18),
  prof(side, s) {
    const c = smooth(10, 16, jctDist(s));
    if (side > 0) return remplir(this._R, [7.6, 0, 8.9, 0, 9.0, -0.08, 10.6, -0.12, 11.8, -0.3, 12.6, -0.4 - 2.0 * c, 13.4, -2.6 * c - 0.4 * (1 - c), 21.4, -2.6 * c - 0.4 * (1 - c), 22.2, -0.4 - 2.0 * c, 23.0, -0.4, 40, -0.55, 400, -0.6, 4000, -0.6]);
    return remplir(this._L, [-7.6, 0, -8.9, 0, -9.0, -0.08, -10.6, -0.12, -11.6, -0.3, -12.4, -0.42, -60, -0.5, -400, -0.6, -4000, -0.6]);
  },
  sol(w, s, d) { if (Math.abs(d) <= 7.6) return 0; return interp(this.prof(d > 0 ? 1 : -1, s), d > 0 ? 13 : 9, d); },
  mur() { return 0; },
  surface(w, s, d) { if (Math.abs(d) < 9.0) return 0; return this.sol(w, s, d) < MONDE.oceanY ? 3 : 1; },
  arbreOk(row, s) { return row === 0 ? hashN(Math.floor(s / 220) * 1.7) < 0.75 : true; },
  genLeft(w, b) {
    const rng = mulberry32(b * 2203 + 17), S0 = b * 120;
    // >>> ENV-A moulins à vent plus nombreux et plus proches, ailes qui tournent ; un moulin près de chaque carrefour
    if (((b % 3) + 3) % 3 !== 0) {
      const s = S0 + 30 + rng() * 60, d = -34 - rng() * 110;
      if (jctDist(s) > 40) moulinEnvA(w, s, d, this.sol(w, s, d), rng, 0.9 + rng() * 0.3);
    }
    { const SJ = Math.round((S0 + 60) / JCT) * JCT; if (SJ >= S0 && SJ < S0 + 120 && SJ >= JCT) moulinEnvA(w, SJ + 46, -36, this.sol(w, SJ + 46, -36), rng, 1.1); }
    // <<< ENV-A
    // fermes en brique à pignon, serres, vélos de passage
    if (rng() < 0.45) {
      const s = S0 + 20 + rng() * 80, d = -18 - rng() * 30, y = this.sol(w, s, d);
      if (jctDist(s) > 40) {
        w.objet('grange', s, d);
        w.addBox(s, d, y, 12, 4.5, 9, 21, [0.45, 0.16, 0.10], rng(), 1);
        w.addBox(s, d, y + 4.5, 13, 4.5, 10, 14, [0.12, 0.12, 0.12], rng());
        w.objet();
      }
    }
    if (rng() < 0.3) { const s = S0 + rng() * 100, d = -70 - rng() * 60, y = this.sol(w, s, d); w.addBox(s, d, y, 30, 4, 12, 11, [0.7, 0.72, 0.7], 0.3); }
    // piquets de clôture et boîtes aux lettres
    for (let i = 0; i < 4; i++) { const s = S0 + i * 30 + 7; if (jctDist(s) < 14) continue; w.objet('boiteLettres', s, -9.6); w.addBox(s, -9.6, 0, 0.08, 1.05, 0.08, 6, METAL, 0.3); w.addBox(s, -9.6, 1.05, 0.45, 0.32, 0.25, 6, pick(rng, [lin('#c0392b'), lin('#2e6da4'), lin('#f0c419')]), rng()); w.objet(); }
    for (let i = 0; i < 6; i++) { const s = S0 + i * 20 + 10; if (jctDist(s) < 14) continue; w.objet('barriere', s, -12.0); w.addBox(s, -12.0, this.sol(w, s, -12), 19.6, 0.9, 0.06, 10, [0.85, 0.85, 0.82], 0.5); w.objet(); }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) feux(w, S);
  },
  genRight(w, b) {
    const rng = mulberry32(b * 3307 + 23), S0 = b * 120;
    // bord du canal : bollards, barques amarrées, pont à bascule aux carrefours
    for (let s = Math.ceil(S0 / 24) * 24; s < S0 + 120; s += 24) { if (jctDist(s) < 16) continue; w.objet('bitte', s, 12.1); w.addBox(s, 12.1, -0.3, 0.22, 0.6, 0.22, 6, [0.08, 0.10, 0.08], 0.3); w.objet(); }
    if (rng() < 0.5) { const s = S0 + rng() * 120; if (jctDist(s) > 20) { w.objet('kayak', s, 14.6); w.addBox(s, 14.6, MONDE.oceanY - 0.15, 5.0, 0.55, 1.6, 6, pick(rng, [lin('#1f4e79'), lin('#7a2a1f'), lin('#2f5d3a')]), rng()); w.objet(); } }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) {
      w._jetee = true;
      for (const o of [-5.0, 5.0]) { w.addBox(S + o, 17.8, 0, 0.12, 1.1, 9.6, 10, [0.92, 0.92, 0.88], 0.5); w.addBox(S + o, 13.0, 0, 0.5, 3.2, 0.5, 6, [0.92, 0.92, 0.88], 0.3); w.addBox(S + o, 22.6, 0, 0.5, 3.2, 0.5, 6, [0.92, 0.92, 0.88], 0.3); }
      w.addBox(S, 13.0, 3.2, 10.5, 0.35, 0.5, 6, [0.92, 0.92, 0.88], 0.3); w.addBox(S, 22.6, 3.2, 10.5, 0.35, 0.5, 6, [0.92, 0.92, 0.88], 0.3);
      w._jetee = false;
    }
    // au-delà du canal : vaches (boîtes) et fermes
    for (let i = 0; i < 3; i++) { const s = S0 + rng() * 120, d = 30 + rng() * 60, y = this.sol(w, s, d); if (jctDist(s) < 20) continue; w.objet('botte', s, d); w.addBox(s, d, y + 0.7, 2.0, 0.9, 0.7, 6, rng() < 0.5 ? [0.85, 0.84, 0.80] : [0.10, 0.09, 0.08], rng()); w.addBox(s + 1.0, d, y + 1.0, 0.6, 0.55, 0.45, 6, [0.85, 0.84, 0.80], 0.3); for (const a of [-0.7, 0.7]) w.addBox(s + a, d, y, 0.2, 0.7, 0.5, 6, [0.2, 0.18, 0.16], 0.3); w.objet(); }
    if (rng() < 0.25) { const s = S0 + rng() * 120, d = 60 + rng() * 80, y = this.sol(w, s, d); w.addBox(s, d, y, 10, 4, 8, 21, [0.42, 0.16, 0.10], rng(), 1); w.addBox(s, d, y + 4, 11, 4, 9, 14, [0.14, 0.13, 0.12], rng()); }
    // >>> ENV-A roseaux au bord du canal, moulin de l'autre côté de l'eau, éoliennes au loin (pales qui tournent, feu rouge au sommet)
    for (let i = 0; i < 12; i++) {
      const s = S0 + rng() * 120, d = rng() < 0.5 ? 12.7 + rng() * 0.6 : 21.9 + rng() * 0.6;
      if (jctDist(s) < 16) continue;
      w.addBox(s, d, this.sol(w, s, d) - 0.1, 0.8 + rng() * 1.6, 0.9 + rng() * 0.8, 0.35 + rng() * 0.3, 7, [0.16, 0.18, 0.06], rng());
    }
    if (((b % 4) + 4) % 4 === 2) { const s = S0 + 40 + rng() * 40, d = 34 + rng() * 40; if (jctDist(s) > 40) moulinEnvA(w, s, d, this.sol(w, s, d), rng, 0.85 + rng() * 0.2); }
    if (rng() < 0.55) { const s = S0 + rng() * 120, d = 170 + rng() * 260; eolienneEnvA(w, s, d, this.sol(w, s, d), 62 + rng() * 22, rng); }
    // <<< ENV-A
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 53, 34, -10.0, -10.8, () => -0.12, 0, 1.4); marcheurs(w, time, 2400, 59, 20, 10.0, 10.8, () => -0.12, 3000000, 1.0); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && Math.abs(((s - 480) % 960 + 960) % 960 - 480) > 0 && Math.abs((((s - 480) % 960) + 960) % 960 - 0) > 80 && Math.abs((((s - 480) % 960) + 960) % 960 - 960) > 80, 0.35); },
};

// ---------------------------------------------------------------------------------------------------------------------
// GLASS DISTRICT : centre d'affaires de jour, ciel couvert juste après la pluie ; tours de verre des deux côtés, rues tous les 120 m,
// carrefours à feux tous les 480 m, virages à 45° entre deux carrefours
// ---------------------------------------------------------------------------------------------------------------------
const GD = {
  RK: 9, LK: 7, facades: true, poussiere: [0.32, 0.31, 0.30], boue: [0.14, 0.14, 0.15],
  curv(s, th) {
    if (s < 380) return 0;
    const k = Math.floor((s - 300) / 480 + 0.5), u = s - (k * 480 + 300), sg = (k & 1) ? 1 : -1;
    return sg * virage(u, 22, 40, Math.PI / 4);
  },
  cs(s) { return Math.abs(((s + 60) % 120 + 120) % 120 - 60); },
  curbH(s) { return 0.16 * smooth(6.0, 9.0, this.cs(s)); },
  _R: new Float64Array(18), _L: new Float64Array(14),
  prof(side, s) {
    const ch = this.curbH(s);
    if (side > 0) { const P = remplir(this._R, [7.6, 0, 7.6, 1, 7.97, 1, 12, 1, 20, 1, 24, 1, 30, 1, 120, 1, 1300, 1]); for (let i = 1; i < 18; i += 2) P[i] *= ch; return P; }
    const P = remplir(this._L, [-7.6, 0, -7.6, 1, -7.97, 1, -13.6, 1, -14.2, 1, -60, 1, -1300, 1]);
    for (let i = 1; i < 14; i += 2) P[i] *= ch;
    return P;
  },
  sol(w, s, d) { if (Math.abs(d) > 7.6) return this.curbH(s) * smooth(7.6, 7.75, Math.abs(d)); return 0; },
  mur(w, s, d) {
    if (d < -14.0) return this.cs(s) < 7 ? 0 : 30;
    if (d > 26.0) return this.cs(s) < 7 ? 0 : 30;
    if (d > 13.2 && d < 13.9 && this.cs(s) > 9 && jctDist(s) > 14) return 0.45;      // muret de la pelouse
    return 0;
  },
  surface(w, s, d) { return d > 13.9 && d < 25 && this.cs(s) > 9 ? 1 : 0; },
  arbreOk(row, s) { return this.cs(s) > 9; },
  genLeft(w, b) { this.rive(w, b, -1); const S = Math.round((b * 120 + 60) / JCT) * JCT; if (S >= b * 120 && S < b * 120 + 120 && S >= JCT) feux(w, S); },
  genRight(w, b) { this.rive(w, b, 1); },
  rive(w, b, sg) {
    const rng = mulberry32(b * 9091 + (sg > 0 ? 77 : 33)), S0 = b * 120, dF = sg > 0 ? 26.2 : -14.2;
    const SOCLE = [lin('#c9c4ba'), lin('#8f8a84'), lin('#b9b2a6'), lin('#6e6a66'), lin('#d8d2c6')];
    const VERRE = [lin('#5f7d8c'), lin('#4f6470'), lin('#7f96a0'), lin('#3c4c58'), lin('#6c7880')];
    let s = S0 + 8 + rng() * 2;
    for (let g = 0; g < 6 && s < S0 + 106; g++) {
      let wd = 22 + rng() * 16; if (s + wd > S0 + 112) wd = S0 + 112 - s;
      if (wd < 12) break;
      const sc = s + wd / 2, floors = 2 + Math.floor(rng() * 2), H = floors * 3.6 + 1.2, depth = 14 + rng() * 6, seed = rng();
      w.objet('immeuble', sc, dF);
      w.addBox(sc, dF + sg * depth / 2, 0, wd, H, depth, rng() < 0.6 ? 1 : 0, pick(rng, SOCLE), seed, floors, Math.floor(rng() * 6));
      w.objet();
      w.objet('marquise', sc, dF);
      w.addBox(sc, dF - sg * 1.2, 3.4, wd * 0.6, 0.18, 2.4, 6, [0.85, 0.85, 0.84], 0.3);
      w.objet();
      // tour de verre en retrait, couronne technique, antenne
      const tf = 12 + Math.floor(rng() * (sg > 0 ? 22 : 40)), st = rng() < 0.7 ? 2 : 3, TH = tf * 3.6 + 2, td = 18 + rng() * 10;
      const dc = dF + sg * (depth + 3 + td / 2);
      w.addBox(sc, dc, 0, wd * 0.88, TH, td, st, st === 2 ? pick(rng, VERRE) : pick(rng, SOCLE), rng(), tf, 0);
      w.addBox(sc, dc, TH, wd * 0.6, 3.5, td * 0.6, 22, [0.45, 0.45, 0.46], rng());
      if (rng() < 0.4) w.addBox(sc, dc, TH + 3.5, 0.4, 10 + rng() * 14, 0.4, 6, METAL, 0.2);
      s += wd + 0.8 + rng() * 1.5;
    }
    // très hautes tours au loin
    for (let i = 0; i < 2; i++) {
      const sc = S0 + rng() * 120, tf = 40 + Math.floor(rng() * 40), H = tf * 3.7 + 2, dc = sg * (90 + rng() * 200);
      w.addBox(sc, dc, 0, 26 + rng() * 14, H, 24 + rng() * 10, 2, pick(rng, VERRE), rng(), tf, 0);
      w.addBox(sc, dc, H, 14, 6, 14, 22, [0.40, 0.40, 0.42], rng());
    }
    // trottoir : lampadaires, abribus, bornes, potelets, kiosque à journaux
    const ytr = (s2) => this.curbH(s2), dT = sg > 0 ? 9.0 : -8.35;
    for (let s2 = Math.ceil(S0 / 40) * 40 + (sg > 0 ? 20 : 0); s2 < S0 + 120; s2 += 40) if (this.cs(s2 + 6) > 12) lampadaire(w, s2 + 6, dT, ytr(s2 + 6), sg > 0 ? 1 : -1, false);
    for (let s2 = Math.ceil(S0 / 6) * 6; s2 < S0 + 120; s2 += 6) {
      if (this.cs(s2) < 11 || hashN(s2 * 0.37 + sg) > 0.5) continue;
      w.objet('parcmetre', s2, sg * 8.2); w.addBox(s2, sg * 8.2, ytr(s2), 0.12, 0.9, 0.12, 6, [0.10, 0.10, 0.11], 0.3); w.objet();
    }
    if (((b + (sg > 0 ? 1 : 0)) % 2 + 2) % 2 === 1) {
      const s2 = S0 + 36, y = ytr(s2), dd = sg * 9.4;
      w.objet('abribus', s2, dd);
      for (const o of [-1.9, 1.9]) w.addBox(s2 + o, sg * 9.0, y, 0.08, 2.4, 0.08, 6, METAL, 0.2);
      w.addBox(s2, sg * 9.2, y + 2.4, 4.3, 0.10, 1.7, 6, [0.14, 0.15, 0.16], 0.2);
      w.addBox(s2, sg * 9.85, y + 0.3, 4.0, 2.0, 0.05, 11, [0.85, 0.80, 0.95], 0.37);
      w.addBox(s2, sg * 9.6, y, 2.6, 0.45, 0.40, 6, BOIS, 0.3);
      w.addPerson(s2 - 0.6, sg * 9.3, y, 1.7, 0.31 + (b % 7) * 0.09, 0);
      w.objet();
    }
    if (sg > 0) {
      // pelouse plantée entre deux allées, muret, bancs, sculpture
      for (let i = 0; i < 6; i++) { const s2 = S0 + i * 20 + 10; if (this.cs(s2) < 11 || jctDist(s2) < 14) continue; w.objet('muretJ', s2, 13.5); w.addBox(s2, 13.5, 0.16, 16, 0.45, 0.5, 6, [0.62, 0.60, 0.56], 0.4); w.objet(); }
      for (let i = 0; i < 3; i++) { const s2 = S0 + 20 + i * 36; if (this.cs(s2) < 12) continue; w.objet('banc', s2, 24.2); w.addBox(s2, 24.2, 0.16, 1.8, 0.45, 0.55, 6, BOIS, 0.3); w.objet(); }
      if (rng() < 0.35) { const s2 = S0 + 60; if (this.cs(s2) > 14) { w.addBox(s2, 19, 0.16, 2.2, 0.6, 2.2, 21, [0.6, 0.58, 0.54], 0.3); w.addBox(s2, 19, 0.76, 0.5, 4.5, 1.6, 6, [0.55, 0.22, 0.08], 0.6); } }
    }
  },
  genPeople(w, time) {
    marcheurs(w, time, 2400, 61, 70, -8.6, -12.6, () => 0.16, 0, 1);
    marcheurs(w, time, 2400, 67, 60, 8.6, 12.6, () => 0.16, 3000000, 1);
    marcheurs(w, time, 2400, 71, 30, 22.0, 25.0, () => 0.16, 6000000, 0.8);
  },
  parkedNear(w, out) { return garees(w, out, (s) => this.cs(s) > 9 && jctDist(s) > 14, 0.6); },
};

// ---------------------------------------------------------------------------------------------------------------------
// AURORA REACH : nuit polaire claire, aurores ; le fjord gelé à droite (cabanes de pêche sur la glace), toundra enneigée à gauche,
// grandes courbes ouvertes
// ---------------------------------------------------------------------------------------------------------------------
const AR = {
  RK: 9, LK: 11, maxArbres: 500, penche: 0.7, poussiere: [0.80, 0.82, 0.86], boue: [0.55, 0.57, 0.62],
  curv(s, th) { return trace(s, th, 0.0034, 700, 5.5, 0.0048, 0.5); },
  curbH() { return 0; },
  _R: new Float64Array(18), _L: new Float64Array(22),
  prof(side, s) {
    const fl = smooth(6, 14, jctDist(s));
    if (side > 0) {
      const P = remplir(this._R, [7.6, 0, 8.9, 0, 9.0, -0.10, 10.6, -0.30, 13.5, -0.9, 17, -1.6, 21, -1.95, 300, -2.0, 4000, -2.0]);
      for (let j = 3; j < 6; j++) P[j * 2 + 1] += 0.25 * snoise1(s / 30 + j);
      return P;
    }
    const P = remplir(this._L, [-7.6, 0, -8.9, 0, -9.0, -0.1, -10.6, -0.3, -13, 0.3, -30, 2.0, -70, 5, -150, 11, -300, 20, -700, 34, -2000, 50]);
    for (let j = 4; j < 11; j++) P[j * 2 + 1] = (P[j * 2 + 1] + (j - 3) * 1.4 * snoise1(s / 110 + j * 1.3)) * fl;
    return P;
  },
  sol(w, s, d) { if (Math.abs(d) <= 7.6) return 0; return interp(this.prof(d > 0 ? 1 : -1, s), d > 0 ? 9 : 11, d); },
  mur() { return 0; },
  surface(w, s, d) { return Math.abs(d) < 9.0 ? 0 : 1; },
  arbreOk(row, s) { return hashN(Math.floor(s / 60) * 3.3 + row) < 0.6; },
  genLeft(w, b) {
    const rng = mulberry32(b * 1777 + 5), S0 = b * 120;
    // balises à neige rouges et noires, cairns, rochers enneigés, chalet isolé allumé
    for (let s = Math.ceil(S0 / 25) * 25; s < S0 + 120; s += 25) {
      if (jctDist(s) < 10) continue;
      for (const sg of [-1, 1]) { const d = sg * 9.4, y = this.sol(w, s + (sg > 0 ? 12.5 : 0), d); w.objet('balise', s + (sg > 0 ? 12.5 : 0), d); w.addBox(s + (sg > 0 ? 12.5 : 0), d, y, 0.07, 2.2, 0.07, 6, [0.45, 0.05, 0.04], 0.4); w.addBox(s + (sg > 0 ? 12.5 : 0), d - sg * 0.04, y + 1.6, 0.03, 0.12, 0.09, 5, [1.0, 0.85, 0.5].map(c => c * 0.25), 0.4); w.objet(); }
    }
    for (let i = 0; i < 6; i++) {
      const s = S0 + rng() * 120, d = -12 - rng() * 60, y = this.sol(w, s, d), r = 0.5 + rng() * 2.0;
      if (jctDist(s) < 12) continue;
      w.objet('rocher', s, d); w.addBox(s, d, y - 0.4, r * 2, r * 1.1, r * 1.6, 12, [0.10, 0.10, 0.11], rng()); w.objet();
    }
    if (rng() < 0.3) { const s = S0 + rng() * 120, d = -16 - rng() * 10, y = this.sol(w, s, d); if (jctDist(s) > 14) { w.objet('bonhomme', s, d); for (let k = 0; k < 4; k++) w.addBox(s, d, y + k * 0.45, 0.9 - k * 0.18, 0.45, 0.9 - k * 0.18, 12, [0.30, 0.30, 0.32], rng()); w.objet(); } }
    if (rng() < 0.3) {
      const s = S0 + 30 + rng() * 60, d = -26 - rng() * 30, y = this.sol(w, s, d);
      if (jctDist(s) > 40) { w.objet('chalet', s, d); w.addBox(s, d, y - 0.8, 8, 3.8, 6, 13, lin('#7a1c12'), rng()); w.addBox(s, d, y + 3.0, 9, 2.6, 7, 14, [0.70, 0.72, 0.78], rng()); w.objet(); }
    }
    const S = Math.round((S0 + 60) / JCT) * JCT;
    if (S >= S0 && S < S0 + 120 && S >= JCT) feux(w, S);
  },
  genRight(w, b) {
    const rng = mulberry32(b * 2389 + 2), S0 = b * 120;
    // cabanes de pêche rouges sur la rive, cabanes sur la glace avec leur lanterne, motoneiges, pêcheurs
    if (rng() < 0.6) {
      const s = S0 + rng() * 120, d = 15 + rng() * 3, y = this.sol(w, s, d);
      if (jctDist(s) > 16) { w.objet('chalet', s, d); w.addBox(s, d, y - 0.5, 7, 3.4, 5, 13, lin('#8a2016'), rng()); w.addBox(s, d, y + 2.9, 7.8, 2.2, 5.8, 14, [0.72, 0.74, 0.80], rng()); w.objet(); }
    }
    for (let i = 0; i < 3; i++) {
      const s = S0 + rng() * 120, d = 30 + rng() * 120;
      if (jctDist(s) < 20 && d < 60) continue;
      w.objet('stand', s, d); w.addBox(s, d, -2.0, 2.2, 2.0, 1.8, 13, pick(rng, [lin('#2c5d8a'), lin('#8a2016'), lin('#c98d1c')]), rng()); w.addBox(s, d, 0.0, 2.5, 0.8, 2.1, 14, [0.70, 0.72, 0.78], rng()); w.addBox(s + 1.2, d + 1.0, -2.0 + 1.4, 0.18, 0.25, 0.18, 5, [1.0, 0.70, 0.35], rng()); w.objet();
      if (rng() < 0.7) w.addPerson(s - 1.8, d + 0.6, -2.0, 1.65, rng(), 0);
      if (rng() < 0.4) { w.objet('kayak', s + 3.5, d - 1.5); w.addBox(s + 3.5, d - 1.5, -1.95, 2.6, 0.7, 1.0, 6, [0.08, 0.08, 0.09], 0.3); w.addBox(s + 3.0, d - 1.5, -1.25, 0.9, 0.4, 0.9, 6, [0.7, 0.1, 0.08], 0.3); w.objet(); }
    }
    for (let s = Math.ceil(S0 / 60) * 60 + 30; s < S0 + 120; s += 60) if (jctDist(s) > 12) lampadaire(w, s, 9.8, this.sol(w, s, 9.8), 1, true);
  },
  genPeople(w, time) { marcheurs(w, time, 2400, 83, 14, 9.6, 10.2, (s, d) => this.sol(w, s, d), 0, 0.7); },
  parkedNear(w, out) { return garees(w, out, (s) => jctDist(s) > 14 && jctDist(s) < 60, 0.3); },
};
// <<< COMPLET
// >>> ENV-A lumière des mondes enrichis : Iron Docks, soleil couchant bas devant à gauche, derrière les portiques et la ville ;
// Tulip Polder passe en fin d'après-midi, soleil bas devant (contre-jour comme la côte)
if (MONDE.id === 'port') Object.assign(MONDE, { sun: [-50, 2.2], bloom: 1.35 });
if (MONDE.id === 'polder') Object.assign(MONDE, { sun: [34, 12], expo: 1.0, bloom: 1.2 });
// <<< ENV-A

// >>> COMPLET habillage commun du bord de route (mondes hors ville) : portique de direction avant chaque carrefour, limitations de vitesse,
// bornes kilométriques, touffes et buissons là où pousse quelque chose. Tout est cassable, et reste dans le budget de boîtes.
const VEG = { alpes: [0.05, 0.09, 0.03], brume: [0.04, 0.07, 0.025], lagon: [0.10, 0.16, 0.05], automne: [0.30, 0.16, 0.04], terrasses: [0.07, 0.12, 0.03], polder: [0.06, 0.13, 0.03], braise: null, canyon: [0.20, 0.18, 0.09] };
export function habiller(w, b) {
  const M = MX, id = MONDE.id;
  if (!M || id === 'neon' || id === 'centre') return;
  const S0 = b * 120, ok = (s, d) => M.mur(w, s, d) <= 0 && M.sol(w, s, d) > MONDE.oceanY + 0.2 && (!M.gorge || M.gorge(s) < 0.01) && (!M.plafond || M.plafond(s, d) > 50);
  const y = (s, d) => M.sol(w, s, d);
  // portique de direction, 150 m avant le carrefour (côté droit, face au joueur)
  const SJ = Math.ceil(S0 / JCT) * JCT, sp = SJ - 150;
  if (sp >= S0 && sp < S0 + 120 && SJ >= JCT && ok(sp, 9.8)) {
    const y0 = y(sp, 9.8), VERT = id === 'polder' || id === 'aurore' ? [0.02, 0.10, 0.28] : [0.02, 0.16, 0.07];
    w.objet('panneauPub', sp, 9.8);
    w.addBox(sp, 9.8, y0, 0.18, 6.2, 0.18, 6, [0.45, 0.46, 0.47], 0.3);
    w.addBox(sp, 7.9, y0 + 4.6, 0.08, 1.9, 3.6, 6, VERT, 0.3);
    w.addBox(sp - 0.05, 7.9, y0 + 4.6, 0.02, 1.9, 3.75, 6, [0.82, 0.82, 0.80], 0.3);
    for (let k = 0; k < 3; k++) w.addBox(sp - 0.07, 7.9 - 0.4 + (k & 1) * 0.5, y0 + 5.0 + k * 0.45, 0.02, 0.16, 1.6 + (k === 1 ? 0.6 : 0), 6, [0.86, 0.86, 0.84], 0.3);
    w.addBox(sp - 0.07, 6.6, y0 + 5.45, 0.02, 0.5, 0.5, 6, [0.86, 0.86, 0.84], 0.3);
    w.objet();
  }
  // limitation de vitesse (tous les 600 m), bornes kilométriques (tous les 250 m, alternées)
  for (let s = Math.ceil(S0 / 600) * 600 + 40; s < S0 + 120; s += 600) {
    if (jctDist(s) < 30 || !ok(s, 9.4)) continue;
    const y0 = y(s, 9.4);
    w.objet('panneau', s, 9.4);
    w.addBox(s, 9.4, y0, 0.08, 2.1, 0.08, 6, METAL, 0.3);
    w.addBox(s, 9.4, y0 + 2.0, 0.05, 0.72, 0.72, 6, [0.55, 0.03, 0.02], 0.3);
    w.addBox(s - 0.03, 9.4, y0 + 2.08, 0.02, 0.56, 0.56, 6, [0.86, 0.86, 0.84], 0.3);
    w.addBox(s - 0.05, 9.4, y0 + 2.25, 0.02, 0.22, 0.30, 6, [0.03, 0.03, 0.03], 0.3);
    w.objet();
  }
  for (let s = Math.ceil(S0 / 250) * 250; s < S0 + 120; s += 250) {
    const sg = (Math.round(s / 250) & 1) ? 1 : -1, d = sg * 9.25;
    if (jctDist(s) < 14 || !ok(s, d)) continue;
    const y0 = y(s, d);
    w.objet('balise', s, d);
    w.addBox(s, d, y0, 0.22, 0.95, 0.14, 6, [0.84, 0.83, 0.80], 0.3);
    w.addBox(s, d, y0 + 0.75, 0.23, 0.20, 0.15, 6, [0.55, 0.05, 0.03], 0.3);
    w.objet();
  }
  // touffes et buissons au pied du talus
  const V = VEG[id];
  if (V) {
    const rng = mulberry32(b * 7907 + 131);
    for (let i = 0; i < 10; i++) {
      const sg = rng() < 0.5 ? -1 : 1, s = S0 + rng() * 120, d = sg * (9.6 + rng() * 5.5), r = 0.35 + rng() * 0.8;
      if (jctDist(s) < 12 || !ok(s, d)) continue;
      w.objet('haie', s, d);
      w.addBox(s, d, y(s, d) - 0.12, r * (1.2 + rng()), r * (0.7 + rng() * 0.5), r * (1.1 + rng() * 0.6), 7, V, rng());
      w.objet();
    }
  }
}
// <<< COMPLET

// >>> DEMAIN-VISUEL habillage des carrefours du polder (TULIP RING, HEAD-ON DIKE) : ce que montrent la caméra de crash et le bilan.
// Aux quatre coins : étal de fleurs sous un auvent rayé et ses seaux de tulipes, plates-bandes de tulipes en rangs serrés derrière la
// clôture, banc et corbeille, réverbère hollandais ; côté canal, abribus vitré et bacs fleuris. Tout reste hors de la chaussée
// (|d| > 9.4) et hors de la rue transversale (|s - S| > 8.5) ; les objets cassables utilisent les types existants (casse.js).
const TULIPES = [lin('#d1121a'), lin('#f2c40c'), lin('#e8508c'), lin('#f06a12'), lin('#f4efe6'), lin('#8a2a9c'), lin('#c9183e')];
function jonctionPolder(w, sStart, sEnd) {
  const y = (s, d) => PL.sol(w, s, d);
  for (let j = Math.max(1, Math.ceil((sStart - 40) / JCT)); j * JCT <= sEnd + 40; j++) {
    const S = j * JCT, rng = mulberry32(j * 9173 + 5);
    for (const sg of [-1, 1]) {
      // étal de fleurs, gauche
      { const s = S + sg * 13.5, d = -13.6, y0 = y(s, d);
        w.objet('stand', s, d);
        w.addBox(s, d, y0, 2.8, 0.95, 1.1, 6, BOIS, 0.4);
        w.addBox(s, d - 0.45, y0 + 0.95, 2.8, 1.3, 0.12, 6, [0.20, 0.30, 0.18], 0.4);
        for (const a of [-1.35, 1.35]) for (const b of [-0.6, 0.6]) w.addBox(s + a, d + b, y0, 0.07, 2.35, 0.07, 6, [0.86, 0.86, 0.82], 0.3);
        w.addBox(s, d, y0 + 2.3, 3.2, 0.10, 1.8, 8, [0.70, 0.05, 0.04], 0.4);
        for (let i = 0; i < 7; i++) {
          const c = TULIPES[(i + j) % TULIPES.length], si = s - 1.25 + i * 0.42;
          w.addBox(si, d + 0.85, y0, 0.34, 0.30, 0.34, 6, [0.10, 0.11, 0.12], 0.3);
          w.addBox(si, d + 0.85, y0 + 0.30, 0.30, 0.16, 0.30, 6, c, 0.3);
          w.addBox(si + 0.1, d + 0.05, y0 + 0.95, 0.26, 0.14, 0.5, 6, TULIPES[(i + j + 3) % TULIPES.length], 0.3);
        }
        w.objet(); }
      // plates-bandes de tulipes derrière la clôture : rangs de couleurs franches, coupés d'allées de terre
      for (let r = 0; r < 7; r++) {
        const d = -16.2 - r * 1.25, s0 = S + sg * 10.5, L = 18 + (r & 1) * 2;
        w.addBox(s0 + sg * L / 2, d, y(s0 + sg * L / 2, d) - 0.05, L, 0.32, 0.78, 6, TULIPES[(r * 3 + j + (sg > 0 ? 2 : 0)) % TULIPES.length], 0.3);
      }
      // banc, corbeille, réverbère
      { const s = S + sg * 23, d = -10.2, y0 = y(s, d);
        w.objet('banc', s, d); w.addBox(s, d, y0 + 0.42, 1.8, 0.07, 0.45, 6, BOIS, 0.4); w.addBox(s, d - 0.2, y0 + 0.5, 1.8, 0.45, 0.06, 6, BOIS, 0.4);
        for (const a of [-0.75, 0.75]) w.addBox(s + a, d, y0, 0.08, 0.42, 0.42, 6, METAL, 0.3);
        w.objet('corbeille', s + sg * 1.6, d); w.addBox(s + sg * 1.6, d, y0, 0.42, 0.85, 0.42, 6, [0.10, 0.22, 0.12], 0.3); w.objet(); }
      { const s = S + sg * 9.6, d = -9.7, y0 = y(s, d);
        w.objet('lampe', s, d); w.addBox(s, d, y0, 0.13, 4.2, 0.13, 6, [0.06, 0.07, 0.07], 0.3); w.addBox(s, d, y0 + 4.2, 0.42, 0.5, 0.42, 5, [1.0, 0.86, 0.6], 0.3);
        w.addBox(s, d, y0 + 4.7, 0.56, 0.12, 0.56, 6, [0.06, 0.07, 0.07], 0.3); w.objet(); }
      // côté canal : abribus vitré (d'un côté), bacs fleuris
      if (sg < 0) { const s = S - 18, d = 10.9, y0 = y(s, d);
        w.objet('abribus', s, d);
        w.addBox(s, d + 0.7, y0, 3.6, 2.3, 0.06, 11, [0.6, 0.7, 0.7], 0.3);
        for (const a of [-1.8, 1.8]) w.addBox(s + a, d, y0, 0.06, 2.3, 1.4, 11, [0.6, 0.7, 0.7], 0.3);
        w.addBox(s, d, y0 + 2.3, 4.0, 0.12, 1.7, 6, [0.86, 0.86, 0.82], 0.3);
        w.addBox(s + 1.75, d - 0.6, y0, 0.08, 2.6, 0.08, 6, METAL, 0.3); w.addBox(s + 1.75, d - 0.6, y0 + 2.6, 0.08, 0.55, 0.55, 6, [0.85, 0.66, 0.05], 0.3);
        w.addBox(s, d + 0.35, y0 + 0.45, 3.0, 0.06, 0.4, 6, BOIS, 0.4);
        w.objet(); }
      for (let i = 0; i < 2; i++) { const s = S + sg * (10.5 + i * 3.2), d = 10.2, y0 = y(s, d);
        w.objet('bac', s, d); w.addBox(s, d, y0, 1.1, 0.5, 0.7, 6, BOIS, 0.4); w.addBox(s, d, y0 + 0.5, 1.0, 0.22, 0.6, 6, TULIPES[(i + j + (sg > 0 ? 1 : 4)) % TULIPES.length], 0.3); w.objet(); }
      rng();
    }
  }
}
PL.genPlus = jonctionPolder;
// <<< DEMAIN-VISUEL

// >>> DEMAIN-CARREFOURS mobilier urbain aux angles des carrefours (Lovis : « un tout petit peu plus de détails sur les scènes, notamment
// les environnements »). Ce que voient la caméra de crash et le bilan, vus d'en haut : les quatre coins de chaque carrefour (de 8,8 à 40 m
// du centre), et le point d'un niveau pris au milieu d'un bloc (péage du port, pont du canyon). Chaque coin tire au hasard (stable par
// carrefour) quelques « vignettes » dans le menu de son monde et les pose l'une après l'autre en s'éloignant du carrefour, dans une bande
// d'écart propre au monde : jamais sur la chaussée (|d| > 8.6), jamais dans la rue transversale (|s - S| > 8.5), pas de mur plein.
// Presque tout est cassable (types de casse.js ; nouveaux : cone, caisse, fut, armoire, velo, potelet, pneus, distrib, chariot).
const ORANGE = [1.0, 0.34, 0.05], PNEU = [0.022, 0.022, 0.024], SELLE = [0.03, 0.025, 0.02], ALU = [0.45, 0.46, 0.47];
const fonce = (c, k = 0.6) => [c[0] * k, c[1] * k, c[2] * k];
// la boîte à outils : chaque objet ouvre son groupe cassable (w.objet) et le referme ; K.ok(s, d) refuse les places impossibles
function kitMobilier(w) {
  const y = (s, d) => MX.sol(w, s, d);
  const B = (s, d, y0, sx, sy, sz, st, c, sd = 0.4, p0 = 0, p1 = 0) => w.addBox(s, d, y0, sx, sy, sz, st, c, sd, p0, p1);
  const K = {
    w, y, B, ok: () => true,
    // borne à incendie
    borne(s, d, c = [0.60, 0.07, 0.04]) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('borne', s, d);
      B(s, d, y0, 0.30, 0.58, 0.30, 6, c); B(s, d, y0 + 0.58, 0.36, 0.12, 0.36, 6, fonce(c, 0.8)); B(s, d, y0 + 0.30, 0.52, 0.11, 0.11, 6, c);
      B(s, d, y0 + 0.70, 0.12, 0.08, 0.12, 6, [0.55, 0.55, 0.52]);
      w.objet();
    },
    corbeille(s, d, c = [0.10, 0.12, 0.12]) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('corbeille', s, d); B(s, d, y0, 0.48, 0.82, 0.48, 6, c); B(s, d, y0 + 0.82, 0.54, 0.07, 0.54, 6, fonce(c)); w.objet();
    },
    potelet(s, d, c = [0.10, 0.10, 0.11], bande = [0.85, 0.85, 0.80], h = 0.95) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('potelet', s, d); B(s, d, y0, 0.14, h, 0.14, 6, c); B(s, d, y0 + h - 0.24, 0.15, 0.09, 0.15, 6, bande); w.objet();
    },
    cone(s, d) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('cone', s, d);
      B(s, d, y0, 0.44, 0.04, 0.44, 6, [0.03, 0.03, 0.03]); B(s, d, y0 + 0.04, 0.30, 0.28, 0.30, 6, ORANGE);
      B(s, d, y0 + 0.32, 0.22, 0.12, 0.22, 6, [0.90, 0.90, 0.86]); B(s, d, y0 + 0.44, 0.15, 0.18, 0.15, 6, ORANGE);
      w.objet();
    },
    fut(s, d, c) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('fut', s, d); B(s, d, y0, 0.58, 0.88, 0.58, 6, c); for (const h of [0.27, 0.58]) B(s, d, y0 + h, 0.61, 0.04, 0.61, 6, fonce(c, 0.55)); w.objet();
    },
    // caisse (ou pile de caisses sur une palette)
    caisse(s, d, sx, sy, sz, c, palette = false, n = 1) {
      if (!K.ok(s, d)) return; let y0 = y(s, d);
      w.objet('caisse', s, d);
      if (palette) { B(s, d, y0, sx + 0.1, 0.14, sz + 0.1, 6, [0.42, 0.33, 0.22]); y0 += 0.14; }
      for (let k = 0; k < n; k++, y0 += sy, sx *= 0.9, sz *= 0.9) { B(s, d, y0, sx, sy, sz, 6, k ? fonce(c, 0.85) : c); B(s, d, y0 + sy * 0.45, sx + 0.02, 0.07, sz + 0.02, 6, fonce(c, 0.65)); }
      w.objet();
    },
    pneus(s, d, n) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('pneus', s, d); for (let k = 0; k < n; k++) B(s, d, y0 + k * 0.24, 0.72, 0.23, 0.72, 6, PNEU, 0.3); w.objet();
    },
    // armoire électrique, posée le long de s (ou de d)
    armoire(s, d, c = [0.30, 0.33, 0.30], axeS = true, h = 1.25) {
      if (!K.ok(s, d)) return; const y0 = y(s, d), sx = axeS ? 0.95 : 0.42, sz = axeS ? 0.42 : 0.95;
      w.objet('armoire', s, d);
      B(s, d, y0, sx, h, sz, 6, c); B(s, d, y0 + h, sx + 0.06, 0.06, sz + 0.06, 6, fonce(c, 0.7)); B(s, d, y0 + h * 0.62, sx + 0.01, 0.13, sz + 0.01, 6, [0.85, 0.65, 0.05]);
      w.objet();
    },
    // vélo, cadre le long de d (axeD) ou de s
    velo(s, d, c, axeD = true) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      const Q = (a, yy, la, h, lt, col) => axeD ? B(s, d + a, y0 + yy, lt, h, la, 6, col, 0.3) : B(s + a, d, y0 + yy, la, h, lt, 6, col, 0.3);
      w.objet('velo', s, d);
      Q(-0.42, 0, 0.60, 0.60, 0.05, PNEU); Q(0.42, 0, 0.60, 0.60, 0.05, PNEU);
      Q(0, 0.40, 0.86, 0.06, 0.06, c); Q(-0.12, 0.40, 0.05, 0.36, 0.05, c); Q(-0.12, 0.76, 0.24, 0.05, 0.12, SELLE);
      Q(0.36, 0.40, 0.05, 0.46, 0.05, c); Q(0.36, 0.86, 0.04, 0.04, 0.50, METAL);
      w.objet();
    },
    // distributeur lumineux, façade tournée vers fs (signe de d)
    distrib(s, d, c, fs, lum) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('distrib', s, d);
      B(s, d, y0, 0.92, 1.85, 0.75, 6, c);
      B(s, d + fs * 0.39, y0 + 0.75, 0.62, 0.85, 0.03, 5, lum.map(x => x * 0.28));
      B(s, d + fs * 0.39, y0 + 1.62, 0.80, 0.18, 0.03, 18, lum, 0.6);
      w.objet();
    },
    // panneau : un mât et ses plaques [dy, sx, sy, sz, couleur, style]
    panneau(s, d, h, plaques) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('panneau', s, d); B(s, d, y0, 0.07, h, 0.07, 6, ALU, 0.3);
      for (const [dy, sx, sy, sz, c, st = 6, ds = 0] of plaques) B(s, d + ds, y0 + dy, sx, sy, sz, st, c, 0.5);
      w.objet();
    },
    banc(s, d, axeS = true, c = BOIS, fs = 1) {
      if (!K.ok(s, d)) return; const y0 = y(s, d), L = 1.8;
      w.objet('banc', s, d);
      if (axeS) { B(s, d, y0 + 0.42, L, 0.07, 0.45, 6, c); B(s, d - fs * 0.22, y0 + 0.5, L, 0.42, 0.06, 6, c); for (const a of [-0.75, 0.75]) B(s + a, d, y0, 0.08, 0.42, 0.42, 6, METAL); }
      else { B(s, d, y0 + 0.42, 0.45, 0.07, L, 6, c); B(s - fs * 0.22, d, y0 + 0.5, 0.06, 0.42, L, 6, c); for (const a of [-0.75, 0.75]) B(s, d + a, y0, 0.42, 0.42, 0.08, 6, METAL); }
      w.objet();
    },
    bac(s, d, L, W, c, fleur) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('bac', s, d); B(s, d, y0, L, 0.5, W, 6, c); B(s, d, y0 + 0.5, L - 0.12, 0.3, W - 0.12, fleur ? 6 : 7, fleur || [0.5, 0.5, 0.5], 0.3); w.objet();
    },
    boite(s, d, c) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('boiteLettres', s, d); B(s, d, y0, 0.08, 1.0, 0.08, 6, METAL, 0.3); B(s, d, y0 + 1.0, 0.42, 0.34, 0.30, 6, c); w.objet();
    },
    // séparateur en béton ou en plastique lesté, le long de s
    jersey(s, d, L, c) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('glissiere', s, d); B(s, d, y0, L, 0.28, 0.62, 6, c); B(s, d, y0 + 0.28, L, 0.55, 0.30, 6, c); w.objet();
    },
    // chariot élévateur, fourches vers f (signe de s)
    chariot(s, d, c, f) {
      if (!K.ok(s, d)) return; const y0 = y(s, d), N = [0.05, 0.05, 0.055];
      w.objet('chariot', s, d);
      B(s, d, y0 + 0.25, 1.9, 0.95, 1.1, 6, c); B(s - f * 1.05, d, y0 + 0.25, 0.35, 1.05, 1.1, 6, N);
      for (const a of [-0.62, 0.62]) for (const b of [-0.58, 0.58]) B(s + a, d + b, y0, 0.5, 0.5, 0.2, 6, PNEU, 0.3);
      for (const a of [-0.55, 0.45]) for (const b of [-0.48, 0.48]) B(s + f * a, d + b, y0 + 1.2, 0.07, 1.0, 0.07, 6, N);
      B(s - f * 0.05, d, y0 + 2.2, 1.15, 0.06, 1.05, 6, N); B(s - f * 0.3, d, y0 + 1.2, 0.45, 0.12, 0.5, 6, SELLE);
      for (const b of [-0.32, 0.32]) B(s + f * 1.02, d + b, y0, 0.12, 2.7, 0.12, 6, N);
      B(s + f * 1.12, d, y0 + 0.08, 0.08, 0.85, 0.85, 6, N);
      for (const b of [-0.3, 0.3]) B(s + f * 1.7, d + b, y0 + 0.05, 1.1, 0.05, 0.12, 6, N);
      B(s + f * 1.7, d, y0 + 0.1, 1.15, 0.13, 1.0, 6, [0.42, 0.33, 0.22]);
      w.objet();
    },
    rocher(s, d, r, c) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('rocher', s, d); B(s, d, y0 - 0.2 * r, r * 2, r * 1.2, r * 1.6, 12, c, Math.abs(s * 0.37 + d) % 1); w.objet();
    },
    cactus(s, d, h, V = [0.10, 0.17, 0.07]) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('cactus', s, d);
      B(s, d, y0, 0.55, h, 0.55, 15, V, 0.4);
      B(s + 0.7, d, y0 + h * 0.45, 0.9, 0.35, 0.35, 15, V, 0.5); B(s + 1.05, d, y0 + h * 0.45, 0.36, h * 0.35, 0.36, 15, V, 0.6);
      w.objet();
    },
    // clôture de bois le long de s (deux lisses, poteaux)
    cloture(s, d, L, c) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('barriere', s, d);
      for (const a of [-L / 2, 0, L / 2]) B(s + a, d, y0 - 0.1, 0.10, 1.2, 0.10, 6, c, 0.3);
      for (const h of [0.45, 0.9]) B(s, d, y0 + h, L, 0.09, 0.05, 6, c, 0.3);
      w.objet();
    },
    table(s, d, c = [0.75, 0.74, 0.70]) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('table', s, d); B(s, d, y0, 0.08, 0.72, 0.08, 6, METAL); B(s, d, y0 + 0.72, 0.78, 0.05, 0.78, 6, c); w.objet();
    },
    chaise(s, d, c, fs) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('chaise', s, d); B(s, d, y0, 0.40, 0.44, 0.40, 6, fonce(c, 0.5)); B(s, d, y0 + 0.44, 0.42, 0.05, 0.42, 6, c); B(s, d + fs * 0.2, y0 + 0.49, 0.42, 0.42, 0.05, 6, c); w.objet();
    },
    // petit tracteur, capot vers f (signe de s)
    tracteur(s, d, c, f) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('tracteur', s, d);
      B(s + f * 0.4, d, y0 + 0.55, 2.2, 0.9, 1.0, 6, c); B(s - f * 0.7, d, y0 + 0.55, 1.1, 0.5, 1.5, 6, fonce(c, 0.8));
      for (const b of [-0.5, 0.5]) for (const a of [-0.5, 0.45]) B(s - f * (0.75 + a), d + b, y0 + 1.05, 0.06, 1.25, 0.06, 6, METAL);
      B(s - f * 0.75, d, y0 + 2.3, 1.2, 0.07, 1.2, 6, fonce(c, 0.7)); B(s - f * 0.95, d, y0 + 1.05, 0.4, 0.4, 0.5, 6, SELLE);
      for (const b of [-0.85, 0.85]) { B(s - f * 0.8, d + b, y0, 1.4, 1.4, 0.45, 6, PNEU, 0.3); B(s + f * 1.15, d + b * 0.8, y0, 0.8, 0.8, 0.3, 6, PNEU, 0.3); }
      B(s + f * 1.2, d - 0.3, y0 + 1.45, 0.1, 0.8, 0.1, 6, METAL);
      w.objet();
    },
    // balle ronde enrubannée, posée sur le flanc
    botte(s, d, c = [0.90, 0.90, 0.86]) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('botte', s, d); B(s, d, y0, 1.3, 1.25, 1.2, 6, c, 0.3); B(s, d, y0 + 0.15, 1.42, 0.95, 1.0, 6, fonce(c, 0.92), 0.3); w.objet();
    },
    // cabane, kiosque ou bungalow de chantier (type au choix), toit plat débordant
    abri(type, s, d, L, H, D, c, toit) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet(type, s, d); B(s, d, y0, L, H, D, 6, c); B(s, d, y0 + H, L + 0.4, 0.14, D + 0.4, 6, toit); w.objet();
    },
    // panneau publicitaire sur deux pieds, face à fs (signe de s) : il regarde la route
    pub(s, d, L, H, c, haut, lum) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('panneauPub', s, d);
      for (const o of [-L * 0.35, L * 0.35]) B(s, d + o, y0, 0.22, haut, 0.22, 6, [0.28, 0.20, 0.14], 0.3);
      B(s, d, y0 + haut, 0.2, H, L, lum ? 18 : 6, c, 0.83);
      w.objet();
    },
    // drapeau : trois bandes le long de s
    mat(s, d, bandes) {
      if (!K.ok(s, d)) return; const y0 = y(s, d);
      w.objet('mat', s, d); B(s, d, y0, 0.08, 7.2, 0.08, 6, [0.85, 0.85, 0.82], 0.3);
      bandes.forEach((c, i) => B(s + 0.72, d, y0 + 6.7 - i * 0.3, 1.3, 0.3, 0.02, 6, c, 0.3));
      w.objet();
    },
  };
  return K;
}

// Remplit un coin (ss : côté du carrefour le long de s, sd : côté de la route) : vignettes tirées sans remise, posées de u0 à u1 (m du
// centre). bande(u) donne [écart intérieur, écart extérieur] (valeurs absolues) ; P(a, b) : a le long de s en s'éloignant du carrefour,
// b en s'éloignant de la route depuis l'écart intérieur.
function remplirCoin(K, S, ss, sd, rng, menu, u0, u1, bande) {
  const T = menu.slice();
  for (let i = T.length - 1; i > 0; i--) { const k = Math.floor(rng() * (i + 1)); [T[i], T[k]] = [T[k], T[i]]; }
  let u = u0 + rng() * 1.2;
  for (const v of T) {
    if (u + v.L > u1) continue;
    const [vi, vo] = bande(u, u + v.L);
    if (vo - vi < (v.W || 0.8)) continue;
    const ua = u, P = (a, b) => [S + ss * (ua + a), sd * (vi + b)];
    v.f(K, P, ss, sd, rng, vo - vi);
    u += v.L + 1.0 + rng() * 2.6;
    if (rng() < 0.18) u += 3 + rng() * 4;      // un trou de temps en temps : un coin n'est jamais plein
  }
}
// pose le mobilier des carrefours du monde (menu : { graine, coins(K, S, rng), milieu(K, S, rng) })
function mobilierCarrefours(M) {
  return function (w, sStart, sEnd) {
    const K = kitMobilier(w), jet = w._jetee;
    w._jetee = true;      // le mobilier choisit lui-même ses places : pas de passage dégagé imposé par addBox
    for (let j = Math.max(1, Math.ceil((sStart - 50) / JCT)); j * JCT <= sEnd + 50; j++) { K.ok = () => true; M.coins(K, j * JCT, mulberry32(j * 7919 + M.graine)); }
    if (M.milieu && NIVR && NIVR.mi && NIVR.monde === MONDE.id && NIVR.S > sStart - 100 && NIVR.S < sEnd + 100) { K.ok = () => true; M.milieu(K, NIVR.S, mulberry32(NIVR.n * 131 + M.graine)); }
    w.objet(); w._jetee = jet;
  };
}
const COINS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

// ---- NEON BAY : trottoir de gauche (de -9,2 à -13,6, façades à -14,2), trottoir et esplanade sous la voie express à droite ----------
const N_VELO = [lin('#1f6fb2'), lin('#d23a2a'), lin('#e8e2d0'), lin('#1a1a1a'), lin('#2e8b57'), lin('#e0a21a')];
const MENU_NEON = [
  { L: 3.4, W: 3.0, f(K, P, ss, sd, r, W) { const n = 2 + (r() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) { const [s, d] = P(0.5 + i * 1.05, W - 0.45); K.distrib(s, d, pick(r, [[0.55, 0.06, 0.08], [0.10, 0.12, 0.16], [0.08, 0.20, 0.45], [0.85, 0.85, 0.82]]), -sd, pick(r, NEON)); } } },
  { L: 3.2, W: 3.0, f(K, P, ss, sd, r, W) {      // kiosque à journaux éclairé, revues en façade
    const [s, d] = P(1.5, W - 1.1), y0 = K.y(s, d), c = pick(r, NEON), fs = -sd; if (!K.ok(s, d)) return;
    w_objet(K, 'kiosque', s, d);
    K.B(s, d, y0, 2.6, 2.3, 1.8, 6, [0.08, 0.20, 0.16]); K.B(s, d + fs * 0.2, y0 + 2.3, 3.0, 0.12, 2.4, 6, [0.05, 0.12, 0.10]);
    K.B(s, d + fs * 0.92, y0 + 2.0, 2.4, 0.28, 0.04, 18, c, r());
    for (let i = 0; i < 6; i++) K.B(s - 1.05 + i * 0.42, d + fs * 0.93, y0 + 0.7 + (i & 1) * 0.42, 0.34, 0.36, 0.02, 5, pick(r, [[0.35, 0.30, 0.25], [0.30, 0.08, 0.10], [0.10, 0.18, 0.30], [0.32, 0.28, 0.08]]));
    K.B(s, d + fs * 0.92, y0 + 1.55, 2.2, 0.06, 0.04, 5, [0.9, 0.75, 0.5]);
    w_objet(K);
  } },
  { L: 4.6, W: 1.6, f(K, P, ss, sd, r) {      // vélos et scooters rangés
    const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const [s, d] = P(0.4 + i * 0.85, 0.75); if (r() < 0.85) K.velo(s, d, pick(r, N_VELO), true); }
    { const [s, d] = P(0.2, 0.2); K.potelet(s, d, [0.6, 0.6, 0.62], [0.9, 0.2, 0.3], 0.8); } } },
  { L: 4.4, W: 2.6, f(K, P, ss, sd, r, W) {      // terrasse : tables, chaises, bacs
    for (let i = 0; i < 2; i++) { const [s, d] = P(0.8 + i * 2.6, W * 0.55); const c = pick(r, [[0.55, 0.06, 0.10], [0.80, 0.78, 0.74], [0.10, 0.40, 0.45]]); K.table(s, d); K.chaise(s - 0.6, d, c, 1); K.chaise(s + 0.6, d, c, -1); }
    { const [s, d] = P(2.2, W - 0.4); K.bac(s, d, 4.0, 0.6, [0.12, 0.12, 0.13], null); } } },
  { L: 3.6, W: 1.4, f(K, P, ss, sd, r) {      // petit chantier de nuit : armoire ouverte, cônes, feu clignotant
    const [s, d] = P(1.6, 0.9); K.armoire(s, d, [0.28, 0.30, 0.30]);
    for (const [a, b] of [[0.1, 0.2], [3.2, 0.2], [0.1, 1.6], [3.2, 1.6], [1.6, 0.1]]) { const [s2, d2] = P(a, b); K.cone(s2, d2); }
    { const [s2, d2] = P(3.4, 1.0); if (K.ok(s2, d2)) { w_objet(K, 'panneau', s2, d2); const y0 = K.y(s2, d2); K.B(s2, d2, y0, 1.0, 1.0, 0.08, 17, [1.0, 0.45, 0.05]); K.B(s2, d2, y0 + 1.0, 0.25, 0.25, 0.25, 25, [1.0, 0.55, 0.05], r(), 1.4, 0.5); w_objet(K); } } } },
  { L: 6.2, W: 1.4, f(K, P, ss, sd, r) {      // bacs plantés en enfilade
    const c = pick(r, [[0.30, 0.12, 0.35], [0.12, 0.30, 0.15], [0.40, 0.10, 0.18]]); for (let i = 0; i < 3; i++) { const [s, d] = P(0.9 + i * 2.2, 0.7); K.bac(s, d, 1.8, 1.0, [0.18, 0.18, 0.19], i === 1 ? null : c); } } },
  { L: 2.6, W: 1.4, f(K, P, ss, sd, r) {      // banc et corbeille, borne de recharge
    { const [s, d] = P(1.0, 0.6); K.banc(s, d, true, BOIS, sd); } { const [s, d] = P(2.3, 0.4); K.corbeille(s, d); }
    { const [s, d] = P(0.0, 1.2); K.distrib(s, d, [0.85, 0.85, 0.82], -sd, [0.1, 0.85, 1.0]); } } },
];
const MENU_NEON_ESPL = [
  { L: 5.0, W: 4.0, f(K, P, ss, sd, r) {      // carriole de cuisine de rue, guirlande, tables hautes
    const [s, d] = P(2.2, 1.8), y0 = K.y(s, d), c = pick(r, NEON); if (!K.ok(s, d)) return;
    w_objet(K, 'stand', s, d);
    K.B(s, d, y0 + 0.3, 2.4, 1.0, 1.2, 6, [0.75, 0.10, 0.10]); for (const a of [-0.8, 0.8]) K.B(s + a, d, y0, 0.45, 0.45, 0.2, 6, PNEU);
    for (const a of [-1.1, 1.1]) K.B(s + a, d - sd * 0.5, y0 + 1.3, 0.06, 1.1, 0.06, 6, METAL);
    K.B(s, d, y0 + 2.4, 2.8, 0.08, 1.8, 8, [0.80, 0.08, 0.10]); K.B(s, d - sd * 0.62, y0 + 1.95, 2.3, 0.32, 0.04, 18, c, r());
    for (let i = 0; i < 7; i++) K.B(s - 1.3 + i * 0.43, d - sd * 0.9, y0 + 2.33, 0.12, 0.12, 0.12, 25, [1.0, 0.72, 0.40], i * 0.31, 0.3, -1);
    w_objet(K);
    for (const [a, b] of [[0.6, 3.6], [3.6, 3.8]]) { const [s2, d2] = P(a, b); K.table(s2, d2, [0.20, 0.20, 0.22]); }
  } },
  { L: 4.2, W: 2.0, f(K, P, ss, sd, r) {      // scooters de location
    for (let i = 0; i < 4; i++) { const [s, d] = P(0.4 + i * 1.1, 1.0); K.velo(s, d, r() < 0.6 ? [0.10, 0.75, 0.55] : [0.95, 0.40, 0.10], true); } } },
  { L: 3.0, W: 2.0, f(K, P, ss, sd, r) { for (let i = 0; i < 2; i++) { const [s, d] = P(0.5 + i * 1.0, 0.6); K.distrib(s, d, [0.10, 0.12, 0.16], -sd, pick(r, NEON)); } { const [s, d] = P(2.6, 1.2); K.corbeille(s, d); } } },
  { L: 4.0, W: 2.0, f(K, P, ss, sd, r) { for (let i = 0; i < 4; i++) { const [s, d] = P(0.3 + i * 1.2, 0.3); K.potelet(s, d, [0.12, 0.12, 0.13], [1.0, 0.25, 0.55]); } { const [s, d] = P(2.0, 1.4); K.armoire(s, d, [0.20, 0.22, 0.24]); } } },
];
NB.genPlus = mobilierCarrefours({
  graine: 61,
  coins(K, S, rng) {
    // ni dans les façades, ni contre les piliers de la voie express (16 et 24 m)
    K.ok = (s, d) => NB.mur(K.w, s, d) <= 0 && !(d > 14 && Math.abs(((s % 32) + 32) % 32 - 16) < 2.0 && (Math.abs(d - 16) < 1.6 || Math.abs(d - 24) < 1.6));
    for (const [ss, sd] of COINS) {
      // pointe du coin : potelets le long de la rue transversale, borne à incendie, panneau du nom de la rue
      for (let i = 0; i < 4; i++) K.potelet(S + ss * 8.9, sd * (9.4 + i * 1.25), [0.08, 0.08, 0.09], [0.9, 0.85, 0.3]);
      if (rng() < 0.75) K.borne(S + ss * (10.6 + rng() * 2), sd * 9.0);
      K.panneau(S + ss * 9.6, sd * 12.9, 2.9, [[2.55, 1.3, 0.24, 0.04, [0.05, 0.30, 0.15]], [2.25, 0.04, 0.24, 1.3, [0.05, 0.30, 0.15]]]);
      remplirCoin(K, S, ss, sd, rng, MENU_NEON, 11.5, 40, () => sd < 0 ? [9.3, 13.5] : [9.3, 11.7]);      // à droite, les bancs du trottoir sont à 12,2
      if (sd > 0) remplirCoin(K, S, ss, sd, rng, MENU_NEON_ESPL, 9.5, 36, () => [14.6, 31.5]);
    }
  },
});

// ---- IRON DOCKS : accotement de gauche (clôture à -12,15 ; conteneurs au-delà de -15,4), trottoir puis quai à droite -------------
const COUL_FUT = [[0.08, 0.20, 0.45], [0.50, 0.08, 0.05], [0.70, 0.50, 0.06], [0.12, 0.30, 0.16], [0.30, 0.30, 0.32]];
const MENU_PORT = [
  { L: 6.6, W: 0.8, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(1.05 + i * 2.15, 0.35); K.jersey(s, d, 2.05, i & 1 ? [0.82, 0.10, 0.06] : [0.88, 0.87, 0.84]); } } },
  { L: 3.0, W: 1.5, f(K, P, ss, sd, r) {      // fûts
    const n = 3 + Math.floor(r() * 4), c = pick(r, COUL_FUT); for (let i = 0; i < n; i++) { const [s, d] = P(0.35 + (i % 4) * 0.66, 0.4 + Math.floor(i / 4) * 0.66); K.fut(s, d, r() < 0.7 ? c : pick(r, COUL_FUT)); } } },
  { L: 3.4, W: 1.4, f(K, P, ss, sd, r) {      // caisses sur palettes
    const c = pick(r, [[0.42, 0.30, 0.18], [0.30, 0.34, 0.38], [0.50, 0.38, 0.22]]); for (let i = 0; i < 2; i++) { const [s, d] = P(0.7 + i * 1.6, 0.65); K.caisse(s, d, 1.2, 0.7 + r() * 0.4, 1.0, c, true, r() < 0.5 ? 2 : 1); } } },
  { L: 2.8, W: 1.0, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(0.4 + i * 0.95, 0.45); K.pneus(s, d, 2 + Math.floor(r() * 4)); } } },
  { L: 4.0, W: 1.2, f(K, P, ss, sd, r) {      // cônes et panneau de chantier
    for (let i = 0; i < 5; i++) { const [s, d] = P(0.2 + i * 0.9, 0.25 + (i & 1) * 0.5); K.cone(s, d); }
    { const [s, d] = P(2.0, 1.0); K.panneau(s, d, 1.6, [[1.0, 0.06, 0.6, 0.85, [0.90, 0.62, 0.05]], [1.6, 0.06, 0.3, 0.85, [0.85, 0.85, 0.82]]]); } } },
  { L: 2.6, W: 1.0, f(K, P, ss, sd, r) { { const [s, d] = P(0.7, 0.5); K.armoire(s, d, [0.55, 0.56, 0.55]); } { const [s, d] = P(1.9, 0.5); K.armoire(s, d, [0.30, 0.34, 0.30], true, 1.6); } { const [s, d] = P(2.5, 0.2); K.borne(s, d, [0.85, 0.62, 0.05]); } } },
  { L: 5.0, W: 0.8, f(K, P, ss, sd, r) { for (let i = 0; i < 4; i++) { const [s, d] = P(0.3 + i * 1.5, 0.3); K.potelet(s, d, [0.85, 0.62, 0.05], [0.05, 0.05, 0.05], 1.0); } } },
];
const MENU_QUAI = [
  { L: 5.6, W: 3.4, f(K, P, ss, sd, r) {      // chariot élévateur et ses palettes
    { const [s, d] = P(2.0, 1.4); K.chariot(s, d, pick(r, [[0.85, 0.55, 0.05], [0.75, 0.12, 0.08], [0.15, 0.35, 0.55]]), ss); }
    for (let i = 0; i < 2; i++) { const [s, d] = P(1.0 + i * 1.6, 3.0); K.caisse(s, d, 1.2, 0.9, 1.0, [0.45, 0.33, 0.20], true); } } },
  { L: 4.0, W: 3.0, f(K, P, ss, sd, r) { const c = pick(r, COUL_FUT); for (let i = 0; i < 9; i++) { const [s, d] = P(0.4 + (i % 3) * 0.7, 0.5 + Math.floor(i / 3) * 0.7); if (r() < 0.85) K.fut(s, d, c); } { const [s, d] = P(3.4, 1.2); K.pneus(s, d, 4); } } },
  { L: 4.6, W: 2.6, f(K, P, ss, sd, r) {      // pile de caisses à claire-voie
    const c = pick(r, [[0.48, 0.36, 0.22], [0.36, 0.28, 0.18]]); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const [s, d] = P(0.7 + i * 1.4, 0.6 + k * 1.3); if (r() < 0.8) K.caisse(s, d, 1.25, 0.7 + r() * 0.9, 1.15, c, true); } } },
  { L: 7.0, W: 1.0, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(1.1 + i * 2.3, 0.4); K.jersey(s, d, 2.2, [0.85, 0.62, 0.05]); } } },
];
const MENU_QUAI_FOND = [
  { L: 6.4, W: 3.0, f(K, P, ss, sd, r) { const [s, d] = P(3.2, 1.4); K.abri('bungalow', s, d, 6.0, 2.6, 2.4, pick(r, [[0.80, 0.78, 0.72], [0.15, 0.30, 0.50], [0.70, 0.50, 0.08]]), [0.25, 0.25, 0.27]); } },
  { L: 3.6, W: 2.0, f(K, P, ss, sd, r) { for (let i = 0; i < 2; i++) { const [s, d] = P(0.9 + i * 1.9, 1.0); K.caisse(s, d, 0.6, 1.6, 1.6, [0.40, 0.28, 0.16]); } } },
  { L: 3.0, W: 2.4, f(K, P, ss, sd, r) { for (let k = 0; k < 2; k++) { const [s, d] = P(1.4, 0.7 + k * 1.3); K.caisse(s, d, 1.2, 0.14, 1.0, [0.45, 0.36, 0.24], false, 4 + Math.floor(r() * 6)); } } },
  { L: 4.0, W: 2.6, f(K, P, ss, sd, r) { const [s, d] = P(2.0, 1.3); K.chariot(s, d, [0.85, 0.55, 0.05], -ss); } },
];
const PORT_GAUCHE = (u0, u1) => [8.9, (u1 < 19.5 ? 14.6 : 11.9)];      // pas de clôture à moins de 20 m du carrefour
PO.genPlus = mobilierCarrefours({
  graine: 23,
  coins(K, S, rng) {
    // pas sur la barrière de l'entrée du terminal (S + 6) ni dans la guérite (S - 9, -14)
    K.ok = (s, d) => !(d < 0 && ((Math.abs(s - S - 6) < 1.0 && d > -18.2) || (Math.abs(s - S + 9) < 1.8 && d < -12.4)));
    for (const [ss, sd] of COINS) {
      K.panneau(S + ss * 9.4, sd * 9.2, 2.6, [[2.0, 0.05, 0.75, 0.75, [0.62, 0.05, 0.03]], [2.12, 0.04, 0.5, 0.5, [0.9, 0.9, 0.88], 6, 0]]);
      remplirCoin(K, S, ss, sd, rng, MENU_PORT, 10.5, 40, sd < 0 ? PORT_GAUCHE : () => [9.0, 11.6]);
      if (sd > 0) { remplirCoin(K, S, ss, sd, rng, MENU_QUAI, 9.0, 38, () => [13.4, 19]); remplirCoin(K, S, ss, sd, rng, MENU_QUAI_FOND, 10.0, 38, () => [21, 30]); }
    }
  },
  // péage (GATE QUEUE) : les accotements et le quai autour de la gare de péage
  milieu(K, S, rng) {
    K.ok = () => true;
    for (const [ss, sd] of COINS) {
      remplirCoin(K, S, ss, sd, rng, MENU_PORT, 9.5, 40, () => [9.0, 11.9]);
      if (sd > 0) { remplirCoin(K, S, ss, sd, rng, MENU_QUAI, 6, 40, () => [13.4, 19]); remplirCoin(K, S, ss, sd, rng, MENU_QUAI_FOND, 4, 40, () => [21, 30]); }
    }
    // panneaux d'information de la gare, de part et d'autre
    for (const sd of [-1, 1]) K.panneau(S - 30, sd * 9.4, 3.2, [[1.6, 0.06, 1.5, 2.2, [0.04, 0.22, 0.10]], [2.6, 0.07, 0.35, 2.2, [0.85, 0.62, 0.05]]]);
  },
});

// ---- RED MESA : plancher du canyon à gauche (jusqu'au pied de la paroi), plaine à droite ; station-service à droite après le carrefour ---
const MENU_MESA = [
  { L: 4.6, W: 2.2, f(K, P, ss, sd, r, W) { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const [s, d] = P(0.8 + i * 1.3, 0.6 + r() * Math.min(W - 1.2, 2.5)); K.rocher(s, d, 0.35 + r() * 0.55, [0.52, 0.25, 0.15]); } } },
  { L: 3.6, W: 1.6, f(K, P, ss, sd, r) { for (let i = 0; i < 2; i++) { const [s, d] = P(0.5 + i * 2.0, 0.8 + r() * 0.6); K.cactus(s, d, 1.8 + r() * 2.2); } } },
  { L: 3.0, W: 1.6, f(K, P, ss, sd, r) {      // fûts rouillés et pile de pneus
    for (let i = 0; i < 3; i++) { const [s, d] = P(0.4 + i * 0.7, 0.4 + (i & 1) * 0.5); K.fut(s, d, pick(r, [[0.32, 0.12, 0.06], [0.40, 0.28, 0.10], [0.20, 0.22, 0.24]])); }
    { const [s, d] = P(2.5, 0.9); K.pneus(s, d, 3 + Math.floor(r() * 3)); } } },
  { L: 3.0, W: 1.0, f(K, P, ss, sd, r) {      // bouquet de panneaux : bouclier de la route, flèche, distance
    { const [s, d] = P(0.6, 0.3); K.panneau(s, d, 2.6, [[1.75, 0.05, 0.7, 0.62, [0.90, 0.88, 0.84]], [1.95, 0.06, 0.28, 0.44, [0.06, 0.06, 0.06]], [1.2, 0.05, 0.42, 0.62, [0.04, 0.22, 0.10]]]); }
    { const [s, d] = P(2.3, 0.3); K.panneau(s, d, 2.0, [[1.2, 0.06, 0.8, 1.0, [1.0, 0.80, 0.08], 17]]); } } },
  { L: 6.4, W: 1.4, f(K, P, ss, sd, r) {      // vieille clôture et boîte aux lettres sur poteau
    for (let i = 0; i < 2; i++) { const [s, d] = P(1.6 + i * 3.2, 1.0); K.cloture(s, d, 3.1, [0.32, 0.24, 0.16]); }
    { const [s, d] = P(0.2, 0.2); K.boite(s, d, pick(r, [[0.55, 0.55, 0.55], [0.15, 0.25, 0.45], [0.55, 0.10, 0.06]])); } } },
  { L: 4.8, W: 2.4, f(K, P, ss, sd, r) {      // étal de fruits du bord de route : caisses, parasol, glacière
    const [s, d] = P(2.2, 1.2), y0 = K.y(s, d); if (!K.ok(s, d)) return;
    w_objet(K, 'stand', s, d);
    K.B(s, d, y0, 3.0, 0.85, 1.1, 6, [0.40, 0.30, 0.20]);
    for (let i = 0; i < 5; i++) K.B(s - 1.2 + i * 0.6, d, y0 + 0.85, 0.5, 0.22, 0.8, 6, pick(r, [[0.85, 0.40, 0.05], [0.65, 0.08, 0.05], [0.80, 0.70, 0.10], [0.20, 0.45, 0.10]]));
    K.B(s, d + sd * 0.6, y0, 0.06, 2.4, 0.06, 6, METAL); K.B(s, d + sd * 0.6, y0 + 2.35, 2.6, 0.10, 2.6, 8, [0.80, 0.70, 0.55]);
    w_objet(K);
    { const [s2, d2] = P(4.4, 0.5); K.caisse(s2, d2, 0.8, 0.5, 0.5, [0.85, 0.88, 0.90]); } } },
  { L: 3.0, W: 1.0, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(0.3 + i * 1.2, 0.3); K.potelet(s, d, [0.85, 0.83, 0.78], [0.95, 0.30, 0.05], 1.05); } { const [s, d] = P(1.5, 1.0); K.rocher(s, d, 0.5, [0.55, 0.27, 0.16]); } } },
];
const MENU_MESA_FOND = [
  { L: 2.0, W: 6.0, f(K, P, ss, sd, r, W) { if (r() < 0.5) return; const [s, d] = P(1.0, 3.5); K.pub(s, d, 6.0, 2.6, pick(r, [[1.0, 0.45, 0.15], [0.15, 0.80, 1.0], [1.0, 0.85, 0.20]]), 2.6, true); } },
  { L: 5.0, W: 4.0, f(K, P, ss, sd, r) {      // abri de pique-nique : quatre poteaux, toit de planches, table
    const [s, d] = P(2.5, 2.0), y0 = K.y(s, d); if (!K.ok(s, d)) return;
    w_objet(K, 'kiosque', s, d);
    for (const a of [-1.8, 1.8]) for (const b of [-1.4, 1.4]) K.B(s + a, d + b, y0, 0.14, 2.5, 0.14, 6, [0.36, 0.26, 0.17]);
    K.B(s, d, y0 + 2.5, 4.4, 0.16, 3.6, 6, [0.42, 0.30, 0.18]);
    w_objet(K);
    K.table(s, d, [0.50, 0.36, 0.22]); K.banc(s, d - 0.9, true, [0.45, 0.32, 0.20], 1); K.banc(s, d + 0.9, true, [0.45, 0.32, 0.20], -1);
  } },
  { L: 4.5, W: 3.0, f(K, P, ss, sd, r) { for (let i = 0; i < 2; i++) { const [s, d] = P(1.2 + i * 2.2, 1.2 + r() * 1.2); K.rocher(s, d, 0.8 + r() * 0.7, [0.55, 0.27, 0.16]); } } },
  { L: 3.6, W: 2.6, f(K, P, ss, sd, r) { const [s, d] = P(1.8, 1.3); K.tracteur(s, d, [0.42, 0.18, 0.08], ss); } },
  { L: 3.0, W: 2.0, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(0.5 + i * 1.1, 0.6 + r()); K.cactus(s, d, 2.5 + r() * 2.5); } } },
];
// devant la station-service (après le carrefour, à droite) : compresseur, glacière, distributeur de journaux, pneus, fûts d'eau
const MENU_STATION = [
  { L: 2.4, W: 1.0, f(K, P, ss, sd, r) { { const [s, d] = P(0.5, 0.5); K.armoire(s, d, [0.80, 0.10, 0.06], false, 1.4); } { const [s, d] = P(1.6, 0.5); K.caisse(s, d, 1.0, 0.75, 0.6, [0.85, 0.88, 0.92]); } } },
  { L: 2.4, W: 1.0, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(0.4 + i * 0.75, 0.5); K.boite(s, d, pick(r, [[0.10, 0.25, 0.55], [0.80, 0.70, 0.10], [0.70, 0.10, 0.08]])); } } },
  { L: 3.0, W: 1.4, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(0.4 + i * 0.9, 0.5); K.pneus(s, d, 3 + Math.floor(r() * 3)); } { const [s, d] = P(1.2, 1.25); K.fut(s, d, [0.10, 0.30, 0.55]); } } },
  { L: 2.0, W: 1.0, f(K, P, ss, sd, r) { { const [s, d] = P(0.9, 0.5); K.distrib(s, d, [0.70, 0.08, 0.06], -sd, [1.0, 0.85, 0.6]); } } },
];
CA.genPlus = mobilierCarrefours({
  graine: 97,
  coins(K, S, rng) {
    // pas contre la paroi ni dans la gorge ; à droite après le carrefour, la station-service commence à 13 m (et son totem à S + 18)
    K.ok = (s, d) => CA.gorge(s) < 0.01 && CA.mur(K.w, s, d) <= 0 && (d > 0 || d > -(CA.W(s) - 3)) && !(d > 12.8 && s > S + 8 && s < S + 50) && !(Math.abs(s - S - 18) < 1.2 && Math.abs(d - 16) < 1.2)
      && !(Math.abs(d - 14) < 1.2 && Math.abs(s - Math.round(s / 55) * 55) < 1.2);      // poteaux électriques
    for (const [ss, sd] of COINS) {
      if (sd > 0 && ss > 0) { remplirCoin(K, S, ss, sd, rng, MENU_STATION, 9.6, 30, () => [9.4, 12.3]); continue; }
      // stop et nom du chemin à la pointe du coin (côté rue transversale)
      if (rng() < 0.8) K.panneau(S + ss * 9.4, sd * 9.6, 2.6, [[1.9, 0.06, 0.72, 0.72, [0.62, 0.04, 0.03]], [2.5, 1.0, 0.2, 0.04, [0.04, 0.22, 0.10]]]);
      const larg = (u0, u1) => Math.min(CA.W(S + ss * u0), CA.W(S + ss * u1)) - 3.2;
      remplirCoin(K, S, ss, sd, rng, MENU_MESA, 11.0, 40, (u0, u1) => sd < 0 ? [9.6, Math.max(9.6, Math.min(13.4, larg(u0, u1)))] : [9.6, 13.4]);
      remplirCoin(K, S, ss, sd, rng, MENU_MESA_FOND, 9.5, 40, (u0, u1) => sd < 0 ? [14.4, Math.max(14.4, larg(u0, u1))] : [14.4, 24]);
    }
  },
  // pont (BRIDGE JAM) : lampadaires du parapet de gauche, bornes d'appel d'urgence, têtes de pont balisées
  milieu(K, S, rng) {
    K.ok = () => true;
    for (const o of [-50, -30, -10, 10, 30, 50]) {
      w_objet(K, 'lampe', S + o, -8.6);
      K.B(S + o, -8.6, 0, 0.10, 5.5, 0.10, 6, METAL, 0.3); K.B(S + o, -8.0, 5.45, 0.3, 0.14, 1.2, 6, METAL, 0.3); K.B(S + o, -7.55, 5.3, 0.36, 0.14, 0.36, 5, [0.9, 0.7, 0.45], 0.3);
      w_objet(K);
    }
    for (const sd of [-1, 1]) for (const o of [-45, 45]) K.armoire(S + o * sd, sd * 8.3, [0.85, 0.45, 0.05], true, 1.1);
    K.ok = (s, d) => CA.gorge(s) < 0.01 && CA.mur(K.w, s, d) <= 0 && (d > 0 || d > -(CA.W(s) - 3)) && !(Math.abs(d - 14) < 1.2 && Math.abs(s - Math.round(s / 55) * 55) < 1.2);
    for (const [ss, sd] of COINS) {
      for (let i = 0; i < 5; i++) K.potelet(S + ss * (54 + i * 4.5), sd * 9.3, [0.85, 0.83, 0.78], [0.95, 0.30, 0.05], 1.05);
      K.panneau(S + ss * 57, sd * 10.2, 2.4, [[1.5, 0.06, 0.85, 0.85, [1.0, 0.80, 0.08]], [1.05, 0.06, 0.4, 0.85, [0.9, 0.9, 0.88]]]);
      const larg = (u0, u1) => Math.min(CA.W(S + ss * u0), CA.W(S + ss * u1)) - 3.2;
      remplirCoin(K, S, ss, sd, rng, MENU_MESA, 60, 84, (u0, u1) => sd < 0 ? [10.4, Math.max(10.4, Math.min(13.4, larg(u0, u1)))] : [10.4, 13.4]);
      remplirCoin(K, S, ss, sd, rng, MENU_MESA_FOND, 56, 84, (u0, u1) => sd < 0 ? [14.4, Math.max(14.4, larg(u0, u1))] : [14.4, 24]);
    }
  },
});

// ---- TULIP POLDER : en plus de l'habillage DEMAIN-VISUEL (étal, plates-bandes, banc, réverbère, abribus) : vélos, potelets, armoires,
// boîte aux lettres, drapeau, caisses de tulipes ; côté canal, vélos et bancs face à l'eau --------------------------------------------
const P_VELO = [lin('#1a1a1a'), lin('#2b2b2b'), lin('#7a1f1f'), lin('#1f3f6e'), lin('#e9e4d6'), lin('#2e5d3a'), lin('#6b6b6b')];
const MENU_POLDER = [
  { L: 6.0, W: 1.6, f(K, P, ss, sd, r) {      // râtelier de vélos
    { const [s, d] = P(3.0, 0.15); K.potelet(s, d, [0.30, 0.31, 0.32], [0.30, 0.31, 0.32], 0.75); }
    const n = 4 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const [s, d] = P(0.4 + i * 0.75, 0.85); if (r() < 0.9) K.velo(s, d, pick(r, P_VELO), true); } } },
  { L: 6.0, W: 0.6, f(K, P, ss, sd, r) { for (let i = 0; i < 5; i++) { const [s, d] = P(0.3 + i * 1.4, 0.2); K.potelet(s, d, [0.30, 0.07, 0.05], [0.85, 0.85, 0.80], 0.9); } } },
  { L: 2.6, W: 1.2, f(K, P, ss, sd, r) {      // armoire verte et panneau de direction blanc et rouge
    { const [s, d] = P(0.6, 0.6); K.armoire(s, d, [0.10, 0.24, 0.14], true, 1.35); }
    { const [s, d] = P(2.0, 0.3); K.panneau(s, d, 2.4, [[1.6, 0.05, 0.45, 1.3, [0.92, 0.92, 0.90]], [1.6, 0.06, 0.12, 1.32, [0.75, 0.08, 0.06]], [2.05, 0.05, 0.3, 1.0, [0.92, 0.92, 0.90]]]); } } },
  { L: 2.4, W: 1.0, f(K, P, ss, sd, r) { { const [s, d] = P(0.5, 0.4); K.boite(s, d, [0.92, 0.45, 0.04]); } { const [s, d] = P(1.6, 0.4); K.corbeille(s, d, [0.12, 0.24, 0.14]); } } },
  { L: 2.0, W: 1.0, f(K, P, ss, sd, r) { const [s, d] = P(0.6, 0.5); K.mat(s, d, [[0.70, 0.06, 0.06], [0.92, 0.92, 0.90], [0.05, 0.15, 0.45]]); } },
  { L: 3.6, W: 1.2, f(K, P, ss, sd, r, W) {      // caisses de bulbes et seaux de tulipes
    for (let i = 0; i < 3; i++) { const [s, d] = P(0.5 + i * 1.1, 0.5); K.caisse(s, d, 0.9, 0.45, 0.6, [0.55, 0.42, 0.26]); if (K.ok(s, d)) K.B(s, d, K.y(s, d) + 0.45, 0.8, 0.12, 0.5, 6, TULIPES[(i + Math.floor(r() * 7)) % TULIPES.length], 0.3); } } },
  { L: 3.0, W: 1.0, f(K, P, ss, sd, r) { for (let i = 0; i < 2; i++) { const [s, d] = P(0.7 + i * 1.6, 0.5); K.bac(s, d, 1.2, 0.8, BOIS, TULIPES[Math.floor(r() * TULIPES.length)]); } } },
];
const MENU_CANAL = [
  { L: 5.0, W: 1.6, f(K, P, ss, sd, r) { const n = 3 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const [s, d] = P(0.4 + i * 0.8, 0.9); K.velo(s, d, pick(r, P_VELO), true); } } },
  { L: 2.2, W: 1.4, f(K, P, ss, sd, r) { const [s, d] = P(1.0, 1.0); K.banc(s, d, true, BOIS, -1); } },
  { L: 5.0, W: 0.6, f(K, P, ss, sd, r) { for (let i = 0; i < 4; i++) { const [s, d] = P(0.3 + i * 1.5, 0.2); K.potelet(s, d, [0.30, 0.07, 0.05], [0.85, 0.85, 0.80], 0.9); } } },
  { L: 2.0, W: 1.0, f(K, P, ss, sd, r) { { const [s, d] = P(0.5, 0.4); K.armoire(s, d, [0.10, 0.24, 0.14], false); } { const [s, d] = P(1.6, 0.6); K.corbeille(s, d, [0.12, 0.24, 0.14]); } } },
  { L: 1.4, W: 1.0, f(K, P, ss, sd, r) { const [s, d] = P(0.5, 0.3); K.panneau(s, d, 2.3, [[1.7, 0.05, 0.6, 0.6, [0.06, 0.20, 0.60]], [1.88, 0.06, 0.22, 0.3, [0.92, 0.92, 0.90]]]); } },
];
const MENU_POLDER_FOND = [
  { L: 3.0, W: 2.4, f(K, P, ss, sd, r) { const [s, d] = P(1.5, 1.4); K.abri('kiosque', s, d, 2.6, 2.1, 2.0, [0.86, 0.84, 0.78], [0.12, 0.30, 0.18]); } },
  { L: 3.6, W: 2.2, f(K, P, ss, sd, r) { const [s, d] = P(1.8, 1.2); K.tracteur(s, d, pick(r, [[0.62, 0.06, 0.04], [0.10, 0.30, 0.12], [0.10, 0.20, 0.45]]), -ss); } },
  { L: 3.8, W: 1.6, f(K, P, ss, sd, r) { for (let i = 0; i < 4; i++) { const [s, d] = P(0.5 + i * 0.95, 0.7 + (i & 1) * 0.5); K.caisse(s, d, 0.85, 0.42, 0.6, [0.55, 0.42, 0.26], false, 1 + Math.floor(r() * 3)); } } },
  { L: 4.2, W: 1.6, f(K, P, ss, sd, r) { for (let i = 0; i < 3; i++) { const [s, d] = P(0.7 + i * 1.45, 0.8); K.botte(s, d); } } },
];
const MENU_PRE = [
  { L: 6.6, W: 1.0, f(K, P, ss, sd, r) { for (let i = 0; i < 2; i++) { const [s, d] = P(1.6 + i * 3.3, 0.2); K.cloture(s, d, 3.2, [0.86, 0.86, 0.82]); } } },
  { L: 5.0, W: 3.0, f(K, P, ss, sd, r) { for (let i = 0; i < 4; i++) { const [s, d] = P(0.7 + (i % 2) * 2.6 + r() * 0.6, 0.8 + Math.floor(i / 2) * 1.6); K.botte(s, d, r() < 0.3 ? [0.10, 0.10, 0.10] : [0.90, 0.90, 0.86]); } } },
  { L: 3.8, W: 2.4, f(K, P, ss, sd, r) { const [s, d] = P(1.9, 1.2); K.tracteur(s, d, pick(r, [[0.62, 0.06, 0.04], [0.10, 0.30, 0.12]]), ss); } },
  { L: 2.0, W: 1.4, f(K, P, ss, sd, r) { const [s, d] = P(0.6, 0.6); K.mat(s, d, [[0.70, 0.06, 0.06], [0.92, 0.92, 0.90], [0.05, 0.15, 0.45]]); } },
];
const mobPolder = mobilierCarrefours({
  graine: 41,
  coins(K, S, rng) {
    // à gauche : pas dans l'étal (S ± 13,5), ni sous le banc (S ± 23), ni dans la clôture (-12) ; à droite : pas dans l'abribus (S - 18)
    // à droite : pas sur les bites d'amarrage (S ± 24, 12,1) ; à gauche : pas sur la boîte aux lettres de S + 37
    K.ok = (s, d) => { const u = Math.abs(s - S); if (d < 0) return !(u > 11.8 && u < 15.4 && d < -12.4) && !(u > 21.8 && u < 25.2) && !(u > 19.8 && d < -11.7 && d > -12.4) && !(Math.abs(s - S - 37) < 0.9 && d > -10.3); return !(s < S - 15.6 && s > S - 20.4 && d < 12) && !(Math.abs(u - 24) < 0.7 && d > 11.4); };
    for (const [ss, sd] of COINS) {
      if (sd < 0) { remplirCoin(K, S, ss, sd, rng, MENU_POLDER, 15.6, 21.6, () => [9.4, 12.2]); remplirCoin(K, S, ss, sd, rng, MENU_POLDER, 26.0, 40, () => [9.4, 11.6]); remplirCoin(K, S, ss, sd, rng, MENU_POLDER_FOND, 16.0, 40, () => [12.7, 15.7]); }
      else { remplirCoin(K, S, ss, sd, rng, MENU_CANAL, 15.0, 40, () => [9.3, 12.4]); remplirCoin(K, S, ss, sd, rng, MENU_PRE, 9.5, 40, () => [23.4, 30]); }
    }
  },
});
PL.genPlus = (w, a, b) => { const jet = w._jetee; w._jetee = true; jonctionPolder(w, a, b); w._jetee = jet; mobPolder(w, a, b); };      // les bacs à S ± 10,5 passaient sous la règle du passage dégagé
// petit raccourci : ouvrir (ou fermer, sans type) un groupe cassable depuis une vignette
function w_objet(K, type, s, d) { K.w.objet(type, s, d); }
// <<< DEMAIN-CARREFOURS

const TOUS = { neon: NB, alpes: AL, canyon: CA, brume: BR, neige: NG, lagon: LG, port: PO, automne: AU, sel: SE, terrasses: TR, braise: EM, polder: PL, centre: GD, aurore: AR };      // COMPLET
export const MX = TOUS[MONDE.id] || null;
// <<< MONDES
