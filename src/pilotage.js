// Pilotage en vol. Le couple porte sur l'axe avant de la caisse, y compris si
// elle est déjà en travers. Aucun déplacement ajouté au centre de masse.
export function steerRoll(body, steer, dt) {
  if (Math.abs(steer) <= 0.08) return;
  const r = body.R, w = body.w;
  const rollRate = w[0]*r[2] + w[1]*r[5] + w[2]*r[8];
  const direction = -Math.sign(steer);
  const torque = Math.min(1, Math.abs(steer)) * 7.6;
  const dw = direction * Math.min(torque*dt, Math.max(0, 5.6 - direction*rollRate));
  w[0] += dw*r[2]; w[1] += dw*r[5]; w[2] += dw*r[8];
}

export class Stunts {
  constructor(score) {
    this.score = score;
    this.reset();
  }
  reset() {
    this.flight = null;
    this.distance = 0;
    this.best = 0;
    this.bonus = 0;
    this.label = '';
    this.timer = 0;
    this.drift = 0;
  }
  step(crash, dt, real) {
    const p = crash.world.p, b = crash.pb;
    this.timer = Math.max(0, this.timer - real);
    if (!crash.on || crash.fadePhase) { this.flight = null; this.drift = 0; return; }
    if (!crash.playerDyn) {
      this.flight = null;
      if (Math.abs(p.slip) > 0.115 && p.v > 11) this.drift += dt*p.v;
      else if (this.drift > 0) {
        if (this.drift > 6) this.reward('Drift', this.drift, 45);
        this.drift = 0;
      }
      return;
    }
    this.drift = 0;
    if (!this.flight) {
      if (!b.air || b.tLand > 0 || b.y - crash.gAt(b.s,b.d) < 0.82) return;
      this.flight = {s:b.s,d:b.d,t:0,roll:0,ground:0};
      this.distance = 0;
    }
    const f = this.flight;
    if (b.air && !b.sleep && b.tLand <= 0) {
      f.t += dt; f.ground = 0;
      f.roll += dt*(b.R[2]*b.w[0]+b.R[5]*b.w[1]+b.R[8]*b.w[2]);
      this.distance = Math.hypot(b.s-f.s,b.d-f.d);
    } else {
      // Tolérance pour un rebond sur une autre épave.
      f.ground += dt;
      if (b.tLand <= 0 && f.ground < 0.055) return;
      if (f.t > 0.31 && this.distance > 4) {
        this.best = Math.max(this.best, this.distance);
        const turns = Math.floor(Math.abs(f.roll)/(2*Math.PI));
        this.reward(turns ? 'Air roll' : 'Big air', this.distance, 110, turns*2600);
      }
      this.flight = null;
    }
  }
  reward(title, distance, unit, extra = 0) {
    const s = this.score, m = Math.round(distance);
    if (!s.serie) {
      s.serie = {pts:0, autos:new Set(), chocs:0, tours:0, calme:0, max:0, objets:0};
      s.tonVus = s.crash.stats.tonneaux || 0;
      s.nSeries++;
    }
    const points = Math.round((m*unit + extra)*s.mult);
    s.serie.pts += points; s.serie.calme = 0;
    this.bonus += points;
    this.label = title + ' · ' + m + ' m';
    this.timer = 1.65;
    s.dire(this.label, '+' + points.toLocaleString('en-US'));
  }
}

// Le cadran ne touche au DOM que lorsque la valeur change, à 24 Hz maximum.
export function dashboard(enabled, mobile) {
  if (!enabled) return () => {};
  const root = document.getElementById('telemetry');
  const number = root.querySelector('strong'), gear = root.querySelector('b');
  const meter = root.querySelector('i'), caption = root.querySelector('em');
  let cooldown = 0;
  function write(node, next) { if (node.textContent !== next) node.textContent = next; }
  return (dt, crash, stunt, level) => {
    cooldown -= dt;
    if (cooldown > 0) return;
    cooldown = 1/24;
    const p = crash.world.p, v = p.v, air = stunt.flight && stunt.flight.t > 0.12;
    const hidden = level.bilanOuvert || level.selOuvert || level.phase === 'compte' ||
      crash.fadePhase || (crash.playerDyn && !air && !stunt.timer);
    root.hidden = !!hidden;
    if (hidden) return;
    const display = Math.round(v*3.6);
    write(number,String(display));
    const g = v < 17 ? 1 : v < 31 ? 2 : v < 47 ? 3 : 4;
    write(gear, air ? 'AIR' : p.slip && Math.abs(p.slip)>0.115 ? 'SLD' : 'D'+g);
    const label = air ? (mobile ? 'Steer to roll' : '← Roll →') + ' · ' + Math.round(stunt.distance)+' m'
      : stunt.drift>1 ? 'Drift · '+Math.round(stunt.drift)+' m' : stunt.timer ? stunt.label : '';
    write(caption, label);
    meter.style.transform = 'scaleX('+Math.min(1,display/259)+')';
    meter.style.background = p.brake > 0.5 ? '#ff5340' : '#ffff00';
  };
}
