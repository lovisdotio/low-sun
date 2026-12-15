// >>> INTERFACE écrans des carrefours de crash : carte de progression, intro, compte à rebours, compteur de dégâts, bilan, transitions.
// Tout ce qui se voit vit ici ; src/niveaux.js garde le déroulé (phases, véhicules, score) et appelle ces méthodes.
// installerUI(Niveaux, { N, BONUS_BOUM }) ajoute les méthodes d'écran à la classe Niveaux.
// Progression : le 1er carrefour est ouvert, chaque suivant s'ouvre avec au moins le bronze du précédent (profil : partie.p.niveaux).
// ?tout=1 ouvre tout (essais). L'intro du niveau (≈3,4 s, passable) n'est pas jouée avec un pilote d'essai (?nbot=) sauf ?intro=1.

import { ENGINS } from './engins.js';
import { MONDE, MONDES } from './monde.js';
import { dispo } from './ui_libre.js';      // UI-LIBRE liste des images présentes

const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pad2 = (n) => String(n).padStart(2, '0');
const MED = ['bronze', 'silver', 'gold'], MEDC = ['b', 'a', 'o'];
const INTRO = 3.4;            // s d'intro avant le compte à rebours
const AUTO = 7;               // s avant l'enchaînement automatique sur le carrefour suivant
const LOURDS = { pickup: 1, fourgon: 1, bus: 2, semi: 3, remorque: 2, citerne: 3, porte: 3, pompiers: 3, chargeuse: 2, betonniere: 2 };
const CADENAS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

// >>> UI-NB3 images du style « événement télé » (Nano Banana 3, ui/*.webp, fond transparent) : titres, compte à rebours, bilan, médailles.
// img() rend une balise ; si l'image manque, le gestionnaire d'erreur la remplace par le texte (data-alt), dans le même style.
const UI = 'ui/';
const NB3 = ['logo', 'getready', 'compte_3', 'compte_2', 'compte_1', 'compte_go', 'newbest', 'medaille_bronze', 'medaille_argent', 'medaille_or',
  'bilan_carnage', 'bilan_big', 'bilan_wrecked', 'bilan_notenough', 'bilan_missed', 'niveau_1', 'niveau_2', 'niveau_3', 'niveau_4', 'niveau_5', 'niveau_6', 'niveau_7', 'niveau_8'];
const TITRE_NIV = { 'RUSH HOUR': 1, 'GATE QUEUE': 2, 'BRIDGE JAM': 3, 'WORK ZONE': 4, 'DOCKSIDE RING': 5, 'NIGHT LINE': 6, 'SWITCHBACK T': 7, 'NIGHT CONVOY': 8 };
const MEDI = ['medaille_bronze', 'medaille_argent', 'medaille_or'];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const img = (nom, alt, cls = '') => nom ? `<img class="nb3 ${cls}" src="${UI}${nom}.webp" alt="${esc(alt)}" data-alt="${esc(alt)}" draggable="false">` : `<span class="nb3t ${cls}">${esc(alt)}</span>`;
const titreNiv = (L) => { const i = TITRE_NIV[L.nom]; return i && dispo('niveau_' + i) ? 'niveau_' + i : null; };      // UI-LIBRE : sans image, le titre est écrit
const titreBilan = (R) => R.med ? (R.med === 3 ? 'bilan_carnage' : R.med === 2 ? 'bilan_big' : 'bilan_wrecked') : (R.autos ? 'bilan_notenough' : 'bilan_missed');
const texteBilan = (R) => R.med ? (R.med === 3 ? 'TOTAL CARNAGE' : R.med === 2 ? 'BIG WRECK' : 'WRECKED') : (R.autos ? 'NOT ENOUGH' : 'MISSED IT');
// <<< UI-NB3

