// Pilote la vraie boucle RAF avec des durées contrôlées. Le GPU est simulé.
import assert from 'node:assert/strict';
import {boot,draws} from './sandbox.mjs';
const profile=process.argv[2] || 'touch';
const fixed=profile==='fixed';
const {T,crash}=await boot('demo=0&monde=neon&radio=0&voix=0&tilt=0'+(fixed?'&scale=.72':''),profile!=='desktop',true);
let t=0;
function step(n,ms){
  for(let i=0;i<n;i++) globalThis.raf(t+=ms);
}
step(5,1000/60);
const start=T.scene.w;
step(1,88); step(5,1000/60);
assert.equal(T.scene.w,start,'Une pause ponctuelle ne doit pas dégrader l’image');
step(4,33);
assert.equal(T.scene.w,start,'Attendre cinq images lentes consécutives');
step(1,33);
const down=T.scene.w;
if(fixed) assert.equal(start,down);
else assert(down<start,'Réduire la résolution sous 200 ms en cas de surcharge à 30 Hz');
step(3,33);
assert.equal(T.scene.w,down,'Laisser au GPU le temps de se stabiliser');
step(50,33);
const floor=T.scene.w;
const before=draws.faces;
step(6,33);
assert.equal(draws.faces-before,fixed?12:6);
assert.equal(T.scene.w,fixed?start:Math.round(globalThis.game.gl.canvas.width*.25)*2);
assert.equal(crash.ts,1);
step(90,1000/60);
assert.equal(T.scene.w,floor,'Éviter les changements de taille répétés');
console.log('OK ·',profile,'· rendu',start,down,floor,'· horloge normale');
