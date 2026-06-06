// WebGL: context, program, the fullscreen draw. Owns the adaptive quality fraction.
import VERT from './descent.vert?raw';
import FRAG from './descent.frag?raw';
import { lowPower, $ } from './env.js';

const DPR = Math.min(devicePixelRatio || 1, 2.5);   // honor the screen's real pixel density → HD
export const QMIN = 0.6;                             // floor for the quality fraction

let gl = null, glc = null, prog = null, U = null, ok = false;
let dpr = lowPower ? 0.85 : 1.0;                     // dpr = quality fraction of native (1.0 = full HD)

function compile(ty, src){
  const s = gl.createShader(ty);
  gl.shaderSource(s, src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
  return s;
}

// build (or rebuild, after a GPU context loss) the program, geometry, and uniform map
function buildPipeline(){
  prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl);
  gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  U = { res:gl.getUniformLocation(prog,'u_res'), time:gl.getUniformLocation(prog,'u_time'),
        breath:gl.getUniformLocation(prog,'u_breath'), coh:gl.getUniformLocation(prog,'u_coh'),
        dep:gl.getUniformLocation(prog,'u_dep'), tilt:gl.getUniformLocation(prog,'u_tilt'),
        voice:gl.getUniformLocation(prog,'u_voice') };
}

export function initGL(){
  glc = $('gl');
  try{ gl = glc.getContext('webgl') || glc.getContext('experimental-webgl'); }catch(e){}
  if(!gl){ document.body.classList.add('nogl'); glc.style.display = 'none'; return false; }
  // survive GPU context loss (mobile backgrounding, driver resets) instead of going black forever
  glc.addEventListener('webglcontextlost', e=>{ e.preventDefault(); ok=false; }, false);
  glc.addEventListener('webglcontextrestored', ()=>{ buildPipeline(); ok=true; glc.width=0; resize(); }, false);
  buildPipeline();
  ok = true;
  resize();
  return true;
}

export function isAvailable(){ return ok; }
export function getQuality(){ return dpr; }
export function setQuality(v){ dpr = v; resize(); }

export function resize(){
  if(!ok) return;
  const w = Math.floor(innerWidth * DPR * dpr), h = Math.floor(innerHeight * DPR * dpr);
  if(w === glc.width && h === glc.height) return;   // skip redundant (expensive) backbuffer realloc
  glc.width = w; glc.height = h;
  gl.viewport(0, 0, w, h);
}

// one fullscreen pass; scalar args (no per-frame object allocation)
export function render(time, breath, coh, dep, tiltX, tiltY, voice){
  if(!ok) return;
  gl.uniform2f(U.res, glc.width, glc.height);
  gl.uniform1f(U.time, time);
  gl.uniform1f(U.breath, breath);
  gl.uniform1f(U.coh, coh);
  gl.uniform1f(U.dep, dep);
  gl.uniform2f(U.tilt, tiltX, tiltY);
  gl.uniform1f(U.voice, voice);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