const CSS = `
:root { --nj: #ffff00; --nb: #c98a4b; --na: #c9ced6; --no: #f2c230; }
html.niveau #score, html.niveau #monde, html.niveau #demo, html.niveau #nivbtn { display: none !important; }
.nivf { font-family: Focal, system-ui, sans-serif; font-variant-numeric: tabular-nums; color: #fff; -webkit-font-smoothing: antialiased; }
.niv-md { display: inline-flex; gap: 5px; vertical-align: middle; }
.niv-md i { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.35); box-sizing: border-box; }
.niv-md i.b { background: var(--nb); border-color: #e7b07a; } .niv-md i.a { background: var(--na); border-color: #eef1f5; } .niv-md i.o { background: var(--no); border-color: #ffe27a; }

/* ----- HUD : étiquette du niveau, distance, compteur de dégâts ----- */
#niv-hud { position: fixed; inset: 0; pointer-events: none; z-index: 6; display: none; text-shadow: 0 1px 12px rgba(0,0,0,.55); }
#niv-hud.on { display: block; }
#niv-hud .tag { position: absolute; top: max(14px, env(safe-area-inset-top)); left: max(16px, env(safe-area-inset-left)); }
#niv-hud .tag b { display: block; font-weight: 700; font-size: 12px; letter-spacing: .32em; }
#niv-hud .tag span { display: block; font-size: 10px; letter-spacing: .2em; opacity: .65; margin-top: 4px; text-transform: uppercase; }
#niv-hud .dist { position: absolute; left: 50%; top: max(18px, env(safe-area-inset-top)); transform: translateX(-50%); width: min(420px, 70vw); text-align: center; transition: opacity .3s; }
#niv-hud .dist i { display: block; font-style: normal; font-weight: 700; font-size: clamp(20px, 3vw, 30px); letter-spacing: .06em; }
#niv-hud .dist i:empty + .bar { opacity: 0; }
#niv-hud .dist .bar { height: 3px; margin-top: 8px; background: rgba(255,255,255,.18); overflow: hidden; }
#niv-hud .dist .bar div { height: 100%; width: 0; background: var(--nj); }
#niv-hud .dist.off { opacity: 0; }
#niv-hud .met { position: absolute; top: max(16px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); text-align: center; opacity: 0; transition: opacity .2s; }
#niv-hud .met.on { opacity: 1; }
#niv-hud.choc .dist, #niv-hud.choc .tag { opacity: 0; transition: opacity .2s; }
#niv-hud .met .k { font-size: 10px; letter-spacing: .4em; opacity: .7; }
#niv-hud .met .v { font-weight: 800; font-size: clamp(38px, 7.2vw, 92px); line-height: .95; color: var(--nj); letter-spacing: -.01em; margin-top: 2px; display: inline-block; }
#niv-hud .met .v.cl { animation: nivcl .28s cubic-bezier(.2,1.6,.4,1); }
@keyframes nivcl { 0% { transform: scale(1.16) translateY(-2px); } 35% { transform: scale(.97) translateX(2px); } 70% { transform: translateX(-1px); } 100% { transform: none; } }
#niv-hud .met .x { display: inline-block; vertical-align: top; margin: clamp(4px, 1vw, 12px) 0 0 10px; font-weight: 800; font-size: clamp(18px, 3vw, 34px); color: #000; background: var(--nj); padding: 2px 8px 1px; border-radius: 3px; }
#niv-hud .met .x:empty { display: none; }
#niv-hud .met .x.pl { animation: nivpl .45s ease-out; }
@keyframes nivpl { 0% { transform: scale(1.6); } 100% { transform: none; } }
#niv-hud .met .s { font-size: 11px; letter-spacing: .2em; text-transform: uppercase; opacity: .8; margin-top: 6px; }
#niv-hud .pile { position: absolute; right: max(16px, env(safe-area-inset-right)); top: 34%; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
#niv-hud .pile div { font-weight: 700; font-size: clamp(12px, 1.5vw, 16px); letter-spacing: .18em; text-transform: uppercase; padding: 5px 10px 4px; background: rgba(0,0,0,.55); border-right: 3px solid var(--nj);
  animation: nivpi .32s cubic-bezier(.2,1.3,.4,1) both; }
#niv-hud .pile div em { font-style: normal; color: var(--nj); margin-left: 8px; }
#niv-hud .pile div.out { animation: nivpo .5s ease-in forwards; }
@keyframes nivpi { from { transform: translateX(60px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes nivpo { to { transform: translateX(30px); opacity: 0; } }

/* ----- intro du niveau et compte à rebours ----- */
#niv-cd { position: fixed; inset: 0; pointer-events: none; z-index: 7; display: none; }
#niv-cd.on { display: block; }
#niv-cd .lb { position: absolute; left: 0; right: 0; height: 13vh; background: #000; transition: transform .5s cubic-bezier(.7,0,.2,1); }
#niv-cd .lb.h { top: 0; transform: translateY(-100%); } #niv-cd .lb.b { bottom: 0; transform: translateY(100%); }
#niv-cd.intro .lb { transform: none; }
#niv-cd .ca { position: absolute; left: max(6vw, 20px); bottom: calc(13vh + 4vh); right: 6vw; display: flex; align-items: flex-end; justify-content: space-between; gap: 4vw; opacity: 0; transition: opacity .25s; text-shadow: 0 2px 30px rgba(0,0,0,.6); }
#niv-cd.intro .ca { opacity: 1; }
#niv-cd .ca .g { min-width: 0; }
#niv-cd .ca .t { display: inline-block; font-weight: 700; font-size: 11px; letter-spacing: .36em; color: #000; background: var(--nj); padding: 4px 8px 3px; text-shadow: none; }
#niv-cd .ca .t span { opacity: .6; margin-left: 10px; }
#niv-cd .ca .n { font-weight: 800; font-size: clamp(44px, 10.5vw, 150px); line-height: .9; letter-spacing: -.02em; margin: 14px 0 10px; clip-path: inset(0 100% 0 0); }
#niv-cd.intro .ca .n { animation: nivwp .55s .12s cubic-bezier(.6,0,.2,1) forwards; }
@keyframes nivwp { to { clip-path: inset(0 0 0 0); } }
#niv-cd .ca .s { font-size: clamp(12px, 1.4vw, 16px); letter-spacing: .16em; text-transform: uppercase; opacity: .85; }
#niv-cd .ca .o { display: flex; gap: clamp(10px, 2.4vw, 34px); margin-top: 20px; }
#niv-cd .ca .o div { font-size: 10px; letter-spacing: .26em; text-transform: uppercase; opacity: 0; animation: nivup .35s ease-out forwards; }
#niv-cd .ca .o div:nth-child(2) { animation-delay: .1s; } #niv-cd .ca .o div:nth-child(3) { animation-delay: .2s; }
#niv-cd .ca .o div i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 7px; vertical-align: -1px; }
#niv-cd .ca .o div b { display: block; font-weight: 700; font-size: clamp(16px, 2vw, 24px); letter-spacing: .02em; margin-top: 4px; }
@keyframes nivup { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }
#niv-cd .ca svg { flex: none; width: clamp(110px, 17vw, 230px); height: auto; opacity: 0; animation: nivup .4s .3s ease-out forwards; }
#niv-cd .sk { position: absolute; right: max(18px, 3vw); top: calc(13vh + 14px); font-size: 10px; letter-spacing: .24em; text-transform: uppercase; opacity: 0; transition: opacity .3s; }
#niv-cd.intro .sk { opacity: .55; }
#niv-cd .c { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: clamp(120px, 30vw, 360px); line-height: 1; color: #fff; text-shadow: 0 4px 60px rgba(0,0,0,.5); }
#niv-cd .c span { display: block; animation: nivcd .9s cubic-bezier(.15,1.2,.3,1) forwards; }
#niv-cd .c span.go { color: var(--nj); animation: nivgo .8s cubic-bezier(.15,1.2,.3,1) forwards; }
@keyframes nivcd { 0% { transform: scale(2.2); opacity: 0; } 18% { transform: scale(1); opacity: 1; } 75% { transform: scale(.94); opacity: 1; } 100% { transform: scale(.88); opacity: 0; } }
@keyframes nivgo { 0% { transform: scale(2.6); opacity: 0; } 20% { transform: scale(1); opacity: 1; } 70% { opacity: 1; } 100% { transform: scale(1.3); opacity: 0; } }
#niv-cd .c .rd { font-size: clamp(14px, 1.8vw, 20px); letter-spacing: .5em; font-weight: 700; animation: nivup .3s ease-out both; }

/* ----- bilan ----- */
#niv-bilan { position: fixed; inset: 0; display: none; z-index: 21; box-sizing: border-box; pointer-events: auto;
  background: linear-gradient(90deg, rgba(0,0,0,.82) 0%, rgba(0,0,0,.55) 38%, rgba(0,0,0,0) 70%); }
#niv-bilan.on { display: block; }
#niv-bilan .pan { position: absolute; left: max(5vw, 18px); top: 46%; transform: translateY(-50%); width: min(470px, 90vw); }
#niv-bilan .h { font-weight: 700; font-size: 11px; letter-spacing: .34em; }
#niv-bilan .h span { color: #000; background: var(--nj); padding: 4px 8px 3px; margin-right: 10px; }
#niv-bilan .h i { font-style: normal; opacity: .75; }
#niv-bilan .tt { font-weight: 800; font-size: clamp(28px, 4.4vw, 54px); letter-spacing: -.01em; line-height: 1; margin: 14px 0 18px; animation: nivsl .4s cubic-bezier(.2,1,.3,1) both; }
#niv-bilan .l div { display: flex; justify-content: space-between; align-items: baseline; gap: 24px; font-size: 14px; padding: 7px 0; border-bottom: 1px solid rgba(255,255,255,.12); opacity: 0; }
#niv-bilan .l div.on { animation: nivsl .32s cubic-bezier(.2,1,.3,1) forwards; }
@keyframes nivsl { from { transform: translateX(-28px); opacity: 0; } to { transform: none; opacity: 1; } }
#niv-bilan .l span { opacity: .78; letter-spacing: .04em; } #niv-bilan .l b { font-weight: 700; font-size: 16px; } #niv-bilan .l em { font-style: normal; opacity: .55; margin-left: 8px; }
#niv-bilan .tot { display: flex; align-items: flex-end; justify-content: space-between; margin-top: 16px; gap: 16px; }
#niv-bilan .tot .k { font-size: 10px; letter-spacing: .4em; opacity: .7; padding-bottom: 10px; }
#niv-bilan .s { font-weight: 800; font-size: clamp(40px, 6.2vw, 80px); line-height: .9; color: var(--nj); letter-spacing: -.02em; }
#niv-bilan .s.cl { animation: nivcl .3s cubic-bezier(.2,1.6,.4,1); }
#niv-bilan .m { display: flex; gap: 14px; margin: 18px 0 6px; height: 46px; }
#niv-bilan .m div { width: 46px; height: 46px; border-radius: 50%; border: 2px dashed rgba(255,255,255,.22); box-sizing: border-box; position: relative; }
#niv-bilan .m div::after { content: ''; position: absolute; inset: -2px; border-radius: 50%; opacity: 0; transform: translateY(-60px) scale(1.3); }
#niv-bilan .m div.b::after { background: radial-gradient(circle at 35% 30%, #f3c79c, var(--nb) 60%, #8d5a2c); }
#niv-bilan .m div.a::after { background: radial-gradient(circle at 35% 30%, #fff, var(--na) 60%, #8a909a); }
#niv-bilan .m div.o::after { background: radial-gradient(circle at 35% 30%, #fff3b8, var(--no) 60%, #a8781a); }
#niv-bilan .m div.on::after { animation: nivdr .55s cubic-bezier(.3,1.7,.5,1) forwards; }
@keyframes nivdr { 0% { opacity: 0; transform: translateY(-60px) scale(1.3); } 60% { opacity: 1; } 100% { opacity: 1; transform: none; } }
#niv-bilan .w { min-height: 1.3em; font-size: 12px; letter-spacing: .2em; text-transform: uppercase; opacity: .85; margin: 6px 0 2px; }
#niv-bilan .w b { color: #000; background: var(--nj); padding: 3px 7px 2px; margin-right: 8px; font-weight: 800; animation: nivbl 1s steps(2) 3; }
@keyframes nivbl { 50% { opacity: .2; } }
#niv-bilan .u { min-height: 1.2em; font-size: 11px; letter-spacing: .22em; text-transform: uppercase; color: var(--nj); margin-bottom: 4px; }
#niv-bilan .bt { display: flex; gap: 8px; margin-top: 16px; opacity: 0; transition: opacity .3s; }
#niv-bilan .bt.on { opacity: 1; }
#niv-bilan .ky { margin-top: 10px; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; opacity: .42; }
.nivb { position: relative; overflow: hidden; flex: 1; padding: 13px 10px 12px; border: 1px solid rgba(255,255,255,.25); background: rgba(0,0,0,.35); color: #fff; cursor: pointer; border-radius: 3px;
  font: 700 12px/1 Focal, system-ui, sans-serif; letter-spacing: .22em; text-transform: uppercase; outline: none; -webkit-tap-highlight-color: transparent; transition: background .12s, color .12s, border-color .12s; }
.nivb.pri { flex: 1.5; }
.nivb.sel { border-color: var(--nj); }
.nivb.pri.sel, .nivb.sel.pri { background: var(--nj); color: #000; }
.nivb .auto { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: #000; opacity: .45; }
.nivb[hidden] { display: none; }
@media (max-aspect-ratio: 4/3) {
  #niv-bilan { background: linear-gradient(0deg, rgba(0,0,0,.88) 0%, rgba(0,0,0,.6) 55%, rgba(0,0,0,.1) 100%); }
  #niv-bilan .pan { top: auto; bottom: max(18px, env(safe-area-inset-bottom)); transform: none; left: 18px; right: 18px; width: auto; }
  #niv-cd .ca { flex-direction: column; align-items: flex-start; bottom: calc(13vh + 3vh); }
  #niv-cd .ca svg { width: 120px; position: absolute; right: 0; top: -150px; }
  #niv-hud .pile { top: auto; bottom: 22%; }
  #niv-hud .met { top: calc(max(16px, env(safe-area-inset-top)) + 46px); }
  #niv-bilan .m { gap: 8px; height: 34px; } #niv-bilan .m div { width: 34px; height: 34px; }
  #niv-bilan .s { font-size: clamp(36px, 11vw, 60px); }
}

/* ----- carte de progression ----- */
#niv-sel { position: fixed; inset: 0; display: none; z-index: 23; box-sizing: border-box; padding: max(22px, env(safe-area-inset-top)) max(4vw, 18px) max(18px, env(safe-area-inset-bottom));
  background: radial-gradient(ellipse at 50% 120%, rgba(30,30,10,.75), rgba(4,4,6,.96) 60%); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); flex-direction: column; overflow: hidden auto; overscroll-behavior: contain; touch-action: pan-y; }
#niv-sel.on { display: flex; animation: nivfd .3s ease-out; }
@keyframes nivfd { from { opacity: 0; } to { opacity: 1; } }
#niv-sel .tete { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; }
#niv-sel .tete .a { font-size: 10px; letter-spacing: .42em; opacity: .55; }
#niv-sel .tete h2 { margin: 6px 0 0; font-weight: 800; font-size: clamp(28px, 4.6vw, 64px); line-height: .9; letter-spacing: -.02em; }
#niv-sel .tete h2 em { font-style: normal; color: var(--nj); }
#niv-sel .tot { text-align: right; }
#niv-sel .tot b { display: block; font-weight: 800; font-size: clamp(22px, 3vw, 38px); }
#niv-sel .tot span { font-size: 10px; letter-spacing: .3em; opacity: .6; }
#niv-sel .tot .niv-md i { width: 12px; height: 12px; }
#niv-sel .frise { position: relative; flex: 1 0 auto; display: flex; align-items: center; margin: 2vh 0; }
#niv-sel .rail { position: absolute; left: 0; right: 0; top: 50%; height: 2px; background: rgba(255,255,255,.12); }
#niv-sel .rail div { height: 100%; background: var(--nj); width: 0; transition: width .6s cubic-bezier(.6,0,.2,1); }
#niv-sel .cartes { position: relative; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: clamp(6px, 1vw, 14px); width: 100%; }
#niv-sel .carte { position: relative; aspect-ratio: 3 / 4.4; border-radius: 4px; overflow: hidden; cursor: pointer; background: #111; outline: 2px solid transparent; outline-offset: 3px;
  transition: transform .2s cubic-bezier(.2,1,.3,1), outline-color .15s, filter .2s; animation: nivup .4s ease-out both; }
#niv-sel .carte img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform: scale(1.25); filter: saturate(.95) brightness(.85); }
#niv-sel .carte::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent 35%, rgba(0,0,0,.88)); }
#niv-sel .carte .nb { position: absolute; left: 9px; bottom: 26px; z-index: 1; font-weight: 800; font-size: clamp(22px, 3vw, 44px); line-height: 1; letter-spacing: -.02em; }
#niv-sel .carte .md { position: absolute; left: 10px; bottom: 10px; z-index: 1; }
#niv-sel .carte .lk { position: absolute; inset: 0; z-index: 2; display: none; align-items: center; justify-content: center; color: rgba(255,255,255,.7); }
#niv-sel .carte.ferme img { filter: grayscale(1) brightness(.35); }
#niv-sel .carte.ferme .lk { display: flex; }
#niv-sel .carte.ferme .md { opacity: .3; }
#niv-sel .carte.sel { outline-color: var(--nj); transform: translateY(-8px) scale(1.05); z-index: 3; }
#niv-sel .carte.non { animation: nivno .35s; }
@keyframes nivno { 25% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-3px); } }
#niv-sel .det { display: grid; grid-template-columns: 1fr auto; gap: 18px 30px; align-items: end; min-height: 120px; }
#niv-sel .det .t { font-weight: 700; font-size: 11px; letter-spacing: .34em; opacity: .7; }
#niv-sel .det .t b { color: var(--nj); opacity: 1; }
#niv-sel .det .n { font-weight: 800; font-size: clamp(26px, 3.6vw, 50px); line-height: .95; margin: 6px 0; letter-spacing: -.01em; }
#niv-sel .det .s { font-size: 12px; letter-spacing: .14em; text-transform: uppercase; opacity: .75; }
#niv-sel .det .o { margin-top: 10px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; opacity: .85; }
#niv-sel .det .o i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin: 0 6px 0 14px; vertical-align: 0; }
#niv-sel .det .o i:first-child { margin-left: 0; }
#niv-sel .det .ac { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
#niv-sel .det .ac .nivb { min-width: 220px; flex: none; }
#niv-sel .det .ac .f { display: flex; gap: 8px; }
#niv-sel .det .ac .f .nivb { min-width: 0; padding: 10px 14px; font-size: 10px; }
#niv-sel .det .ac p { margin: 0; font-size: 10px; letter-spacing: .16em; opacity: .45; text-transform: uppercase; }
#niv-sel .det .bq { font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--nj); margin-top: 10px; min-height: 1.2em; }
@media (max-aspect-ratio: 4/3) {
  #niv-sel .cartes { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  #niv-sel .rail { display: none; }
  #niv-sel .carte { aspect-ratio: 3 / 3.6; }
  #niv-sel .det { grid-template-columns: 1fr; }
  #niv-sel .det .ac { align-items: stretch; }
  #niv-sel .det .ac .nivb { min-width: 0; }
}
#nivbtn { position: fixed; top: max(10px, env(safe-area-inset-top)); right: calc(max(12px, env(safe-area-inset-right)) + 144px); height: 38px; padding: 0 14px; border-radius: 19px;
  border: 0; background: rgba(0,0,0,.32); color: #fff; font: 700 11px/38px Focal, system-ui, sans-serif; letter-spacing: .2em; cursor: pointer; opacity: .85; z-index: 5; }
html.framed #nivbtn { top: calc(max(10px, env(safe-area-inset-top)) + 70px); }

/* ----- transitions ----- */
#niv-wipe { position: fixed; inset: 0; z-index: 40; pointer-events: none; display: none; }
#niv-wipe.on { display: block; }
#niv-wipe div { position: absolute; inset: 0; background: #050506; transform: translateX(101%); }
#niv-wipe div::before { content: ''; position: absolute; left: -14px; top: 0; bottom: 0; width: 14px; background: var(--nj); }
#niv-wipe.in div { animation: nivwi .38s cubic-bezier(.7,0,.25,1) forwards; }
#niv-wipe.out div { transform: none; animation: nivwo .5s .05s cubic-bezier(.7,0,.25,1) forwards; }
@keyframes nivwi { from { transform: translateX(101%); } to { transform: translateX(0); } }
@keyframes nivwo { from { transform: translateX(0); } to { transform: translateX(-101%); } }
#niv-wipe.out div::before { left: auto; right: -14px; }

/* >>> UI-NB3 langage « événement télé » : bandeaux jaunes inclinés, noir, italique gras, filets argent ; les titres sont des images */
:root { --nk: #0a0a0b; --nf: rgba(255,255,255,.55); }
img.nb3 { display: block; max-width: 100%; height: auto; user-select: none; -webkit-user-drag: none; filter: drop-shadow(0 6px 18px rgba(0,0,0,.45)); }
.nb3t { display: inline-block; font-weight: 900; font-style: italic; text-transform: uppercase; color: #000; background: var(--nj); padding: .06em .28em .02em;
  clip-path: polygon(.35em 0, 100% 0, calc(100% - .35em) 100%, 0 100%); line-height: 1; letter-spacing: -.01em; }
.nivslab { display: inline-block; color: #000; background: var(--nj); font-weight: 800; font-style: italic; text-transform: uppercase; letter-spacing: .18em;
  padding: 4px 12px 3px; clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%); text-shadow: none; }
@keyframes nb3in { 0% { transform: translateX(-70px) skewX(-18deg) scale(1.08); opacity: 0; } 55% { transform: translateX(8px) skewX(4deg) scale(1.01); opacity: 1; }
  78% { transform: translateX(-3px) skewX(-1deg); } 100% { transform: none; opacity: 1; } }
@keyframes nb3slam { 0% { transform: scale(2.1) rotate(-4deg); opacity: 0; } 22% { transform: scale(.94) rotate(1deg); opacity: 1; } 34% { transform: scale(1.03); }
  46% { transform: none; } 80% { transform: none; opacity: 1; } 100% { transform: scale(.9) translateY(-8px); opacity: 0; } }
@keyframes nb3go { 0% { transform: scale(2.6) rotate(-6deg); opacity: 0; } 18% { transform: scale(.92) rotate(1.5deg); opacity: 1; } 30% { transform: scale(1.05); } 42% { transform: none; }
  75% { transform: none; opacity: 1; } 100% { transform: scale(1.35); opacity: 0; } }
@keyframes nb3shake { 0%,100% { transform: none; } 15% { transform: translate(-9px, 5px); } 30% { transform: translate(8px, -6px); } 45% { transform: translate(-6px, -3px); }
  60% { transform: translate(5px, 4px); } 75% { transform: translate(-2px, 2px); } }
@keyframes nb3drop { 0% { transform: translateY(-140px) rotate(-25deg) scale(1.3); opacity: 0; } 45% { transform: translateY(0) rotate(6deg) scale(1); opacity: 1; }
  62% { transform: translateY(-16px) rotate(-3deg); } 78% { transform: translateY(0) rotate(1deg); } 90% { transform: translateY(-4px); } 100% { transform: none; opacity: 1; } }
@keyframes nb3pulse { 0%,100% { transform: skewX(-12deg) scale(1); } 50% { transform: skewX(-12deg) scale(1.12); } }



/* HUD */
#niv-hud .tag b { font-style: italic; } #niv-hud .tag b::before { content: ''; display: inline-block; width: 18px; height: 10px; margin-right: 10px; background: var(--nj); transform: skewX(-20deg); vertical-align: 0; }
#niv-hud .dist i { font-style: italic; font-weight: 900; }
#niv-hud .dist .bar { height: 5px; transform: skewX(-20deg); background: rgba(0,0,0,.45); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); }
#niv-hud .met .k { display: inline-block; color: var(--nj); background: rgba(0,0,0,.72); font-weight: 800; font-style: italic; padding: 3px 10px 2px; opacity: 1; clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%); }
#niv-hud .met .v { font-weight: 900; font-style: italic; -webkit-text-stroke: 2px #000; paint-order: stroke fill; text-shadow: 0 5px 0 rgba(0,0,0,.55), 0 10px 30px rgba(0,0,0,.5); }
#niv-hud .met .x { border-radius: 0; font-style: italic; font-weight: 900; padding: 3px 12px 2px; transform: skewX(-12deg); box-shadow: 4px 4px 0 #000; }
#niv-hud .met .x.pl { animation: nb3pulse .45s ease-out; }
#niv-hud .met .s { font-style: italic; font-weight: 700; }
#niv-hud .pile div { background: var(--nj); color: #000; border: 0; font-style: italic; font-weight: 900; text-shadow: none; clip-path: polygon(9px 0, 100% 0, calc(100% - 9px) 100%, 0 100%); padding: 6px 16px 5px; }
#niv-hud .pile div em { color: var(--nj); background: #000; padding: 2px 7px 1px; margin-left: 10px; font-style: italic; }

/* intro et compte à rebours */
#niv-cd .lb { background: linear-gradient(180deg, #000, #0b0b0c); }
#niv-cd .lb.h::after, #niv-cd .lb.b::after { content: ''; position: absolute; left: 0; right: 0; height: 2px; background: linear-gradient(90deg, var(--nj) 0 22%, rgba(255,255,255,.35) 22% 100%); }
#niv-cd .lb.h::after { bottom: 0; } #niv-cd .lb.b::after { top: 0; }
#niv-cd .ca .t { font-style: italic; font-weight: 800; clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%); padding: 5px 14px 4px; }
#niv-cd .ca .n { clip-path: none; margin: 12px 0 8px; width: min(64vw, 900px); }
#niv-cd .ca .n img.nb3 { width: 100%; opacity: 0; }
#niv-cd.intro .ca .n { animation: none; }
#niv-cd.intro .ca .n img.nb3, #niv-cd.intro .ca .n .nb3t { animation: nb3in .6s .1s cubic-bezier(.2,1,.3,1) forwards; }
#niv-cd .ca .n .nb3t { font-size: clamp(40px, 9vw, 130px); opacity: 0; }
#niv-cd .ca .s { font-style: italic; font-weight: 700; }
#niv-cd .ca .o div { font-style: italic; font-weight: 700; display: flex; align-items: center; gap: 8px; }
#niv-cd .ca .o div img { width: clamp(26px, 3vw, 40px); height: auto; filter: drop-shadow(0 3px 6px rgba(0,0,0,.5)); }
#niv-cd .ca .o div b { margin: 0; font-weight: 900; }
#niv-cd .ca .o div span { display: block; font-size: 9px; letter-spacing: .3em; opacity: .75; }
#niv-cd .c { font-size: initial; }
#niv-cd .c .nb3 { width: clamp(150px, 26vw, 360px); animation: nb3slam .9s cubic-bezier(.15,1.2,.3,1) forwards; }
#niv-cd .c .nb3.go { width: clamp(280px, 48vw, 680px); animation: nb3go .8s cubic-bezier(.15,1.2,.3,1) forwards; }
#niv-cd .c .nb3.rd { width: clamp(260px, 42vw, 620px); animation: nb3in .45s cubic-bezier(.2,1,.3,1) both; }
#niv-cd .c .nb3t { font-size: clamp(90px, 22vw, 300px); animation: nb3slam .9s forwards; }
#niv-cd.secoue { animation: nb3shake .42s linear; }

/* bilan */
#niv-bilan { background: linear-gradient(90deg, rgba(0,0,0,.86) 0%, rgba(0,0,0,.6) 40%, rgba(0,0,0,0) 72%); }
#niv-bilan .h span { font-style: italic; font-weight: 800; clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%); padding: 5px 14px 4px; }
#niv-bilan .h i { font-style: italic; font-weight: 700; letter-spacing: .3em; }
#niv-bilan .tt { margin: 12px 0 16px; width: min(400px, 82vw); animation: nb3in .55s cubic-bezier(.2,1,.3,1) both; }
#niv-bilan .tt img.nb3 { width: 100%; }
#niv-bilan .tt .nb3t { font-size: clamp(30px, 4.6vw, 56px); }
#niv-bilan .l div { border-bottom: 1px solid rgba(255,255,255,.14); position: relative; }
#niv-bilan .l div::before { content: ''; position: absolute; left: -14px; top: 50%; width: 6px; height: 12px; margin-top: -6px; background: var(--nj); transform: skewX(-20deg); opacity: .9; }
#niv-bilan .l span { font-style: italic; font-weight: 600; text-transform: uppercase; letter-spacing: .12em; font-size: 12px; }
#niv-bilan .l b { font-style: italic; font-weight: 900; font-size: 18px; }
#niv-bilan .tot .k { font-style: italic; font-weight: 800; }
#niv-bilan .s { font-weight: 900; font-style: italic; -webkit-text-stroke: 2px #000; paint-order: stroke fill; text-shadow: 0 5px 0 rgba(0,0,0,.6); }
#niv-bilan .m { gap: 10px; height: 64px; margin: 14px 0 6px; }
#niv-bilan .m div { width: 64px; height: 64px; border: 2px dashed rgba(255,255,255,.22); border-radius: 50%; }
#niv-bilan .m div::after { display: none; }
#niv-bilan .m div img { position: absolute; inset: -6px; width: calc(100% + 12px); height: calc(100% + 12px); object-fit: contain; opacity: 0; }
#niv-bilan .m div.on { border-color: transparent; }
#niv-bilan .m div.on img { animation: nb3drop .75s cubic-bezier(.3,1.2,.5,1) forwards; }
#niv-bilan .w { font-style: italic; font-weight: 800; display: flex; align-items: center; gap: 12px; }
#niv-bilan .w img.nb3 { width: 116px; animation: nb3in .5s cubic-bezier(.2,1,.3,1) both, nivbl 1s 3 steps(2) .6s; }
#niv-bilan .u { font-style: italic; font-weight: 800; }
#niv-bilan .bt { gap: 12px; padding-left: 6px; }

/* carte de progression */
#niv-sel { background: radial-gradient(ellipse at 50% 120%, rgba(60,60,0,.55), rgba(4,4,6,.96) 60%),
  repeating-linear-gradient(-60deg, rgba(255,255,0,.025) 0 2px, transparent 2px 22px); }
#niv-sel .tete .logo { width: clamp(240px, 34vw, 520px); animation: nb3in .6s cubic-bezier(.2,1,.3,1) both; }
#niv-sel .tot b { font-style: italic; font-weight: 900; }
#niv-sel .tot span { font-style: italic; font-weight: 700; }
#niv-sel .rail { height: 4px; background: rgba(255,255,255,.1); transform: skewX(-30deg); }
#niv-sel .carte { border-radius: 0; outline: none; transform: skewX(-6deg); box-shadow: 0 0 0 1px rgba(255,255,255,.18); clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px)); }
#niv-sel .carte img { transform: skewX(6deg) scale(1.3); }
#niv-sel .carte .nb { left: 8px; bottom: 28px; color: #000; background: var(--nj); font-style: italic; font-weight: 900; padding: 2px 9px 0; clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%); font-size: clamp(18px, 2.4vw, 34px); }
#niv-sel .carte .lk { color: var(--nj); }
#niv-sel .carte .lk svg { background: #000; padding: 8px; box-shadow: 0 0 0 1.5px var(--nj); }
#niv-sel .carte.ferme .nb { background: rgba(255,255,255,.25); color: #000; }
#niv-sel .carte.sel { transform: skewX(-6deg) translateY(-10px) scale(1.06); box-shadow: 0 0 0 3px var(--nj), 8px 10px 0 rgba(0,0,0,.6); }
#niv-sel .det .t { font-style: italic; font-weight: 800; }
#niv-sel .det .n { margin: 10px 0 8px; width: min(560px, 60vw); min-height: 1em; }
#niv-sel .det .n img.nb3 { width: 100%; animation: nb3in .45s cubic-bezier(.2,1,.3,1) both; }
#niv-sel .det .n .nb3t { font-size: clamp(26px, 3.6vw, 50px); }
#niv-sel .det .s, #niv-sel .det .o, #niv-sel .det .bq { font-style: italic; font-weight: 700; }
#niv-sel .det .o { display: flex; align-items: center; gap: 6px; }
#niv-sel .det .o img { width: 22px; height: auto; margin-left: 10px; } #niv-sel .det .o img:first-child { margin-left: 0; }
#niv-sel .det .ac .nivb { min-width: 240px; }
#niv-sel .det .ac p { font-style: italic; }
@media (max-aspect-ratio: 4/3) {
  #niv-sel .tete .logo { width: min(62vw, 300px); }
  #niv-sel .det .n { width: 88vw; }
  #niv-cd .ca .n { width: 86vw; }
  #niv-bilan .tt { width: min(300px, 74vw); }
  #niv-bilan .m { height: 46px; } #niv-bilan .m div { width: 46px; height: 46px; }
  .nivb { padding: 14px 10px 13px; font-size: 12px; letter-spacing: .14em; }
}
@media (max-aspect-ratio: 4/3) {
  #niv-cd .ca .o { flex-wrap: wrap; gap: 8px 16px; }
  #niv-cd .ca .o div span { display: none; }
  #niv-cd .ca .o div img { width: 24px; }
}
@media (max-height: 820px) and (min-aspect-ratio: 4/3) {
  #niv-bilan .pan { top: 50%; }
  #niv-bilan .tt { width: min(290px, 60vw); margin: 8px 0 8px; }
  #niv-bilan .l div { padding: 4px 0; }
  #niv-bilan .tot { margin-top: 8px; }
  #niv-bilan .s { font-size: clamp(36px, 5vw, 64px); }
  #niv-bilan .m { height: 48px; margin: 8px 0 4px; } #niv-bilan .m div { width: 48px; height: 48px; }
  #niv-bilan .w img.nb3 { width: 92px; }
  #niv-bilan .bt { margin-top: 10px; }
  #niv-sel .det { margin-top: 8px; }
  #niv-sel .det .n { width: min(440px, 46vw); margin: 4px 0 4px; }
}
/* The scene stays readable when the score reaches seven digits. */
#niv-hud .met { width: max-content; max-width: 94vw; white-space: nowrap; font-variant-numeric: tabular-nums; }
#niv-hud .met .v { font-size: clamp(33px, min(5.4vw, 8.2vh), 76px); }
#niv-hud .met .x { margin-left: .61em; margin-top: .22em; font-size: clamp(15px,min(2.7vw,4vh),31px); }
#niv-hud .met .k { text-transform: uppercase; letter-spacing: .22em; padding-inline: 13px; }
#niv-hud .met .s, #niv-hud .tag, #niv-hud .dist { text-shadow: 0 1px 4px #000,0 1px 14px #000; }
#niv-hud .dist .bar div { width: 100%; transform-origin: left; }
#niv-hud .met .ladder { display:flex; width: min(210px,42vw); margin:6px auto 0; height: 4px; gap:4px; transform: skewX(-16deg); }
#niv-hud .ladder i { flex: 1; background:rgba(10,10,11,.65); box-shadow:0 1px 1px #1118; }
#niv-hud .ladder i::after { content:''; display:block; height:100%; background:var(--nj); transform:scaleX(var(--fill,0)); transform-origin: left; }
#niv-hud .ladder i.done::after { background:#fff; }
#niv-hud .ladder i:last-child.done::after { background:var(--nj); }
#niv-hud .met .s { margin-top: 5px; }
#niv-bilan .w { flex-wrap:wrap; row-gap:3px; }
#niv-bilan .u, #niv-sel .det .bq { line-height:1.35; letter-spacing:.1em; }
#niv-bilan .u { margin-top:5px; }
#niv-bilan .bt .auto { width: 100%; transform:scaleX(0); transform-origin:left; }
#niv-sel .det .o img { opacity: .57; }
#niv-sel .det .o img.earned { opacity:1; }
#niv-sel .carte { animation-fill-mode: backwards; }
@media(max-width: 940px) {
  #niv-hud .tag { max-width: 33vw; }
  #niv-hud .tag b { letter-spacing:.11em; font-size:11px; }
  #niv-hud .tag span { font-size:9px; line-height:1.3; letter-spacing:.09em; }
  #niv-hud .dist { width: 29vw; }
}
@media(max-width: 580px) and (orientation: portrait) {
  #niv-hud .tag { max-width:66vw; left:max(12px,env(safe-area-inset-left)); }
  #niv-hud .dist { width:52vw; top:calc(max(14px,env(safe-area-inset-top)) + 47px); }
  #niv-hud .met { top:calc(max(14px,env(safe-area-inset-top)) + 37px); }
  #niv-hud .met .s { font-size:10px; }
  #niv-bilan .tot { gap:6px; }
  #niv-bilan .m { gap:5px; height:clamp(30px,9.2vw,44px); }
  #niv-bilan .m div { width:clamp(30px,9.2vw,44px); height:100%; }
  #niv-bilan .s { font-size:clamp(26px,8.6vw,42px); }
  #niv-bilan .l span { font-size:10px; }
  #niv-bilan .l b { font-size:15px; }
  #niv-bilan .bt { gap:6px; }
  #niv-sel .det .o { white-space:nowrap; gap:3px; font-size:11px; }
  #niv-sel .det .o img { width:17px; margin-left:6px; }
  #niv-sel .det .ac .nivb { min-width:0; }
  #niv-sel .det { gap:9px; }
  #niv-sel .det .bq { font-size:10px; }
}
@media(max-height:500px) and (orientation:landscape){
  #niv-hud .tag { top:max(9px,env(safe-area-inset-top)); max-width:31vw; }
  #niv-hud .tag span { display:none; }
  #niv-hud .dist { top:max(9px,env(safe-area-inset-top)); width:27vw; }
  #niv-hud .dist i { font-size:18px; }
  #niv-hud .dist .bar { height:3px; margin-top:4px; }
  #niv-hud .met { top:max(6px,env(safe-area-inset-top)); }
  #niv-hud .met .v { font-size:clamp(21px,7.8vh,38px); }
  #niv-hud .met .k, #niv-hud .met .s { font-size:9px; letter-spacing:.12em; }
  #niv-hud .met .ladder { margin-top:2px; height:3px; width:128px; }
  #niv-hud .met .s { margin-top:3px; }
  #niv-hud .pile div { font-size:10px; }
  #niv-sel { padding: 10px max(20px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left)); }
  #niv-sel .tete .logo { width: 33vh; }
  #niv-sel .carte { height:28vh; aspect-ratio:auto; }
  #niv-sel .carte .nb { bottom:19px; left:4px; font-size:16px; }
  #niv-sel .carte .md { left:7px; bottom:5px; }
  #niv-sel .det .n { width:min(41vw,54vh); }
  #niv-sel .det .ac .nivb { min-width:0; padding:10px 12px; font-size:11px; }
  #niv-sel .det .ac p, #niv-bilan .ky { display:none; }
  #niv-sel .det .o { margin-top:5px; font-size:11px; }
  #niv-sel .det .bq { margin-top:4px; font-size:10px; }
  #niv-sel .det .s { display:none; }
  #niv-bilan .pan { left:max(22px,env(safe-area-inset-left)); width:min(70vw,440px); max-height:94dvh; overflow-y:auto; padding:4px 14px; touch-action:pan-y; }
  #niv-bilan .tt { width:39vh; margin:5px 0; }
  #niv-bilan .s { font-size:31px; }
  #niv-bilan .l div { padding:2px 0; }
  #niv-bilan .l b { font-size:14px; }
  #niv-bilan .m { height:31px; margin:4px 0; }
  #niv-bilan .m div { width:31px; height:31px; }
  #niv-bilan .tot .k { padding:0; }
  #niv-bilan .w, #niv-bilan .u { margin:2px 0; font-size:10px; }
  #niv-bilan .bt .nivb { padding:10px 12px; font-size:12px; }
}
@media(prefers-reduced-motion:reduce){
  #niv-hud .met .v.cl, #niv-hud .met .x.pl, #niv-cd.secoue { animation:none; }
}
/* <<< UI-NB3 */
`;

