// >>> MONDES ambiance du monde choisi (vagues de la baie la nuit, vent d'altitude, vent du désert)
import { MONDE } from './monde.js';
// >>> COMPLET les 15 mondes ont un réglage (avant : 4 seulement, AMB valait undefined ailleurs → NaN dans le son, la page plantait dès que le son tournait)
const AMB = { cote: 1, neon: 0.5, alpes: 0, canyon: 0, brume: 0, neige: 0.25, lagon: 1, port: 0.6, automne: 0, sel: 0, terrasses: 0.2, braise: 0.8, centre: 0.5, aurore: 0.3 }[MONDE.id] ?? 0.5,
  VENT_AMB = { cote: 0, neon: 0, alpes: [0.20, 0.50], canyon: [0.22, 0.40], brume: [0.18, 0.45], neige: [0.12, 0.40], automne: [0.14, 0.45], sel: [0.26, 0.45], terrasses: [0.12, 0.45], aurore: [0.22, 0.40] }[MONDE.id] || 0;
// <<< COMPLET
// <<< MONDES
// Son du jeu : de vrais bruitages (fichiers dans sons/), mixés et pilotés par la conduite, et la voix de l'IA de bord.
// Le moteur est fait de boucles à régime fixe, classées par leur hauteur mesurée (sons.json), fondues entre elles et
// accordées à la hauteur voulue ; une boucle de ralenti prend le relais à l'arrêt.
// Tout démarre au premier geste (règle des navigateurs). Sans fichiers, le jeu reste muet plutôt que de synthétiser.

const MOTEURS = ['moteur_bas', 'moteur_moyen', 'moteur_haut'];
const HAUTEUR = { moteur_ralenti: 112, moteur_bas: 112, moteur_moyen: 84, moteur_haut: 243 };     // grave dominant de chaque boucle, en Hz (secours)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Éviter de réécrire à chaque image les mêmes automations Web Audio.
const targets = new WeakMap();
function glide(param, value, time, tau, epsilon = 0.001) {
  const last = targets.get(param);
  if (last === value || (value !== 0 && Math.abs(last - value) < epsilon)) return;
  targets.set(param, value);
  param.setTargetAtTime(value, time, tau);
}
// Ajustements des prises d'origine d'après leur niveau dans les 200 premières ms.
const TRIM = {
  choc_fort_1: 0.85, choc_fort_2: 0.91, choc_fort_3: 1.12,
  choc_moyen_2: 0.8, verre_1: 1.33, verre_2: 0.75, klaxon_1: 0.61,
};
// Temps du premier retour et niveau. Pas de boucle de réinjection.
const EARLY = { canyon: [0.19, 0.23], port: [0.086, 0.17], neon: [0.054, 0.12], cote: [0.074, 0.08] };
// La radio de bord : morceaux originaux, lus en flux.
// Dix morceaux gardés après écoute par un modèle audio : vrai funk et disco d'époque (les séries jugées « trop pop » par Lovis sont retirées).
const RADIO = [['radio_14', 'Twelve Inch Sunrise'], ['radio_13', 'Tailpipe Funk'], ['radio_18', 'One Take Jam'], ['radio_15', 'Coast Highway'],
  ['radio_20', 'Squelch Avenue'], ['radio_21', 'Getaway Groove'], ['radio_22', 'Glitterball Express'], ['radio_17', 'Night Shift Boogie'],
  ['radio_19', 'After Hours'], ['radio_6', 'Velvet Strings']];
// >>> RADIO4 les morceaux de la quatrième série (src/radio_plus.js, vide tant qu'ils ne sont pas générés) se glissent après les trois premiers :
// on les entend vite, sans changer le début de la liste.
import RADIO_PLUS from './radio_plus.js';
RADIO.splice(3, 0, ...RADIO_PLUS);
// <<< RADIO4
const STATION = 'Low Sun FM';

