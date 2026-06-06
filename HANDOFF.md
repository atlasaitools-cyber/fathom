# FATHOM — handoff & 360 audit

_Last audited: 2026-06-06. Status: **feature-complete prototype, build-green, pre-launch.** Not yet deployed; biofeedback + descent flow need on-device validation._

A free, mobile-first **biofeedback descent experience**. You descend by becoming calm: breath + (real) fingertip pulse are the controller, and the visualization travels chaos → psychedelic fractal → wormhole-curved cosmos. Vanilla **WebGL1 + Web Audio**, no runtime deps; **Vite** is dev/build only. Read `CLAUDE.md` for design intent, the non-negotiable guardrails, the descent-axis shader internals, and the full **design system** section.

---

## TL;DR for the next session
- **Code is clean and green.** `npm run build` passes; the PPG DSP unit test passes 8/8; no dead code, debug logs, broken refs, or TODOs. 13 source files, ~735 lines.
- **The big unknowns are device-only**, not code: the **camera-PPG signal pipeline** (constants need tuning) and the **descent flow + landing→descent transition** (need a real, foregrounded, HTTPS device — `getUserMedia` + motion can't be exercised headlessly).
- **#1 risk = mobile perf** of the rich landing (scales shader + 14 backdrop-filters + 2 GL contexts + ~10 CSS animations). Eased blur on phones; still needs an on-device check / possible trim.
- **Next concrete move: deploy** so it can finally be *felt*. Drag `dist/` → app.netlify.com/drop (HTTPS unlocks camera/mic/PWA-install).

---

## Run / build / deploy
```bash
npm install
npm run dev      # localhost + LAN (vite --host)
npm run build    # → dist/  (self-contained static site; PWA manifest + prod-only service worker)
npm run preview  # serve the built dist (service worker active here, not in dev)
node scripts/test-ppg.mjs    # PPG signal-math unit test (no device needed)
node scripts/gen-icons.mjs   # regenerate PNG app icons from the ring mark
```
**Deploy:** it's a static folder. Drag **`dist/`** onto **app.netlify.com/drop** (no account) → instant HTTPS URL, or push to Netlify/Vercel/GitHub Pages. HTTPS is required for camera, mic, and PWA install.

### Verify gotchas (this dev sandbox specifically)
- The headless preview tab is **`document.hidden`** → the render loop early-returns and rAF/IntersectionObserver throttle. To screenshot: eval `Object.defineProperty(document,'hidden',{get:()=>false})` + add `.in` to `.reveal` elements.
- The preview **console buffer doesn't clear on reload** (stale errors mislead). To truly check a shader: `fetch('/src/<x>.frag?raw')` and compile it in a throwaway WebGL context.
- Preview viewport sometimes inits **~8px wide**; use the **mobile** preset (375×812) or explicit width/height (the "desktop" preset reverts to the broken native size). Canvases that init at the narrow size self-correct on the next debounced resize (real devices are unaffected).
- **Background servers get reaped between turns** (dev/preview servers + cloudflared tunnels die). Verify what's served with `curl localhost:5173`; restart via the `fathom` / `fathom-dist` preview configs.
- **Camera/mic/SW need a secure context** — LAN http shows visuals only; deploy or tunnel for the real thing.

---

## Architecture & file map (`src/`)
- `main.js` — controller: state machine (site / attune / descending), render loop, input wiring, `MUSIC_URL`/`FORM_ENDPOINT` config blanks (top).
- `gl.js` — descent-field WebGL: program, fullscreen draw, **adaptive quality** guard hook, GPU context-loss recovery.
- `bg.js` + `scales.frag` — **landing background**: the liquid-glass scales field (its own small GL context, canvas `#bg`).
- `descent.frag` — the descent axis (chaos→fractal→wormhole). `descent.vert` — fullscreen triangle.
- `audio.js` — generative bed + sub + shimmer + reverb; mic capture (analyser-only); chant/drone; iOS resume + suspend-on-hidden.
- `attune.js` — AUM ritual + voice detection; **auto-progresses on a timer** (~25s) then auto-descends; voice/tap optional.
- `pulse.js` — fingertip camera-PPG I/O (rear camera + torch). `ppg-dsp.js` — **pure, unit-tested** signal math (detrend, beat detect → BPM + coherence proxy); DOM-free, portable to native/spatial.
- `perf.js` — adaptive-resolution guard for the descent field. `ui.js` — reveals, cursor, overlays (motes + prism rhythm trace), email. `env.js` — `REDUCE`, `lowPower`, `$`.
- `index.html` — markup + all CSS (the design system) + entry. `public/` — manifest, `sw.js`, icons. `scripts/` — icon gen + PPG test.

Modules talk via small explicit function calls (no shared global). The render loop allocates nothing per frame.

---

## Feature status
| Area | State | Verified how |
|---|---|---|
| Landing (scales bg, prism/mercury UI, dust, portal, bloom) | ✅ done | screenshots + build |
| Design system propagated page-wide (buttons, chips, cards, titles, descent chrome) | ✅ done | screenshots |
| AUM auto-progression (~25s → auto-descend; voice/tap optional) | ✅ code-complete | build; **flow needs device** |
| Camera-PPG biofeedback (`pulse.js`/`ppg-dsp.js`) | ⚠️ built, **needs device tuning** | DSP unit test 8/8; optics untested |
| Descent field + landing→descent transition + ignition bloom | ✅ code-complete | static preview; **motion needs device** |
| Audio (generative + mic AUM) | ✅ code-complete | build; **needs device (https)** |
| Accessibility (modal inert, focus return, aria-live, reduced-motion) | ✅ done | code + greps |
| PWA (manifest, Apple meta, prod SW, icons) | ✅ done | served + SW-registers verified on prod preview |
| Spatial-readiness | 📄 documented path only | CLAUDE.md |

---

## Known issues & risks (from the audit)
1. **Mobile perf (highest).** Landing runs the scales shader + ~6 visible `backdrop-filter` pills over it (re-blur every frame) + ~10 CSS gradient animations + a 2nd GL context. Eased phone blur (7px). **Still validate on a mid Android/iPhone**; if heavy, options: trim glass-pill count / drop some backdrop-filters to solid translucency / add an adaptive-quality guard to `bg.js` / pause the scales shader on idle.
2. **`bg.js` has no adaptive-quality guard** (only the descent `gl.js` does). Add one if the landing is heavy on weak GPUs.
3. **Two coexisting WebGL contexts** (`#bg` + `#gl`). Fine functionally; small memory cost. Only one renders at a time (gated by `body.diving`).
4. **PPG constants are unvalidated** — `NOISE_FLOOR` (lock sensitivity) + coherence scaling in `ppg-dsp.js`. iOS Safari **won't enable the camera torch**, so fingertip-PPG is weak there; Android Chrome fires the torch and works best. Conservative locking means worst case = graceful fallback to the guided ramp.
5. **Honesty linkage:** the "your phone's camera reads your pulse" copy is now backed by a real signal — but only if PPG works on the target device. If a device can't get a clean read, either accept the fallback or soften that copy.
6. **Not a git repo.** `.gitignore` covers `node_modules`/`dist`/logs but not `_bmad-output/`. `git init` + decide whether to commit `_bmad/` (the framework) before sharing.

---

## Pre-launch checklist (from CLAUDE.md, consolidated)
- [ ] **Deploy to HTTPS** and run the full flow on a real phone (mid Android + iPhone).
- [ ] **Tune the PPG** in `ppg-dsp.js` against real fingertips (noise floor + coherence scaling); confirm torch on Android.
- [ ] **Mobile perf pass** — confirm the landing holds frame rate on a mid phone (see risk #1).
- [ ] Fill `MUSIC_URL` + `FORM_ENDPOINT` (top of `src/main.js`).
- [ ] `og-image.jpg` (1200×630) — a real still of the descent for share cards (app icons + manifest are done).
- [ ] PEAT / photosensitivity check (the ignition bloom is a single soft swell; verify it passes).
- [ ] Verify mic chant-detection on real mics; nudge `baseline*1.6+0.02` if too eager / too deaf.

---

## Roadmap / next ideas
- **Deploy + on-device tuning** (the unblock for everything above).
- **Mobile perf trim** if needed (risk #1).
- **Spatial (visionOS / WebXR)** — re-skin the vertex stage onto a skybox/dome, spatial audio via PannerNode, depth from `u_dep`; inputs (breath, pulse) carry over unchanged. Full plan in `CLAUDE.md` → "Spatial migration path".
- Optional: drive future features through **BMAD** (installed) — `bmad-agent-pm` (PRD), `bmad-agent-architect` (design), `bmad-agent-dev` (build).

---

## Backups & tooling
- Pristine original: `~/Downloads/fathom.zip`; pre-refactor source copy: `~/.fathom-backup/orig/`.
- **BMAD v6.8.0** installed (`_bmad/`, 44 skills → `.claude/skills`) — invoke `bmad-help` to start.
- Preview configs in `~/.claude/launch.json`: `fathom` (dev, 5173), `fathom-dist` (prod preview, 4173).
