// Pure PPG signal math — NO DOM, no browser globals. Testable in Node (see scripts/test-ppg.mjs)
// and portable verbatim to a future native / spatial port. Given a window of red-channel means +
// timestamps, returns the pulsatile sample, BPM, lock state, and an instantaneous coherence target.
//
// This is a responsive *artistic* biofeedback proxy over a ~12s window — it rewards smooth, rhythmic
// heart-rate variability so the descent reacts within seconds. It is NOT a clinical 5-minute HRV
// measurement, and NOT a medical device. Constants marked (TUNE) want real-device validation.

export const REFRACTORY = 300;     // ms between beats → rejects >200 bpm
export const NOISE_FLOOR = 1.2;    // (TUNE) min pulsatile σ to trust a finger is present

const avg    = a => { let s=0; for(let i=0;i<a.length;i++) s+=a[i]; return s/a.length; };
const median = a => { const b=a.slice().sort((x,y)=>x-y), m=b.length>>1; return b.length%2 ? b[m] : (b[m-1]+b[m])/2; };
const sdev   = (a,m) => { let v=0; for(let i=0;i<a.length;i++){ const d=a[i]-m; v+=d*d; } return Math.sqrt(v/a.length); };

// Coherence proxy = heart-rhythm SMOOTHNESS × healthy variability. A calm, slow-breathing heart
// shows a smooth, gently oscillating inter-beat series (decent SDNN, low beat-to-beat jitter); stress
// shows erratic jitter; a flat metronomic heart shows little of either. We reward the smooth-oscillation
// case. Robust with the few beats a ~12s window yields, where a short FFT can't resolve ~0.1Hz.
// Honest scope: this is "heart-rhythm smoothness", not clinical spectral HRV coherence.
export function coherenceFrom(ibis){
  const n=ibis.length; if(n<4) return 0;
  const m=avg(ibis); if(m<=0) return 0;
  let sdnn2=0; for(let i=0;i<n;i++){ const d=ibis[i]-m; sdnn2+=d*d; } const sdnn=Math.sqrt(sdnn2/n);          // overall variability
  let rmssd2=0; for(let i=1;i<n;i++){ const d=ibis[i]-ibis[i-1]; rmssd2+=d*d; } const rmssd=Math.sqrt(rmssd2/(n-1)); // beat-to-beat jitter
  const rel=sdnn/m;
  if(rel<0.012) return 0.15;                                   // near-flat: calm but no rhythm → low credit
  const smoothness=Math.max(0, 1 - rmssd/(Math.SQRT2*sdnn));   // 1 = pure oscillation, 0 = white-noise jitter
  const amp=Math.min(1, rel/0.06);                            // (TUNE) variability ramps coherence in over 0..6%
  return Math.max(0, Math.min(1, smoothness*(0.4+0.6*amp)));
}

// red: mean-red samples; rt: matching timestamps (ms). → {wave, bpm, locked, cohTarget}
export function analyze(red, rt){
  const N=red.length; if(N<24) return { wave:0, bpm:0, locked:false, cohTarget:0 };
  const fs=(N-1)/((rt[N-1]-rt[0])/1000) || 30;
  const w=Math.max(3, Math.round(fs*0.5));                  // ~0.5s causal detrend window
  const ac=new Float32Array(N); let acc=0; const q=[];
  for(let i=0;i<N;i++){ acc+=red[i]; q.push(red[i]); if(q.length>w) acc-=q.shift(); ac[i]=red[i]-acc/q.length; }
  const m=avg(ac), sd=sdev(ac,m)||1e-6;
  const wave=Math.max(-1, Math.min(1, ac[N-1]/(2.2*sd)));
  const peaks=[];                                           // local maxima above 0.4σ, refractory-gated
  for(let i=2;i<N-2;i++){ const a=ac[i];
    if(a>0.4*sd && a>=ac[i-1] && a>ac[i+1] && a>=ac[i-2] && a>ac[i+2]){
      if(!peaks.length || rt[i]-rt[peaks[peaks.length-1]]>REFRACTORY) peaks.push(i); } }
  const ibis=[]; for(let i=1;i<peaks.length;i++) ibis.push(rt[peaks[i]]-rt[peaks[i-1]]);
  const good=ibis.filter(x=>x>333 && x<1500);               // 40–180 bpm
  if(good.length<3) return { wave, bpm:0, locked:false, cohTarget:0 };
  const bpm=60000/median(good);
  const cv=sdev(good,avg(good))/avg(good);
  const locked = sd>NOISE_FLOOR && cv<0.45 && bpm>=40 && bpm<=180;
  return { wave, bpm, locked, cohTarget: locked ? coherenceFrom(good) : 0 };
}