export class Sound {
  constructor() {
    this.ctx = null; this.muted = false; this.pret = false;
    this.buf = {}; this.voix = {}; this.sacs = {};
    this.slow = 1; this.slowVu = 1; this.grind = 0; this.skid = 0; this.steam = 0; this.fire = 0;
    this.world = null; this.onSub = null; this.voixOn = true;
    this.rpm = 900; this.charge = 0; this.rapport = 0;
    this.actifs = [];
    this.mobile = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.maxEffects = this.mobile ? 12 : 22;
    this.lastSample = Object.create(null);
    this.hitAt = -Infinity;
    this.voixLibre = 0; this.voixProchaine = 0; this.derniereVoix = 0; this.attente = 22; this.aParle = false;
    this.tV200 = -1e9; this.vHaut = -1e9; this.vPrec = 0; this.tPet = 0; this.tCoup = {};
    this.radioOn = true; this.radioI = Math.floor(Math.random() * 5);      // on commence par l'un des cinq mieux notés
    this.onRadio = null; this.voixFin = 0; this.radioRate = 1;
  }

  start() {
    if (this.ctx) return this.resume();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try { ctx = this.ctx = new AC(); }
    catch { return; } // Plus de contexte audio disponible. Réessayer au prochain geste.
    this.resume(); // Safari mobile peut démarrer suspendu, même dans le geste.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.master.connect(comp); comp.connect(ctx.destination);
    // le monde (moteur, route, chocs) passe par un filtre qui s'étouffe au ralenti ; la voix et les effets de film restent nets
    this.monde = ctx.createGain(); this.mondeLP = ctx.createBiquadFilter(); this.mondeLP.type = 'lowpass'; this.mondeLP.frequency.value = 20000; this.mondeLP.Q.value = 0.5;
    // Le moteur et la radio s'écartent brièvement au premier choc. La tôle et
    // le verre gardent des aigus même lorsque le reste du monde ralentit.
    this.bed = ctx.createGain();
    this.monde.connect(this.mondeLP); this.mondeLP.connect(this.bed); this.bed.connect(this.master);
    this.hits = ctx.createGain();
    this.hitLP = ctx.createBiquadFilter(); this.hitLP.type = 'lowpass';
    this.hitLP.frequency.value = 18000; this.hitLP.Q.value = 0.6;
    this.hits.connect(this.hitLP); this.hitLP.connect(this.master);
    const reflection = EARLY[MONDE.id];
    if (reflection && ctx.createDelay) {
      const delay = ctx.createDelay(0.25), wall = ctx.createBiquadFilter(), amount = ctx.createGain();
      delay.delayTime.value = reflection[0]; amount.gain.value = reflection[1];
      wall.type = 'lowpass'; wall.frequency.value = MONDE.id === 'port' ? 3600 : 1900;
      this.hitLP.connect(delay); delay.connect(wall); wall.connect(amount); amount.connect(this.master);
    }
    this.film = ctx.createGain(); this.film.connect(this.master);
    // la voix de l'ordinateur de bord : pleine et proche, à peine colorée par l'habitacle (Lovis la veut « vraiment super réaliste »)
    this.voixIn = ctx.createGain(); this.voixIn.gain.value = 1.25;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3000; pk.Q.value = 0.8; pk.gain.value = 1.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 11000;
    this.voixIn.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(this.master);
    this.charger().catch(e => console.warn('sons : ' + e));
    // radio de bord : un autoradio (pas d'extrêmes), lancé dans le geste lui-même, sinon les téléphones refusent
    if (this.radioOn) try {
      const el = this.radioEl = new Audio();
      el.preload = 'auto'; el.crossOrigin = 'anonymous';
      el.preservesPitch = false; el.webkitPreservesPitch = false; el.mozPreservesPitch = false;      // au ralenti, le morceau descend comme une bande qui freine
      const src = ctx.createMediaElementSource(el);
      const rhp = ctx.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 60;
      this.radioLP = ctx.createBiquadFilter(); this.radioLP.type = 'lowpass'; this.radioLP.frequency.value = 14000; this.radioLP.Q.value = 0.5;
      this.radioG = ctx.createGain(); this.radioG.gain.value = 0;
      src.connect(rhp); rhp.connect(this.radioLP); this.radioLP.connect(this.radioG); this.radioG.connect(this.bed);
      el.addEventListener('ended', () => this.radioSuivant());
      this.radioJoue(this.radioI);
    } catch (e) { this.radioEl = null; }      // MUSIQUE : un contexte qui refuse la radio (essais hors navigateur) ne casse plus le son
  }

