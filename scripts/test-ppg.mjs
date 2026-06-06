// Validates the pure PPG signal math (src/ppg-dsp.js) with synthetic heartbeats — no device needed.
// Confirms: clean pulse → correct BPM + lock; coherent breathing (RSA) → high coherence;
// erratic rhythm → low coherence; no finger → no lock.  Run: node scripts/test-ppg.mjs
import { analyze } from '../src/ppg-dsp.js';

const rng = seed => { let a=seed>>>0; return ()=>{ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };

// synth a red-channel signal: heart rate (bpm), optional respiratory-sinus-arrhythmia (rsa) and jitter
function synth({ bpm=72, rsa=0, rsaHz=0.15, jitter=0, amp=3, noise=0.2, secs=12, fps=30, seed=1 }){
  const n=Math.round(secs*fps), red=[], rt=[], rand=rng(seed); let phase=0;
  for(let i=0;i<n;i++){ const t=i/fps;
    const rate=(bpm/60)*(1+rsa*Math.sin(2*Math.PI*rsaHz*t))*(1+jitter*(rand()*2-1));
    phase+=2*Math.PI*rate/fps;
    red.push(128 + amp*Math.sin(phase) + noise*(rand()*2-1));
    rt.push(i*1000/fps);
  }
  return { red, rt };
}

const cases = {
  clean:    synth({ bpm:72, rsa:0,    jitter:0,    amp:3,   noise:0.2, seed:1 }),
  coherent: synth({ bpm:72, rsa:0.12, rsaHz:0.1,  jitter:0,    amp:3,   noise:0.2, seed:2 }),
  erratic:  synth({ bpm:72, rsa:0,    jitter:0.22, amp:3,   noise:0.4, seed:3 }),
  noFinger: synth({ bpm:0,  rsa:0,    jitter:0,    amp:0.3, noise:0.3, seed:4 }),  // flat, sub-noise-floor
};

const r = {}; for(const k in cases) r[k]=analyze(cases[k].red, cases[k].rt);
for(const k in r) console.log(`${k.padEnd(9)} bpm=${r[k].bpm.toFixed(1).padStart(5)}  locked=${r[k].locked}  coherence=${r[k].cohTarget.toFixed(3)}`);

let fails=0;
const check=(name,cond)=>{ console.log(`${cond?'PASS':'FAIL'}  ${name}`); if(!cond) fails++; };
console.log('\n— assertions —');
check('clean pulse locks',                 r.clean.locked === true);
check('clean BPM ≈ 72 (±5)',               Math.abs(r.clean.bpm-72) <= 5);
check('coherent breathing locks',          r.coherent.locked === true);
check('coherent BPM ≈ 72 (±6)',            Math.abs(r.coherent.bpm-72) <= 6);
check('coherent coherence is high (>0.3)', r.coherent.cohTarget > 0.3);
check('coherent > erratic coherence',      r.coherent.cohTarget > r.erratic.cohTarget);
check('metronomic clean has low coherence',r.clean.cohTarget < 0.3);
check('no-finger does NOT lock',           r.noFinger.locked === false);

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
