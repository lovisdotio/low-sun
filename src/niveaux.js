// >>> NIVEAUX carrefours de crash : élan, choc, bilan.
// ?mode=carrefour&niveau=N (1 à 8) ; ?mode=carrefour seul ouvre l'écran de choix des niveaux. Touche J (ou le bouton en haut à droite) depuis le jeu normal.
// Un niveau : départ arrêté à quelques centaines de mètres d'un carrefour, compte à rebours, élan, puis un carrefour chargé de façon
// scénarisée. Les véhicules « au rendez-vous » sont tenus en laisse : leur position est recalculée à chaque pas pour qu'ils arrivent au
// carrefour au moment où le joueur y arrive, d'après sa vitesse réelle (temps d'arrivée estimé à plein gaz depuis sa vitesse du moment).
// À moins de LACHE secondes, on les lâche : ils roulent seuls, la physique de crash fait le reste. Bilan : points de la série (score.js),
// plus un bonus par gros engin détruit (ENGINS[type].points) et par explosion ; 1, 2 ou 3 médailles selon l'objectif du niveau.
// Recommencer, niveau suivant, choix : la page est rechargée avec les bons paramètres (tous les systèmes repartent propres).

import { ENGINS, engin } from './engins.js';
import { CAR_PAINTS, mulberry32, JCT } from './world.js';
import { MONDE } from './monde.js';
import { installerUI } from './niveaux_ui.js';      // INTERFACE
// >>> ROUTES chaque niveau : son monde, son carrefour (j), son approche (routes.js)
import { NIV_ROUTES } from './routes.js';
// <<< ROUTES

// bonus fixe au bilan par gros engin détruit (ENGINS[type].points du vrai engins.js est un multiplicateur de score, pas un bonus)
const BONUS = { pickup: 500, fourgon: 800, bus: 3000, semi: 4000, remorque: 1500, citerne: 5000, porte: 4500, pompiers: 3500, chargeuse: 3000, betonniere: 3500 };
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const LACHE = 1.6;               // s avant l'arrivée du joueur : les véhicules tenus en laisse roulent seuls
const COMPTE = 4.8;              // nom du niveau (1,4 s), puis 3, 2, 1, GO
// Pendant le compte à rebours, le monde tourne toujours à cette allure, quelle que soit la vitesse du jeu (?vitesse=) : les niveaux ont été
// chorégraphiés ainsi (flots non tenus en laisse, alternats, files). À 1,3 partout, les flots arrivaient décalés au carrefour et les
// carambolages tombaient de 20-38 voitures à 3-7 (niveaux 4 et 6, mesuré le 10 déc.).
export const VIT_COMPTE = 1.5;
const BONUS_BOUM = 2500;         // par explosion pendant l'accident
const TAXI = 7;                  // teinte ambre de CAR_PAINTS