export function installerUI(Niveaux, { N, BONUS_BOUM, BONUS }) {
  const P = Niveaux.prototype;
  P.bonusPour = function (ty) { return (BONUS && BONUS[ty]) || 0; };

  // ---------- progression ----------
  P.niv = function () { return this.partie ? this.partie.p.niveaux || {} : {}; };
  P.ouvert = function (k) {
    if (!Number.isInteger(k) || k < 0 || k >= N.length) return false;
    if (k === 0 || this.Q.get('tout') === '1') return true;
    const r = this.niv()[N[k - 1].id];
    return !!(r && r.m >= 1);
  };

  // A saved medal is never taken away. Show the gap for this attempt,
  // and recommend a new challenge once all junctions are open.
  P.suggestion = function () {
    const pr = this.niv();
    for (let m=1; m<=3; m++) {
      const next = N.findIndex((L,i) => this.ouvert(i) && (pr[L.id]?.m || 0)<m);
      if (next>=0) return next;
    }
    return 0;
  };

  // ---------- construction ----------
  P.construire = function () {
    const d = document;
    if (!d.getElementById('niv-css')) { const st = d.createElement('style'); st.id = 'niv-css'; st.textContent = CSS; d.head.appendChild(st); }
    // >>> UI-NB3 préchargement des images ; une image qui manque redevient du texte dans le même style
    if (!P._nb3) { P._nb3 = NB3.map((n) => { const im = new Image(); im.decoding = 'async'; im.src = UI + n + '.webp'; return im; });
      d.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('nb3')) { const sp = d.createElement('span'); sp.className = 'nb3t ' + [...t.classList].filter(c => c !== 'nb3').join(' '); sp.textContent = t.dataset.alt || ''; t.replaceWith(sp); } }, true); }
    // <<< UI-NB3
    const sansHud = this.Q.get('hud') === '0';
    // HUD
    const hud = this.hud = d.createElement('div'); hud.id = 'niv-hud'; hud.className = 'nivf';
    hud.innerHTML = `<div class="tag"><b></b><span></span></div><div class="met"><div class="k">DAMAGE</div><div><span class="v">0</span><span class="x"></span></div><div class="ladder" aria-hidden="true"><i></i><i></i><i></i></div><div class="s"></div></div>
      <div class="pile"></div><div class="dist"><i></i><div class="bar"><div></div></div></div>`;
    this.hudEl = { tag: hud.querySelector('.tag'), met: hud.querySelector('.met'), goal: hud.querySelector('.met .k'), bars: [...hud.querySelectorAll('.ladder i')], v: hud.querySelector('.met .v'), x: hud.querySelector('.met .x'), s: hud.querySelector('.met .s'),
      pile: hud.querySelector('.pile'), dist: hud.querySelector('.dist'), barre: hud.querySelector('.dist .bar div') };
    d.body.appendChild(hud);
    // intro + compte à rebours
    const cd = this.cd = d.createElement('div'); cd.id = 'niv-cd'; cd.className = 'nivf';
    cd.innerHTML = '<div class="lb h"></div><div class="lb b"></div><div class="ca"></div><div class="sk"></div><div class="c"></div>';
    d.body.appendChild(cd);
    // bilan
    const bi = this.bi = d.createElement('div'); bi.id = 'niv-bilan'; bi.className = 'nivf';
    bi.innerHTML = `<div class="pan"><div class="h"><span></span><i></i></div><div class="tt"></div><div class="l"></div>
      <div class="tot"><div><div class="m"><div class="b">${img(MEDI[0], '')}</div><div class="a">${img(MEDI[1], '')}</div><div class="o">${img(MEDI[2], '')}</div></div></div><div style="text-align:right"><div class="k">TOTAL</div><div class="s">0</div></div></div>
      <div class="w"></div><div class="u"></div>
      <div class="bt"><button class="nivb pri" data-a="next">Next<span class="auto"></span></button><button class="nivb" data-a="retry">Retry</button><button class="nivb" data-a="levels">Map</button></div><div class="ky"></div></div>`;
    this.bBtns = [...bi.querySelectorAll('.bt button')];
    this.bBtns.forEach((b) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.bI = this.bVis().indexOf(b); this.agirBilan(); });
      b.addEventListener('pointerenter', () => { const i = this.bVis().indexOf(b); if (i >= 0) { this.bI = i; this.majBilan(); } });
    });
    bi.addEventListener('pointerdown', () => { this.stopAuto(); if (this.dec && !this.bPret) this.dec.t = 99; });
    d.body.appendChild(bi);
    // carte de progression
    const se = this.se = d.createElement('div'); se.id = 'niv-sel'; se.className = 'nivf';
    se.innerHTML = `<div class="tete"><div class="logo">${img('logo', 'CRASH JUNCTIONS', 'logo')}</div><div class="tot"><b></b><span>MEDALS</span></div></div>
      <div class="frise"><div class="rail"><div></div></div><div class="cartes"></div></div>
      <div class="det"><div><div class="t"></div><div class="n"></div><div class="s"></div><div class="o"></div><div class="bq"></div></div>
      <div class="ac"><button class="nivb pri sel" data-a="go">Drive</button><div class="f"><button class="nivb" data-a="free">Free roam</button><button class="nivb" data-a="close">Back</button></div><p></p></div></div>`;
    se.querySelector('.ac p').textContent = this.isTouch ? 'Tap a junction' : '←→ choose · Enter drive · Esc back';
    const g = se.querySelector('.cartes');
    this.cartes = N.map((L, k) => {
      const c = d.createElement('div'); c.className = 'carte'; c.style.animationDelay = (k * 0.04) + 's';
      c.innerHTML = `<img alt=""><div class="nb">${pad2(k + 1)}</div><div class="md niv-md"><i></i><i></i><i></i></div><div class="lk">${CADENAS}</div>`;
      c.querySelector('img').src = 'captures-mondes/vignettes/' + L.monde + '.jpg';
      c.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (this.selI === k || !this.isTouch) { this.selI = k; this.majChoix(); this.allerSi(k); } else { this.selI = k; this.majChoix(); } });
      c.addEventListener('pointerenter', () => { if (!this.isTouch) { this.selI = k; this.majChoix(); } });
      g.appendChild(c); return c;
    });
    for (const b of se.querySelectorAll('.ac button')) b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const a = b.dataset.a; if (a === 'go') this.allerSi(this.selI); else if (a === 'free') this.libre(); else this.fermerChoix();
    });
    d.body.appendChild(se);
    // transition
    const wp = this.wipe = d.createElement('div'); wp.id = 'niv-wipe'; wp.innerHTML = '<div></div>'; d.body.appendChild(wp);
    if (this.mode && !this.CAP && !sansHud) { wp.className = 'on out'; setTimeout(() => { wp.className = ''; }, 650); }
    // bouton d'accès depuis le jeu normal
    if (!this.on && !this.CAP && !sansHud) {
      const b = d.createElement('button'); b.id = 'nivbtn'; b.title='Crash Junctions (J)';
      b.innerHTML = '<img src="ui/key-junctions.webp" alt="Crash Junctions" draggable="false">';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.ouvrirChoix(); });
      d.body.appendChild(b);
    }
    // intro : touche ou clic pour passer
    cd.addEventListener('pointerdown', () => { if (this.introT > 0) this.introT = 0.01; });
    // clavier, en phase de capture : avant l'écran des mondes et la fin de partie
    addEventListener('keydown', (e) => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      const k = e.key;
      if (this.selOuvert) {
        e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
        if (k === 'Escape' || k === 'Tab' || k === 'j' || k === 'J') this.fermerChoix();
        else if (k === 'Enter' || k === ' ') this.allerSi(this.selI);
        else if (k === 'ArrowLeft' || k === 'ArrowUp') this.bougerChoix(-1, k === 'ArrowUp');
        else if (k === 'ArrowRight' || k === 'ArrowDown') this.bougerChoix(1, k === 'ArrowDown');
        return;
      }
      if (this.bilanOuvert) {
        e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
        this.stopAuto();
        if (!this.bPret) { this.dec.t = 99; return; }      // une touche pendant le décompte : on va à la fin
        if (k === 'Enter' || k === ' ') this.agirBilan();
        else if (k === 'r' || k === 'R') this.agirBilan('retry');
        else if (k === 'n' || k === 'N') this.agirBilan('next');
        else if (k === 'Escape' || k === 'Tab' || k === 'j' || k === 'J') this.ouvrirChoix();
        else if (k === 'ArrowLeft' || k === 'ArrowUp') this.bougerBilan(-1);
        else if (k === 'ArrowRight' || k === 'ArrowDown') this.bougerBilan(1);
        return;
      }
      if (e.repeat) return;
      if (this.on && this.introT > 0 && (k === 'Enter' || k === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); this.introT = 0.01; return; }
      if (k === 'j' || k === 'J' || (this.on && (k === 'Escape' || k === 'Tab'))) { e.preventDefault(); e.stopImmediatePropagation(); this.ouvrirChoix(); return; }
      if (this.on && (k === 'r' || k === 'R') && this.phase !== 'compte') { e.preventDefault(); e.stopImmediatePropagation(); this.aller(this.k); }
    }, true);
  };

  // ---------- HUD ----------
  P.hudPreparer = function () {
    const L = this.L, h = this.hudEl;
    this.hud.classList.add('on');
    h.tag.firstChild.textContent = `${pad2(this.k + 1)} · ${L.nom}`;
    const medal = Math.min(2,this.niv()[L.id]?.m || 0);
    h.tag.lastChild.textContent = `${MONDE.nom} · ${MED[medal]} ${fmt(L.obj[medal])}`;
    h.dist.firstChild.textContent = '';
    this.hv = { vu: 0, x: 1, n: 0, vus: new Set(), lignes: [], d0: L.depart || 400 };
    // intro (sautée par les pilotes d'essai, sauf ?intro=1)
    const sansIntro = this.Q.get('intro') === '0' || (this.bot && this.Q.get('intro') !== '1') || this.Q.get('hud') === '0';
    this.introT = sansIntro ? 0 : INTRO;
    if (this.introT > 0) this.introAff();
  };
  // pendant l'intro, le déroulé est tenu (rend true) : le compte à rebours ne part qu'après
  P.attenteUI = function (dtR) {
    if (!(this.introT > 0)) return false;
    this.introT -= dtR;
    if (this.introT <= 0) { this.introT = 0; this.cd.classList.remove('intro'); this.cd.querySelector('.sk').textContent = ''; return false; }
    return true;
  };
  P.introAff = function () {
    const cd = this.cd, L = this.L, ca = cd.querySelector('.ca');
    const sch = this.schema(L);
    ca.innerHTML = `<div class="g"><div class="t">JUNCTION ${pad2(this.k + 1)}<span>${MONDE.nom}</span></div><div class="n"></div><div class="s"></div>
      <div class="o">${L.obj.map((o, i) => `<div>${img(MEDI[i], '')}<div><span>${MED[i]}</span><b>${fmt(o)}</b></div></div>`).join('')}</div></div>${sch}`;
    ca.querySelector('.n').innerHTML = img(titreNiv(L), L.nom); ca.querySelector('.s').textContent = L.sous || '';      // UI-NB3 titre en image
    cd.querySelector('.sk').textContent = this.isTouch ? 'tap to skip' : 'enter to skip';
    cd.querySelector('.c').innerHTML = '';
    cd.classList.add('on', 'intro');
  };
  // schéma du carrefour : L.schema (texte SVG) s'il existe ; sinon dessiné d'après les files du niveau (axes connus seulement)
  P.schema = function (L) {
    if (typeof L.schema === 'string') return L.schema;
    if (L.schema === false || !Array.isArray(L.v)) return '';
    const AX = { nous: 1, face: 1, 'tr+': 1, 'tr-': 1 };
    if (L.v.some(v => !AX[v.axe])) return '';
    const C = 120, K = 5.2, out = [];
    out.push(`<rect x="${C - 7.6 * K}" y="0" width="${15.2 * K}" height="240" fill="rgba(255,255,255,.10)"/><rect x="0" y="${C - 5.5 * K}" width="240" height="${11 * K}" fill="rgba(255,255,255,.10)"/>`);
    out.push(`<line x1="${C}" y1="0" x2="${C}" y2="240" stroke="rgba(255,255,255,.25)" stroke-dasharray="6 6"/><line x1="0" y1="${C}" x2="240" y2="${C}" stroke="rgba(255,255,255,.25)" stroke-dasharray="6 6"/>`);
    const tete = {};
    for (const v of L.v) {
      const E = ENGINS[v.t] || ENGINS.auto, lo = (E.L || 4.6) * K * 0.82, la = Math.max(6, (E.W || 1.9) * K * 0.9), lourd = LOURDS[v.t];
      const coul = lourd ? '#ffff00' : 'rgba(255,255,255,.85)', cle = v.axe + (v.voie || '');
      let x, y, w, h;
      if (v.axe === 'nous' || v.axe === 'face') {
        const dir = v.axe === 'nous' ? 1 : -1, d = v.quoi === 'fixe' ? (v.d || 0) : (v.voie || 0);
        x = C + d * K - la / 2; w = la; h = lo;
        if (v.quoi === 'file') { const av = tete[cle] === undefined ? 9.5 * K : tete[cle]; y = dir > 0 ? C + av : C - av - lo; tete[cle] = av + lo + 2.6 * K * 0.82; }
        else if (v.quoi === 'fixe') y = C - (v.s || 0) * K * dir - lo / 2;
        else y = C - (v.at || 0) * K - lo / 2;
      } else {
        const dir = v.axe === 'tr+' ? 1 : -1;
        y = C - dir * 1.75 * K - la / 2; w = lo; h = la;
        if (v.quoi === 'file') { const av = tete[cle] === undefined ? 9.6 * K : tete[cle]; x = dir > 0 ? C - av - lo : C + av; tete[cle] = av + lo + 2.6 * K * 0.82; }
        else x = C + (v.at || 0) * K * 0.5 - lo / 2;
      }
      if (x > 240 || y > 240 || x + w < 0 || y + h < 0) continue;
      out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${coul}"/>`);
    }
    const px = C + (L.voie || 1.95) * K;
    out.push(`<path d="M${px} 206 l9 18 h-18 z" fill="#ffff00"/><line x1="${px}" y1="200" x2="${px}" y2="${C + 50}" stroke="#ffff00" stroke-width="2" stroke-dasharray="3 5"/>`);
    return `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="nivcl"><circle cx="120" cy="120" r="118"/></clipPath></defs>
      <g clip-path="url(#nivcl)">${out.join('')}</g><circle cx="120" cy="120" r="118" fill="none" stroke="rgba(255,255,255,.35)"/></svg>`;
  };

  P.compteAff = function (n) {
    if (this.Q.get('hud') === '0') return;
    const cd = this.cd, c = cd.querySelector('.c');
    cd.classList.remove('intro');
    // >>> UI-NB3 compte à rebours en images ; secousse de l'écran au GO
    if (n === 4) c.innerHTML = img('getready', 'GET READY', 'rd');
    else {
      c.innerHTML = n ? img('compte_' + n, String(n)) : img('compte_go', 'GO!', 'go'); this.bip(n ? 1 : 1.5);
      if (!n) { cd.classList.remove('secoue'); void cd.offsetWidth; cd.classList.add('secoue'); }
    }
    // <<< UI-NB3
    cd.classList.add('on');
  };
  P.bip = function (rate) { if (this.sound && this.sound.play) this.sound.play('carillon', { gain: 0.32, rate, sortie: 'film' }); };

  // compteur de dégâts, distance au carrefour, engins touchés (appelé à chaque image)
  P.majHud = function (dtR) {
    if (!this.on || !this.hv) return;
    const h = this.hudEl, H = this.hv, s = this.score, p = this.world.p;
    // distance et barre d'approche
    const reste = this.S - p.s, enApproche = this.phase === 'elan' && reste > 0;
    h.dist.classList.toggle('off', !enApproche);
    if (enApproche) {
      const t = `${Math.round(reste)} M`; if (h.dist.firstChild.textContent !== t) h.dist.firstChild.textContent = t;
      h.barre.style.transform = 'scaleX(' + clamp(1 - reste / H.d0, 0, 1).toFixed(4) + ')';
    }
    // compteur
    const actif = this.phase === 'choc' || (this.phase === 'elan' && s.serie);
    const val = Math.max(0, (s.total - (this.total0 || 0)) + (s.serie ? s.serie.pts : 0));
    h.met.classList.toggle('on', !!actif && val > 0); this.hud.classList.toggle('choc', !!actif && val > 0);
    if (actif) {
      const avant = H.vu;
      H.vu += (val - H.vu) * (1 - Math.exp(-dtR * 9)); if (val - H.vu < 8) H.vu = val;
      // No forced layout while impacts arrive in quick succession.
      const targets = this.L.obj, medal = targets.findIndex(t=>H.vu<t);
      if (medal !== H.medal) {
        h.goal.textContent = medal < 0 ? 'Gold secured' : MED[medal] + ' · ' + fmt(targets[medal]);
        H.medal = medal;
      }
      h.bars.forEach((bar,i)=>{
        const lo = targets[i-1] || 0;
        const fill = clamp((H.vu-lo)/(targets[i]-lo),0,1).toFixed(3);
        if (bar.dataset.fill === fill) return;
        bar.dataset.fill = fill;
        bar.style.setProperty('--fill',fill);
        bar.classList.toggle('done',H.vu>=targets[i]);
      });
      H.pulse = Math.max(0,(H.pulse||0)-dtR);
      if (!H.pulse && (H.vu-(H.tCl||0)>12000 || val>avant+10000)) {
        H.pulse = 0.28; H.tCl = H.vu; h.v.classList.add('cl');
      } else if (H.pulse < 0.10) h.v.classList.remove('cl');
      const text = fmt(H.vu);
      if (h.v.textContent!==text) h.v.textContent = text;
      const m = s.serie ? Math.min(10, Math.max(1, s.serie.autos.size)) : 1;
      if (m !== H.x) { H.x = m; h.x.textContent = m > 1 ? '×' + m : ''; if (m>1) h.x.animate?.([{transform:'scale(1.22) skewX(-12deg)'},{transform:'scale(1) skewX(-12deg)'}],{duration:240,easing:'ease-out'}); }
      const n = this.autos ? this.autos.size : 0;
      if (n !== H.n) { H.n = n; h.s.textContent = n ? `${n} ${n > 1 ? 'vehicles' : 'vehicle'} wrecked` : ''; }
    }
    // pile des engins touchés
    if (this.autos) for (const X of this.autos) {
      if (H.vus.has(X)) continue; H.vus.add(X);
      const ty = X.type || (X.ref && X.ref.type) || 'auto';
      if (!LOURDS[ty]) continue;
      const E = ENGINS[ty] || {}, el = document.createElement('div');
      el.textContent = E.nom || ty;
      const bo = this.bonusPour ? this.bonusPour(ty) : 0;
      if (bo) { const em = document.createElement('em'); em.textContent = '+' + fmt(bo); el.appendChild(em); }
      h.pile.appendChild(el); H.lignes.push({ el, t: 0 });
      while (H.lignes.length > 5) { H.lignes.shift().el.remove(); }
    }
    for (const l of H.lignes) { l.t += dtR; if (l.t > 4.2 && !l.out) { l.out = true; l.el.classList.add('out'); } }
    while (H.lignes.length && H.lignes[0].t > 4.8) H.lignes.shift().el.remove();
    if (this.phase === 'bilan') { this.hud.classList.remove('on'); }
  };

  // ---------- bilan ----------
  P.bVis = function () { return this.bBtns.filter(b => !b.hidden); };
  P.ouvrirBilan = function () {
    const R = this.res, L = this.L, bi = this.bi;
    this.hud.classList.remove('on');
    this.cd.classList.remove('on', 'intro');
    bi.querySelector('.h span').textContent = `JUNCTION ${pad2(this.k + 1)}`;
    bi.querySelector('.h i').textContent = L.nom;
    bi.querySelector('.tt').innerHTML = img(titreBilan(R), texteBilan(R));      // UI-NB3 titre en image
    const lignes = [];
    lignes.push(['Crash points', R.pts0, R.autos ? `${R.autos} ${R.autos > 1 ? 'vehicles' : 'vehicle'}` : '', true]);
    for (const [nom, n] of Object.entries(R.parType || {})) lignes.push([n > 1 ? `${nom} ×${n}` : nom, ((this.bonusNom && this.bonusNom[nom]) || 0) * n, '', true]);
    if (R.boum) lignes.push([R.boum > 1 ? `Explosions ×${R.boum}` : 'Explosion', R.boum * BONUS_BOUM, '', true]);
    if (R.tours) lignes.push([R.tours > 1 ? 'Barrel rolls' : 'Barrel roll', String(R.tours), '', false]);
    if (R.max > 0) lignes.push(['Biggest hit', Math.round(R.max * 3.6) + ' km/h', '', false]);
    if (!R.pts0 && !R.autos) lignes.push(['Missed the junction', '—', '', false]);
    const l = bi.querySelector('.l'); l.innerHTML = '';
    this.lignes = lignes.map(([k, v, em, num]) => {
      const dv = document.createElement('div'); dv.innerHTML = '<span></span><b></b>';
      dv.firstChild.textContent = k; dv.lastChild.textContent = num ? (k === 'Crash points' ? '0' : '+0') : v;
      if (em) { const e = document.createElement('em'); e.textContent = em; dv.firstChild.appendChild(e); }
      l.appendChild(dv); return { el: dv, v, num, plus: k !== 'Crash points' };
    });
    this.meds = [...bi.querySelectorAll('.m div')];
    this.meds.forEach(m => m.classList.remove('on'));
    bi.querySelector('.s').textContent = '0';
    bi.querySelector('.w').innerHTML = ''; bi.querySelector('.u').textContent = '';
    bi.querySelector('.bt').classList.remove('on');
    const dernier = this.k >= N.length - 1;
    // boutons : réussi → NEXT d'abord ; raté → RETRY d'abord ; dernier carrefour → MAP d'abord
    const box = bi.querySelector('.bt');
    const bN = box.querySelector('[data-a=next]'), bR = box.querySelector('[data-a=retry]'), bM = box.querySelector('[data-a=levels]');
    bN.hidden = !(R.med >= 1 && !dernier);
    bN.classList.toggle('pri', true); bR.classList.toggle('pri', !(R.med >= 1 && !dernier) && !(R.med >= 1 && dernier)); bM.classList.toggle('pri', R.med >= 1 && dernier);
    if (R.med >= 1 && dernier) box.append(bM, bR); else if (R.med >= 1) box.append(bN, bR, bM); else box.append(bR, bM);
    bM.firstChild.textContent = R.med >= 1 && dernier ? 'All junctions' : 'Map';
    this.bBtns = [...box.children];
    bi.querySelector('.ky').textContent = this.isTouch ? 'Tap a button' : 'Enter select · ←→ choose · R retry · Esc map';
    this.dec = { t: 0, vu: 0, vuL: -1, med: 0 };
    this.bI = 0; this.bPret = false; this.auto = null;
    this.majBilan();
    if (this.Q.get('hud') !== '0') bi.classList.add('on');
    this.bilanOuvert = true;
  };
  // décompte : lignes une à une (chaque valeur monte vite), puis le total, puis les médailles qui tombent
  P.decompte = function (dt) {
    if (!this.bilanOuvert || !this.dec) return;
    const D = this.dec, R = this.res, L = this.L, bi = this.bi, nL = this.lignes.length;
    D.t += dt;
    if (!D.fini) {
      const PAS = 0.42;
      this.lignes.forEach((x, i) => {
        const t = D.t - 0.35 - i * PAS;
        if (t > 0 && !x.on) { x.on = true; x.el.classList.add('on'); if (D.t < 99 && x.num && x.v) this.bip(1.6 + i * 0.08); }
        if (x.num && t > 0 && !x.finished) { x.finished = t >= 0.3; const k = clamp(t / 0.3, 0, 1); x.el.lastChild.textContent = (x.plus ? '+' : '') + fmt(x.v * k); }
      });
      const t0 = 0.45 + nL * PAS, k = clamp((D.t - t0) / 1.4, 0, 1);
      const v = R.total * (1 - Math.pow(1 - k, 3)), s = bi.querySelector('.s');
      if (Math.floor(v / 25000) !== D.vuL && k > 0) { D.vuL = Math.floor(v / 25000); s.classList.remove('cl'); void s.offsetWidth; s.classList.add('cl'); }
      s.textContent = fmt(v);
      for (let i = 0; i < 3; i++) if (v >= L.obj[i] && !this.meds[i].classList.contains('on')) {
        this.meds[i].classList.add('on'); if (D.t < 99) this.bip([1, 1.19, 1.5][i]);
      }
      if (k >= 1 && !D.fini) {
        D.fini = true; this.bPret = true;
        const w = bi.querySelector('.w');
        if (R.med) w.innerHTML = (R.record ? img('newbest', 'NEW BEST') : '') + `<span>${MED[R.med - 1]} medal</span>`;      // UI-NB3
        else w.textContent = R.record ? "Personal best" : "Try again";
        if (R.unlocked) bi.querySelector('.u').textContent = `Unlocked · junction ${pad2(this.k + 2)} · ${N[this.k + 1].nom}`;
        bi.querySelector('.bt').classList.add('on');
        // The voice has already announced the result once, in versBilan.
        const next = bi.querySelector('.u');
        if (R.med < 3) {
          const gap = fmt(L.obj[R.med] - R.total) + ' to ' + MED[R.med];
          next.textContent = next.textContent ? next.textContent+' · '+gap : gap;
        } else if (!next.textContent) {
          const best = this.niv()[L.id]?.s || R.total;
          next.textContent = R.record && R.previous > 0
            ? '+' + fmt(R.total-R.previous) + ' personal best' : 'Best · ' + fmt(best);
        }
        // enchaînement automatique (pas en capture image par image, pas avec un pilote d'essai)
        if (R.med >= 1 && this.k < N.length - 1 && !this.CAP && !this.bot) this.auto = { t: 0, bar: bi.querySelector('[data-a=next] .auto') };
      }
    }
    if (this.auto) {
      this.auto.t += dt;
      const barre = this.auto.bar;
      if (barre) barre.style.transform = 'scaleX(' + clamp(this.auto.t / AUTO,0,1).toFixed(3) + ')';
      if (this.auto.t >= AUTO) { this.auto = null; this.agirBilan('next'); }
    }
  };
  P.stopAuto = function () {
    if (!this.auto) return; this.auto = null;
    const b = this.bBtns.find(x => x.dataset.a === 'next'); if (b) b.querySelector('.auto').style.transform = 'scaleX(0)';
  };
  P.majBilan = function () { const V = this.bVis(); V.forEach((b, k) => b.classList.toggle('sel', k === this.bI)); };
  P.bougerBilan = function (dk) { const n = this.bVis().length; this.bI = (this.bI + dk + n) % n; this.majBilan(); };
  P.agirBilan = function (a) {
    this.stopAuto();
    if (!a) { const b = this.bVis()[this.bI]; a = b ? b.dataset.a : 'retry'; }
    if (a === 'retry') this.aller(this.k);
    else if (a === 'next' && this.ouvert(this.k + 1)) this.aller(this.k + 1);
    else this.ouvrirChoix();
  };

  // ---------- carte de progression ----------
  P.ouvrirChoix = function () {
    this.stopAuto && this.stopAuto();
    const pr = this.niv();
    let medT = 0, dernierOuvert = 0;
    this.cartes.forEach((c, k) => {
      const r = pr[N[k].id], m = r ? r.m : 0, ouv = this.ouvert(k);
      medT += m; if (ouv) dernierOuvert = k;
      c.classList.toggle('ferme', !ouv);
      [...c.querySelectorAll('.md i')].forEach((x, i) => { x.className = i < m ? MEDC[i] : ''; });
    });
    const se = this.se;
    se.querySelector('.tot b').innerHTML = `${medT}<span style="opacity:.4;font-weight:600"> / ${N.length * 3}</span>`;
    se.querySelector('.rail div').style.width = (N.length > 1 ? (dernierOuvert / (N.length - 1)) * 100 : 0) + '%';
    if (this.bilanOuvert && this.k === N.length - 1 && this.res?.med >= 1) this.selI = this.suggestion();
    if (this.selI < 0 || this.selI >= N.length) this.selI = 0;
    if (!this.on && !this.selVu) { this.selI = this.suggestion(); this.selVu = true; }
    this.selOuvert = true; this.majChoix(); se.classList.add('on');
    se.scrollTop = 0;
  };
  P.fermerChoix = function () { this.selOuvert = false; this.se.classList.remove('on'); };
  P.majChoix = function () {
    this.cartes.forEach((c, k) => c.classList.toggle('sel', k === this.selI));
    const k = this.selI, L = N[k], se = this.se, r = this.niv()[L.id], ouv = this.ouvert(k);
    const md = MONDES.find(m => m.id === L.monde);
    se.querySelector('.det .t').innerHTML = `<b>JUNCTION ${pad2(k + 1)}</b> · ${md ? md.nom : ''}`;
    { const n = se.querySelector('.det .n'); if (n.dataset.k !== String(k)) { n.dataset.k = String(k); n.innerHTML = img(titreNiv(L), L.nom); } }      // UI-NB3
    se.querySelector('.det .s').textContent = L.sous || '';
    se.querySelector('.det .o').innerHTML = L.obj.map((o, i) => `${img(MEDI[i], MED[i], i < (r?.m||0) ? 'earned' : '')}${fmt(o)}`).join('');      // UI-NB3
    se.querySelector('.det .bq').textContent = !ouv ? `Locked · bronze on junction ${pad2(k)} to open` : r
      ? `Best ${fmt(r.s)} · ${r.m === 3 ? 'Gold secured' : fmt(L.obj[r.m]-r.s) + ' to ' + MED[r.m]}`
      : 'Earn bronze to unlock the next junction';
    if (ouv && !r && k===N.length-1) se.querySelector('.det .bq').textContent = 'Final junction';
    const go = se.querySelector('[data-a="go"]');
    go.textContent = ouv ? (r ? 'Drive again' : 'Drive') : 'Locked';
    go.setAttribute('aria-disabled',String(!ouv));
    go.classList.toggle('pri', ouv); go.classList.toggle('sel', ouv);
  };
  P.bougerChoix = function (dx, vertical = false) {
    const pas = vertical && matchMedia('(max-aspect-ratio: 4/3)').matches ? 4 : 1;
    this.selI = (this.selI + dx * pas + N.length) % N.length;
    this.majChoix();
    this.cartes[this.selI].scrollIntoView({block:'nearest',inline:'nearest'});
  };
  P.allerSi = function (k) {
    if (this.ouvert(k)) { this.aller(k); return; }
    const c = this.cartes[k]; c.classList.remove('non'); void c.offsetWidth; c.classList.add('non');
  };
  // changer de niveau : balayage, puis la page est rechargée avec les bons paramètres
  P.aller = function (k) {
    const L = N[k], p = new URLSearchParams(location.search);
    p.set('mode', 'carrefour'); p.set('niveau', String(k + 1));
    if (L.monde === 'cote') p.delete('monde'); else p.set('monde', L.monde);
    p.delete('s0');
    const go = () => { location.search = p.toString(); };
    if (this.CAP || this.Q.get('hud') === '0') return go();
    this.wipe.className = 'on in'; setTimeout(go, 380);
  };
  P.libre = function () {
    const p = new URLSearchParams(location.search);
    p.delete('niveau'); p.delete('mode'); p.set('demo','0');
    if (this.CAP) { location.search = p.toString(); return; }
    this.wipe.className = 'on in'; setTimeout(() => { location.search = p.toString(); }, 380);
  };

  // manette : rend true quand un de nos écrans a pris la main (le reste de la manette est alors ignoré)
  P.manette = function (edge) {
    if (this.selOuvert) {
      if (edge(0)) this.allerSi(this.selI); if (edge(1) || edge(8)) this.fermerChoix();
      if (edge(14)) this.bougerChoix(-1); else if (edge(15)) this.bougerChoix(1);
      else if (edge(12)) this.bougerChoix(-1, true); else if (edge(13)) this.bougerChoix(1, true);
      return true;
    }
    if (this.bilanOuvert) {
      const any = [0, 1, 2, 3, 8, 9, 12, 13, 14, 15].some(i => edge(i));
      if (any) this.stopAuto();
      if (!this.bPret) { if (any) this.dec.t = 99; return true; }
      if (edge(0)) this.agirBilan(); if (edge(1) || edge(8)) this.ouvrirChoix(); if (edge(2)) this.agirBilan('retry');
      if (edge(14) || edge(12)) this.bougerBilan(-1);
      if (edge(15) || edge(13)) this.bougerBilan(1);
      return true;
    }
    if (this.on && this.introT > 0 && (edge(0) || edge(9))) { this.introT = 0.01; return true; }
    if (this.on && edge(8)) { this.ouvrirChoix(); return true; }
    return false;
  };
}
// <<< INTERFACE
