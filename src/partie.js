// >>> PARTIE fin de partie rapide, profil du joueur et records, gardés sur l'appareil (localStorage).
// Écran « Run over » : score, meilleur crash, voitures, tonneaux, badge de record du monde courant ; RESTART (Entrée, Espace, A, clic),
// CHANGE WORLD, PROFILE ; Échap / B : continuer ; sans action, nouvelle course au bout de AUTO secondes (barre fine).
// Écran « Profile / Records » : nom du joueur (même clé que le classement : pilotage.nom), records par monde, dernières parties, totaux.
// Toutes les minuteries suivent l'horloge du jeu (frame(dt)) : la capture image par image reste déterministe.

import { logo } from './ui_libre.js';      // UI-LIBRE titres en image

const CLE = 'pilotage-profil-v1', NRUNS = 20, AUTO = 6;
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
const duree = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(s % 60).padStart(2, '0')}` : `${s} s`; };
const jour = (t) => { try { return new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }); } catch { return ''; } };

function vide() {
  return { v: 1, best: {}, runs: [], tot: { parties: 0, dist: 0, autos: 0, tours: 0, objets: 0, temps: 0 }, reglages: {} };
}
// Lecture robuste : JSON abîmé ou stockage indisponible → profil vide, le jeu continue.
export function lireProfil() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(CLE) || 'null'); } catch { o = null; }
  const p = vide();
  if (!o || typeof o !== 'object') return p;
  if (o.best && typeof o.best === 'object') for (const [k, b] of Object.entries(o.best)) if (b && +b.s > 0) p.best[k] = { s: +b.s, t: +b.t || 0, a: +b.a || 0, r: +b.r || 0, c: +b.c || 0 };
  if (Array.isArray(o.runs)) p.runs = o.runs.filter(r => r && typeof r === 'object' && Number.isFinite(+r.s)).slice(0, NRUNS);
  if (o.tot && typeof o.tot === 'object') for (const k of Object.keys(p.tot)) p.tot[k] = Number.isFinite(+o.tot[k]) ? +o.tot[k] : 0;
  if (o.reglages && typeof o.reglages === 'object') p.reglages = o.reglages;
  /* >>> NIVEAUX records et médailles des carrefours de crash */ if (o.niveaux && typeof o.niveaux === 'object') p.niveaux = o.niveaux; /* <<< NIVEAUX */
  return p;
}

export class Partie {
  // h : { score, crash, world, sound, MONDE, MONDES, isTouch, restart(), changerMonde(), classement() }
  constructor(h) {
    Object.assign(this, h);
    this.p = lireProfil();
    this.ro = null; this.pr = null;          // éléments des deux écrans
    this.ouvert = false; this.profilOuvert = false;
    this.t = 0; this.i = 0;                  // temps écoulé sur l'écran de fin, bouton choisi
    this.tPartie = 0; this.distPartie = 0; this.tSauve = 0;
    this.score.mondeId = this.MONDE.id; this.score.mondeNom = this.MONDE.nom;
    this.score.onRunOver = (r) => this.finPartie(r);
    this.score.onNom = () => this.majNom();
    this.construire();
    this.majNom();
    addEventListener('pagehide', () => this.sauver());
  }
  // réglages gardés : son coupé, morceau de la radio, voix de Murphy, mode (crash ou balade) ; rendus au chargement par main.js
  suivreReglages() {
    const s = this.sound, R = this.p.reglages;
    const n = { muet: !!s.muted, radio: s.radioI | 0, voix: !!s.voixOn, mode: this.crash.on ? 'crash' : 'normal' };
    let ch = false;
    for (const k in n) if (R[k] !== n[k]) { R[k] = n[k]; ch = true; }
    if (ch) this.tSauve = 9.5;      // écrit à la prochaine demi-seconde
  }

  sauver() { try { localStorage.setItem(CLE, JSON.stringify(this.p)); } catch { /* stockage indisponible */ } }
  reglage(k, v) { if (this.p.reglages[k] === v) return; this.p.reglages[k] = v; this.sauver(); }

  construire() {
    const d = document;
    // nom du joueur, discret, sous le score
    const sb = d.getElementById('score');
    if (sb) { this.nomEl = d.createElement('div'); this.nomEl.id = 'sc-nom'; sb.insertBefore(this.nomEl, d.getElementById('sc-serie')); }
    // écran de fin
    const ro = this.ro = d.createElement('div');
    ro.id = 'runover';
    ro.innerHTML = `<div class="pan"><div class="h">${logo('titre_runover', 'RUN OVER')}<i></i></div>
      <div class="s"></div><div class="nb">New best</div><div class="w"></div>
      <div class="l"></div>
      <div class="b"><button data-a="restart" class="pri">Restart</button><button data-a="world">Change world</button><button data-a="profile">Profile</button></div>
      <div class="k"></div><div class="bar"><div></div></div></div>`;
    ro.querySelector('.k').textContent = this.isTouch ? 'Tap Restart · tap outside to keep driving' : 'Enter / A restart · ←→ choose · Esc / B keep driving';
    this.btns = [...ro.querySelectorAll('button')];
    this.btns.forEach((b, k) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.i = k; this.agir(); });
      b.addEventListener('pointerenter', () => { this.i = k; this.majBoutons(); });
    });
    ro.addEventListener('pointerdown', (e) => { if (e.target === ro) { e.preventDefault(); e.stopPropagation(); this.fermer(); } });
    d.body.appendChild(ro);
    // profil et records
    const pr = this.pr = d.createElement('div');
    pr.id = 'profil';
    pr.innerHTML = `<div class="pan"><h2>${logo('titre_profile', 'PROFILE')}</h2>
      <div class="n"><span>Driver</span><input maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"></div>
      <div class="tot"></div>
      <div class="cols"><div><h3>Best per world</h3><table class="rec"></table></div><div><h3>Last runs</h3><ol class="runs"></ol></div></div>
      <div class="b"><button data-a="close" class="pri">Close</button><button data-a="top">World top 100</button></div>
      <p></p></div>`;
    pr.querySelector('p').textContent = this.isTouch ? 'Tap the name to edit it' : 'P / Esc / B close · L local top 100 · LB on a gamepad';
    const inp = this.inp = pr.querySelector('input');
    for (const ev of ['keydown', 'keyup', 'pointerdown', 'touchstart']) inp.addEventListener(ev, (e) => e.stopPropagation());
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') inp.blur(); });
    inp.addEventListener('input', () => {
      const v = inp.value.replace(/[^A-Za-z0-9 _.-]/g, '').slice(0, 12);
      if (v !== inp.value) inp.value = v;
      if (v.trim().length >= 2) { this.score.nom = v.trim(); try { localStorage.setItem('pilotage.nom', this.score.nom); } catch { /* rien */ } this.majNom(); }
    });
    this.pbtns = [...pr.querySelectorAll('.b button')];
    this.pbtns.forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.agirProfil(b.dataset.a); }));
    pr.addEventListener('pointerdown', (e) => { if (e.target === pr) { e.preventDefault(); this.fermerProfil(); } });
    d.body.appendChild(pr);

    // clavier : enregistré avant l'écran de choix du monde (phase de capture) pour garder Échap et Entrée quand un écran est ouvert
    addEventListener('keydown', (e) => {
      if (document.activeElement === this.inp) return;
      if (this.ouvert) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.repeat) return;
        if (e.key === 'Enter' || e.key === ' ') this.agir();
        else if (e.key === 'Escape' || e.key === 'Backspace') this.fermer();
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) this.bouger(-1);
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'Tab') this.bouger(1);
        else if (e.key === 'p' || e.key === 'P') { this.fermer(); this.ouvrirProfil(); }
        else if (e.key === 'r' || e.key === 'R') { this.i = 0; this.agir(); }
        return;
      }
      if (this.profilOuvert) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.repeat) return;
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'Enter' || e.key === ' ' || e.key === 'Tab') this.fermerProfil();
        else if (e.key === 'l' || e.key === 'L') this.agirProfil('top');
        return;
      }
      if ((e.key === 'p' || e.key === 'P') && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); this.ouvrirProfil(); }
    }, true);
  }

  majNom() {
    const b = this.p.best[this.MONDE.id];
    if (this.nomEl) this.nomEl.textContent = this.score.nom + (b ? ' · best ' + fmt(b.s) : '');
    if (this.inp && document.activeElement !== this.inp) this.inp.value = this.score.nom;
  }

  // appelé par Score.finDePartie (même image que la remise sur la route)
  finPartie(r) {
    const P = this.p, id = this.MONDE.id, now = Date.now();
    const ancien = P.best[id] ? P.best[id].s : 0;
    const nouveau = r.pts > 0 && r.pts > ancien;
    if (nouveau) P.best[id] = { s: r.pts, t: now, a: r.autos, r: r.tours, c: r.best };
    if (r.pts > 0 || r.autos > 0) {
      P.runs.unshift({ s: r.pts, m: id, t: now, c: Math.round(r.best), a: r.autos, r: r.tours, o: r.objets, d: Math.round(this.tPartie) });
      P.runs.length = Math.min(P.runs.length, NRUNS);
    }
    P.tot.parties++; P.tot.autos += r.autos; P.tot.tours += r.tours; P.tot.objets += r.objets;
    this.sauver();
    this.majNom();
    const run = { ...r, nouveau, ancien, d: this.tPartie };
    this.tPartie = 0; this.distPartie = 0;
    if (r.pts > 0 || r.autos > 0) this.ouvrir(run);
  }
  ouvrir(run) {
    const ro = this.ro;
    ro.querySelector('.h i').textContent = this.MONDE.nom;
    ro.querySelector('.s').textContent = fmt(run.pts);
    ro.classList.toggle('record', run.nouveau);
    ro.querySelector('.nb').textContent = run.ancien > 0 ? `New best · was ${fmt(run.ancien)}` : 'New best';
    const w = ro.querySelector('.w');
    w.textContent = this.score.nom + (run.nouveau || !run.ancien ? '' : ` · best ${fmt(run.ancien)}`);
    const l = ro.querySelector('.l');
    l.innerHTML = '';
    const lignes = [['Best crash', fmt(run.best)], [run.autos === 1 ? 'Car wrecked' : 'Cars wrecked', run.autos], [run.tours === 1 ? 'Roll' : 'Rolls', run.tours]];
    if (run.objets) lignes.push(['Things smashed', run.objets]);
    if (run.max > 0) lignes.push(['Biggest hit', Math.round(run.max * 3.6) + ' km/h']);
    for (const [k, v] of lignes) { const d = document.createElement('div'); d.innerHTML = '<span></span><b></b>'; d.firstChild.textContent = k; d.lastChild.textContent = v; l.appendChild(d); }
    this.i = 0; this.majBoutons();
    this.t = 0; this.ouvert = true;
    ro.classList.add('on');
    this.majEcran();
    this.score.classement(false);
  }
  fermer() { this.ouvert = false; this.ro.classList.remove('on'); this.majEcran(); }
  majEcran() { document.documentElement.classList.toggle('ecran', this.ouvert || this.profilOuvert); }
  majBoutons() { this.btns.forEach((b, k) => b.classList.toggle('sel', k === this.i)); }
  bouger(s) { this.i = (this.i + s + this.btns.length) % this.btns.length; this.majBoutons(); }
  agir() {
    const a = this.btns[this.i].dataset.a;
    this.fermer();
    if (a === 'restart') this.restart();
    else if (a === 'world') this.changerMonde();
    else this.ouvrirProfil();
  }

  ouvrirProfil() {
    this.fermer();
    this.score.classement(false);
    this.remplirProfil();
    this.profilOuvert = true; this.pr.classList.add('on'); this.majEcran();
  }
  fermerProfil() { this.profilOuvert = false; this.pr.classList.remove('on'); this.majEcran(); if (document.activeElement === this.inp) this.inp.blur(); }
  basculerProfil() { if (this.profilOuvert) this.fermerProfil(); else this.ouvrirProfil(); }
  agirProfil(a) { this.fermerProfil(); if (a === 'top') this.classement(); }

  remplirProfil() {
    const P = this.p, pr = this.pr;
    this.inp.value = this.score.nom;
    const T = P.tot;
    const tot = [['Runs', fmt(T.parties)], ['Play time', duree(T.temps)], ['Distance', (T.dist / 1000).toFixed(T.dist < 100000 ? 1 : 0) + ' km'], ['Cars wrecked', fmt(T.autos)], ['Rolls', fmt(T.tours)], ['Things smashed', fmt(T.objets)]];
    const tb = pr.querySelector('.tot'); tb.innerHTML = '';
    for (const [k, v] of tot) { const d = document.createElement('div'); d.innerHTML = '<b></b><span></span>'; d.firstChild.textContent = v; d.lastChild.textContent = k; tb.appendChild(d); }
    const rec = pr.querySelector('.rec'); rec.innerHTML = '';
    for (const m of this.MONDES) {
      const b = P.best[m.id], tr = document.createElement('tr');
      tr.innerHTML = '<td></td><td></td><td></td>';
      if (m.id === this.MONDE.id) tr.className = 'ici';
      tr.children[0].textContent = m.nom;
      tr.children[1].textContent = b ? fmt(b.s) : '—';
      tr.children[2].textContent = b ? `${b.a || 0} cars · ${jour(b.t)}` : '';
      rec.appendChild(tr);
    }
    const ol = pr.querySelector('.runs'); ol.innerHTML = '';
    const nom = (id) => (this.MONDES.find(m => m.id === id) || { nom: id }).nom;
    if (!P.runs.length) { const li = document.createElement('li'); li.className = 'v'; li.textContent = 'No run yet. Go break something.'; ol.appendChild(li); }
    for (const r of P.runs) {
      const li = document.createElement('li');
      li.innerHTML = '<b></b><i></i><span></span>';
      li.children[0].textContent = fmt(r.s); li.children[1].textContent = nom(r.m);
      li.children[2].textContent = `${r.a || 0} cars · ${r.r || 0} rolls · ${jour(r.t)}`;
      ol.appendChild(li);
    }
  }

  // manette : renvoie vrai si un écran de la partie a pris la main. e : fronts déjà lus par la boucle (a, b, y, lb, haut, bas, gauche, droite)
  manette(e) {
    if (this.ouvert) {
      if (e.a) this.agir(); else if (e.b) this.fermer();
      else if (e.gauche || e.haut) this.bouger(-1); else if (e.droite || e.bas) this.bouger(1);
      else if (e.lb) { this.fermer(); this.ouvrirProfil(); }
      return true;
    }
    if (this.profilOuvert) {
      if (e.a || e.b || e.lb) this.fermerProfil(); else if (e.y) this.agirProfil('top');
      return true;
    }
    if (e.lb) { this.ouvrirProfil(); return true; }
    return false;
  }

  // pendant un écran : la voiture garde sa file toute seule, sans gaz ni frein du joueur
  pilote(input) {
    if (!this.ouvert && !this.profilOuvert) return;
    const p = this.world.p, lane = p.d > 3.7 ? 5.45 : 1.95;
    input.steer = Math.max(-1, Math.min(1, (lane - p.d) * 0.22 - p.yaw * 3.2));
    input.gas = 0; input.brake = 0;
  }

  // dt : temps réel de l'image ; dtJeu : temps du jeu (ralenti compris)
  frame(dt, dtJeu) {
    const v = Math.abs(this.world.p.v || 0);
    if (!this.crash.playerDyn && v < 120) { this.p.tot.dist += v * dtJeu; this.distPartie += v * dtJeu; }
    this.p.tot.temps += dt; this.tPartie += dt;
    this.tSauve += dt;
    this.suivreReglages();
    if (this.tSauve > 10) { this.tSauve = 0; this.sauver(); }
    if (this.ouvert) {
      this.t += dt;
      const bar = this.ro.querySelector('.bar div');
      bar.style.transform = `scaleX(${Math.max(0, 1 - this.t / AUTO)})`;
      if (this.t >= AUTO) { this.i = 0; this.agir(); }
    }
  }
}
// <<< PARTIE