// Axes : 'nous' (notre sens, d > 0 : voies 1.95 et 5.45), 'face' (sens inverse : -1.95 et -5.45), 'tr+' (rue transversale, d croissant,
// de la ville vers la mer), 'tr-' (d décroissant). quoi : 'file' (arrêté à la ligne, dans l'ordre), 'rdv' (au rendez-vous : `at` = d au
// moment de l'arrivée pour la transversale, écart en s au carrefour pour le boulevard ; dt = retard en secondes), 'fixe' (posé, ne bouge pas).
// >>> NIVEAUX2 huit carrefours vraiment différents, et pleins (retour de Lovis : « pas assez de voitures », « que des routes droites »).
// Champs en plus : forme (croix, peage, pont, chantier, rond, virages, te, face) ; mi (le point du niveau est au milieu d'un bloc, pas à un
// carrefour) ; j (numéro du carrefour) ; amb (circulation d'ambiance : écart moyen en m dans notre sens au-delà du point, dans l'autre sens,
// débit des rues transversales en véhicules/s) ; engins (part d'engins dans l'ambiance) ; gar (voitures garées : densité, zones exclues
// autour du point) ; arrets (lignes d'arrêt sans feu : péage, bouchon) ; l0 (première place d'une file, en m du point).
// Nouveaux « quoi » : 'lent' (roule dans notre sens pendant l'élan, à doubler ou à éviter), 'anneau' (tourne sur le rond-point),
// 'flux' (un courant continu qui suit un chemin : virage depuis une rue transversale), 'pose' (posé de travers, orientation libre).
const N = [
  { id: 'heure', forme: 'croix', nom: 'RUSH HOUR', sous: 'every lane jammed, one red light', monde: 'cote', depart: 430, voie: 1.95,
    feux: { bd: 0, tr: 2 }, obj: [100000, 250000, 450000], amb: { nous: 14, face: 13, cross: 0.84 }, engins: 0.12, gar: { dens: 0.47, hors: 60 },
    v: [
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'fourgon' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' },
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'bus' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'pickup' },
      { axe: 'face', voie: -1.95, quoi: 'file', t: 'auto' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'pickup' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'auto' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'fourgon' },
      { axe: 'face', voie: -5.45, quoi: 'file', t: 'auto' }, { axe: 'face', voie: -5.45, quoi: 'file', t: 'bus' }, { axe: 'face', voie: -5.45, quoi: 'file', t: 'auto' },
      { axe: 'tr+', quoi: 'rdv', t: 'bus', at: 1.2, v: 13 }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: -13, v: 13 }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: 9.5, v: 13 },
      { axe: 'tr+', quoi: 'rdv', t: 'pickup', at: -22, v: 13 }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: -30, v: 13 }, { axe: 'tr+', quoi: 'rdv', t: 'fourgon', at: -39, v: 13 },
      { axe: 'tr-', quoi: 'rdv', t: 'auto', at: 4.2, v: 14 }, { axe: 'tr-', quoi: 'rdv', t: 'fourgon', at: 12.5, v: 14 }, { axe: 'tr-', quoi: 'rdv', t: 'auto', at: -5, v: 14 },
      { axe: 'tr-', quoi: 'rdv', t: 'auto', at: 21, v: 14 }, { axe: 'tr-', quoi: 'rdv', t: 'bus', at: 30, v: 14 }, { axe: 'tr-', quoi: 'rdv', t: 'auto', at: 42, v: 14 },
      { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'auto', at: 250, v: 11 }, { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'fourgon', at: 200, v: 10 },
    ] },
  { id: 'peage', forme: 'peage', mi: 1, nom: 'GATE QUEUE', sous: 'the harbour toll gate, every booth backed up', monde: 'port', depart: 430, voie: 1.95,
    feux: null, obj: [60000, 180000, 300000], amb: { nous: 22, face: 14, cross: 0.6 }, engins: 0.35, gar: { dens: 0.39, hors: 90 },
    arrets: [{ dS: 0, ligne: 7, sens: 0 }], l0: 7,
    v: [
      { axe: 'nous', voie: 1.95, quoi: 'file', t: 'semi' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'fourgon' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' },
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'semi' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'semi' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'pickup' },
      { axe: 'face', voie: -1.95, quoi: 'file', t: 'porte' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'auto' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'semi' },
      { axe: 'face', voie: -5.45, quoi: 'file', t: 'citerne' }, { axe: 'face', voie: -5.45, quoi: 'file', t: 'fourgon' }, { axe: 'face', voie: -5.45, quoi: 'file', t: 'auto' },
      { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'semi', at: 260, v: 12 },
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'semi', at: 30, v: 12, dt: 0.3 },
    ] },
  { id: 'pont', forme: 'pont', mi: 1, nom: 'BRIDGE JAM', sous: 'a tanker jackknifed on the canyon bridge', monde: 'canyon', depart: 470, voie: 1.95,
    feux: null, obj: [60000, 200000, 400000], amb: { nous: 0, face: 12, cross: 0.48 }, engins: 0.4, gar: null, l0: -3,
    v: [
      { axe: 'pose', t: 'citerne', s: 10, d: 3.6, yaw: 1.05 }, { axe: 'pose', t: 'pickup', s: 2.5, d: 6.2, yaw: -0.5 },
      { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'fourgon' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'bus' },
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'pickup' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' },
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'citerne', at: -2, v: 15 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'citerne', at: 18, v: 15 },
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'auto', at: 34, v: 15 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'semi', at: 52, v: 15 },
      { axe: 'face', voie: -5.45, quoi: 'rdv', t: 'pickup', at: 6, v: 13 }, { axe: 'face', voie: -5.45, quoi: 'rdv', t: 'auto', at: 24, v: 13 },
    ] },
  { id: 'chantier', forme: 'chantier', nom: 'WORK ZONE', sous: 'one lane open, diggers in the other', monde: 'centre', depart: 400, voie: 1.95,
    feux: { bd: 0, tr: 2 }, obj: [70000, 200000, 350000], amb: { nous: 16, face: 12, cross: 0.78 }, engins: 0.25, gar: { dens: 0.44, hors: 50 },
    v: [
      { axe: 'nous', quoi: 'fixe', t: 'chargeuse', s: -60, d: 5.6 }, { axe: 'nous', quoi: 'fixe', t: 'betonniere', s: -38, d: 5.5 }, { axe: 'nous', quoi: 'fixe', t: 'pickup', s: -88, d: 5.6 },
      { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'bus' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' },
      { axe: 'nous', voie: 1.95, quoi: 'file', t: 'fourgon' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 1.95, quoi: 'file', t: 'pickup' },
      { axe: 'tr+', quoi: 'rdv', t: 'betonniere', at: 0.5, v: 9 }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: -14, v: 11 }, { axe: 'tr+', quoi: 'rdv', t: 'bus', at: -27, v: 11 },
      { axe: 'tr-', quoi: 'rdv', t: 'pickup', at: 6, v: 12 }, { axe: 'tr-', quoi: 'rdv', t: 'chargeuse', at: 18, v: 8 }, { axe: 'tr-', quoi: 'rdv', t: 'auto', at: 30, v: 12 },
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'auto', at: -20, v: 15 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'fourgon', at: -45, v: 15 },
    ] },
  { id: 'rond', forme: 'rond', nom: 'TULIP RING', sous: 'a roundabout that never empties', monde: 'polder', depart: 420, voie: 1.95,
    feux: { bd: 0, tr: 0 }, obj: [90000, 300000, 550000], amb: { nous: 16, face: 13, cross: 0.84 }, engins: 0.2, gar: { dens: 0.41, hors: 60 },
    anneau: { r: 6.3, v: 9.5, n: 9, types: ['auto', 'fourgon', 'auto', 'pickup', 'auto', 'auto', 'fourgon', 'auto', 'pickup'] },
    v: [
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'semi' },
      { axe: 'face', voie: -1.95, quoi: 'file', t: 'auto' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'bus' }, { axe: 'face', voie: -1.95, quoi: 'file', t: 'auto' },
      { axe: 'tr+', quoi: 'file', t: 'auto' }, { axe: 'tr+', quoi: 'file', t: 'pickup' }, { axe: 'tr+', quoi: 'file', t: 'auto' }, { axe: 'tr+', quoi: 'file', t: 'fourgon' },
      { axe: 'tr-', quoi: 'file', t: 'auto' }, { axe: 'tr-', quoi: 'file', t: 'bus' }, { axe: 'tr-', quoi: 'file', t: 'auto' },
      { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'pickup', at: 230, v: 11 },
    ] },
  { id: 'nuit', forme: 'virages', nom: 'NIGHT LINE', sous: 'buses and cabs turning across your lane', monde: 'neon', depart: 400, voie: 1.95,
    feux: { bd: 0, tr: 2 }, obj: [100000, 400000, 900000], amb: { nous: 14, face: 12, cross: 0.9 }, engins: 0.15, gar: { dens: 0.5, hors: 60 }, taxis: 0.45,
    flux: [{ de: 'tr-', vers: 'face', v: 9.5, ecart: 15, types: ['bus', 'auto', 'auto', 'fourgon', 'auto', 'bus', 'auto'], taxi: 1 }],
    v: [
      { axe: 'tr+', quoi: 'rdv', t: 'bus', at: -0.5, v: 12 }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: -14, v: 12, paint: TAXI }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: -22, v: 12, paint: TAXI },
      { axe: 'tr+', quoi: 'rdv', t: 'bus', at: -36, v: 12 }, { axe: 'tr+', quoi: 'rdv', t: 'auto', at: -50, v: 12, paint: TAXI },
      { axe: 'face', voie: -5.45, quoi: 'file', t: 'bus' }, { axe: 'face', voie: -5.45, quoi: 'file', t: 'auto', paint: TAXI }, { axe: 'face', voie: -5.45, quoi: 'file', t: 'auto' },
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto', paint: TAXI }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'bus' }, { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto', paint: TAXI },
      { axe: 'nous', voie: 5.45, quoi: 'file', t: 'auto' }
    ] },
  { id: 'lacets', forme: 'te', nom: 'SWITCHBACK T', sous: 'trucks pull out of the village after the bends', monde: 'alpes', depart: 520, voie: 1.95,
    feux: { bd: 2, tr: 0 }, obj: [60000, 110000, 200000], amb: { nous: 19, face: 16, cross: 0.72 }, engins: 0.3, gar: null, te: 1,
    flux: [{ de: 'tr+', vers: 'face', v: 8.5, ecart: 17, types: ['citerne', 'auto', 'pickup', 'bus', 'auto', 'fourgon', 'auto'] }],
    v: [
      { axe: 'tr+', quoi: 'rdv', t: 'semi', at: 1.0, v: 8 }, { axe: 'tr+', quoi: 'rdv', t: 'pickup', at: -16, v: 9 },
      { axe: 'tr+', quoi: 'file', t: 'auto' }, { axe: 'tr+', quoi: 'file', t: 'bus' },
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'pompiers', at: -6, v: 17 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'auto', at: 16, v: 16 },
      { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'auto', at: 260, v: 12 },
    ] },
  { id: 'orage', forme: 'face', nom: 'HEAD-ON STORM', sous: 'a truck convoy at full speed, one overtaking', monde: 'sel', depart: 540, voie: 1.95,
    feux: { bd: 2, tr: 0 }, obj: [120000, 250000, 600000], amb: { nous: 22, face: 11, cross: 0.36 }, engins: 0.5, gar: null,
    v: [
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'semi', at: 0, v: 24 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'auto', at: 28, v: 24 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'semi', at: 48, v: 24 },
      { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'citerne', at: 76, v: 24 }, { axe: 'face', voie: -1.95, quoi: 'rdv', t: 'semi', at: 100, v: 24 },
      { axe: 'face', voie: -5.45, quoi: 'rdv', t: 'citerne', at: 12, v: 22 }, { axe: 'face', voie: -5.45, quoi: 'rdv', t: 'semi', at: 40, v: 22 }, { axe: 'face', voie: -5.45, quoi: 'rdv', t: 'porte', at: 70, v: 22 },
      { axe: 'face', voie: 1.95, quoi: 'rdv', t: 'semi', at: 18, v: 26 },
      { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'semi', at: 300, v: 18 }, { axe: 'nous', voie: 5.45, quoi: 'lent', t: 'auto', at: 380, v: 20 },
    ] },
];
// <<< NIVEAUX2
// >>> ROUTES cinq mondes seulement (côte, néon, port, canyon, polder) : le chantier passe sur la côte, les lacets au canyon, le face-à-face
// sur la digue du polder. Deux niveaux d'un même monde : autre carrefour, autre approche, autre soleil (routes.js, NIV_ROUTES).
for (const [n, R] of Object.entries(NIV_ROUTES)) {
  const L = N[n - 1]; if (!L) continue;
  L.monde = R.monde; L.j = R.j; L.depart = R.depart;
  if (R.mi) L.mi = 1; else delete L.mi;
}
Object.assign(N[6], { sous: 'trucks pull out of the mesa town after the bends' });
Object.assign(N[7], { nom: 'HEAD-ON DIKE', sous: 'a truck convoy at full speed on the dike, one overtaking' });
// <<< ROUTES
// >>> DEMAIN-JEU des carambolages plus gros (que des voitures : les camions d'avant bouchaient les trous, il faut des files plus serrées).
// Réglé au pilote d'essai sans tête (5 pilotes × 3-4 graines par niveau). Avant → après, pilote « vise » typique :
// 1 ~360k → ~620k, 2 ~110k → ~950k, 5 ~350k → ~730k, 7 ~1,4M (et 18k tout droit) → 0,5-1,9M (370k-1,9M tout droit), 8 ~390k → ~1,1M.
{
  const rdv = (axe, voie, ats, v, x) => ats.map(at => Object.assign(voie === undefined ? { axe } : { axe, voie }, { quoi: 'rdv', t: 'auto', at, v }, x || {}));
  const file = (axe, voie, n) => Array.from({ length: n }, () => ({ axe, voie, quoi: 'file', t: 'auto' }));
  // 1 RUSH HOUR : deux rames serrées (7 m) et plus vives qui traversent, files du boulevard un peu plus longues
  N[0].v = N[0].v.filter(v => v.quoi !== 'rdv').concat(
    rdv('tr+', undefined, [1.2, -6, -13, -20, -27, -34, -41], 15), rdv('tr-', undefined, [4.2, -3, 11.5, 18.5, 25.5, 32.5, 39.5], 15),
    file('nous', 5.45, 2), file('face', -5.45, 2), file('face', -1.95, 2));
  // 2 GATE QUEUE : toutes les cabines bouchées sauf une ; par celle d'en face, une rame de quatre sort à fond vers nous
  // (avant, le véhicule au rendez-vous restait coincé derrière la file d'en face et n'arrivait jamais)
  N[1].v = [].concat(file('nous', 1.95, 8), file('nous', 5.45, 7), file('face', -5.45, 8),
    [{ axe: 'nous', voie: 5.45, quoi: 'lent', t: 'auto', at: 260, v: 12 }], rdv('face', -1.95, [10, 17, 24, 31], 13));
  N[1].sous = 'every booth backed up but one, and that one is rushing out';
  // 5 TULIP RING : l'anneau plus plein et plus vif
  N[4].anneau = Object.assign({}, N[4].anneau, { n: 12, v: 13 });
  // 7 SWITCHBACK T : la file arrêtée de la rue bloquait les voitures au rendez-vous derrière elle (elles n'arrivaient jamais) et le feu
  // de la rue était rouge : on enlève la file, la rue a le vert, cinq voitures sortent du village et cinq descendent en face
  N[6].feux = { bd: 2, tr: 2 };
  N[6].v = N[6].v.filter(v => v.quoi !== 'rdv' && !(v.axe === 'tr+' && v.quoi === 'file')).concat(
    rdv('tr+', undefined, [1.0, -5.5, -12, -18.5, -25], 9), rdv('face', -1.95, [-6, 1, 8, 16, 23], 16));
  N[6].sous = 'the mesa town pulls out after the bends';
  // 8 HEAD-ON DIKE : le convoi en rames serrées sur les deux voies d'en face, deux qui doublent sur la nôtre
  N[7].v = N[7].v.filter(v => v.quoi !== 'rdv').concat(
    rdv('face', -1.95, [0, 7, 14, 28, 35, 48, 55, 76, 100], 24), rdv('face', -5.45, [12, 19, 40, 47, 70], 22), rdv('face', 1.95, [18, 25], 26));
  N[7].sous = 'a convoy at full speed on the dike, two overtaking';
  // Médailles recalées sur 160 passages (8 niveaux × 5 pilotes : vise, zigzag, 1.95, 5.45, -1.95 × 4 graines, 9 déc.) :
  // bronze = un vrai choc au carrefour (au-dessus des accrochages en chemin), argent ≈ la médiane, or ≈ les 15-20 % meilleurs.
  const OBJ = [[120000, 400000, 1000000], [200000, 950000, 1100000], [120000, 600000, 900000], [180000, 600000, 1750000],
    [250000, 600000, 750000], [150000, 700000, 1000000], [100000, 700000, 1400000], [150000, 550000, 1100000]];
  OBJ.forEach((o, i) => { N[i].obj = o; });
}
// <<< DEMAIN-JEU
// >>> AERE (demande de Lovis, 10 déc.) : moins de voitures collées les unes derrière les autres. Plus d'espace entre elles, des vitesses
// différentes, pour qu'on les voie arriver et rentrer dans le tas, et que ça vole. Hasard fixe par niveau (même tirage à chaque partie).
{
  const h = (n) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
  N.forEach((L, i) => {
    let k = 0; const par = {};
    L.v = L.v.filter(v => {
      if (v.quoi !== 'file') return true;
      const cle = v.axe + (v.voie || ''); par[cle] = (par[cle] || 0) + 1;
      return par[cle] <= 4;                                             // quatre voitures au plus par file arrêtée
    }).map(v => {
      if (v.quoi !== 'rdv') return v;
      const r1 = h(i * 131 + ++k), r2 = h(i * 977 + k * 7);
      return Object.assign({}, v, { at: v.at * 1.7 + (r1 - 0.5) * 6, v: v.v * (0.65 + 0.8 * r2) });     // écarts ×1,7, vitesses de 65 % à 145 %
    });
    // ORDRE (10 déc. au soir) : un véhicule au rendez-vous est mené en position, sans regarder celui de devant. Avec des vitesses tirées au
    // hasard dans une même file, un lent placé derrière un rapide devait le TRAVERSER avant le carrefour pour être à sa place : les deux
    // devenaient des épaves (travers) et la rame se détruisait toute seule à 50-70 m du boulevard, hors du décor, avant l'arrivée du joueur.
    // Les vitesses tirées sont donc redistribuées dans chaque file, de la plus lente (en tête) à la plus rapide (en queue) : la rame arrive
    // étirée et se resserre sur le carrefour, personne ne double personne.
    const files = {};
    for (const v of L.v) if (v.quoi === 'rdv') { const cle = v.axe + '|' + (v.voie === undefined ? '' : v.voie); (files[cle] || (files[cle] = [])).push(v); }
    for (const cle in files) {
      const g = files[cle], sens = g[0].axe === 'tr-' || g[0].axe === 'face' ? -1 : 1;
      const ordre = g.slice().sort((x, y) => (y.at - x.at) * sens);      // de la tête à la queue
      const vs = g.map(v => v.v).sort((x, y) => x - y);
      ordre.forEach((v, n) => { v.v = vs[n]; });
    }
    if (L.flux) L.flux = L.flux.map(F => Object.assign({}, F, { ecart: Math.max(F.ecart, 15) * 1.6 }));
    if (L.anneau) L.anneau = Object.assign({}, L.anneau, { n: Math.max(6, Math.round(L.anneau.n * 0.7)) });
  });
  // médailles recalées le 10 déc. au soir (96 passages : 2 pilotes × 3 graines × 60 et 120 images/s), après le retour au crash en ligne
  // (sans feu, envol réduit, vitesse 1,3) : bronze vers le quart bas, argent vers la médiane, or vers le neuvième décile.
  // Le niveau 4 reste petit (5 à 11 voitures) : son gros carambolage d'avant n'existait qu'à 60 images/s.
  // Recalées une seconde fois après ORDRE (les rames arrivent entières au carrefour : niveaux 1, 3, 4 et 8 nettement plus gros).
  // FREINS (10 déc., nuit) : avec les conducteurs qui freinent 6 s après l'accident, la somme des 8 niveaux baisse de 3 % (96 passages) : médailles
  // gardées, sauf le niveau 3 mesuré sur 60 passages (quartile bas 128k, médiane 531k, neuvième décile 857k) : 350/700/1100k → 250/550/900k.
  [[200000, 500000, 750000], [300000, 700000, 1100000], [250000, 550000, 900000], [130000, 180000, 250000],
   [250000, 350000, 450000], [800000, 1600000, 2400000], [250000, 450000, 1000000], [200000, 600000, 900000]].forEach((o, i) => { N[i].obj = o; });
}
// <<< AERE

