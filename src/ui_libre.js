// >>> UI-LIBRE (demande de Lovis, 10 déc. au soir : « l'interface que j'avais faite, il fallait la refaire avec un nouveau design,
// complètement, pour tous les logos »). Les écrans de la conduite libre — compteur de points, fin de partie, top 100, profil et records,
// choix du monde, nom du monde au départ, radio, sous-titres de Murphy, boutons, indications — passent dans le langage « événement télé »
// des carrefours (src/niveaux_ui.js, blocs UI-NB3) : bandeaux jaunes inclinés, noir, italique gras, filets argent, ombres dures.
// Les titres sont des images Nano Banana 3 (ui/*.webp, recette dans interface-nb3/v4/). Tant qu'une image n'existe pas, le titre est
// écrit en lettres dans le même style (.nb3t) : la liste des images présentes est dans src/ui_liste.js.
// installerLibre() pose les styles ; il s'appelle après la création des carrefours, dont il complète la feuille de style.

import DISPO from './ui_liste.js';

const UI = 'ui/';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const dispo = (nom) => DISPO.includes(nom);
// logo(nom, texte) : la balise de l'image si elle existe, sinon le texte dans le style des titres
export const logo = (nom, alt, cls = '') => nom && dispo(nom)
  ? `<img class="nb3 ${cls}" src="${UI}${nom}.webp" alt="${esc(alt)}" data-alt="${esc(alt)}" draggable="false">`
  : `<span class="nb3t ${cls}">${esc(alt)}</span>`;

const J = 'var(--nj, #ffff00)';
const BIAIS = (c) => `clip-path: polygon(${c}px 0, 100% 0, calc(100% - ${c}px) 100%, 0 100%);`;      // parallélogramme
const COINS = (c) => `clip-path: polygon(0 0, calc(100% - ${c}px) 0, 100% ${c}px, 100% 100%, ${c}px 100%, 0 calc(100% - ${c}px));`;      // deux coins coupés
const FOND = `background: radial-gradient(ellipse at 50% 120%, rgba(60,60,0,.55), rgba(4,4,6,.95) 60%), repeating-linear-gradient(-60deg, rgba(255,255,0,.025) 0 2px, transparent 2px 22px);`;
const CONTOUR = '-webkit-text-stroke: 2px #000; paint-order: stroke fill;';

