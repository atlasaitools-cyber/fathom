// Fingertip photoplethysmography (PPG) — the camera I/O layer. Rear camera + torch → mean red-channel
// of a centre ROI each frame; the pure signal math lives in ./ppg-dsp.js (unit-tested, portable to a
// native / spatial port). This is what makes "your phone's camera reads your pulse" an HONEST claim.
// Not a medical device.
import { $ } from './env.js';
import { analyze } from './ppg-dsp.js';

let video=null, cctx=null, track=null, raf=0;
let running=false, locked=false;
let red=[], rt=[];                 // rolling red-channel means + timestamps (~12s window)
let bpm=0, coh=0, wave=0;
let btn=null, bpmEl=null, onState=null;

const WIN_MS=12000, ROI=24;        // 12s analysis window; 24px sample box of a 64×64 frame

export function init(opts){ onState=(opts&&opts.onState)||null;
  btn=$('pulseBtn'); bpmEl=$('bpm');
  if(btn) btn.onclick=()=>{ running ? stop() : start(); };
}
export function isLocked(){ return locked; }
export function isRunning(){ return running; }
export function coherence(){ return coh; }     // 0..1, smoothed
export function waveform(){ return wave; }      // latest pulsatile sample, normalized ~[-1,1]

export async function start(){ if(running) return false;
  if(!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)){ flash('camera unavailable'); return false; }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:320},height:{ideal:240},frameRate:{ideal:30}}});
    track=stream.getVideoTracks()[0];
    try{ const caps=track.getCapabilities?track.getCapabilities():null; if(caps&&caps.torch) await track.applyConstraints({advanced:[{torch:true}]}); }catch(e){}   // flash hugely improves fingertip PPG
    video=document.createElement('video'); video.srcObject=stream; video.playsInline=true; video.muted=true; await video.play();
    const cv=document.createElement('canvas'); cv.width=64; cv.height=64; cctx=cv.getContext('2d',{willReadFrequently:true});
    running=true; locked=false; red=[]; rt=[]; bpm=0; coh=0; wave=0;
    setBtn('● reading… cover the camera', true); if(onState) onState('reading');
    sample();
    return true;
  }catch(e){ flash('camera unavailable'); return false; }
}

export function stop(){ if(!running && !track) return;
  running=false; locked=false; bpm=0; coh=0; wave=0;
  if(raf){ cancelAnimationFrame(raf); raf=0; }
  if(track){ try{ track.applyConstraints({advanced:[{torch:false}]}); }catch(e){} }                          // torch off
  if(video&&video.srcObject){ video.srcObject.getTracks().forEach(t=>t.stop()); video.srcObject=null; }       // privacy: release camera
  track=null; video=null; cctx=null;
  setBtn('◌ feel your pulse', false); if(bpmEl) bpmEl.textContent='';
  if(onState) onState('off');
}

function setBtn(text, pressed){ if(btn){ btn.textContent=text; btn.setAttribute('aria-pressed', pressed?'true':'false'); } }
function flash(msg){ setBtn(msg, false); setTimeout(()=>{ if(!running) setBtn('◌ feel your pulse', false); }, 2500); if(onState) onState('error'); }

function sample(){ if(!running) return; raf=requestAnimationFrame(sample);
  let mean;
  try{ cctx.drawImage(video,0,0,64,64); const o=32-(ROI>>1), d=cctx.getImageData(o,o,ROI,ROI).data;
    let s=0; for(let i=0;i<d.length;i+=4) s+=d[i]; mean=s/(d.length/4);   // mean RED channel over the centre ROI
  }catch(e){ return; }
  const now=performance.now();
  red.push(mean); rt.push(now);
  while(rt.length>2 && now-rt[0]>WIN_MS){ rt.shift(); red.shift(); }
  const r=analyze(red, rt);                              // pure DSP (src/ppg-dsp.js)
  wave=r.wave; bpm=r.bpm; locked=r.locked;
  coh += (r.cohTarget - coh)*0.05;                       // ease coherence like a breath
  if(bpmEl) bpmEl.textContent = locked ? Math.round(bpm)+' bpm' : '';
}