// >>> NIVEAUX2 outils : chemins, décor des carrefours, garées, ambiance
const hashN2 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TYPES_X = ['pickup', 'fourgon', 'bus', 'citerne', 'pompiers', 'betonniere', 'semi'];
const TYPES_T = ['pickup', 'fourgon', 'bus', 'semi', 'citerne', 'porte', 'semi', 'fourgon'];
const LIBRE_OK = (t) => !(ENGINS[t] && (ENGINS[t].remorque || ENGINS[t].cargo));      // ni remorque ni cargaison sur une trajectoire libre
// Chemin échantillonné : segments ['l', s, d] (droite) et ['q', cs, cd, s, d] (courbe de Bézier, point de contrôle puis arrivée).
function chemin(p0, segs) {
  const P = [[p0[0], p0[1]]];
  let a = p0;
  for (const g of segs) {
    if (g[0] === 'l') { const L = Math.hypot(g[1] - a[0], g[2] - a[1]), n = Math.max(1, Math.ceil(L / 2)); for (let i = 1; i <= n; i++) P.push([a[0] + (g[1] - a[0]) * i / n, a[1] + (g[2] - a[1]) * i / n]); a = [g[1], g[2]]; }
    else { for (let i = 1; i <= 24; i++) { const t = i / 24, u = 1 - t; P.push([u * u * a[0] + 2 * u * t * g[1] + t * t * g[3], u * u * a[1] + 2 * u * t * g[2] + t * t * g[4]]); } a = [g[3], g[4]]; }
  }
  const C = [0];
  for (let i = 1; i < P.length; i++) C.push(C[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { P, C, L: C[C.length - 1] };
}
// position et direction à l'abscisse x du chemin (x < 0 : avant le départ, dans le prolongement)
function surChemin(K, x, o) {
  const P = K.P, C = K.C;
  if (x <= 0) { const ts = P[1][0] - P[0][0], td = P[1][1] - P[0][1], l = Math.hypot(ts, td) || 1; o.s = P[0][0] + ts / l * x; o.d = P[0][1] + td / l * x; o.ts = ts / l; o.td = td / l; return o; }
  let lo = 0, hi = C.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m] < x) lo = m; else hi = m; }
  const f = clamp((x - C[lo]) / Math.max(1e-6, C[hi] - C[lo]), 0, 1), ts = P[hi][0] - P[lo][0], td = P[hi][1] - P[lo][1], l = Math.hypot(ts, td) || 1;
  o.s = P[lo][0] + ts * f; o.d = P[lo][1] + td * f; o.ts = ts / l; o.td = td / l; return o;
}
// Décor de chaque forme de carrefour, posé à chaque reconstruction du décor (world.decorNiveau). Boîtes : (s, d, y bas, long. en s, haut., larg. en d, style, couleur, graine).
const DECOR = {
  peage(w, S) {
    // îlots et cabines entre les voies, auvent, barrières levées-baissées, panneaux lumineux
    for (const d of [-7.3, -3.7, 0, 3.7, 7.3]) {
      w.objet('kiosque', S + 1.5, d);
      w.addBox(S + 1.0, d, 0, 15, 0.24, 1.15, 9, [0.85, 0.66, 0.05], 0.3);
      w.addBox(S + 1.5, d, 0.24, 2.8, 2.35, 1.0, 6, [0.86, 0.85, 0.80], 0.5);
      w.addBox(S + 1.5, d, 1.15, 2.9, 0.9, 1.05, 11, [0.10, 0.12, 0.14], 0.5);
      w.addBox(S + 1.5, d, 2.59, 3.1, 0.14, 1.2, 6, [0.70, 0.12, 0.08], 0.5);
      w.addBox(S - 4.6, d, 0.24, 0.5, 0.9, 0.5, 6, [0.85, 0.66, 0.05], 0.5);
      w.addBox(S + 6.5, d, 0.24, 0.28, 4.9, 0.28, 6, [0.55, 0.56, 0.58], 0.5);
    }
    for (const d of [-5.5, -1.85, 1.85, 5.5]) {
      const sb = d > 0 ? S - 4.6 : S + 7.6;
      w.objet('barriere', sb, d);
      w.addBox(sb, d, 0.95, 0.12, 0.12, 3.1, 6, [0.82, 0.08, 0.06], 0.5);
      w.addBox(sb, d + 0.75, 0.95, 0.13, 0.13, 0.5, 6, [0.95, 0.95, 0.92], 0.5);
      w.addBox(sb, d - 0.75, 0.95, 0.13, 0.13, 0.5, 6, [0.95, 0.95, 0.92], 0.5);
    }
    w.objet();
    w.addBox(S + 1.5, 0, 5.15, 13, 0.75, 17.6, 6, [0.86, 0.85, 0.82], 0.4);
    w.addBox(S + 1.5, 0, 5.9, 13.2, 0.32, 17.8, 6, [0.72, 0.13, 0.08], 0.4);
    for (const d of [-5.5, -1.85, 1.85, 5.5]) w.addBox(S - 5.0 + (d < 0 ? 13 : 0), d, 4.35, 0.25, 0.7, 2.4, 18, d > 0 ? [0.2, 1.0, 0.35] : [1.0, 0.2, 0.15], 0.3 + d * 0.01);
  },
  pont(w, S) {
    // l'accident sur le pont : cônes, triangle, gyrophare d'une dépanneuse qui n'est pas encore là
    for (let i = 0; i < 7; i++) { const s = S - 14 - i * 6, d = 7.0 - i * 0.55; w.objet('balise', s, d); w.addBox(s, d, 0, 0.36, 0.7, 0.36, 6, [1.0, 0.34, 0.05], 0.5); w.addBox(s, d, 0.38, 0.38, 0.1, 0.38, 6, [0.95, 0.95, 0.9], 0.5); }
    w.objet('panneau', S - 34, 4.4); w.addBox(S - 34, 4.4, 0, 0.1, 1.0, 0.1, 6, [0.5, 0.5, 0.5], 0.5); w.addBox(S - 34, 4.4, 1.0, 0.12, 0.9, 1.0, 17, [1.0, 0.75, 0.05], 0.5);
    w.objet();
  },
  chantier(w, S) {
    // voie de droite fermée : biseau de balises, puis séparateurs à chevrons jusqu'au carrefour ; tas de terre, panneau flèche lumineux
    for (let i = 0; i < 9; i++) { const s = S - 190 + i * 5, d = 7.2 - i * 0.42; w.objet('balise', s, d); w.addBox(s, d, 0, 0.36, 0.72, 0.36, 6, [1.0, 0.34, 0.05], 0.5); w.addBox(s, d, 0.4, 0.38, 0.1, 0.38, 6, [0.95, 0.95, 0.9], 0.5); }
    for (let s = S - 145; s < S - 14; s += 4.2) { w.objet('glissiere', s, 3.65); w.addBox(s, 3.65, 0, 4.0, 1.0, 0.45, 17, [0.95, 0.18, 0.10], 0.5 + (s % 7) * 0.01); }
    w.objet('rocher', S - 112, 5.7); w.addBox(S - 112, 5.7, 0, 7, 1.9, 3.2, 12, [0.36, 0.27, 0.18], 0.4); w.addBox(S - 112, 5.7, 1.9, 4, 0.9, 2.0, 12, [0.36, 0.27, 0.18], 0.6);
    w.objet('panneau', S - 200, 5.6); w.addBox(S - 200, 5.6, 0, 2.2, 1.0, 1.8, 6, [0.92, 0.62, 0.06], 0.5); w.addBox(S - 200, 5.6, 1.0, 0.2, 1.7, 2.0, 18, [1.0, 0.55, 0.08], 0.7);
    w.objet();
  },
  rond(w, S) {
    // îlot central : disque en marches de gazon bordé de bordures rouges et blanches, massif de tulipes, obélisque ; îlots séparateurs
    const R = 3.6;
    for (let i = -3; i <= 3; i++) {
      const s = S + i * 1.05, hw = Math.sqrt(Math.max(0.2, R * R - (i * 1.05) * (i * 1.05)));
      w.objet('jardiniere', s, 0);
      w.addBox(s, 0, 0, 1.06, 0.22, hw * 2 + 0.3, 9, [0.80, 0.10, 0.08], 0.2 + i * 0.03);
      w.addBox(s, 0, 0.22, 1.06, 0.30, hw * 2 - 0.3, 7, [0.5, 0.5, 0.5], 0.3 + i * 0.07);
    }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, s = S + Math.cos(a) * 2.2, d = Math.sin(a) * 2.2; w.objet('bac', s, d); w.addBox(s, d, 0.5, 0.5, 0.45, 0.5, 7, [0.5, 0.5, 0.5], 0.81 + i * 0.013); }
    w.objet('rocher', S, 0); w.addBox(S, 0, 0.5, 1.1, 1.2, 1.1, 6, [0.78, 0.74, 0.66], 0.5); w.addBox(S, 0, 1.7, 0.6, 4.2, 0.6, 6, [0.86, 0.83, 0.76], 0.5); w.addBox(S, 0, 5.9, 0.75, 0.35, 0.75, 6, [0.85, 0.66, 0.1], 0.5);
    for (const sg of [-1, 1]) {
      w.objet('jardiniere', S + sg * 12.5, 0); w.addBox(S + sg * 12.5, 0, 0, 6.0, 0.2, 1.0, 9, [0.80, 0.10, 0.08], 0.4); w.addBox(S + sg * 12.5, 0, 0.2, 5.6, 0.2, 0.6, 7, [0.5, 0.5, 0.5], 0.45);
      w.objet('panneau', S + sg * 10.0, 0); w.addBox(S + sg * 10.0, 0, 0.2, 0.08, 1.3, 0.08, 6, [0.5, 0.5, 0.5], 0.5); w.addBox(S + sg * 10.0, 0, 1.5, 0.08, 0.7, 0.7, 6, [0.1, 0.3, 0.8], 0.5);
    }
    w.objet();
  },
  te(w, S, L) {
    // le bras qui manque : glissière et panneau à chevrons en travers de la rue, côté vide
    const sg = L.te, d0 = sg * 9.4;
    for (let i = -3; i <= 3; i++) { w.objet('glissiere', S + i * 2.1, d0); w.addBox(S + i * 2.1, d0, 0.35, 2.1, 0.42, 0.18, 16, [0.70, 0.72, 0.74], 0.5); w.addBox(S + i * 2.1, d0 + sg * 0.12, 0, 0.14, 0.78, 0.14, 6, [0.5, 0.5, 0.5], 0.5); }
    w.objet('panneau', S, d0 + sg * 1.2); w.addBox(S, d0 + sg * 1.2, 0, 0.12, 1.1, 0.12, 6, [0.5, 0.5, 0.5], 0.5); w.addBox(S, d0 + sg * 1.2, 1.1, 5.0, 0.9, 0.12, 17, [1.0, 0.85, 0.1], 0.5);
    w.objet();
  },
};
// <<< NIVEAUX2

