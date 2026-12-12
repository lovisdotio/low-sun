// >>> MONDES
// Choix du monde : ?monde=<nom> (cote par défaut). Chargé avant tout le reste ; chaque module lit MONDE une fois, à son chargement.
// Changer de monde recharge la page avec le nouveau paramètre (touche N, bouton de la manette, bouton à l'écran) : tous les
// systèmes (circulation, crash, casse, passants, sons) repartent proprement, identiques d'un monde à l'autre.
// Le monde côtier d'origine n'a aucune surcharge : il passe par le code d'origine, octet pour octet.

export const TOUS_MONDES = [
  { id: 'cote', nom: 'LOW SUN COAST', sous: 'golden hour boulevard' },
  { id: 'neon', nom: 'NEON BAY', sous: 'night avenue under the skyway' },
  { id: 'alpes', nom: 'HIGHPASS', sous: 'switchbacks above the glacier lake' },
  { id: 'canyon', nom: 'RED MESA', sous: 'canyon highway and its bridges' },
  { id: 'brume', nom: 'MISTWOOD', sous: 'rain and fog through the firs at dawn' },
  { id: 'neige', nom: 'LANTERN HOLLOW', sous: 'a snowbound village after dark' },
  { id: 'lagon', nom: 'CORAL CAUSEWAY', sous: 'across the lagoon at high noon' },
  { id: 'port', nom: 'IRON DOCKS', sous: 'cranes and containers at dusk' },
  { id: 'automne', nom: 'AMBER VALE', sous: 'vineyards and stone bridges in autumn' },
  { id: 'sel', nom: 'STORM FLATS', sous: 'a salt desert under the lightning' },
  // >>> COMPLET cinq mondes de plus
  { id: 'terrasses', nom: 'TERRACE RISE', sous: 'flooded paddies in the sunrise mist' },
  { id: 'braise', nom: 'EMBER COAST', sous: 'black sand and lava fields at dusk' },
  { id: 'polder', nom: 'TULIP POLDER', sous: 'canals, windmills and square turns' },
  { id: 'centre', nom: 'GLASS DISTRICT', sous: 'downtown towers after the rain' },
  { id: 'aurore', nom: 'AURORA REACH', sous: 'a frozen fjord under the northern lights' },
  // <<< COMPLET
];
// >>> CINQ-MONDES Lovis (9 déc.) : cinq mondes seulement, les plus aboutis ; les autres restent dans le code mais ne sont plus proposés
const GARDES = ['cote', 'neon', 'port', 'canyon', 'polder'];
export const MONDES = TOUS_MONDES.filter(m => GARDES.includes(m.id));
// <<< CINQ-MONDES

const q = (typeof location !== 'undefined') ? new URLSearchParams(location.search) : new URLSearchParams('');
let id = (q.get('monde') || 'cote').toLowerCase();
if (!MONDES.some(m => m.id === id)) id = 'cote';