  radioJoue(i) {
    const el = this.radioEl;
    if (!el) return;
    this.radioI = ((i % RADIO.length) + RADIO.length) % RADIO.length;
    el.src = 'sons/radio/' + RADIO[this.radioI][0] + '.mp3';
    el.playbackRate = this.radioRate = 1;
    const p = el.play();
    if (p && p.catch) p.catch(() => {});
    if (this.onRadio) this.onRadio(RADIO[this.radioI][1], STATION);
  }
  radioSuivant() { if (this.radioEl && this.radioOn) this.radioJoue(this.radioI + 1); }

  async charger() {
    const ctx = this.ctx;
    const r = await fetch('sons/sons.json');
    if (!r.ok) throw new Error('liste des sons introuvable');
    const M = this.manifeste = await r.json();
    const lire = async (f) => { const a = await (await fetch('sons/' + f + '?v=' + (M.version || 1))).arrayBuffer(); return await new Promise((ok, ko) => ctx.decodeAudioData(a, ok, ko)); };
    const noms = [...M.boucles, ...M.coups];
    let next = 0;
    await Promise.all(Array.from({length: this.mobile ? 3 : 6}, async () => {
      while (next < noms.length) {
        const n = noms[next++];
        try {
          const b = await lire(n + '.mp3');
          this.buf[n] = M.boucles.includes(n) ? this.boucle(b) : b;
        } catch { console.warn('son manquant : ' + n); }
      }
    }));
    this.demarrer();
    this.pret = true; this.tPret = ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, ctx.currentTime, 0.6);
    // Une réplique prête par catégorie, deux décodeurs au maximum. Après
    // la lecture on libère le tampon et on prépare une réplique différente.
    if (!this.voixOn) return;
    this.decode = lire;
    this.waiting = Object.keys(M.voix);
    this.decoding = 0;
    this.prepareVoices();
  }

  prepareVoices() {
    while (this.decoding < 2 && this.waiting.length) {
      const cat = this.waiting.shift();
      const list = this.manifeste.voix[cat];
      if (!list.length || this.voix[cat]) continue;
      let bag = this.sacs[cat];
      if (!bag?.length) {
        bag = this.sacs[cat] = list.slice();
        for (let i = bag.length-1; i > 0; i--) {
          const k = Math.floor(Math.random()*(i+1));
          [bag[i],bag[k]] = [bag[k],bag[i]];
        }
      }
      const item = bag.pop();
      this.decoding++;
      this.decode(item.f).then(b => {
        this.voix[cat] = {b,t:item.t};
      }).catch(() => {
        if (bag.length) this.waiting.push(cat);
      }).finally(() => {
        this.decoding--;
        this.prepareVoices();
      });
    }
  }

  // Rend un son parfaitement bouclable : la fin est fondue dans le début (les fichiers compressés ont toujours un petit blanc aux extrémités).
  boucle(b, xf = 0.32, rogne = 0.045) {
    const sr = b.sampleRate, a = Math.round(rogne * sr), X = Math.round(Math.min(xf, b.duration * 0.25) * sr), M = b.length - 2 * a, L = M - X;
    if (L < sr * 0.5) return b;
    const out = this.ctx.createBuffer(b.numberOfChannels, L, sr);
    for (let c = 0; c < b.numberOfChannels; c++) {
      const s = b.getChannelData(c), d = out.getChannelData(c);
      d.set(s.subarray(a, a + L));
      for (let i = 0; i < X; i++) { const t = i / X; d[i] = s[a + i] * Math.sqrt(t) + s[a + L + i] * Math.sqrt(1 - t); }
    }
    return out;
  }

  demarrer() {
    const ctx = this.ctx, M = this.manifeste;
    const piste = (nom, sortie) => {
      if (!this.buf[nom]) return null;
      const s = ctx.createBufferSource(); s.buffer = this.buf[nom]; s.loop = true;
      const g = ctx.createGain(); g.gain.value = 0;
      s.connect(g); g.connect(sortie); s.start(0, Math.random() * s.buffer.duration);
      return { s, g };
    };
    this.motLP = ctx.createBiquadFilter(); this.motLP.type = 'lowpass'; this.motLP.frequency.value = 2500; this.motLP.Q.value = 0.6;
    this.motG = ctx.createGain(); this.motG.gain.value = 0.62;
    this.motLP.connect(this.motG); this.motG.connect(this.monde);
    // hauteur réelle de chaque boucle : le générateur ne respecte pas un régime demandé, on se fie à la mesure
    this.moteurs = MOTEURS.map(n => ({ n, p: piste(n, this.motLP), f: (M.f0 && M.f0[n]) || HAUTEUR[n] })).filter(m => m.p).sort((x, y) => x.f - y.f);
    this.ralenti = piste('moteur_ralenti', this.motLP);
    this.vent = piste('vent_route', this.monde);
    this.amb = piste('ambiance', this.master);
    /* >>> MONDES */ if (VENT_AMB) this.ventAmb = piste('vent_route', this.master); /* <<< MONDES */
    this.criss = piste('crissement', this.monde);
    this.racle = piste('raclement', this.monde);
    this.vap = piste('vapeur', this.monde);
    this.feu = piste('feu', this.monde);
  }

  // Un bruitage ponctuel. Les queues sont atténuées en temps réel, même au
  // ralenti, pour qu'une série de contacts n'accumule pas les résonances.
  play(nom, { gain = 1, rate = 1, pan = 0, endPan = pan, sortie = 'monde', dans = 0,
             hold = 0, offset = 0, priority = sortie === 'film' ? 2 : 0 } = {}) {
    const ctx = this.ctx, b = this.buf[nom];
    if (!ctx || !b || ctx.state !== 'running' || gain <= 0) return null;
    const now = ctx.currentTime, t = now + dans;
    if (this.actifs.length >= this.maxEffects) {
      let i = -1, lowest = priority;
      for (let j = 0; j < this.actifs.length && lowest > 0; j++) {
        if (this.actifs[j].priority < lowest) { i = j; lowest = this.actifs[j].priority; }
      }
      if (i < 0) return null;
      const old = this.actifs.splice(i, 1)[0];
      old.g.gain.cancelScheduledValues(now);
      old.g.gain.setTargetAtTime(0, now, 0.006);
      old.s.stop(now + 0.03);
    }
    const s = ctx.createBufferSource(); s.buffer = b;
    const monde = sortie !== 'film';
    s.playbackRate.value = rate * (monde ? this.q() : 1);
    const g = ctx.createGain();
    const level = gain * (TRIM[nom] || 1);
    g.gain.value = offset ? 0 : level;
    if (offset) g.gain.setTargetAtTime(level, t, 0.009);
    if (hold) g.gain.setTargetAtTime(0, t + hold, hold * 0.45);
    s.connect(g);
    let fin = g;
    if ((pan || endPan) && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      if (pan !== endPan) p.pan.setTargetAtTime(clamp(endPan, -1, 1), t + 0.04, 0.14);
      g.connect(p); fin = p;
    }
    fin.connect(sortie === 'impact' ? this.hits : monde ? this.monde : this.film);
    const active = { s, g, rate, monde, priority };
    this.actifs.push(active);
    s.onended = () => {
      const i = this.actifs.indexOf(active);
      if (i >= 0) this.actifs.splice(i, 1);
      s.disconnect(); g.disconnect();
      if (fin !== g) fin.disconnect();
      s.onended = null;
    };
    s.start(t, Math.min(offset, b.duration * 0.45));
    if (hold) s.stop(t + hold * 4);
    return s;
  }
  q() { return 0.42 + 0.58 * this.slowVu; }
  un(base, n) {
    // Garder un seul tirage, même si la prise précédente retombe.
    let i = Math.floor(Math.random() * n);
    if (i === this.lastSample[base]) i = (i + 1) % n;
    this.lastSample[base] = i;
    return `${base}_${1 + i}`;
  }

  // L'éclair est placé au contact dans le repère du monde. Le projeter sur
  // la droite de la caméra pour suivre également les contrechamps.
  impactPan() {
    const crash = this.world?.crash, cam = crash?.camRef;
    const light = crash?.lum?.[crash.lum.length - 1];
    if (!cam || !light || light.t > 0.02) return 0;
    const dx = light.x - this.world.origin.x - cam.pos[0], dz = light.z - this.world.origin.z - cam.pos[2];
    return clamp((dx * cam.r[0] + dz * cam.r[2]) / (2 + Math.hypot(dx, dz) * cam.tanX), -0.78, 0.78);
  }

  // Laisser passer l'attaque sans interrompre les boucles ni les voix.
  duck(t, k) {
    this.hitAt = t;
    this.bed.gain.cancelScheduledValues(t);
    this.bed.gain.setTargetAtTime(1 - 0.48 * k, t, 0.012);
    this.bed.gain.setTargetAtTime(1, t + 0.12, 0.21);
  }
  // Événements du module de crash : 'choc' (k de 0 à 1), 'frotte', 'tonneau'.
  event(kind, k = 0.5, pan = 0) {
    if (!this.pret) return;
    const t = this.ctx.currentTime, r = 0.92 + Math.random() * 0.16;
    const libre = (cle, ecart) => { if (t - (this.tCoup[cle] || -9) < ecart) return false; this.tCoup[cle] = t; return true; };
    // EXPLOSION : une voiture qui explose (k : force de 0 à 1). Le grondement reste net même au ralenti.
    if (kind === 'explosion') {
      if (!libre('explosion', 0.5)) return;
      pan ||= this.impactPan();
      this.duck(t, k);
      this.play(this.un('explosion', 2), { gain: 0.34 + 0.5 * k, rate: 0.94 + Math.random() * 0.12,
        pan: pan * 0.65, endPan: pan * 0.3, sortie: 'film', priority: 3, hold: 0.57 });
      this.play('debris', { gain: 0.72 * k, rate: 0.85, pan, endPan: -pan * 0.5,
        sortie: 'impact', dans: 0.48, hold: 0.36 });
      return;
    }
    if (kind === 'frotte') { if (libre('frotte', 0.22)) this.play('choc_leger_2', { gain: 0.35 + 0.4 * k, rate: r, pan }); return; }
    if (kind === 'tonneau') { if (libre('tonneau', 0.18)) this.play(this.un('tonneau', 2), { gain: 0.5 + 0.5 * k, rate: r, pan }); return; }
    const piece = kind === 'piece' || kind === 'roue';
    const spread = (r - 1) * 8;
    if (k >= 0.62) {
      if (!libre('fort', 0.30)) return;
      pan ||= this.impactPan();
      this.duck(t, k);
      // Corps au centre, projection latérale du verre, puis une pluie de
      // débris plus lointaine. Le grave reste ancré quand la caméra pivote.
      const body = this.un('choc_fort', 3);
      this.play(body, { gain: 0.78 + 0.36 * k, rate: r * (1.09 - 0.14 * k), pan, sortie: 'impact',
        priority: 3, hold: body === 'choc_fort_1' ? 0.32 : 0.48 });
      this.play(this.un('verre', 2), { gain: 0.55 * k, rate: 2.09 - r, pan: pan * 0.6 + spread * 0.4,
        endPan: pan + spread, sortie: 'impact', priority: 1, hold: 0.25, dans: 0.035 + Math.random() * 0.075 });
      this.play('debris', { gain: 0.64 * k, rate: r, pan: pan - spread * 0.8, endPan: -pan * 0.55,
        sortie: 'impact', hold: 0.37, dans: 0.19 + 0.15 * k });
    } else if (k >= 0.30) {
      if (!libre('moyen', 0.16)) return;
      pan ||= piece ? spread : this.impactPan();
      this.play(this.un('choc_moyen', 2), { gain: piece ? 0.36 : 0.49 + 0.48 * k, rate: r * (piece ? 1.23 : 1),
        pan, sortie: 'impact', hold: 0.22, priority: piece ? 0 : 1 });
      if (k > 0.45 && Math.random() < 0.6) this.play(this.un('verre', 2), { gain: 0.38 * k, rate: r,
        pan: pan + spread * 0.5, sortie: 'impact', hold: 0.18, dans: 0.05 });
    } else if (libre('leger', 0.12)) {
      this.play(this.un('choc_leger', 2), { gain: (0.34 + 0.92 * k) * (piece ? 0.76 : 1),
        rate: r * (piece ? 1.15 : 1), pan: pan || spread * (piece ? 1 : 0.4), hold: 0.17 });
    }
  }

  // Une réplique de l'IA de bord. force : passe devant le délai de bavardage (jamais par-dessus une autre réplique).
  say(cat, force = false) {
    const ctx = this.ctx;
    if (!this.pret || !this.voixOn || !ctx || ctx.state !== 'running') return false;
    const l = this.voix[cat];
    if (!l) return false;
    const t = ctx.currentTime;
    if (t < this.voixLibre || (!force && t < this.voixProchaine)) return false;
    if (!this.aParle && cat !== 'debut') return false;            // le mot d'accueil d'abord
    this.voix[cat] = null;
    this.waiting.unshift(cat);
    this.prepareVoices();
    this.play('carillon', { gain: 0.35, sortie: 'film' });
    const s = ctx.createBufferSource(); s.buffer = l.b; s.connect(this.voixIn);
    s.onended = () => { s.disconnect(); s.onended = null; };
    s.start(t + 0.42);
    const dur = l.b.duration;
    this.voixFin = t + 0.42 + dur;
    this.voixLibre = t + 0.42 + dur + 2.2; this.voixProchaine = this.voixLibre + 8; this.derniereVoix = this.voixLibre;
    // le monde se fait discret pendant qu'elle parle
    this.monde.gain.cancelScheduledValues(t);
    this.monde.gain.setTargetAtTime(0.5, t + 0.2, 0.12);
    this.monde.gain.setTargetAtTime(1, t + 0.42 + dur, 0.35);
    this.hits.gain.cancelScheduledValues(t);
    this.hits.gain.setTargetAtTime(0.74, t + 0.32, 0.07);
    this.hits.gain.setTargetAtTime(1, this.voixFin, 0.19);
    if (this.onSub) setTimeout(() => this.onSub(l.t, dur + 0.5), 380);
    return true;
  }

  update(dt, p, gas, brake = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.pret) return;
    const t = ctx.currentTime, v = p.v;
    // --- ralenti : tout le monde sonore descend et s'étouffe, avec un effet de film à l'entrée et à la sortie
    const sl = this.slow === undefined ? 1 : this.slow;
    if (sl < 0.6 && this.slowVu >= 0.6) this.play('ralenti_entree', {
      gain: t - this.hitAt < 0.4 ? 0.24 : 0.34, sortie: 'film', dans: 0.075, hold: 0.57 });
    if (sl > 0.8 && this.slowVu <= 0.8) this.play('ralenti_sortie', { gain: 0.45, sortie: 'film' });
    this.slowVu = sl;
    const q = this.q();
    glide(this.mondeLP.frequency, sl < 0.98 ? 500 + 9000 * sl * sl : 20000, t, 0.08, 10);
    glide(this.hitLP.frequency, 3600 + 14400 * sl, t, 0.11, 10);
    for (const a of this.actifs) if (a.monde) glide(a.s.playbackRate, a.rate * q, t, 0.05);
    // --- radio : discrète sous la voix, étouffée et ralentie pendant le ralenti
    if (this.radioEl) {
      glide(this.radioG.gain, this.radioOn ? 0.86 * (t < this.voixFin ? 0.30 : 1) * (0.7 + 0.3 * sl) : 0, t, 0.18);
      glide(this.radioLP.frequency, sl < 0.98 ? 700 + 9000 * sl * sl : 14000, t, 0.1, 10);
      const rr = Math.round((0.55 + 0.45 * sl) * 50) / 50;
      if (rr !== this.radioRate) { this.radioRate = rr; try { this.radioEl.playbackRate = rr; } catch (e) { /* rien */ } }
    }
    // --- moteur : régime tiré de la vitesse et du rapport
    const gears = [0, 17, 31, 47, 76];
    let gi = 0;
    while (gi < 3 && v > gears[gi + 1]) gi++;
    const frac = clamp((v - gears[gi]) / (gears[gi + 1] - gears[gi]), 0, 1);
    const cible = v < 0.8 ? 880 + gas * 900 : (gi === 0 ? 1100 : 2300) + frac * (gi === 0 ? 5200 : 4000) + gas * 250;
    this.rpm += (cible - this.rpm) * (1 - Math.exp(-dt * (cible < this.rpm ? 7 : 11)));
    const chargeCible = brake > 0 ? 0 : (gas > 0 ? 1 : (v > 2 ? 0.34 : 0.12));
    const avant = this.charge;
    this.charge += (chargeCible - this.charge) * (1 - Math.exp(-dt * 9));
    if (gi !== this.rapport) { this.rapport = gi; this.motG.gain.setValueAtTime(0.32, t); this.motG.gain.setTargetAtTime(0.62, t + 0.05, 0.09); }
    // pétarade quand on lâche les gaz à haut régime
    if (avant > 0.8 && chargeCible < 0.5 && this.rpm > 4200 && t - this.tPet > 4 && Math.random() < 0.6) { this.tPet = t; this.play('petarade', { gain: 0.5, dans: 0.12 }); }
    // hauteur voulue : elle monte avec le régime, d'environ 95 Hz au ralenti à 420 Hz en haut du compte-tours
    const cible2 = 95 * Math.pow(clamp(this.rpm, 600, 7000) / 900, 0.765);
    const E = this.moteurs, lr = Math.log(cible2);
    const wR = this.ralenti ? clamp(1 - v / 5, 0, 1) * (1 - 0.75 * this.charge) : 0;
    if (this.ralenti) {
      glide(this.ralenti.g.gain, wR * 0.9, t, 0.08);
      glide(this.ralenti.s.playbackRate, clamp(0.94 + (this.rpm - 880) / 2600, 0.9, 1.45) * q, t, 0.05);
    }
    for (let i = 0; i < E.length; i++) {
      const l0 = Math.log(E[i].f), bas = i > 0 ? Math.log(E[i - 1].f) : -1e9, haut = i < E.length - 1 ? Math.log(E[i + 1].f) : 1e9;
      let w = lr <= l0 ? (i === 0 ? 1 : clamp((lr - bas) / (l0 - bas), 0, 1)) : (i === E.length - 1 ? 1 : clamp((haut - lr) / (haut - l0), 0, 1));
      w = Math.sqrt(w) * (1 - 0.85 * wR);
      glide(E[i].p.g.gain, w * (0.42 + 0.58 * this.charge), t, 0.05);
      glide(E[i].p.s.playbackRate, clamp(cible2 / E[i].f, 0.55, 1.95) * q, t, 0.045);
    }
    glide(this.motLP.frequency, 1100 + this.charge * 9500 + frac * 2500, t, 0.07, 6);
    // --- route, vent, bord de mer
    const k = clamp(v / 72, 0, 1);
    if (this.vent) {
      glide(this.vent.g.gain, Math.pow(k, 1.5) * 0.46, t, 0.2);
      glide(this.vent.s.playbackRate, (0.75 + 0.5 * k) * q, t, 0.2);
    }
    if (this.amb) glide(this.amb.g.gain, 0.40 * (1 - 0.62 * k) * AMB, t, 0.5);
    if (this.ventAmb) {
      glide(this.ventAmb.g.gain, VENT_AMB[0] * (1 - 0.5 * k), t, 0.5);
      glide(this.ventAmb.s.playbackRate, VENT_AMB[1] * q, t, 0.3);
    }
    const glisse = Math.max(Math.min(0.56, Math.abs(p.slip || 0) * 2.1), clamp((p.scrape || 0) * 0.07, 0, 0.3), brake > 0.5 && v > 12 ? 0.32 * Math.min(1, v / 30) : 0, this.skid || 0);
    if (this.criss) {
      glide(this.criss.g.gain, glisse, t, 0.06);
      glide(this.criss.s.playbackRate, (0.9 + 0.25 * k) * q, t, 0.1);
    }
    if (this.racle) {
      glide(this.racle.g.gain, clamp(this.grind || 0, 0, 1) * 0.8, t, 0.06);
      glide(this.racle.s.playbackRate, q, t, 0.1);
    }
    if (this.vap) glide(this.vap.g.gain, clamp(this.steam || 0, 0, 1) * 0.5, t, 0.3);
    if (this.feu) {
      glide(this.feu.g.gain, clamp(this.fire || 0, 0, 1) * 0.7, t, 0.25);
      glide(this.feu.s.playbackRate, q, t, 0.1);
    }
    // --- les autres voitures qu'on croise ou qu'on double : un souffle qui passe du bon côté
    const W = this.world;
    let frole = false;
    if (W && W.traffic) for (const c of W.traffic) {
      const ds = c.s - p.s, d0 = c._ds;
      c._ds = ds;
      if (d0 === undefined || (d0 > 0) === (ds > 0) || Math.abs(ds) > 12 || c.body) continue;
      const dd = c.d - p.d, dv = Math.abs(v - c.cur * c.dir);
      if (Math.abs(dd) > 6 || dv < 9) continue;
      // Les deux enregistrements culminent à 0,50 s. Entrer juste avant
      // le souffle et l'écarter à l'oreille du côté où la voiture disparaît.
      const side = clamp(dd / 3, -1, 1);
      this.play(this.un('passage', 2), { gain: clamp(dv / 70, 0.15, 0.8) * clamp(1.4 - Math.abs(dd) / 5, 0.3, 1),
        rate: clamp(0.8 + dv / 90, 0.8, 1.5), pan: side * 0.4, endPan: side, offset: 0.35, hold: 0.26 });
      if (Math.abs(dd) < 2.35 && dv > 16) frole = true;
    }
    // --- les conducteurs bloqués derrière un accident s'impatientent
    if (W && W.traffic && t - (this.tKlaxon || 0) > 2.5) for (const c of W.traffic) {
      if (c.body || c.cur > 1.2 || c.v < 5 || Math.abs(c.s - p.s) > 45) continue;
      if (Math.random() < 0.012) { this.tKlaxon = t; this.play(this.un('klaxon', 2), { gain: clamp(0.5 - Math.abs(c.s - p.s) / 110, 0.12, 0.5), rate: 0.92 + Math.random() * 0.2, pan: clamp((c.d - p.d) / 4, -1, 1) }); break; }
    }
    // --- l'IA de bord
    if (this.voixOn) {
      if (!this.aParle && t - this.tPret > 2.4) this.aParle = this.say('debut', true) || t - this.tPret > 8;
      if (frole && this.slowVu > 0.95) this.say('frole');
      if (v > 55.5 && this.vPrec <= 55.5 && t - this.tV200 > 45) { if (this.say('vitesse')) this.tV200 = t; }
      if (v > 28) this.vHaut = t;
      if (v < 1.5 && brake > 0.5 && t - this.vHaut < 3.5) { this.vHaut = -1e9; this.say('frein'); }
      if (v > 8 && this.slowVu > 0.95 && t - this.derniereVoix > this.attente) { if (this.say('calme')) this.attente = 26 + Math.random() * 20; }
    }
    this.vPrec = v;
  }

  setMuted(m) {
    this.muted = m;
    if (!m) this.resume();
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.1);
  }
  suspend() {
    if (this.ctx?.state === 'running') this.ctx.suspend()?.catch(() => {});
    this.radioEl?.pause();
  }
  resume() {
    if (!this.ctx || this.muted || this.ctx.state === 'closed') return;
    if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {});
    if (this.radioOn && this.radioEl?.paused) this.radioEl.play()?.catch(() => {});
  }
}