export const NIVEAUX = N;

// >>> INTERFACE les écrans (CSS, DOM, carte, intro, HUD, bilan) vivent dans src/niveaux_ui.js
// <<< INTERFACE

// temps (s) pour parcourir `dist` mètres à plein gaz depuis la vitesse v (même loi que World.step : 17 m/s² au départ, 72 m/s au plus)
function etaPlein(dist, v) {
  if (dist <= 0) return 0;
  let t = 0, x = 0;
  const h = 1 / 30;
  while (x < dist && t < 30) { v += 17 * (1 - Math.pow(Math.min(v, 72) / 72, 2.2)) * h; x += v * h; t += h; }
  return t - (x - dist) / Math.max(v, 1);
}

export class Niveaux {
  // h : { world, crash, score, sound, partie, Q, CAP, isTouch }
  constructor(h) {
    Object.assign(this, h);
    const Q = this.Q;
    this.mode = Q.get('mode') === 'carrefour';
    const k = parseInt(Q.get('niveau'), 10);
    this.k = this.mode && k >= 1 && k <= N.length ? k - 1 : -1;
    this.L = this.k >= 0 ? N[this.k] : null;
    this.on = !!this.L;
    this.phase = 'off';
    this.selOuvert = false; this.selI = Math.max(0, this.k);
    this.bilanOuvert = false; this.bI = 0;
    this.bot = Q.get('nbot') || '';
    this.construire();
    if (this.L && this.L.monde !== MONDE.id) { this.aller(this.k); this.on = false; return; }
    if (this.on) this.preparer();
    else if (this.mode && !this.CAP) setTimeout(() => this.ouvrirChoix(), 300);
  }

