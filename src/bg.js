// Landing background renderer — the liquid-glass scales field (scales.frag).
// A separate, tiny WebGL context from the descent field (gl.js) so it can't destabilise it.
import VERT from './descent.vert?raw';
import FRAG from './scales.frag?raw';
import { $, lowPower } from './env.js';

const DPR = Math.min(devicePixelRatio || 1, 2);
const q = lowPower ? 0.7 : 0.9;                 // calm bg → modest resolution
let gl=null, glc=null, prog=null, U=null, ok=false;

function sh(ty, src){ const s=gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('[bg]', gl.getShaderInfoLog(s)); return s; }

export function init(){
  glc=$('bg'); if(!glc) return false;
  try{ gl=glc.getContext('webgl')||glc.getContext('experimental-webgl'); }catch(e){}
  if(!gl) return false;
  prog=gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const pl=gl.getAttribLocation(prog,'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl,2,gl.FLOAT,false,0,0);
  U={res:gl.getUniformLocation(prog,'u_res'), time:gl.getUniformLocation(prog,'u_time'), ptr:gl.getUniformLocation(prog,'u_ptr')};
  ok=true; resize(); return true;
}
export function isAvailable(){ return ok; }
export function resize(){ if(!ok) return; const w=Math.floor(innerWidth*DPR*q), h=Math.floor(innerHeight*DPR*q);
  if(w===glc.width && h===glc.height) return; glc.width=w; glc.height=h; gl.viewport(0,0,w,h); }
export function render(time, px, py){ if(!ok) return;
  gl.uniform2f(U.res, glc.width, glc.height); gl.uniform1f(U.time, time); gl.uniform2f(U.ptr, px, py);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
