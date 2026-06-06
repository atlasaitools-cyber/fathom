import { REDUCE, $ } from './env.js';
import * as gl from './gl.js';
import * as audio from './audio.js';
import * as attune from './attune.js';
import * as perf from './perf.js';
import * as ui from './ui.js';
import * as pulse from './pulse.js';
import * as bg from './bg.js';

/* ─── CONFIG: fill before launch ───────────────────────────────────────
   MUSIC_URL     : direct URL to your Point5ive loop (CORS-enabled mp3/aac). "" = generative bed only.
   FORM_ENDPOINT : email capture endpoint (Formspree / Buttondown / ConvertKit). "" = graceful thank-you only.
   ─────────────────────────────────────────────────────────────────────── */
const MUSIC_URL="";
const FORM_ENDPOINT="";

audio.setMusicUrl(MUSIC_URL);
gl.initGL();
bg.init();                 // landing background: liquid-glass scales field
ui.init(FORM_ENDPOINT);
attune.init({ onFinish: startDescent });
pulse.init();

// power: release the audio graph when backgrounded, restore on return
document.addEventListener('visibilitychange', ()=>{ document.hidden ? audio.suspend() : audio.resumeCtx(); });
// app-ification: offline + installable (production build only — never interferes with dev hot-reload)
if(import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', ()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

/* ─── experience state ─── */
let mode='site';
let coherence=0.4, cohTarget=0.4, depth=0.12, sweepCoh=0.4;
const tilt={x:0,y:0}, tiltT={x:0,y:0}; const ptr={x:0.5,y:0.5};   // pointer/tilt 0..1 for the bg shader
let startT=0; const loadT=performance.now();
let lastW='', lumeT=0;

const IN=4, HOLD=1, OUT=6, CYC=IN+HOLD+OUT, TAU=6.2831853;
const motionScale = REDUCE ? 0.12 : 1.0;
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => x<0.5 ? 2*x*x : 1-Math.pow(-2*x+2,2)/2;
let breathWord='';   // current breath cue — module scratch, so the loop allocates no per-frame object
function breathOffset(t){ const p=t%CYC;
  if(p<IN){ breathWord='breathe in'; return ease(p/IN); }
  if(p<IN+HOLD){ breathWord='hold'; return 1; }
  breathWord='breathe out'; return 1-ease((p-IN-HOLD)/OUT); }
const bw = $('breathword');

/* ─── parallax tilt (pointer + gyro) ─── */
function onTilt(e){ if(e.gamma==null) return; tiltT.x=Math.max(-1,Math.min(1,e.gamma/30)); tiltT.y=Math.max(-1,Math.min(1,(e.beta-45)/30));
  ptr.x=0.5+tiltT.x*0.4; ptr.y=0.5-tiltT.y*0.4;
  const s=document.documentElement.style; s.setProperty('--mx',(50+tiltT.x*30)+'%'); s.setProperty('--my',(40+tiltT.y*22)+'%'); }   // landing reactivity follows device tilt
function requestGyro(){ if(REDUCE) return; try{
  if(typeof DeviceOrientationEvent!=='undefined' && typeof DeviceOrientationEvent.requestPermission==='function'){
    DeviceOrientationEvent.requestPermission().then(p=>{ if(p==='granted') addEventListener('deviceorientation', onTilt); }).catch(()=>{});
  } else if('ondeviceorientation' in window){ addEventListener('deviceorientation', onTilt); }
}catch(e){} }
if(!REDUCE){
  addEventListener('pointermove', e=>{ ui.cursorTo(e.clientX,e.clientY); tiltT.x=(e.clientX/innerWidth-0.5)*1.6; tiltT.y=(e.clientY/innerHeight-0.5)*1.6;
    ptr.x=e.clientX/innerWidth; ptr.y=1.0-e.clientY/innerHeight;
    const s=document.documentElement.style; s.setProperty('--mx',e.clientX+'px'); s.setProperty('--my',e.clientY+'px'); }, {passive:true});   // landing reactivity follows pointer/touch
  addEventListener('pointerdown', ()=>ui.cursorPress(true));
  addEventListener('pointerup', ()=>ui.cursorPress(false));
}

/* ─── resize: gl + both overlays together, debounced (coalesces the mobile URL-bar / orientation storm) ─── */
let resizeTimer; addEventListener('resize', ()=>{ clearTimeout(resizeTimer); resizeTimer=setTimeout(()=>{ gl.resize(); bg.resize(); ui.resizeMotes(); ui.resizeRhythm(); }, 120); });

/* site-mode field intensity is fixed now — the live "drag" preview is gone; the field belongs to the descent */

/* ─── transitions ─── */
function setSiteInert(on){ const s=$('site'); if(on){ s.setAttribute('aria-hidden','true'); s.inert=true; } else { s.removeAttribute('aria-hidden'); s.inert=false; } }
async function begin(){ if(mode!=='site') return; audio.setSound(true); requestGyro();
  const site=$('site');
  site.style.transition='opacity 2.2s ease, filter 2.2s ease, transform 2.4s cubic-bezier(.6,0,.2,1)';
  site.style.opacity='0'; site.style.filter='blur(16px)'; site.style.transform='scale(1.28)'; site.style.pointerEvents='none';
  setSiteInert(true);                                  // true modal: hide the page from AT + keyboard while under
  document.body.classList.add('diving');               // the field belongs to the descent — fade it in now
  window.scrollTo({top:0, behavior:'instant'});
  const ok=await audio.startMic();
  $('attHint').textContent = ok ? 'headphones recommended · chant along, or simply breathe' : 'it flows on its own · chant along, or skip';
  setTimeout(()=>startAttune(ok), 1000); }

function startAttune(micOk){ mode='attune'; coherence=0.25; depth=0.18; attune.start(micOk); }

function startDescent(){ mode='descending'; startT=performance.now(); depth=0.0; coherence=0.18;
  const descent=$('descent'); descent.classList.add('on'); descent.setAttribute('aria-hidden','false');
  $('dstatus').textContent='follow the breath. just sink.';
  $('surface').focus(); }

function surface(){ mode='site'; document.body.classList.remove('diving');
  $('descent').classList.remove('on'); $('descent').setAttribute('aria-hidden','true');
  attune.hide();
  audio.stopMic(); pulse.stop();
  const site=$('site'); site.style.opacity='1'; site.style.filter='none'; site.style.transform='none'; site.style.pointerEvents='auto';
  setSiteInert(false); $('beginBtn').focus(); }                 // restore the page + return focus to a sensible anchor

$('beginBtn').onclick=begin; $('beginBtn2').onclick=begin;
$('surface').onclick=surface;
$('sound').onclick=()=>audio.setSound(!audio.isOn());
addEventListener('keydown', e=>{ if(e.key==='Escape' && mode==='descending') surface(); });

/* ─── render loop ─── */
function loop(now){ requestAnimationFrame(loop);
  if(document.hidden) return;
  const clock=(now-loadT)/1000*motionScale;
  const dt=Math.min(0.05,(now-(loop.last||now))/1000); loop.last=now;
  perf.guard(dt);
  const vBloom=attune.tick(now);
  let br;
  if(mode==='attune'){ br=0.5+0.4*Math.sin(clock*0.4);
    coherence += ((0.3+0.6*vBloom)-coherence)*Math.min(1,dt*1.4);
    depth += (0.24-depth)*Math.min(1,dt*0.25);
  } else if(mode==='site'){ br = REDUCE ? 0.5 : 0.5+0.5*Math.sin(clock*TAU/CYC);
    cohTarget=sweepCoh; coherence += (cohTarget-coherence)*Math.min(1,dt*0.8);
    depth += (0.12+0.25*sweepCoh-depth)*Math.min(1,dt*0.3);
  } else { const t=(now-startT)/1000; br=breathOffset(t);
    if(breathWord!==lastW){ bw.textContent=breathWord; if(!REDUCE && breathWord==='breathe in'){ try{ navigator.vibrate&&navigator.vibrate(12); }catch(e){} } lastW=breathWord; }
    if(pulse.isLocked()){                               // real biofeedback: measured heart-coherence drives the sink
      coherence += (pulse.coherence()-coherence)*Math.min(1,dt*0.5);
      ui.rhythmPushRaw(pulse.waveform());               // draw the real fingertip pulse waveform
    } else {                                            // no pulse signal (also the no-camera path) → the guided ramp
      const ramp=Math.min(1,t/150);
      cohTarget=0.18+0.78*ramp*(0.82+0.18*Math.sin(t*0.21))+0.05*Math.sin(t*1.3); cohTarget=clamp01(cohTarget);
      coherence += (cohTarget-coherence)*Math.min(1,dt*0.6);
      ui.rhythmPush(dt, coherence);
    }
    depth += dt*(coherence-0.42)*0.06; depth=clamp01(depth);
    ui.rhythmDraw(coherence);
  }
  const showField = document.body.classList.contains('diving');   // descent field while diving; else the landing scales bg
  if(gl.isAvailable() && showField){ tilt.x+=(tiltT.x-tilt.x)*Math.min(1,dt*2.0); tilt.y+=(tiltT.y-tilt.y)*Math.min(1,dt*2.0);
    gl.render(clock, br, coherence, depth, tilt.x, tilt.y, vBloom); }
  else if(bg.isAvailable()){ bg.render(clock, ptr.x, ptr.y); }
  if(now-lumeT>120){ lumeT=now; const l=REDUCE?0.3:Math.min(1, coherence*0.45+vBloom*0.6+depth*0.25); document.documentElement.style.setProperty('--lume', l.toFixed(2)); }
  if(showField) ui.motesDraw(dt, depth, tilt.x, tilt.y);
  audio.update(coherence, depth, br);
}
requestAnimationFrame(loop);
