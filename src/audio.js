// Generative soundscape that breathes with the descent + mic capture + chant/drone tones.
// Mic is analyser-only (never routed to output) → no speaker feedback.
import { $ } from './env.js';

let audioCtx, master, bedGain, bedFilter, shimmerGain, subGain, verbWet, trackGain;
let audioReady = false, soundOn = false;
let analyser = null, micStream = null, td = null, micActive = false;
let droneNodes = [], droneGain = null;
let musicUrl = "";

export function setMusicUrl(u){ musicUrl = u; }
export function isOn(){ return soundOn; }
export function isReady(){ return audioReady; }
export function isMicActive(){ return micActive; }
export function suspend(){ if(audioReady && audioCtx.state==='running') audioCtx.suspend().catch(()=>{}); }   // backgrounded → save power
export function resumeCtx(){ if(audioReady && audioCtx.state==='suspended') audioCtx.resume().catch(()=>{}); }

function initAudio(){ if(audioReady) return;
  try{
    audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});   // iOS/Safari start suspended until a gesture
    master = audioCtx.createGain(); master.gain.value = 0;
    const comp = audioCtx.createDynamicsCompressor(); master.connect(comp); comp.connect(audioCtx.destination);
    // feedback-delay "space" / reverb tail
    const delay = audioCtx.createDelay(1.0); delay.delayTime.value = 0.33;
    const fb = audioCtx.createGain(); fb.gain.value = 0.42;
    const damp = audioCtx.createBiquadFilter(); damp.type='lowpass'; damp.frequency.value = 2200;
    delay.connect(damp); damp.connect(fb); fb.connect(delay);
    verbWet = audioCtx.createGain(); verbWet.gain.value = 0.3; delay.connect(verbWet); verbWet.connect(master);
    const bus = audioCtx.createGain(); bus.connect(master); bus.connect(delay);  // dry + send
    // slow stereo drift for width/movement
    const panner = audioCtx.createStereoPanner(); panner.connect(bus);
    const panLFO = audioCtx.createOscillator(); panLFO.frequency.value = 0.05;
    const panAmt = audioCtx.createGain(); panAmt.gain.value = 0.45; panLFO.connect(panAmt); panAmt.connect(panner.pan); panLFO.start();
    // evolving detuned drone pad
    bedFilter = audioCtx.createBiquadFilter(); bedFilter.type='lowpass'; bedFilter.frequency.value = 360; bedFilter.Q.value = 1.2;
    bedGain = audioCtx.createGain(); bedGain.gain.value = 0; bedFilter.connect(bedGain); bedGain.connect(panner);
    const detLFO = audioCtx.createOscillator(); detLFO.frequency.value = 0.07;
    const detAmt = audioCtx.createGain(); detAmt.gain.value = 6; detLFO.connect(detAmt); detLFO.start();
    const base = 110, parts = [[1,0.5],[1.5,0.16],[2,0.1],[0.5,0.34],[2.997,0.05]];
    parts.forEach(([m,g])=>{ const o=audioCtx.createOscillator(); o.type='sine'; o.frequency.value = base*m*(1+(Math.random()-0.5)*0.004);
      detAmt.connect(o.detune); const gn=audioCtx.createGain(); gn.gain.value = g; o.connect(gn); gn.connect(bedFilter); o.start(); });
    // felt sub, pulses with the breath
    const sub = audioCtx.createOscillator(); sub.type='sine'; sub.frequency.value = 55; subGain=audioCtx.createGain(); subGain.gain.value = 0; sub.connect(subGain); subGain.connect(master); sub.start();
    // airy shimmer, swells with coherence/depth
    const sh = audioCtx.createOscillator(); sh.type='triangle'; sh.frequency.value = base*4.5; shimmerGain=audioCtx.createGain(); shimmerGain.gain.value = 0; sh.connect(shimmerGain); shimmerGain.connect(panner); sh.start();
    if(musicUrl){ const tr=$('track'); tr.src=musicUrl; tr.loop=true; tr.crossOrigin='anonymous';
      const s=audioCtx.createMediaElementSource(tr); trackGain=audioCtx.createGain(); trackGain.gain.value = 0; s.connect(trackGain); trackGain.connect(bus); tr.play().catch(()=>{}); }
    audioReady = true;
  }catch(e){}
}

