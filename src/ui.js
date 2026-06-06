// Presentational layer: scroll reveals, pointer-glow cursor, sweep label, email capture,
// and the two 2D-canvas overlays (motes of travel + the heart-rhythm trace).
import { REDUCE, lowPower, $ } from './env.js';

const TAU = 6.2831853;

export function init(formEndpoint){
  initReveal();
  cur = $('cursor');
  initMotes();
  initRhythm();
  initForm(formEndpoint);
}

/* ── reveal-on-scroll ── */
function initReveal(){
  const io = new IntersectionObserver((es)=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.16});
  document.querySelectorAll('.reveal').forEach((el,i)=>{ el.style.transitionDelay=(i%6*0.06)+'s'; io.observe(el); });
}

/* ── soft pointer-follow glow ── */
let cur;
export function cursorTo(x,y){ if(cur){ cur.style.left=x+'px'; cur.style.top=y+'px'; } }
export function cursorPress(down){ if(cur) cur.style.opacity = down ? '.8' : '.5'; }


/* ── email capture ── */
function initForm(formEndpoint){
  const emailForm=$('emailForm'), emailInput=$('emailInput');
  emailForm.addEventListener('submit', async e=>{ e.preventDefault(); const v=emailInput.value.trim();
    if(!v||v.indexOf('@')<1){ emailInput.focus(); return; }
    try{ if(formEndpoint) await fetch(formEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:v})}); }catch(err){}
    emailForm.outerHTML='<div class="thanks">you’re on the list. breathe well.</div>'; });
}

/* ── motes: light streaming past you (sense of travel) ── */
let mc, mx, moteSprite; const motes=[];
const MOTE_N = lowPower ? 42 : 78;
function initMotes(){
  mc=$('motes'); mx=mc.getContext('2d');
  // pre-rendered glow sprite (cheap to draw, no per-frame shadowBlur)
  moteSprite=document.createElement('canvas'); moteSprite.width=moteSprite.height=32;
  const sgx=moteSprite.getContext('2d'); const grd=sgx.createRadialGradient(16,16,0,16,16,16);
  grd.addColorStop(0,'rgba(255,236,196,1)'); grd.addColorStop(0.4,'rgba(248,210,150,0.55)'); grd.addColorStop(1,'rgba(248,210,150,0)');
  sgx.fillStyle=grd; sgx.fillRect(0,0,32,32);
  for(let i=0;i<MOTE_N;i++) motes.push({a:Math.random()*6.283, r:Math.random(), s:0.25+Math.random()*0.9});
  resizeMotes();
}
export function resizeMotes(){ if(!mc) return; const d=Math.min(devicePixelRatio||1,1.5); mc.width=innerWidth*d; mc.height=innerHeight*d; mx.setTransform(d,0,0,d,0,0); }
export function motesDraw(dt, dep, tiltX, tiltY){ if(REDUCE||!mx) return;
  const w=innerWidth, h=innerHeight, cxp=w/2+tiltX*40, cyp=h/2+tiltY*40, R=Math.max(w,h)*0.8;
  mx.clearRect(0,0,w,h); const spd=0.05+0.55*dep; mx.globalCompositeOperation='lighter';
  for(const p of motes){ p.r+=dt*spd*p.s; if(p.r>1.25){ p.r=0.02; p.a=Math.random()*6.283; }
    const rad=p.r*R, x=cxp+Math.cos(p.a)*rad, y=cyp+Math.sin(p.a)*rad, sz=(1.4+p.r*7.0)*(0.6+0.6*dep), al=Math.min(1,p.r*1.5)*(0.30+0.5*dep);
    mx.globalAlpha=al; mx.drawImage(moteSprite, x-sz, y-sz, sz*2, sz*2); }
  mx.globalAlpha=1; mx.globalCompositeOperation='source-over';
}

/* ── heart-rhythm trace (descent) — fixed ring buffer: O(1)/frame, no shift, no realloc ── */
let rc, rx, hrPhase=0; const RN=240, rbuf=new Float32Array(RN); let rcount=0, rhead=0;
function initRhythm(){ rc=$('rhythm'); rx=rc.getContext('2d'); resizeRhythm(); }
export function resizeRhythm(){ if(!rc) return; const d=Math.min(devicePixelRatio||1,2); rc.width=innerWidth*d; rc.height=74*d; rx.setTransform(d,0,0,d,0,0); }
export function rhythmPush(dt, coherence){ hrPhase+=dt*0.1*TAU; rbuf[rhead]=Math.sin(hrPhase)*coherence+(Math.random()*2-1)*(1-coherence)*0.9; rhead=(rhead+1)%RN; if(rcount<RN) rcount++; }
export function rhythmPushRaw(v){ rbuf[rhead]=Math.max(-1,Math.min(1,v)); rhead=(rhead+1)%RN; if(rcount<RN) rcount++; }   // real measured sample (PPG)
export function rhythmDraw(coherence){ const w=innerWidth, h=74; rx.clearRect(0,0,w,h); if(rcount<2) return; rx.lineWidth=1.5;
  const g=rx.createLinearGradient(0,0,w,0); g.addColorStop(0,'rgba(184,156,255,.9)'); g.addColorStop(0.5,'rgba(143,230,221,.95)'); g.addColorStop(1,'rgba(244,207,134,.95)');
  rx.strokeStyle=g; rx.shadowColor='rgba(184,156,255,0.6)'; rx.shadowBlur=10+14*coherence; rx.beginPath();   // prism trace
  const start=(rhead-rcount+RN)%RN;
  for(let i=0;i<rcount;i++){ const v=rbuf[(start+i)%RN], x=i/(RN-1)*w, y=h*0.5-v*(h*0.3); i?rx.lineTo(x,y):rx.moveTo(x,y); } rx.stroke(); }
