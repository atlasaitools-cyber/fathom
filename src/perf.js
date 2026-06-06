// Performance guard: adapt the render resolution if frame time drifts high.
// Smoothness > richness — drop quality before dropping frames.
import * as gl from './gl.js';

let slow=0, fast=0;
export function guard(dt){ if(!gl.isAvailable()) return;
  if(dt>0.032){ slow++; fast=0; } else if(dt<0.018){ fast++; slow=0; } else { slow=0; fast=0; }
  const q=gl.getQuality();
  if(slow>24 && q>gl.QMIN){ gl.setQuality(Math.max(gl.QMIN, q-0.1)); slow=0; }
  else if(fast>150 && q<1.0){ gl.setQuality(Math.min(1.0, q+0.06)); fast=0; }
}