  // ---------- mise en place ----------
  preparer() {
    const w = this.world, L = this.L, p = w.p;
    document.documentElement.classList.add('niveau');
    // >>> NIVEAUX2 point du niveau : un carrefour (j), ou le milieu d'un bloc (péage, pont) ; ambiance, garées, lignes d'arrêt, décor
    this.J = L.j || 2; this.S = this.J * JCT + (L.mi ? JCT / 2 : 0);
    const S = this.S, ra = mulberry32(5000 + this.k * 131), self = this;
    this.rdvX = { 1: false, '-1': false };
    for (const v of L.v) if (v.quoi === 'rdv' && (v.axe === 'tr+' || v.axe === 'tr-')) this.rdvX[v.axe === 'tr+' ? 1 : -1] = true;
    let trou = [S - 16, S + 16];
    for (const v of L.v) if (v.axe === 'face' && v.quoi === 'rdv' && v.voie > -3.7) trou = [Math.min(trou[0], S - 40), Math.max(trou[1], S + v.at + v.v * 16 + 40)];
    w.scenario = {
      feu: (j) => (L.feux && !L.mi && j === this.J ? L.feux : null),
      pt: S,      // DOUBLER : le point du niveau (pas de changement de file autour)
      // HORS-DÉCOR : jusqu'où la rue transversale est habillée, de part et d'autre du boulevard (m). Côté ville, passé la première rangée
      // d'immeubles, c'est un sol nu ; côté mer, la côte et le néon ont une jetée ; le port, le canyon et le polder n'ont rien.
      decorX: L.monde === 'cote' || L.monde === 'neon' ? [-34, 90] : [-34, 34],
      rng: ra,
      amb: L.amb ? { s0: S + 32, nous: L.amb.nous, face: L.amb.face, trou: [(trou[0] + trou[1]) / 2, (trou[1] - trou[0]) / 2], cross: L.amb.cross,
        // niveau en pleine voie (mi) : le carrefour J est juste derrière la ligne de départ ; personne n'y traverse pendant le compte et l'élan
        // (une voiture d'en face y a percuté une voiture qui traversait, 10 m derrière le joueur à l'arrêt : niveau fini avec zéro point)
        sansX: (j, dir) => j === self.J && (L.mi ? (self.phase === 'compte' || self.phase === 'elan') : (L.te || ((self.phase === 'compte' || self.phase === 'elan') && self.rdvX[dir]))) } : null,
      tirer: (c, r) => {
        if (L.taxis && r() < L.taxis) c.paint = TAXI;
        if (!(r() < (L.engins || 0))) return c;
        const T = c.cross ? TYPES_X : TYPES_T; let t = T[Math.floor(r() * T.length)];
        return c;      // SANS-CAMIONS : la circulation n'a plus que des voitures
        return Object.assign(c, engin(t, c));
      },
      arrets: L.arrets ? L.arrets.map(A => ({ s: S + A.dS, ligne: A.ligne, sens: A.sens })) : null,
      garees: L.gar ? (out) => {
        out.length = 0;
        const gone = this.crash.parkedGone;
        for (let k = Math.floor((p.s - 40) / 6.6); k <= Math.floor((p.s + 1460) / 6.6); k++) {
          const s = k * 6.6 + 3.3;
          if (Math.abs(s - S) < L.gar.hors || hashN2(k * 3.17 + 11 + this.k) > L.gar.dens || gone.has(k) || Math.abs(s - S) > 900) continue;
          out.push({ s, d: -6.40 + (hashN2(k * 1.3) - 0.5) * 0.18, paint: Math.floor(hashN2(k * 7.7) * 8), shape: Math.floor(hashN2(k * 5.1) * 4) });
        }
        return out;
      } : null,
    };
    w.decorNiveau = DECOR[L.forme] ? (W, s0, s1) => { if (S > s0 - 30 && S < s1 + 30) DECOR[L.forme](W, S, L); } : null;
    w.builtS = -1e9;      // le décor du niveau est posé à la prochaine reconstruction
    // <<< NIVEAUX2
    w.cruise = 0;
    p.s = this.S - L.depart; p.d = L.voie; p.v = 0; p.yaw = 0;
    this.rng = mulberry32(1000 + this.k * 77);
    w.traffic.length = 0; w.cross.length = 0;
    const tete = {};          // prochaine place libre de chaque file
    this.laisse = [];
    /* >>> NIVEAUX2 */ this.libres = []; this.tl = 0; /* <<< NIVEAUX2 */
    // >>> PHYSIQUE-EN-LIGNE trois fois moins de gros engins : on en garde un sur trois, les autres deviennent voitures, pick-up ou fourgons
    this._nl = 0;
    { let n = 0; const LEGERS = ['auto', 'pickup', 'auto', 'fourgon'];
      this.Lv = L.v.map((v) => (!v.t || v.t === 'auto' ? v : Object.assign({}, v, { t: 'auto' }))); }      // SANS-CAMIONS : que des voitures détaillées      // SANS-CAMIONS : plus aucun camion ni bus, que des voitures (et quelques pick-up)
    // <<< PHYSIQUE-EN-LIGNE
    for (const v of this.Lv) this.poser(v, tete);
    // ORDRE : les places d'attente hors champ suivent l'ordre de la rame (avant : le numéro du véhicule modulo 8, et le deuxième d'une rame
    // pouvait attendre derrière tous les autres, qu'il traversait ensuite pour reprendre sa place)
    for (const A of this.laisse) {
      let r = 0;
      const pa = A.axe === 'd' ? A.at : A.m;
      for (const B of this.laisse) {
        if (B === A || B.axe !== A.axe || B.dir !== A.dir || (A.axe === 's' && Math.abs(B.c.d - A.c.d) > 2.4)) continue;
        const pb = B.axe === 'd' ? B.at : B.m;
        if ((pb - pa) * A.dir > 0 || (pb === pa && B.k < A.k)) r++;
      }
      A.rang = r;
    }
    /* >>> NIVEAUX2 */ this.poserLibres();
    // élan chargé : des voitures plus lentes dans la file de droite, à doubler ; elles finissent dans la file du carrefour
    if (L.amb && L.amb.elan !== 0) {
      // CIRCULATION (reproches de Lovis : « il n'y a pas d'autres voitures dans la même file que moi », « pas assez de voitures de notre côté ») :
      // l'élan est plus chargé, dans les deux files ; celles de la file du joueur se rabattent quand il arrive (CÉDER dans world.js)
      const sc = w.scenario, pas = (L.amb.elan || 75) * 0.42, r2 = mulberry32(7000 + this.k * 53), file = [], G = [];
      // CÉDER : l'instant (temps du jeu) où le joueur, à fond dès le GO, rattrape une voiture partie de s à l'allure v
      const T0 = (COMPTE - 0.4) * VIT_COMPTE;
      const passe = (s, v) => { let t = T0, x = p.s, u = 0, y = s + v * T0; const h = 1 / 30; while (x < y - 7 && t < 40) { u += 17 * (1 - Math.pow(Math.min(u, 72) / 72, 2.2)) * h; x += u * h; y += v * h; t += h; } return t; };
      // Dans la file du joueur : une voiture à coup sûr, parfois une seconde. Chacune est posée là où le joueur la rattrape en plein élan,
      // avant le carrefour (plus de 125 m) : rattrapée plus tard, elle irait faire la queue au feu dans la voie que le niveau garde libre.
      for (let k = 0; k < 2; k++) {
        if (k === 1 && r2() > 0.4) break;
        let m = null;      // le meilleur de douze tirages : rattrapée vers 170 m après le départ (puis vers 250 m pour la seconde)
        for (let e = 0; e < 12; e++) {
          const s = p.s + 28 + r2() * 150, v = 12 + r2() * 6, tp = passe(s, v), xp = s + v * tp;
          if (xp > this.S - 125 || xp < p.s + 100 || G.some(g => Math.abs(g.tp - tp) < 1.7)) continue;
          const ec = Math.abs(xp - p.s - (k ? 250 : 170));
          if (!m || ec < m.ec) m = { s, v, ec };
        }
        if (!m) continue;
        let c = { s: m.s, d: 1.95, lane: 0, v: m.v, cur: m.v, dir: 1, paint: Math.floor(this.rng() * CAR_PAINTS.length), shape: Math.floor(this.rng() * 4), wheel: 0 };
        if (sc.tirer) c = sc.tirer(c, this.rng);
        c.tp = passe(c.s, c.v); G.push(c); file.push(c);
      }
      for (let s = p.s + 55 + this.rng() * 20; s < this.S - 140; s += pas * (0.75 + this.rng() * 0.6)) {
        const v = /* >>> ROUTES */ 12 + this.rng() * 9 /* <<< ROUTES plus vives, plus dispersées (avant : 11 + 5) */;
        let c = { s, d: 5.45, lane: 1, v, cur: v, dir: 1, paint: Math.floor(this.rng() * CAR_PAINTS.length), shape: Math.floor(this.rng() * 4), wheel: 0 };
        if (sc.tirer) c = sc.tirer(c, this.rng);
        c.tp = passe(c.s, c.v);
        file.push(c);
      }
      // Jamais les deux files bouchées de front : une voiture de droite que le joueur croiserait presque en même temps qu'une voiture de gauche
      // (de 0,7 s avant à 1,0 s après) est avancée jusqu'à sortir de cette fenêtre, ou retirée s'il n'y a pas de place. Celle de gauche a donc
      // toujours un trou à sa hauteur, et s'y rabat quand le joueur arrive (CÉDER dans world.js).
      const gene = (c) => G.some(g => c.tp - g.tp > -0.7 && c.tp - g.tp < 1.0);
      // ni sur un véhicule du niveau déjà posé de notre côté (au niveau 8, une voiture de l'élan posée sur l'un d'eux : accident dès le départ)
      const pris = (c) => w.traffic.some(o => o.dir > 0 && Math.abs(o.d - c.d) < 2.4 && Math.abs(o.s - c.s) < 13);
      const droite = [];
      for (const c of file) {
        if (c.lane === 0) { w.traffic.push(w.vehicle(c)); continue; }
        let n = 0;
        while (n < 24 && (gene(c) || droite.some(o => Math.abs(o.s - c.s) < 11) || pris(c))) { c.s += 5; c.tp = passe(c.s, c.v); n++; }
        if (n >= 24 || c.s > this.S - 140) continue;
        droite.push(c); w.traffic.push(w.vehicle(c));
      }
    } /* <<< NIVEAUX2 */
    this.phase = 'compte'; this.t = 0; this.tPhase = 0;
    this.e0 = { boum: 0, feux: 0 };
    this.autos = new Set();
    this.cdN = -1;
    /* >>> INTERFACE */ this.hudPreparer(); /* <<< INTERFACE */
  }