const CSS = `
/* ----- titre écrit (repli d'une image qui n'existe pas encore) : dalle jaune inclinée, lettres noires, ombre dure, filet argent ----- */
.nb3t { position: relative; z-index: 0; display: inline-block; clip-path: none; background: none; color: #070707; font-family: Focal, system-ui, sans-serif;
  font-weight: 900; font-style: italic; text-transform: uppercase; line-height: .92; letter-spacing: -.015em; padding: .17em .46em .1em; white-space: nowrap;
  text-shadow: 0 .014em 0 rgba(255,255,255,.5); }
.nb3t::before { content: ''; position: absolute; inset: 0; z-index: -1; transform: skewX(-14deg);
  background: linear-gradient(180deg, #ffff7a 0%, #ffff00 36%, #efe900 100%);
  box-shadow: inset 0 0 0 .028em rgba(255,255,255,.65), .07em .08em 0 #0a0a0b, .1em .115em 0 rgba(255,255,255,.5), 0 .22em .5em rgba(0,0,0,.45); }
.nb3t::after { content: ''; position: absolute; z-index: -2; left: -.55em; right: 42%; bottom: -.2em; height: max(1px, .03em); transform: skewX(-14deg);
  background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.8) 35%, rgba(255,255,255,.8)); }

/* ----- compteur de points ----- */
#score { text-shadow: none; }
#sc-total { font-weight: 900; font-style: italic; font-size: clamp(30px, 4.4vw, 54px); letter-spacing: -.01em; ${CONTOUR} text-shadow: 0 4px 0 rgba(0,0,0,.55), 0 8px 22px rgba(0,0,0,.45); }
#sc-label { display: inline-block; margin-top: 6px; padding: 3px 12px 2px; background: ${J}; color: #000; font-weight: 800; font-style: italic; font-size: 10px;
  letter-spacing: .28em; opacity: 1; ${BIAIS(6)} }
#sc-nom { font-weight: 700; font-style: italic; letter-spacing: .2em; opacity: .9; margin-top: 6px; text-shadow: 0 1px 8px rgba(0,0,0,.8); }
#sc-pts { font-weight: 900; font-style: italic; font-size: clamp(20px, 3vw, 34px); -webkit-text-stroke: 1.5px #000; paint-order: stroke fill; text-shadow: 0 3px 0 rgba(0,0,0,.55); }
#sc-mult { display: inline-block; margin-left: 12px; padding: 2px 10px 1px; background: ${J}; color: #000; font-weight: 900; font-size: clamp(15px, 2.1vw, 24px);
  transform: skewX(-12deg); box-shadow: 3px 3px 0 #000; vertical-align: 3px; }
#sc-mult:empty { display: none; }
#sc-info { font-weight: 700; font-style: italic; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; opacity: .95; margin-top: 6px; text-shadow: 0 1px 8px rgba(0,0,0,.8); }
#sc-pop { display: inline-block; padding: 5px 16px 4px; background: ${J}; color: #000; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: .06em; ${BIAIS(8)} }

/* ----- fin de partie d'origine (sans src/partie.js) ----- */
#fin { border-radius: 0; background: linear-gradient(180deg, rgba(16,16,18,.94), rgba(6,6,8,.94)); text-shadow: none; ${COINS(16)} }
#fin .t { display: inline-block; padding: 4px 14px 3px; background: ${J}; color: #000; font-weight: 900; font-style: italic; opacity: 1; ${BIAIS(7)} }
#fin .s { font-weight: 900; font-style: italic; ${CONTOUR} text-shadow: 0 5px 0 rgba(0,0,0,.6); }
#fin .r, #fin .l span { font-weight: 700; font-style: italic; text-transform: uppercase; letter-spacing: .1em; font-size: 12px; }
#fin .l b { font-weight: 900; font-style: italic; }

/* ----- top 100 ----- */
#top { ${FOND} -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px); z-index: 19; }
#top .t { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 6px 0 16px; letter-spacing: 0; font-size: 16px; }
#top .t img.nb3 { width: clamp(190px, 25vw, 340px); animation: nb3in .5s cubic-bezier(.2,1,.3,1) both; }
#top .t .nb3t { font-size: clamp(34px, 5vw, 62px); animation: nb3in .5s cubic-bezier(.2,1,.3,1) both; }
#top .t .st { font-weight: 800; font-style: italic; font-size: 11px; letter-spacing: .32em; text-transform: uppercase; color: ${J}; }
#top .n span, #profil .n span { font-weight: 700; font-style: italic; letter-spacing: .24em; opacity: .8; }
#top .n input, #profil .n input { border-radius: 0; border: 1.5px solid rgba(255,255,255,.35); background: rgba(0,0,0,.5); transform: skewX(-12deg);
  font-weight: 800; letter-spacing: .1em; box-shadow: 3px 3px 0 rgba(0,0,0,.5); }
#top .n input:focus, #profil .n input:focus { border-color: ${J}; box-shadow: 3px 3px 0 rgba(255,255,0,.28); }
#top ol { list-style: none; padding: 0; counter-reset: rg; max-width: 580px; }
#top li { counter-increment: rg; display: flex; align-items: baseline; gap: 14px; padding: 7px 12px 5px; border-bottom: 1px solid rgba(255,255,255,.12); font-style: italic; }
#top li::before { content: counter(rg, decimal-leading-zero); flex: none; min-width: 2.4em; text-align: center; font-weight: 900; font-size: 13px; color: rgba(255,255,255,.55); }
#top li:nth-child(-n+3)::before { color: #000; background: ${J}; padding-top: 1px; ${BIAIS(5)} }
#top li b { min-width: 6.8em; font-weight: 900; font-size: 18px; }
#top li i { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-style: italic; font-weight: 800; letter-spacing: .08em; }
#top li span { flex: none; font-weight: 600; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; }
#top li span em { font-style: inherit; }
#top li.moi { background: linear-gradient(90deg, rgba(255,255,0,.2), rgba(255,255,0,.03)); box-shadow: inset 3px 0 0 ${J}; }
#top li.v { counter-increment: none; justify-content: center; border: 0; padding: 20px 0 6px; font-weight: 700; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; opacity: .8; }
#top li.v::before { content: none; }
#top .c { font-weight: 700; font-style: italic; font-size: 10px; letter-spacing: .24em; text-transform: uppercase; margin-top: 16px; }

/* ----- sous-titres de Murphy, radio, indications ----- */
#sub { z-index: 23; border-radius: 0; padding: 9px 24px 9px; background: linear-gradient(180deg, rgba(18,18,20,.88), rgba(6,6,8,.88)); font-weight: 600; font-style: italic; ${BIAIS(10)} }
/* un panneau plein écran ouvert (top 100, profil, choix du monde) : Murphy continue de parler, sa réplique écrite ne passe pas par-dessus la liste */
html:has(#top.on, #selecteur.on, #profil.on) #sub { visibility: hidden; }
#sub b { display: inline-block; margin-right: 12px; padding: 2px 9px 1px; background: ${J}; color: #000; font-weight: 900; font-style: normal; letter-spacing: .14em;
  transform: skewX(-12deg); vertical-align: 1px; }
#radio { text-shadow: none; }
#radio span { display: inline-block; padding: 3px 11px 2px; background: ${J}; color: #000; font-weight: 900; font-style: italic; font-size: 10px; letter-spacing: .24em; opacity: 1; ${BIAIS(6)} }
#radio b { width: max-content; max-width: 70vw; margin-top: 4px; padding: 6px 18px 5px 12px; background: rgba(8,8,10,.82); font-weight: 800; font-style: italic; font-size: 16px;
  clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 100%, 0 100%); }
#hint { left: 50%; right: auto; transform: translateX(-50%); width: max-content; max-width: calc(100vw - 24px); box-sizing: border-box; padding: 8px 22px 6px;
  background: rgba(8,8,10,.66); text-shadow: none; font: italic 700 11px/1.4 Focal, system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; ${BIAIS(9)} }
#skip { border-radius: 0; border: 0; padding: 10px 18px 9px; background: rgba(8,8,10,.84); color: #fff; font-weight: 800; font-style: italic; box-shadow: inset 0 -2px 0 ${J}; ${BIAIS(7)} }
#demo { border-radius: 0; padding: 8px 20px 7px; background: rgba(8,8,10,.84); font-weight: 700; font-style: italic; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; ${BIAIS(8)} }
#demo b { display: inline-block; margin-right: 4px; padding: 2px 8px 1px; background: ${J}; color: #000; font-weight: 900; }

/* ----- nom du monde au départ ----- */
#monde { top: 28%; width: min(88vw, 940px); white-space: normal; text-shadow: none; transition: opacity .5s; }
#monde img.nb3 { width: min(56vw, 660px); margin: 0 auto; }
#monde .nb3t { display: inline-block; margin: 0; font-weight: 900; font-size: clamp(32px, 6.4vw, 86px); letter-spacing: -.015em; text-transform: uppercase; opacity: 1; }
#monde.on img.nb3, #monde.on .nb3t { animation: nb3in .6s cubic-bezier(.2,1,.3,1) both; }
#monde .s { display: inline-block; margin-top: clamp(14px, 2.2vw, 26px); padding: 5px 18px 4px; background: rgba(8,8,10,.8); font-weight: 800; font-style: italic;
  font-size: clamp(10px, 1.4vw, 15px); letter-spacing: .3em; text-transform: uppercase; ${BIAIS(8)} }

/* ----- choix du monde ----- */
#selecteur { ${FOND} }
#selecteur h2 { margin: 0 0 clamp(16px, 2.6vw, 30px); opacity: 1; letter-spacing: 0; font-size: 16px; }
#selecteur h2 img.nb3 { width: clamp(250px, 36vw, 520px); animation: nb3in .55s cubic-bezier(.2,1,.3,1) both; }
#selecteur h2 .nb3t { font-size: clamp(30px, 4.8vw, 62px); letter-spacing: -.015em; animation: nb3in .55s cubic-bezier(.2,1,.3,1) both; }
#selecteur .grille { gap: clamp(10px, 1.6vw, 22px); width: min(1180px, 94vw); }
#selecteur .carte { border-radius: 0; outline: none; background: #0a0a0b; transform: skewX(-6deg); ${COINS(14)}
  transition: transform .14s cubic-bezier(.2,1.4,.4,1); }
#selecteur .carte::after { content: ''; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); transition: box-shadow .12s; }
#selecteur .carte img { transform: skewX(6deg) scale(1.24); filter: saturate(.7) brightness(.72); transition: filter .15s; }
#selecteur .carte div { padding: 26px 10px 9px 12px; background: linear-gradient(transparent, rgba(0,0,0,.86)); }
#selecteur .carte b { display: inline-block; padding: 3px 10px 1px; background: rgba(255,255,255,.88); color: #000; font-weight: 900; font-style: italic; font-size: clamp(10px, 1.25vw, 16px);
  letter-spacing: .02em; ${BIAIS(5)} }
#selecteur .carte span { margin-top: 5px; font-weight: 700; font-style: italic; font-size: clamp(8px, .85vw, 11px); letter-spacing: .1em; text-transform: uppercase; opacity: .85; }
#selecteur .carte.sel { outline: none; transform: skewX(-6deg) translateY(-8px) scale(1.07); z-index: 1; }
#selecteur .carte.sel::after { box-shadow: inset 0 0 0 3px ${J}; }
#selecteur .carte.sel img { filter: none; }
#selecteur .carte.sel b { background: ${J}; }
#selecteur .carte.ici b::after { content: none; }
#selecteur .carte.ici::before { content: 'YOU ARE HERE'; position: absolute; z-index: 1; left: 12px; top: 9px; padding: 3px 8px 2px; background: #000; color: ${J};
  font: 800 9px/1 Focal, system-ui, sans-serif; letter-spacing: .2em; }
#selecteur .det { display: flex; flex-direction: column; align-items: center; justify-content: center; height: clamp(96px, 15vw, 170px); margin-top: clamp(14px, 2vw, 26px); }
#selecteur .det .n img.nb3 { width: auto; height: clamp(54px, 8.6vw, 104px); animation: nb3in .4s cubic-bezier(.2,1,.3,1) both; }
#selecteur .det .n .nb3t { font-size: clamp(28px, 5vw, 64px); animation: nb3in .4s cubic-bezier(.2,1,.3,1) both; }
#selecteur .det .s { margin-top: clamp(10px, 1.6vw, 20px); font-weight: 700; font-style: italic; font-size: clamp(10px, 1.2vw, 13px); letter-spacing: .28em; text-transform: uppercase; opacity: .8; }
#selecteur p { margin-top: clamp(8px, 1.4vw, 18px); font-weight: 700; font-style: italic; font-size: 10px; letter-spacing: .24em; opacity: .55; }
@media (max-height: 460px) { #selecteur .det { display: none; } #selecteur h2 { margin-bottom: 14px; } }

/* Sur téléphone, garder les quatre cartes et l'angle de la sélection
   dans la partie visible de l'écran, même après rotation. */
@media (max-aspect-ratio: 4/3) {
  #selecteur .grille { width: min(90vw, 104vh); width: min(90vw, 104dvh); gap: clamp(12px, 2vw, 22px); }
  #selecteur .carte.sel { transform: skewX(-6deg) translateY(-4px) scale(1.035); }
  #selecteur .det .s { text-align: center; max-width: 88vw; line-height: 1.45; }
}
@media (max-width: 680px), (max-height: 460px) {
  #selecteur { padding: max(12px, env(safe-area-inset-top)) 0 max(12px, env(safe-area-inset-bottom)); }
  #selecteur .carte div { padding: 18px 6px 7px 7px; }
  #selecteur .carte span { display: none; }
  #selecteur .carte b { padding: 4px 8px 2px; font-size: clamp(9px, 2.55vw, 12px); }
  #selecteur .carte.ici::before { left: 8px; top: 6px; font-size: 8px; letter-spacing: .12em; }
  #selecteur h2 img.nb3 { width: min(70vw, 260px, 81dvh); }
  #selecteur .det .n img.nb3 { max-width: 82vw; object-fit: contain; }
}
@media (min-aspect-ratio: 4/3) and (max-height: 460px) {
  #selecteur .grille { width: min(92vw, calc(100vw - 2 * max(env(safe-area-inset-left), env(safe-area-inset-right)) - 30px)); }
  #selecteur .carte.sel { transform: skewX(-6deg) translateY(-3px) scale(1.04); }
  #selecteur .carte b { font-size: clamp(9px, 1.4vw, 12px); }
}
@media (min-aspect-ratio: 1/1) and (max-aspect-ratio: 4/3) and (max-height: 850px) {
  #selecteur .det { display: none; }
}

/* Pendant le choix, le texte de conduite n'a pas à traverser le menu. */
html:has(#selecteur.on) :is(#hint,#monde,#radio,#demo,#skip) { visibility: hidden; }
@media (max-width: 680px), (max-height: 460px), (max-aspect-ratio: 4/3) {
  #selecteur .carte img { filter: none; transition: none; }
  #selecteur .carte:not(.sel)::after { background: rgba(4,5,9,.12); }
}
/* ----- fin de partie ----- */
#runover { background: linear-gradient(90deg, rgba(0,0,0,.55), rgba(0,0,0,.22) 50%, rgba(0,0,0,.55)); padding-bottom: clamp(14px, 11vh, 100px); }
#runover .pan { position: relative; width: min(92vw, 500px); padding: 24px 32px 0; border: 0; border-radius: 0; background: linear-gradient(180deg, rgba(18,18,20,.94), rgba(6,6,8,.94)); ${COINS(18)} }
#runover .pan::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: linear-gradient(90deg, ${J} 0 30%, rgba(255,255,255,.35) 30% 100%); }
#runover .h { flex-direction: column; align-items: center; gap: 12px; opacity: 1; letter-spacing: 0; font-size: 16px; }
#runover .h img.nb3 { width: min(290px, 72%); animation: nb3in .5s cubic-bezier(.2,1,.3,1) both; }
#runover .h .nb3t { font-size: clamp(30px, 6vw, 46px); letter-spacing: -.015em; animation: nb3in .5s cubic-bezier(.2,1,.3,1) both; }
#runover .h i { font-weight: 800; font-style: italic; font-size: 10px; letter-spacing: .32em; color: ${J}; text-transform: uppercase; }
#runover .s { margin: 12px 0 4px; font-weight: 900; font-style: italic; ${CONTOUR} text-shadow: 0 5px 0 rgba(0,0,0,.6); }
#runover .nb { border-radius: 0; margin: 8px auto 4px; padding: 5px 16px 4px; font-weight: 900; font-style: italic; ${BIAIS(7)} }
#runover .w { font-weight: 700; font-style: italic; letter-spacing: .2em; margin: 8px 0 14px; }
#runover .l div { position: relative; padding: 7px 0 5px 16px; border-top: 0; border-bottom: 1px solid rgba(255,255,255,.14); align-items: baseline; }
#runover .l div::before { content: ''; position: absolute; left: 0; top: 50%; width: 6px; height: 12px; margin-top: -6px; background: ${J}; transform: skewX(-20deg); }
#runover .l span { font-weight: 600; font-style: italic; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; opacity: .8; }
#runover .l b { font-weight: 900; font-style: italic; font-size: 17px; }
#runover .b, #profil .b { gap: 14px; padding: 0 5px; margin-top: 20px; }
#runover button[data-a="world"] { flex: 1.5; }
#runover .k { margin: 16px 0 14px; font-weight: 700; font-style: italic; letter-spacing: .18em; opacity: .5; }
#runover .bar { height: 4px; margin: 0 -32px; background: rgba(255,255,255,.1); }
#runover .bar div { opacity: 1; }

/* ----- profil et records ----- */
#profil { ${FOND} }
#profil h2 { margin: 4px 0 18px; opacity: 1; letter-spacing: 0; font-size: 16px; }
#profil h2 img.nb3 { width: clamp(210px, 28vw, 380px); margin: 0 auto; animation: nb3in .5s cubic-bezier(.2,1,.3,1) both; }
#profil h2 .nb3t { font-size: clamp(32px, 4.8vw, 60px); letter-spacing: -.015em; animation: nb3in .5s cubic-bezier(.2,1,.3,1) both; }
#profil h3 { display: inline-block; margin: 0 0 8px; padding: 4px 13px 3px; background: ${J}; color: #000; font-weight: 900; font-style: italic; opacity: 1; ${BIAIS(6)} }
#profil .tot { gap: 14px; padding: 0 8px; margin-bottom: 22px; }
#profil .tot div { border-radius: 0; padding: 13px 6px 10px; background: linear-gradient(180deg, rgba(30,30,33,.92), rgba(10,10,11,.92)); transform: skewX(-10deg);
  box-shadow: inset 0 3px 0 ${J}, inset 0 0 0 1px rgba(255,255,255,.1), 4px 4px 0 rgba(0,0,0,.4); }
#profil .tot b { font-weight: 900; font-size: clamp(16px, 2.2vw, 25px); }
#profil .tot span { font-weight: 700; letter-spacing: .16em; opacity: .7; }
#profil td { padding: 6px 6px 5px; font-style: italic; border-bottom: 1px solid rgba(255,255,255,.12); }
#profil td:first-child { font-weight: 800; font-size: 12px; letter-spacing: .14em; }
#profil td:nth-child(2) { font-weight: 900; font-size: 15px; }
#profil td:nth-child(3) { font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
#profil tr.ici td:first-child { color: ${J}; }
#profil tr.ici td:first-child::after { content: none; }
#profil ol { list-style: none; padding: 0; counter-reset: rn; }
#profil li { counter-increment: rn; display: flex; align-items: baseline; gap: 12px; padding: 6px 0 5px; font-style: italic; border-bottom: 1px solid rgba(255,255,255,.12); }
#profil li::before { content: counter(rn, decimal-leading-zero); flex: none; min-width: 1.9em; font-weight: 900; font-size: 11px; color: rgba(255,255,255,.5); }
#profil li b { font-weight: 900; font-size: 15px; }
#profil li i { font-style: italic; font-weight: 800; letter-spacing: .12em; }
#profil li span { flex: 1; text-align: right; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
#profil li.v { counter-increment: none; font-weight: 700; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; border: 0; }
#profil li.v::before { content: none; }
#profil .b { max-width: 440px; margin: 22px auto 0; }
#profil p { margin-top: 16px; font-weight: 700; font-style: italic; font-size: 10px; letter-spacing: .22em; }
@media (max-height: 460px) {
  /* téléphone tenu en paysage : fin de partie resserrée, Murphy se tait à l'écran pendant qu'un panneau est ouvert, le titre du monde descend sous le compteur */
  #runover { padding-bottom: 10px; }
  #runover .pan { padding: 10px 24px 0; } #runover .h { gap: 4px; } #runover .h img.nb3 { width: min(170px, 46%); } #runover .h .nb3t { font-size: 24px; }
  #runover .h i { font-size: 9px; } #runover .s { margin: 2px 0 0; font-size: 34px; text-shadow: 0 3px 0 rgba(0,0,0,.6); } #runover .nb { margin: 4px auto 2px; padding: 3px 14px 2px; font-size: 10px; }
  #runover .w { margin: 3px 0 5px; font-size: 10px; } #runover .l div { padding: 3px 0 2px 16px; } #runover .l span { font-size: 11px; } #runover .l b { font-size: 14px; }
  #runover .b { margin-top: 10px; } #runover button { padding: 10px 6px 9px; } #runover .k { margin: 7px 0 7px; font-size: 9px; } #runover .bar { margin: 0 -24px; }
  html.ecran #sub { visibility: hidden; }
  #monde { top: 32%; }
  #monde img.nb3 { width: min(40vw, 64dvh); }
  #monde .s { margin-top: 6px; letter-spacing: .12em; }
  #hint { bottom: max(14px, env(safe-area-inset-bottom)); max-width: 57vw; font-size: 9px; letter-spacing: .055em; }
}
@media (min-height: 461px) and (max-height: 820px) and (min-aspect-ratio: 1/1) {
  /* écran de bureau peu haut : la fin de partie remonte un peu, la réplique de Murphy tient dessous sans mordre sur le panneau */
  #runover { padding-bottom: 96px; }
}
@media (max-width: 1000px) and (min-aspect-ratio: 1/1) {
  /* écran étroit en paysage : le titre de la radio monte en haut à gauche, il ne recouvre plus l'indication ni Murphy */
  #radio { top: calc(max(12px, env(safe-area-inset-top)) + 46px); bottom: auto; }
}
@media (max-width: 810px) and (min-aspect-ratio: 1/1) {
  #score { left: calc(max(12px, env(safe-area-inset-left)) + 16vw); padding: 0 4px; width: 32vw; }
  #sc-total { font-size: clamp(20px, 4.4vw, 28px); }
  #sc-nom { display: none; }
  #sc-label { margin-top: 3px; font-size: 9px; }
  #radio { top: calc(max(12px, env(safe-area-inset-top)) + 59px); }
  #radio b { font-size: 12px; }
}
@media (max-aspect-ratio: 1/1) {
  /* portrait : le compteur passe sous la rangée de boutons ; en bas, de bas en haut : indication, radio, Murphy */
  #score { top: calc(max(12px, env(safe-area-inset-top)) + 54px); }
  #radio { bottom: calc(max(18px, env(safe-area-inset-bottom)) + 54px); }
  #sub { bottom: calc(max(18px, env(safe-area-inset-bottom)) + 112px); }
  #monde { top: 34%; }
  #runover { padding-bottom: 24vh; }
}
@media (max-width: 720px), (max-aspect-ratio: 4/3) {
  #profil .tot { gap: 10px; } #top li { gap: 9px; padding: 7px 4px 5px; } #top li b { min-width: 5.4em; font-size: 15px; } #top li::before { min-width: 2.1em; font-size: 11px; }
  #top li span em { display: none; }
  #profil li { flex-wrap: wrap; row-gap: 0; } #profil li span { flex-basis: 100%; text-align: left; padding-left: 2.9em; }
  #hint { font-size: 10px; letter-spacing: .1em; padding: 7px 16px 5px; }
  #runover button, #profil button { font-size: 11px; letter-spacing: .1em; }
}
`;

// Pose la feuille de style (une fois). À appeler après « new Niveaux » : elle reprend ses couleurs et ses animations (nb3in) et affine son titre écrit.
export function installerLibre() {
  const d = document;
  if (d.getElementById('libre-css')) return;
  const st = d.createElement('style'); st.id = 'libre-css'; st.textContent = CSS; d.head.appendChild(st);
}
// <<< UI-LIBRE
