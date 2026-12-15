// Petits outils WebGL2 : programmes, cibles de rendu, matrices.

// Envoyer toutes les compilations et liaisons avant la première lecture synchrone.
// Une même étape (p. ex. le sommet des passes plein écran) ne compile qu'une fois.
const batches = new WeakMap();
export function beginPrograms(gl) {
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  batches.set(gl, { completion: ext?.COMPLETION_STATUS_KHR, programs: [], vs: new Map(), fs: new Map() });
}
function compile(gl, type, src, cache) {
  if (cache.has(src)) return cache.get(src);
  const sh = gl.createShader(type);
  if (!sh) throw new Error('Could not allocate a WebGL shader');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  cache.set(src, sh);
  return sh;
}
function checkShader(gl, sh, name, stage) {
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || '';
    const lines = (gl.getShaderSource(sh) || '').split('\n');
    const m = /ERROR: \d+:(\d+)/.exec(log);
    let ctx = '';
    if (m) {
      const n = +m[1];
      ctx = lines.slice(Math.max(0, n - 4), n + 2).map((l, i) => (Math.max(0, n - 4) + i + 1) + ': ' + l).join('\n');
    }
    throw new Error(`Shader ${name} ${stage}\n${log}\n${ctx}`);
  }
}

export async function finishPrograms(gl, capture = false) {
  const { programs, completion, vs, fs } = batches.get(gl);
  batches.delete(gl);
  gl.flush();
  try {
    // En capture, les minuteries et RAF peuvent être gelées jusqu'à __ready.
    // Le contrôle LINK_STATUS suffit alors, y compris sans extension.
    const nextFrame = () => new Promise(resolve => setTimeout(resolve, 8));
    let slice = performance.now();
    const limit = slice + 30000;
    for (const pr of programs) {
      if (!capture && completion != null) {
        while (performance.now() < limit && !gl.getProgramParameter(pr.p, completion)) {
          if (gl.isContextLost()) throw new Error('WebGL context lost');
          await nextFrame();
          slice = performance.now();
        }
      }
      pr.reflect();
      if (!capture && performance.now() - slice > 8 && pr !== programs[programs.length - 1]) {
        await nextFrame();
        slice = performance.now();
      }
    }
  } finally {
    for (const pr of programs) {
      gl.detachShader(pr.p, pr.vert);
      gl.detachShader(pr.p, pr.frag);
      pr.vert = pr.frag = null;
    }
    for (const sh of vs.values()) gl.deleteShader(sh);
    for (const sh of fs.values()) gl.deleteShader(sh);
  }
}

export class Program {
  constructor(gl, vs, fs, name) {
    this.gl = gl;
    this.name = name;
    const batch = batches.get(gl);
    const p = this.p = gl.createProgram();
    if (!p) throw new Error('Could not allocate WebGL program ' + name);
    this.vert = compile(gl, gl.VERTEX_SHADER, vs, batch.vs);
    this.frag = compile(gl, gl.FRAGMENT_SHADER, fs, batch.fs);
    gl.attachShader(p, this.vert);
    gl.attachShader(p, this.frag);
    gl.linkProgram(p);
    batch.programs.push(this);
  }
  reflect() {
    const {gl, p, name} = this;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      checkShader(gl, this.vert, name, 'VS');
      checkShader(gl, this.frag, name, 'FS');
      throw new Error(`Link ${name}: ${gl.getProgramInfoLog(p)}`);
    }
    this.u = Object.create(null);
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const base = info.name.replace(/\[0\]$/, '');
      this.u[base] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size };
    }
  }
  use() { this.gl.useProgram(this.p); return this; }
  has(name) { return !!this.u[name]; }
  set(name, a, b, c, d) {
    const u = this.u[name];
    if (!u) return this;
    const gl = this.gl;
    const arr = a !== null && typeof a === 'object';
    switch (u.type) {
      case gl.FLOAT: arr ? gl.uniform1fv(u.loc, a) : gl.uniform1f(u.loc, a); break;
      case gl.FLOAT_VEC2: arr ? gl.uniform2fv(u.loc, a) : gl.uniform2f(u.loc, a, b); break;
      case gl.FLOAT_VEC3: arr ? gl.uniform3fv(u.loc, a) : gl.uniform3f(u.loc, a, b, c); break;
      case gl.FLOAT_VEC4: arr ? gl.uniform4fv(u.loc, a) : gl.uniform4f(u.loc, a, b, c, d); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, a); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, a); break;
      default: gl.uniform1i(u.loc, a);
    }
    return this;
  }
}

export function makeTexture(gl, w, h, { internal, format, type, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, data = null, mips = false }) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (data === null && !mips) gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
  else gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}

// Cible de rendu couleur, avec tampon de profondeur en option.
export function makeTarget(gl, w, h, fmt, depth = false) {
  const tex = makeTexture(gl, w, h, fmt);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let rb = null, depthTex = null;
  if (depth === 'tex') {
    // PROFONDEUR : la profondeur dans une texture, pour le flou de mise au point
    depthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
  } else if (depth) {
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  }
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fb, rb, depthTex, w, h, ok };
}

export function freeTarget(gl, t) {
  if (!t) return;
  gl.deleteTexture(t.tex);
  gl.deleteFramebuffer(t.fb);
  if (t.rb) gl.deleteRenderbuffer(t.rb);
  if (t.depthTex) gl.deleteTexture(t.depthTex);
}

// --- matrices 4×4 en colonnes ---
export function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
  return out;
}

// Vue à partir d'une base orthonormée (droite, haut, avant) et d'une position.
export function viewFromBasis(out, r, u, f, p) {
  out[0] = r[0]; out[4] = r[1]; out[8] = r[2];   out[12] = -(r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
  out[1] = u[0]; out[5] = u[1]; out[9] = u[2];   out[13] = -(u[0] * p[0] + u[1] * p[1] + u[2] * p[2]);
  out[2] = -f[0]; out[6] = -f[1]; out[10] = -f[2]; out[14] = (f[0] * p[0] + f[1] * p[1] + f[2] * p[2]);
  out[3] = 0; out[7] = 0; out[11] = 0; out[15] = 1;
  return out;
}

export function mul4(out, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export const v3 = {
  norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; },
  dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
};