  // >>> NIVEAUX2 véhicules à trajectoire libre : rond-point (anneau), courants qui tournent depuis une rue (flux), engins posés de travers
  engLibre(t, s, d, yaw, paint) {
    let ty = LIBRE_OK(t) ? t : 'bus'; const shape = Math.floor(this.rng() * 4);
    ty = 'auto';      // SANS-CAMIONS
    const c = engin(ty, { j: this.J, dir: 0, s, d, v: 0, cur: 0, yaw, paint: paint !== undefined ? paint : Math.floor(this.rng() * CAR_PAINTS.length), shape, wheel: 0, cross: 1, niv: 1, _t: 1 });
    c.libre = true; c.velS = 0; c.velD = 0; c.cur = 0;
    this.world.cross.push(this.world.vehicle(c));
    return c;
  }
  poserLibres() {
    const L = this.L, S = this.S;
    if (L.anneau) {
      const A = L.anneau, n = A.n;
      for (let i = 0; i < n; i++) { const th = i / n * 6.2832; this.libres.push({ k: 'anneau', c: this.engLibre(A.types[i % A.types.length], S + A.r * Math.cos(th), A.r * Math.sin(th), 0), r: A.r, w: A.v / A.r, th0: th }); }
    }
    for (const v of (this.Lv || L.v)) if (v.axe === 'pose') this.libres.push({ k: 'pose', c: this.engLibre(v.t, S + v.s, v.d, v.yaw) });
    if (L.flux) for (const F of L.flux) {
      const sg = F.de === 'tr+' ? 1 : -1, sl = S - 1.75 * sg, d0 = sg > 0 ? -95 : 148, d1 = -sg * 9.2;
      const K = chemin([sl, d0], [['l', sl, d1], ['q', sl, -1.95, sl - 8, -1.95], ['l', S - 900, -1.95]]);
      const xJ = Math.abs(d1 - d0) + 8, tArr = COMPTE + L.depart / 40, n = F.types.length;
      for (let i = 0; i < n; i++) {
        const c = this.engLibre(F.types[i], sl, d0, sg * Math.PI / 2, F.taxi && F.types[i] === 'auto' ? TAXI : undefined);
        this.libres.push({ k: 'flux', c, K, v: F.v, x0: xJ - F.v * tArr - i * F.ecart, per: n * F.ecart });
      }
    }
    this.stepLibres(0);
  }
  stepLibres(dt) {
    if (!this.libres || !this.libres.length) return;
    this.tl += dt;
    const S = this.S, o = this._o || (this._o = {});
    // >>> FREINS (retour de Lovis : « au début elles se rentrent dedans, mais après, elles freinent ») : passé les premières secondes de
    // l'accident (crash.calme()), ceux qui suivent une trajectoire imposée (flots du néon, anneau du rond-point) freinent devant une épave
    // ou devant celui qui s'est arrêté, au lieu de rentrer dans le tas jusqu'à la fin. Avant l'accident, rien ne change (F.ret reste nul).
    const cr = this.world.crash, calme = !!(cr && cr.on && cr.calme());
    const B = calme ? cr.bodies : null, pb = calme && cr.playerDyn ? cr.pb : null;
    const pris = (s, d) => { for (const b of B) if (Math.abs(b.s - s) < 2.7 && Math.abs(b.d - d) < 2.7) return true; return pb !== null && Math.abs(pb.s - s) < 2.7 && Math.abs(pb.d - d) < 2.7; };
    const lieu = (F, x) => {
      if (F.k === 'anneau') { const th = F.th0 - x / F.r; o.s = S + F.r * Math.cos(th); o.d = F.r * Math.sin(th); o.ts = Math.sin(th); o.td = -Math.cos(th); }
      else surChemin(F.K, x, o);
      return o;
    };
    // <<< FREINS
    for (const F of this.libres) {
      const c = F.c;
      if (c.body || F.k === 'pose') continue;
      const v0 = F.k === 'anneau' ? F.w * F.r : F.v, tour = F.k === 'anneau' ? 6.2832 * F.r : 0;
      if (F.vc === undefined) { F.vc = v0; F.ret = 0; }
      let x = v0 * this.tl - F.ret + (F.k === 'anneau' ? 0 : F.x0);
      if (F.k !== 'anneau' && x > F.K.L) { F.x0 -= F.per; x -= F.per; }      // au bout du chemin : il repart au fond de la rue, à la suite du courant
      // >>> FREINS
      let lim = v0;
      if (calme) {
        // une épave sur sa trajectoire, jusqu'à sa distance d'arrêt
        for (let a = 6, fin = F.vc * F.vc / 10 + 14; a <= fin; a += 3.5) { lieu(F, x + a); if (pris(o.s, o.d)) { lim = Math.min(lim, Math.sqrt(10 * Math.max(0, a - 7.5))); break; } }
        // celui de devant sur la même trajectoire, s'il a ralenti
        for (const G of this.libres) {
          if (G === F || G.c.body || G.k !== F.k || G.K !== F.K || G.x === undefined) continue;
          let g = G.x - x; if (tour) g = ((g % tour) + tour) % tour;
          if (g > 0.5 && g < 70) lim = Math.min(lim, Math.sqrt(G.vc * G.vc + 10 * Math.max(0, g - 9)));
        }
      }
      const freine = lim < F.vc - 0.01;
      F.vc = freine ? Math.max(lim, F.vc - 7 * dt, 0) : Math.min(lim, F.vc + 2.5 * dt);
      F.ret += (v0 - F.vc) * dt; F.x = x;
      c.frein = (c.frein || 0) + ((freine || (calme && F.vc < 1) ? 1 : 0) - (c.frein || 0)) * (1 - Math.exp(-dt * 9));
      // <<< FREINS
      lieu(F, x);
      c.s = o.s; c.d = F.k === 'anneau' ? o.d : Math.max(-95, o.d);
      const vs = o.ts * F.vc, vd = o.td * F.vc;
      c.velS = vs; c.velD = vd; c.cur = Math.hypot(vs, vd); c.yaw = Math.atan2(vd, vs);
      c.wheel += c.cur / 0.335 * dt;
    }
  }
  // <<< NIVEAUX2