// Réglages par monde. JCT : écart des carrefours à feux. sun : azimut et hauteur (degrés). palmA / palmB : les deux rangées d'arbres
// (écart à la route d, pas sp, gigue jt, hauteur h0 + hv). oceanY : hauteur du plan d'eau infini (mer, baie, lac, rivière).
// expo : correction d'exposition (la nuit). arbres : 'palmier' ou 'sapin'.
const R = {
  cote: { JCT: 960, sun: [24, 8.5], palmA: { d: 9.4, sp: 13, jt: 4, h0: 9.5, hv: 4.5 }, palmB: { d: 17.2, sp: 21, jt: 6, h0: 12, hv: 5 }, oceanY: -1.9, expo: 1, arbres: 'palmier', arbre: 'Palm tree' },
  neon: { JCT: 480, sun: [62, 38], palmA: { d: 9.6, sp: 17, jt: 3, h0: 8.0, hv: 3.0 }, palmB: { d: 31.2, sp: 23, jt: 5, h0: 10.5, hv: 4.5 }, oceanY: -1.9, expo: 1.5, arbres: 'palmier', arbre: 'Palm tree', nuit: true },
  alpes: { JCT: 960, sun: [112, 21], palmA: { d: 23.5, sp: 9, jt: 4, h0: 10, hv: 8 }, palmB: { d: 33.0, sp: 7.5, jt: 3, h0: 12, hv: 9 }, oceanY: -44, expo: 1, arbres: 'sapin', arbre: 'Pine tree' },
  brume: { JCT: 960, sun: [70, 6], palmA: { d: 11.6, sp: 6.5, jt: 3, h0: 14, hv: 10 }, palmB: { d: 17.0, sp: 5.5, jt: 2.5, h0: 16, hv: 12 }, oceanY: -30, expo: 1.05, arbres: 'sapin', arbre: 'Fir tree' },
  neige: { JCT: 480, sun: [60, 35], palmA: { d: 14.5, sp: 19, jt: 4, h0: 7, hv: 5 }, palmB: { d: 24.0, sp: 13, jt: 5, h0: 9, hv: 6 }, oceanY: -30, expo: 1.6, arbres: 'sapin', arbre: 'Fir tree', nuit: true },
  lagon: { JCT: 960, sun: [150, 66], palmA: { d: 9.35, sp: 22, jt: 6, h0: 9, hv: 5 }, palmB: { d: 40.0, sp: 17, jt: 8, h0: 10, hv: 6 }, oceanY: -0.9, expo: 0.92, arbres: 'palmier', arbre: 'Palm tree' },
  port: { JCT: 960, sun: [255, 2.5], palmA: { d: 9.6, sp: 30, jt: 4, h0: 8, hv: 3 }, palmB: { d: 30.0, sp: 40, jt: 6, h0: 9, hv: 3 }, oceanY: -2.2, expo: 1.25, arbres: 'palmier', arbre: 'Palm tree' },
  automne: { JCT: 960, sun: [250, 19], palmA: { d: 11.2, sp: 16, jt: 5, h0: 13, hv: 6 }, palmB: { d: 26.0, sp: 26, jt: 9, h0: 12, hv: 6 }, oceanY: -4.6, expo: 1, arbres: 'sapin', arbre: 'Larch tree' },
  sel: { JCT: 960, sun: [120, 14], palmA: { d: 9.6, sp: 40, jt: 4, h0: 8, hv: 3 }, palmB: { d: 30.0, sp: 40, jt: 6, h0: 9, hv: 3 }, oceanY: -0.27, expo: 1.1, arbres: 'palmier', arbre: 'Palm tree', oiseaux: 0 },
  // >>> COMPLET
  terrasses: { JCT: 960, sun: [78, 7], palmA: { d: 10.2, sp: 19, jt: 5, h0: 8.5, hv: 4 }, palmB: { d: 27.0, sp: 23, jt: 7, h0: 10, hv: 5 }, oceanY: -60, expo: 1.0, arbres: 'palmier', arbre: 'Palm tree', fuite: 80 },
  braise: { JCT: 960, sun: [290, 3], palmA: { d: 11.0, sp: 40, jt: 4, h0: 7, hv: 3 }, palmB: { d: 30.0, sp: 40, jt: 6, h0: 8, hv: 3 }, oceanY: -2.6, expo: 1.45, arbres: 'palmier', arbre: 'Palm tree', nuit: true },
  polder: { JCT: 960, sun: [125, 24], palmA: { d: 10.8, sp: 11, jt: 1, h0: 15, hv: 4 }, palmB: { d: 34.0, sp: 60, jt: 20, h0: 13, hv: 4 }, oceanY: -1.35, expo: 0.95, arbres: 'sapin', arbre: 'Poplar', echelleArbre: 1, fuite: 60 },
  centre: { JCT: 480, sun: [200, 34], palmA: { d: 10.0, sp: 14, jt: 1, h0: 9, hv: 3 }, palmB: { d: 18.0, sp: 17, jt: 3, h0: 10, hv: 3 }, oceanY: -40, expo: 1.05, arbres: 'palmier', arbre: 'Palm tree', fuite: 90 },
  aurore: { JCT: 960, sun: [200, 24], palmA: { d: 15.0, sp: 37, jt: 9, h0: 5, hv: 3 }, palmB: { d: -40.0, sp: 29, jt: 9, h0: 6, hv: 4 }, oceanY: -40, expo: 1.7, arbres: 'sapin', arbre: 'Birch', nuit: true },
  // <<< COMPLET
  canyon: { JCT: 960, sun: [30, 6.5], palmA: { d: 11.5, sp: 15, jt: 4, h0: 8.5, hv: 4.0 }, palmB: { d: 21.0, sp: 19, jt: 6, h0: 10, hv: 5 }, oceanY: -33, expo: 1, arbres: 'palmier', arbre: 'Palm tree' },
};

export const MONDE = Object.assign({ id }, MONDES.find(m => m.id === id), R[id]);
export const ORIGINAL = id === 'cote';

// Aller à un monde donné (écran de choix).
export function allerMonde(cible) {
  const p = new URLSearchParams(location.search);
  if (cible === 'cote') p.delete('monde'); else p.set('monde', cible);
  p.delete('s0');
  location.search = p.toString();
}
// Le monde suivant (ou précédent) : recharge la page en gardant les autres paramètres (mode, voix, radio…).
export function changerMonde(sens = 1) {
  const i = MONDES.findIndex(m => m.id === id), n = MONDES[(i + sens + MONDES.length) % MONDES.length];
  const p = new URLSearchParams(location.search);
  if (n.id === 'cote') p.delete('monde'); else p.set('monde', n.id);
  p.delete('s0');
  try { sessionStorage.setItem('pilotage-monde-annonce', n.id); } catch (e) { /* rien */ }
  location.search = p.toString();
}
// <<< MONDES
