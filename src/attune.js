// AUM attunement ritual + voice reactivity.
// A×7, U×7, M×7, then AUM 7–21; each chant blooms the field + fills a dot.
// Detection uses an adaptive noise floor (tracks room + the reference drone);
// threshold lever is baseline*1.6 + 0.02. Tap the ring is a full no-mic fallback.
import { $ } from './env.js';
import * as audio from './audio.js';

const PH = [
  {l:'A', say:'chant “aaah”', n:7, f:130.81},
  {l:'U', say:'chant “oooh”', n:7, f:174.61},
  {l:'M', say:'hum “mmm”', n:7, f:196.0},
  {l:'ॐ', say:'chant “a–u–m”', n:7, max:21, f:146.83},
];

let attuneEl, attLetter, attSay, attTitle, dotsEl, attDone, voiceFill;
let phase=0, chantCount=0, active=false;
let voice=0, uVoice=0, bloomPulse=0, baseline=0.02;
let toneState='idle', toneT=0, belowT=0, suppressUntil=0, lastChant=0;
let onFinish=null, autoTimer=null;
const AUTO_MS=850, AUTO_FIRST=900;   // ritual auto-advances over time; voice/tap also fire chants (and go faster)

export function init(opts){
  onFinish = opts && opts.onFinish;
  attuneEl=$('attune'); attLetter=$('attLetter'); attSay=$('attSay'); attTitle=$('attTitle');
  dotsEl=$('dots'); attDone=$('attDone'); voiceFill=$('voiceFill');
  $('voiceRing').onclick = chant;
  $('voiceRing').addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); chant(); } });
  $('attSkip').onclick = finish;
  attDone.onclick = finish;
}

export function isActive(){ return active; }

function renderPhase(){ const p=PH[phase]; attLetter.textContent = p.l;
  attSay.textContent = p.say + (phase===3 ? ' — '+chantCount+' / 21' : ' — seven times');
  attTitle.textContent = phase===3 ? 'now — the whole of it' : 'the space is listening';
  let h=''; for(let i=0;i<p.n;i++) h+='<i class="'+(i<chantCount?'on':'')+'"></i>'; dotsEl.innerHTML = h;
  attDone.style.display = (phase===3&&chantCount>=7) ? 'inline-block' : 'none'; }

export function start(micOk){ active=true; phase=0; chantCount=0; if(micOk) baseline=0.05;
  renderPhase(); suppressUntil=performance.now()+1300; audio.startDrone(PH[0].f);
  attuneEl.classList.add('on'); attuneEl.setAttribute('aria-hidden','false');
  clearTimeout(autoTimer); autoTimer=setTimeout(autoStep, AUTO_FIRST); }   // progresses on its own — no clicks required

export function chant(){ if(!active) return; chantCount++; bloomPulse=1.0; audio.chantTone(PH[phase].f);
  attLetter.style.transform='scale(1.22)'; setTimeout(()=>{ attLetter.style.transform=''; }, 180);
  const p=PH[phase];
  if(phase<3 && chantCount>=p.n){ phase++; chantCount=0; suppressUntil=performance.now()+1100; audio.startDrone(PH[phase].f); setTimeout(renderPhase, 420); }
  else if(phase===3){ renderPhase(); if(chantCount>=(p.max||21)) finish(); }
  else renderPhase(); }

// auto-progression: the ritual advances by itself over time (no clicks); voice/tap still fire chant() too
function autoStep(){ if(!active) return; chant();
  if(!active) return;
  if(phase===3 && chantCount>=7) autoTimer=setTimeout(()=>{ if(active) finish(); }, 1700);   // AUM complete → settle, then descend
  else autoTimer=setTimeout(autoStep, AUTO_MS); }

export function hide(){ active=false; clearTimeout(autoTimer); audio.stopDrone(); attuneEl.classList.remove('on'); attuneEl.setAttribute('aria-hidden','true'); }

export function finish(){ hide(); if(onFinish) onFinish(); }

// per-frame: voice detection + bloom pulse. Returns vBloom for the shader's u_voice.
export function tick(now){
  if(audio.isMicActive()){
    const vr=audio.readVoice(); voice += (vr-voice)*0.4;
    if(toneState!=='active'){ baseline = baseline*0.96 + voice*0.04; }      // adaptive floor: tracks room + drone
    baseline = Math.max(0.008, Math.min(0.5, baseline));
    const thr = baseline*1.6 + 0.02, canCount = (now>suppressUntil && active);
    if(voice>thr){ if(toneState==='idle'){ toneState='rising'; toneT=now; } if(now-toneT>120) toneState='active'; belowT=0; }
    else { if(toneState==='active'){ if(!belowT) belowT=now; if(now-belowT>180){ toneState='idle'; belowT=0; if(canCount && now-lastChant>450){ lastChant=now; chant(); } } } else { toneState='idle'; } }
    uVoice = Math.max(uVoice*0.9, Math.min(1, (voice-baseline)*7.0));
  } else { uVoice *= 0.9; voice *= 0.9; }   // mic off → let the bloom fade instead of freezing on the last value
  bloomPulse *= 0.92;
  const vBloom = Math.min(1, Math.max(uVoice, bloomPulse));
  if(active && voiceFill){ const lvl=Math.min(1,(voice-baseline)*6.0); voiceFill.style.transform='scale('+(0.2+lvl*0.95).toFixed(2)+')'; voiceFill.style.opacity=(0.3+lvl*0.6).toFixed(2); }
  return vBloom;
}