  poser(v, tete) {
    const S = this.S, rng = this.rng, E = ENGINS[v.t] || ENGINS.auto, L = this.L;
    if (v.axe === 'pose') return;      // NIVEAUX2 : posé de travers, voir poserLibres
    const paint = v.paint !== undefined ? v.paint : Math.floor(rng() * CAR_PAINTS.length), shape = Math.floor(rng() * 4);
    const cle = v.axe + (v.voie || '');
    const l0 = L.l0 !== undefined ? L.l0 : 9.5;      // NIVEAUX2 : première place d'une file (péage, bouchon)
    if (v.axe === 'nous' || v.axe === 'face') {
      const dir = v.axe === 'nous' ? 1 : -1, d = v.quoi === 'fixe' ? v.d : v.voie;
      const lane = d > 3.7 ? 1 : d > 0 ? 0 : d > -3.7 ? -1 : -2;
      let s;
      if (v.quoi === 'file') {
        const avant = tete[cle] === undefined ? l0 : tete[cle];
        s = S - dir * (avant + E.L / 2); tete[cle] = avant + E.L + 4 + rng() * 6;      // AERE : avant 2,6 m entre deux voitures
      } else if (v.quoi === 'fixe') s = S + v.s;
      else if (v.quoi === 'lent') s = S - v.at;      // NIVEAUX2 : roule devant nous pendant l'élan
      else s = S + v.at;
      const vit = v.quoi === 'rdv' || v.quoi === 'lent' ? v.v : 0;
      const c = engin(v.t, { s, d, lane, v: vit, cur: vit, dir, paint, shape, wheel: 0, _t: 1 });
      if (v.quoi !== 'lent') c.niv = 1;
      if (v.quoi === 'fixe') c.fixe = true;
      this.world.traffic.push(this.world.vehicle(c));
      if (v.quoi === 'rdv') this.laisse.push({ c, axe: 's', dir, m: S + v.at, v: v.v, dt: v.dt || 0, lache: false, k: this.laisse.length });
    } else {
      const dir = v.axe === 'tr+' ? 1 : -1;
      let d;
      if (v.quoi === 'file') {
        const avant = tete[cle] === undefined ? 9.6 : tete[cle];
        d = -dir * (avant + E.L / 2 - 2.3); tete[cle] = avant + E.L + 4 + rng() * 6;      // AERE
      } else d = v.at;
      const vit = v.quoi === 'rdv' ? v.v : 0;
      const c = engin(v.t, { j: this.J, dir, s: S - 1.75 * dir, d, v: vit, cur: vit, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, paint, shape, wheel: 0, cross: 1, niv: 1, _t: 1 });
      this.world.cross.push(this.world.vehicle(c));
      if (v.quoi === 'rdv') this.laisse.push({ c, axe: 'd', dir, at: v.at, v: v.v, dt: v.dt || 0, lache: false, k: this.laisse.length });
    }
  }

  // temps d'arrivée estimé du joueur à l'abscisse sc (compte à rebours compris)
  eta(sc) {
    const p = this.world.p;
    const reste = this.phase === 'compte' ? Math.max(0, COMPTE - this.t) : 0;
    return reste + etaPlein(sc - p.s, this.phase === 'compte' ? 0 : p.v);
  }

  // ---------- pas de simulation (après world.step, avant crash.step) ----------
  step(dt) {
    /* >>> NIVEAUX2 */ if (this.on) this.stepLibres(dt); /* <<< NIVEAUX2 */
    if (!this.on || !this.laisse.length) return;
    if (this.phase !== 'compte' && this.phase !== 'elan') { for (const L of this.laisse) L.lache = true; return; }
    const cache = new Map();
    for (const L of this.laisse) {
      const c = L.c;
      if (L.lache || c.body) continue;
      const sc = L.axe === 'd' ? this.S : L.m;
      let e = cache.get(sc); if (e === undefined) { e = this.eta(sc); cache.set(sc, e); }
      const T = e + L.dt;
      if (T < LACHE && this.phase === 'elan') { L.lache = true; c.cur = L.v; continue; }
      if (L.axe === 'd') {
        const cible = clamp(L.at - L.dir * L.v * T, -92 - L.rang * 8, 147 + L.rang * 8);      // TRAVERS : en attente hors champ, chacun sa place (avant, tous empilés au même point)
        if (!L.init) { c.d = cible; L.init = true; }
        const av = (cible - c.d) * L.dir, pas = clamp(av, 0, L.v * 2.2 * dt);
        c.d += pas * L.dir; c.cur = pas / Math.max(dt, 1e-4);
      } else {
        const p = this.world.p;
        const cible = clamp(L.m - L.dir * L.v * T, p.s - 120 - L.rang * 9, p.s + 1500 + L.rang * 9);      // TRAVERS : idem
        if (!L.init) {
          c.s = cible; L.init = true;
          // le véhicule tenu en laisse prend sa place : la circulation d'élan qui s'y trouve s'efface (première image du niveau)
          const T = this.world.traffic;
          for (let i = T.length - 1; i >= 0; i--) { const o = T[i]; if (o !== c && o.tp !== undefined && !o.body && Math.abs(o.s - c.s) < 13 && Math.abs(o.d - c.d) < 2.4) T.splice(i, 1); }
        }
        const av = (cible - c.s) * L.dir, pas = clamp(av, 0, L.v * 2.2 * dt);
        c.s += pas * L.dir; c.cur = pas / Math.max(dt, 1e-4);
      }
    }
  }