export function update(coh, dep, br){ if(!audioReady||!soundOn) return; const t=audioCtx.currentTime;
  bedFilter.frequency.setTargetAtTime(280+1800*dep, t, 0.3);
  bedGain.gain.setTargetAtTime((trackGain?0.09:0.22)+0.10*br, t, 0.25);
  subGain.gain.setTargetAtTime(0.13*br*(0.4+0.6*dep), t, 0.15);        // the breath you feel
  shimmerGain.gain.setTargetAtTime(0.03*coh*(0.4+0.6*dep), t, 0.4);
  verbWet.gain.setTargetAtTime(0.2+0.4*dep, t, 0.6);                    // space opens as you sink
  if(trackGain) trackGain.gain.setTargetAtTime(0.55, t, 1.2);
}

export function setSound(on){ soundOn=on; if(on) initAudio();
  if(audioReady){ if(on && audioCtx.state==='suspended') audioCtx.resume().catch(()=>{}); master.gain.setTargetAtTime(on?0.9:0, audioCtx.currentTime, 0.5); }
  const b=$('sound'); b.textContent = on?'sound ●':'sound ◌'; b.setAttribute('aria-pressed', on); }

export async function startMic(){ try{
  micStream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false}});
  if(!audioReady) initAudio();
  const src = audioCtx.createMediaStreamSource(micStream);
  analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024; src.connect(analyser);   // analyser ONLY → no speaker feedback
  td = new Uint8Array(analyser.fftSize); micActive = true; return true;
}catch(e){ return false; } }

export function stopMic(){ if(micStream){ micStream.getTracks().forEach(t=>t.stop()); micStream=null; } micActive=false; analyser=null; }

export function readVoice(){ if(!analyser) return 0; analyser.getByteTimeDomainData(td); let s=0; for(let i=0;i<td.length;i++){ const v=(td[i]-128)/128; s+=v*v; } return Math.sqrt(s/td.length); }

export function chantTone(f){ if(!audioReady) return; const t=audioCtx.currentTime;
  [1,2].forEach((h,i)=>{ const o=audioCtx.createOscillator(); o.type='sine'; o.frequency.value = f*h;
    const g=audioCtx.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(i?0.05:0.2,t+0.12); g.gain.exponentialRampToValueAtTime(0.0001,t+1.8);
    o.connect(g); g.connect(master); o.start(t); o.stop(t+1.9); }); }

export function startDrone(f){ stopDrone(); if(!audioReady) return; const t=audioCtx.currentTime;
  droneGain=audioCtx.createGain(); droneGain.gain.setValueAtTime(0.0001,t); droneGain.gain.linearRampToValueAtTime(0.11,t+1.4);
  const fl=audioCtx.createBiquadFilter(); fl.type='lowpass'; fl.frequency.value = 650; droneGain.connect(fl); fl.connect(master);
  [1,2,3].forEach((h,i)=>{ const o=audioCtx.createOscillator(); o.type='sine'; o.frequency.value = f*h*(1+(Math.random()-0.5)*0.003);
    const g=audioCtx.createGain(); g.gain.value = [0.62,0.2,0.08][i]; o.connect(g); g.connect(droneGain); o.start(); droneNodes.push(o); }); }

export function stopDrone(){ if(droneGain&&audioReady){ const t=audioCtx.currentTime; try{ droneGain.gain.cancelScheduledValues(t); droneGain.gain.setTargetAtTime(0.0001,t,0.3); }catch(e){} }
  const ns=droneNodes; setTimeout(()=>ns.forEach(o=>{ try{o.stop();}catch(e){} }), 800); droneNodes=[]; droneGain=null; }
