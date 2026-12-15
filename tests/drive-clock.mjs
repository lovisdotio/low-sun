// Exerce la boucle de jeu et les commandes ordinaires, hors mode de capture.
import assert from 'node:assert/strict';
import { boot, key } from './sandbox.mjs';

const touch = process.argv[2] === 'touch';
const route = touch ? 'monde=cote&s0=1690' : 'monde=neon&s0=300';
const { crash, world, input, gl } = await boot(
  route + '&mode=crash&d0=5.45&tilt=0&radio=0&voix=0', touch, true
);
if (touch) gl.canvas.fire('pointerdown', { pointerId: 1, clientX: 180 });
else key('ArrowUp');

let now = 1000, speed = world.p.v, contact = 0, slowest = 1;
const impact = crash.onImpact;
crash.onImpact = (a,b,...rest) => {
  if (!contact && (a === crash.pb || b === crash.pb)) contact = crash.tReal;
  return impact(a,b,...rest);
};
for (let i=0; i<900; ++i) {
  // Une légère irrégularité d'affichage ne doit pas produire 1 puis 3
  // pas de conduite, au lieu de 2 et 2, sur un écran à 60 Hz.
  const hz = [60,120,30][Math.floor(i/24)%3], before = crash.tReal;
  if (i) now += 1000/hz;
  globalThis.raf(now + (i%2 ? 0.42 : 0));
  assert(Math.abs(crash.tReal - before - 1/hz) < 1e-8, 'cadence irrégulière à '+hz+' Hz');
  if (!contact) {
    assert.equal(input.gas, 1);
    assert(world.p.v >= speed - 1e-6, 'vitesse en baisse à plein gaz');
    assert.equal(crash.ts, 1);
    assert.equal(crash.slowHold, 0);
    assert(!crash.cam.on);
    speed = world.p.v;
  } else {
    slowest = Math.min(slowest, crash.ts);
    if (crash.tReal - contact > 0.55) break;
  }
}
assert(contact > 1 && crash.cam.on && slowest < 0.5);
crash.clearAll();
assert.equal(crash.ts, 1);
assert.equal(crash.slowHold, 0);
assert.equal(crash.slowRun, 0);
assert(!crash.cam.on);
console.log(route, 'contact', contact.toFixed(3), 'ralenti', slowest.toFixed(3));