  // ---------- commandes (après la lecture du clavier, de la manette, du tactile) ----------
  pilote(input) {
    if (!this.on) return;
    if (this.phase === 'compte' || this.phase === 'bilan') { input.gas = 0; input.brake = 1; input.steer = 0; return; }
    if (this.bot && this.phase === 'elan') this.piloteAuto(input);
  }
  // pilotes d'essai (?nbot=) : une voie (nombre), « vise » (le plus gros engin qui traverse, là où il sera), « zigzag »
  piloteAuto(input) {
    const p = this.world.p, b = this.bot;
    let cible = this.L.voie;
    if (/^-?\d/.test(b)) cible = parseFloat(b);
    else if (b === 'vise') {
      const eta = etaPlein(this.S - p.s, p.v);
      let best = null, bp = -1;
      for (const L of this.laisse) {
        const c = L.c; if (c.body) continue;
        const pts = (ENGINS[c.type] || ENGINS.auto).points + 1;
        let d;
        if (L.axe === 'd') d = c.d + c.dir * c.cur * eta;
        else { const dsp = Math.abs(c.s - (p.s + p.v * eta)); if (dsp > 40) continue; d = c.d; }
        if (Math.abs(d) > 7) continue;
        if (pts > bp) { bp = pts; best = d; }
      }
      if (best !== null && eta < 4) cible = clamp(best, -6.2, 6.2);
      else {
        // CIRCULATION : pendant l'élan le pilote d'essai double ce qui roule devant lui, comme un joueur (il y a maintenant du monde dans les deux files)
        const T = this.world.traffic, ttc = (d) => { let m = 9; for (const c of T) { if (c.body || c.dir < 0 || Math.abs(c.d - d) > 2.3) continue; const ds = c.s - p.s; if (ds < -6 || ds > 260) continue; m = Math.min(m, ds < 7 ? 0 : (ds - 7) / Math.max(1, p.v - c.cur)); } return m; };
        if (this.botVoie === undefined) this.botVoie = this.L.voie;
        const ici = ttc(this.botVoie), autre = this.botVoie < 3.7 ? 5.45 : 1.95, la = ttc(autre);
        if (ici < 1.3 && la > ici + 0.4) this.botVoie = autre;      // en dernier recours : ce qui roule devant lui se rabat (CÉDER)
        cible = this.botVoie;
      }
    } else if (b === 'zigzag') cible = Math.sin(this.t * 0.9) * 5;
    input.steer = clamp((cible - p.d) * 0.3 - p.yaw * 3.0, -1, 1);
    input.gas = 1; input.brake = 0;
  }

  // ---------- par image (temps réel dtR, temps du jeu dt) ----------
  frame(dtR, dt) {
    if (!this.on) return;
    /* >>> INTERFACE */ if (this.attenteUI(dtR)) return; /* <<< INTERFACE */
    const c = this.crash, s = this.score, w = this.world, p = w.p;
    this.t += dtR; this.tPhase += dtR;
    if (s.serie) for (const X of s.serie.autos) this.autos.add(X);
    if (this.phase === 'compte') {
      const r = COMPTE - this.t, n = r > 3.4 ? 4 : r > 2.4 ? 3 : r > 1.4 ? 2 : r > 0.4 ? 1 : 0;
      if (n !== this.cdN) { this.cdN = n; this.compteAff(n); }
      if (r <= 0.4) {
        this.phase = 'elan'; this.tPhase = 0; this.t = 0;
        this.e0 = { boum: c.stats.explosions || 0, feux: c.stats.incendies || 0 };
        this.total0 = s.total; w.cruise = 0;
        if (this.sound && this.sound.start) this.sound.start();
        if (this.sound && this.sound.say) this.sound.say('niveau', true);      // VOIX : Murphy lance le niveau
      }
    } else if (this.phase === 'elan') {
      if (this.tPhase > 0.6 && this.cdN === 0) { this.cdN = -1; this.cd.classList.remove('on'); }
      const reste = this.S - p.s;
      this.hud.lastChild.textContent = reste > 0 ? `${Math.round(reste)} m` : '';
      // un accident entre d'autres voitures ne lance le « choc » que près du point du niveau : loin du joueur, il mettait fin au niveau à zéro point
      if (c.playerDyn || (s.serie && reste < 220)) { this.phase = 'choc'; this.tPhase = 0; this.hud.lastChild.textContent = ''; }
      else if (reste < -160 || this.tPhase > 26) this.versBilan();
    } else if (this.phase === 'choc') {
      this.tLibre = c.playerDyn || c.fadePhase ? 0 : (this.tLibre || 0) + dtR;
      if (this.tLibre > 3.0 || this.tPhase > 20) this.versBilan();
    } else if (this.phase === 'bilan') {
      if (c.fadePhase === 1) { c.fadePhase = 0; c.fade = 0; }
      c.coince = 0;
      this.decompte(dtR);
    }
    // Le compteur se met à jour à 30 Hz, la simulation reste à 120 Hz.
    this.uiElapsed = (this.uiElapsed || 0) + dtR;
    if (this.uiElapsed >= 1/30 || this.uiPhase !== this.phase) {
      this.majHud(this.uiElapsed); this.uiElapsed = 0; this.uiPhase = this.phase;
    }
  }

  // appelé à la place de crash.replace() pendant un niveau : le fondu au noir mène au bilan, l'épave reste où elle est
  remise() {
    if (!this.on || this.phase === 'off') return false;
    if (this.phase === 'choc' || this.phase === 'elan') this.versBilan();
    return true;
  }

  versBilan() {
    if (this.phase === 'bilan') return;
    const s = this.score, c = this.crash;
    if (s.serie) { for (const X of s.serie.autos) this.autos.add(X); s.encaisser(); }
    this.phase = 'bilan'; this.tPhase = 0; this.hud.lastChild.textContent = '';
    try { const w = c.world || this.world; c.cam.vueBilan(w ? w.p.s : 0, w ? w.p.d : 0); } catch (e) { /* plan du bilan facultatif */ }
    this.cd.classList.remove('on');
    const pts0 = Math.max(0, Math.round(s.total - (this.total0 || 0)));
    let lourds = 0, bonusL = 0;
    const parType = {};
    for (const X of this.autos) {
      const ty = X.type || (X.ref && X.ref.type) || 'auto', E = ENGINS[ty] || ENGINS.auto;
      const bo = BONUS[ty] || 0; if (bo > 0) { lourds++; bonusL += bo; const nm = E.nom || ty; parType[nm] = (parType[nm] || 0) + 1; this.bonusNom = this.bonusNom || {}; this.bonusNom[nm] = bo; }
    }
    const boum = Math.max(0, (c.stats.explosions || 0) - this.e0.boum), feux = Math.max(0, (c.stats.incendies || 0) - this.e0.feux);
    const P = s.partie;
    const total = pts0 + bonusL + boum * BONUS_BOUM;
    const L = this.L;
    const med = total >= L.obj[2] ? 3 : total >= L.obj[1] ? 2 : total >= L.obj[0] ? 1 : 0;
    const R = this.res = { pts0, lourds, bonusL, boum, feux, total, med, autos: this.autos.size, tours: P.tours, max: P.max, parType };
    // profil : meilleur score et médailles de chaque niveau
    let record = false;
    if (this.partie) {
      const pr = this.partie.p, NV = pr.niveaux || (pr.niveaux = {}), id = L.id, ancien = NV[id];
      if (!ancien || total > ancien.s) { NV[id] = { s: total, m: Math.max(med, ancien ? ancien.m : 0), t: Date.now() }; record = total > 0; }
      else if (med > ancien.m) NV[id].m = med;
      this.partie.sauver();
    }
    R.record = record;
    window.__niveau = R;
    if (this.sound && this.sound.say) this.sound.say(med ? (record ? 'record' : 'medaille') : 'rate', true);      // VOIX : son avis sur le bilan
    this.ouvrirBilan();
  }

  // >>> INTERFACE construire, compteAff, ouvrirBilan, decompte, majBilan, agirBilan, ouvrirChoix, fermerChoix, majChoix, bougerChoix,
  // aller, libre, manette : voir src/niveaux_ui.js (installerUI, plus bas)
  // <<< INTERFACE
}
// >>> INTERFACE
installerUI(Niveaux, { N, BONUS_BOUM, BONUS });
// <<< INTERFACE
// <<< NIVEAUX
