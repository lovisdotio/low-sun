// Contrats du pilote graphique. Ces tests ne mesurent pas le temps GPU.
import assert from 'node:assert/strict';
import { beginPrograms, finishPrograms, Program } from '../src/glx.js';
import { visible, visibleTrees, reflectedBoxes, REFLECTION_MARGIN } from '../src/visibility.js';

async function compileTest({parallel = true, capture = false, fail = false} = {}) {
  let ready = false, links = 0, shaders = 0, released = 0, polls = 0;
  const gl = {
    getExtension: () => parallel ? {COMPLETION_STATUS_KHR: 99} : null,
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, ACTIVE_UNIFORMS: 4,
    createProgram: () => ({}), createShader: type => ({type}),
    shaderSource: (sh, src) => {sh.src = src;}, compileShader: () => shaders++,
    attachShader() {}, linkProgram: () => links++, detachShader() {}, flush() {},
    deleteShader: () => released++, isContextLost: () => false,
    getShaderParameter: sh => sh.type !== 2, getShaderSource: sh => sh.src,
    getShaderInfoLog: () => 'ERROR: 0:1: typo',
    getProgramParameter(p, key) {
      assert.equal(links, 2, 'a shader query serialized the batch');
      if (key === 99) { polls++; return ready; }
      assert(ready || !parallel || capture);
      return key === this.LINK_STATUS ? !fail : 0;
    },
  };
  beginPrograms(gl);
  new Program(gl, 'shared', 'red', 'A');
  new Program(gl, 'shared', 'blue', 'B');
  assert.equal(shaders, 3);
  const result = finishPrograms(gl, capture);
  ready = true;
  if (fail) await assert.rejects(result, /Shader A FS.*typo.*1: red/s);
  else await result;
  assert.equal(released, 3);
  assert.equal(Boolean(polls), parallel && !capture);
}
await compileTest();
await compileTest({parallel: false});
await compileTest({capture: true});
await compileTest({fail: true});

const view = {pos: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], tanX: 1, tanY: 1};
assert(visible(view, 11, 0, 10, 1));
assert(!visible(view, 0, 0, -12, 1));
const trees = new Float32Array([0,0,500,10,0,0,0,1, 0,0,-500,10,0,0,0,1]);
assert.equal(visibleTrees(view, trees, 2, new Float32Array(16)), 1);
const src = new Float32Array(3 * 16), out = new Float32Array(src.length);
for (let i=0; i<6; i++) {
  src.fill(0);
  const forward = i >> 1, side = (forward + 1) % 3;
  src[forward] = (i % 2 ? -1 : 1) * 500;
  src[side] = 500 + 2 * REFLECTION_MARGIN;
  src[16 + forward] = -src[forward];
  src[32 + forward] = -src[forward];
  src[32 + 7] = 24; // rail animé
  assert.equal(reflectedBoxes(i, view.pos, src, 3, out), 2);
  assert.equal(out[forward], src[forward]);
  assert.equal(out[16 + 7], 24);
}
console.log('OK · shader batch · async/fallback/capture/error · 6 reflection faces · tree visibility');
