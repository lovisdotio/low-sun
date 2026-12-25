// node tests/wheel.mjs · simulation locale, sans SDK ni réseau
import assert from 'node:assert/strict'
import {boot, key} from './sandbox.mjs'
import {drive, screen, view, choose} from '../wheel/controls.mjs'

const sample = (x, gas, brake, ...pressed) => {
  const buttons = Array(16).fill(0)
  buttons[7] = gas
  buttons[6] = brake
  for (const i of pressed) buttons[i] = 1
  return drive({axes:[x,0], buttons})
}
const zero = {steer:0, gas:0, brake:0}
assert.deepEqual(sample(.14,.04,.04), zero)
assert.deepEqual(sample(-1,.6,0), {steer:-1, gas:.6, brake:0})
assert.deepEqual(sample(0,1,0,1,15), {steer:1, gas:0, brake:1})
assert.equal(view('drive').modes[0], 'wheel')
assert.equal(view('drive').playerLabel, view('title').playerLabel)

const game = await boot('demo=1', false, true)
let now = 0
function tick(n=1) {
  while (n--) raf(now+=1000/60)
}
tick(4)
assert(game.demo.on)
game.wheel = sample(.8,1,0)
tick(12)
assert(!game.demo.on && game.input.gas === 1 && game.world.p.yaw > 0)
game.wheel = sample(.9,1,.9)
tick(16)
assert(game.input.gas === 0 && game.world.p.slip > .1)
const before = game.time
game.wheel = {...zero, paused:true}
tick(30)
assert.equal(game.time, before)
assert.deepEqual(game.input, zero)
game.wheel = sample(0,0,0,0)
tick()
assert.equal(game.input.gas, 1)
key(' ')
tick()
assert.equal(game.input.gas, 0)
assert.equal(game.input.brake, 1)
key(' ','keyup')
game.wheel = null
tick()
assert.deepEqual(game.input, zero)

game.score.unranked = true
game.score.casse(100, 'Test')
game.score.finDePartie()
assert.equal(localStorage.getItem('pilotage.top'), null)
assert.equal(localStorage.getItem('pilotage.record'), null)
assert.equal(screen(window), 'over')
choose(window,'over','Retry')
assert.equal(screen(window), 'drive')
assert.equal(game.score.total, 0)
assert.equal(game.world.p.v, game.world.cruise)
console.log('OK · phone · demo · steering · drift · pause · local controls · unranked retry')
