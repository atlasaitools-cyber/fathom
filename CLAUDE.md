# FATHOM — project context

A free, shareable, mobile-first **biofeedback descent experience** on the web. Your breath and (optionally) your voice are the controller. You descend by becoming calm and coherent; as you do, the visualization travels an axis from **chaos → a psychedelic fractal → a wormhole-curved cosmos**. The thesis: "the descent into self becomes the ascent in consciousness." Message-first — ship the web piece as the artifact; a native app is a *conditional* later act, only if the web proves the message moves people.

No runtime dependencies: vanilla WebGL1 + Web Audio + one fragment shader. Vite is dev-only (hot reload + optional static bundle).

## Project layout

- `index.html` — markup + all CSS (inline `<style>`) + module entry. No logic here.
- `src/main.js` — the controller: experience state machine (site / attune / descending), the render loop, input wiring. **`MUSIC_URL` and `FORM_ENDPOINT` config blanks are at the very top.** Imports the modules below and the shaders (`?raw`).
- `src/gl.js` — WebGL context/program, the fullscreen draw (`render(...)` takes scalar uniforms — no per-frame object), the adaptive quality fraction (`getQuality`/`setQuality`, floor `QMIN`).
- `src/audio.js` — generative bed + felt sub + shimmer + reverb, mic capture (analyser-only), `chantTone`/`startDrone`/`stopDrone`.
- `src/attune.js` — the AUM ritual + voice detection; `tick(now)` returns the bloom level (`u_voice`). Owns the adaptive noise floor.
- `src/pulse.js` — real **fingertip camera PPG**: heart rate + a HeartMath-style coherence proxy. Opt-in during the descent ("feel your pulse"); when it locks, measured coherence drives the sink and the rhythm trace shows the real waveform. Degrades to the guided ramp if no camera/signal. Privacy: stops on surface.
- `src/perf.js` — adaptive-resolution guard (drops `gl` quality before dropping frames).
- `src/ui.js` — reveals, cursor glow, sweep label, email form, and the motes + heart-rhythm overlays (rhythm is a fixed ring buffer — no per-frame shift/alloc; `rhythmPushRaw` draws real PPG samples).
- `src/env.js` — `REDUCE`, `lowPower`, and the `$` DOM helper.
- `src/descent.frag` — **the fragment shader; the descent axis lives here.** This is the file you edit most.
- `src/descent.vert` — fullscreen vertex shader (trivial).
- `public/manifest.webmanifest`, `public/sw.js`, `public/icons/*` — PWA: installable + offline (the service worker is **production-only**, never runs in dev). `scripts/gen-icons.mjs` regenerates the PNG icons from the ring mark (`node scripts/gen-icons.mjs`, no deps).

Originally lifted intact from a known-good single-file build, then split into the modules above (behavior-preserving) and the hot paths optimized. Modules communicate through small explicit function calls, not a shared global. Don't add a framework. The loop allocates nothing per frame — keep it that way.

## Non-negotiable guardrails (do not drift)

- **Honest claims only.** No quantum, medical, neurological, or reality-altering claims. "Coherence" = measurable cardiac–respiratory coherence (HeartMath-style). Awe/vastness framing is fine; mechanism claims are not. The fingertip-PPG (`pulse.js`) now backs the "camera reads your pulse" copy with a real signal — keep claims to what it measures (an optical pulse + a coherence proxy), **not** diagnosis.
- **Photosensitivity safety.** No harsh strobing / high-frequency full-screen flashing. Motion stays gentle. PEAT check before launch.
- **`prefers-reduced-motion` fully respected** (global CSS kill + the loop slows `motionScale`). Keep new motion behind it.
- **Performance is a feature.** Smoothness > richness; the user is lag-sensitive. Keep the adaptive resolution guard working; profile on a real phone.
- **Accessibility to Apple HIG / Google Material.** Already in: focus-visible, skip link, 44/48px targets, slider `aria-valuetext`, decorative canvases `aria-hidden`, safe-area insets, tap-highlight off, press states, WebGL fallback gradient, OG/meta/theme-color/color-scheme. Also: the descent/attune is a **true modal** (`#site` gets `inert` + `aria-hidden` while under, focus returns to the begin button on surface); the breath cue + status are `aria-live` regions.

## The descent axis (core concept) — all in `src/descent.frag`

One value `syn` (coherence 0→1) drives `main()`:

- **Low (chaos):** `chaosField()` — churning domain-warped turbulence, ridged hot filaments, static grain.
- **Middle (psychedelic):** `fractalField()` — iridescent log-polar Kali fractal, organically warped.
- **High (wormhole cosmos):** the wormhole is **not a drawn layer.** `wormhole()` curves the *coordinate space* (radial lens + frame-drag swirl toward a dark throat); the **same fractal** is rendered through that bent space, so the whole image spirals in. `cosmicTint()` (nebula + stars) is sampled in the *same warped space* so it bends too. Center darkens into a throat — no glare.

**Transitions are cluster dissolves, not fades.** A drifting blob-noise field (`cm`) thresholds which stage shows per region, with a luminous edge where it flips — stages coalesce out of / disintegrate into particle-like clusters. The two bands meet on the pure fractal at `syn = 0.5`, so there's no seam.

Uniforms: `u_res, u_time, u_breath, u_coh (syn), u_dep (depth), u_voice, u_tilt`.
WebGL1: loop bounds must be constant ints; you can't vary iteration count by a uniform.

## Calibration dials (taste, not bugs) — `src/descent.frag`

- **Wormhole curvature** — `wormhole()`: swirl `0.85/(r+0.30)`, lens `0.30/(r+0.32)`, scaled by `wh`. Gentle bend ↔ violent vortex.
- **Dissolve grain** — `cm` noise scales (`uv*4.3`, `uv*9.0`). Coarse blobs ↔ fine sand.
- **Travel/swirl speed** — `t*wh*0.40` in `wormhole()`.
- **Cosmos brightness** — `cosmicTint()` scale + throat darkening `mix(1.0, 0.42+0.58*…, wh)`.
- **Stage band widths** — `smoothstep` ranges in `main()` (`0.10..0.52`, `0.5..0.95`).

## Subsystems — `src/main.js`

- **Attunement (AUM ritual):** between landing and descent. A×7, U×7, M×7, then AUM 7–21; each chant blooms the field + fills a dot. Mic is **analyser-only** (never to output → no feedback). Detection uses a continuously **adaptive noise floor** (tracks room + the reference drone); threshold lever is `baseline*1.6 + 0.02`. A soft **reference drone** per letter gives a pitch to tone against. **Tap the ring** is a full no-mic fallback; **skip** always available. Mic stops on surface (privacy).
- **Audio:** generative bed reacting to coherence/depth/breath + felt sub on in-breath + reverb that opens with depth. `MUSIC_URL` layers a pilot track in and ducks the bed (seamless 1–3 min loop, CORS-enabled). The context resumes on the first gesture (iOS) and suspends when the tab is backgrounded.
- **Pulse (PPG) — `src/pulse.js`:** rear camera + torch read the fingertip blood-volume pulse → moving-average detrend, peak-detect beats (refractory-gated) → BPM + a spectral coherence proxy (peak/total power of the inter-beat series). When locked, drives real `coherence` in the descent; otherwise the guided ramp runs. Constants marked `(TUNE)` (noise floor, coherence scaling) need real-device validation.
- **Perf:** renders at native `devicePixelRatio` × quality fraction (`dpr`, floor 0.6) with an adaptive guard; motes from a cached glow-sprite; shader uniform-branched by `syn` so each pole only computes its own field. The GL context self-heals from loss (`webglcontextlost/restored`); resize is debounced and skips no-op backbuffer reallocations.

## Design system (landing + chrome) — the visual language

A cohesive **deep-water / liquid-glass / prism** system, applied page-wide. All motion is gentle, photosensitivity-safe, and killed under `prefers-reduced-motion` (global `*{animation:none}`).

- **Background field — `src/scales.frag` via `src/bg.js`** (its own small GL context, canvas `#bg`): thousands of slightly-sideways "liquid-glass scales" that shutter like grass in a travelling wind. Deliberately *subtle* on the landing so the descent reads as the payoff. Renders only on the site; hidden via `body.diving` when the descent field (`#gl`) takes over. Tunables: layer multipliers + `rot()` tilt + base darkness in `scales.frag`; quality `q` in `bg.js`.
- **Liquid-glass + prism buttons** (every button — `.cta`, `#sound/#surface/#pulseBtn`, `.hero-learn`, `.cform button`, `.hero-bento span`, `.chip`): frosted-glass pills with a flowing **prismatic rim** (`@keyframes prismflow`); the primary CTA adds a flowing **mercury** metallic fill (`mercuryfill`) + a **mercury sheen** sweep (`mercury`).
- **Prism-gradient text**: section titles, `.tag` labels, and the descent breath cue share the animated `textflow` gradient (white→gold→violet→teal).
- **Particle dust** (`.hero-dust` + `::before`): two layers drifting on opposing currents.
- **Breathing portal** (`.portal` + prism `::after` ring) — 11s, matching the breath cycle (CYC).
- **Ignition bloom** (`#bloom`): a soft swell of light on `body.diving` as the descent ignites (`@keyframes bloomflash`).
- **Glass cards**: prismatic flowing edge (`.glass::after`) + mercury-tinted hover sheen (`.glaze`).
- **Reactivity**: pointer/tilt feed `--mx/--my` (CSS glow) and `u_ptr` (scales parallax).
- **Descent chrome**: breath cue = prism text; rhythm trace = prism gradient stroke (violet→teal→gold, in `ui.js`); surface/pulse = glass+prism pills.

The governing taste: **the landing whispers, the descent roars** — the contrast is the experience. Keep new effects subtle on the landing.

## Run

```bash
npm install
npm run dev      # local + LAN (open the Network URL on your phone to test feel)
npm run build    # -> dist/ (self-contained static site; PWA manifest + service worker active)
npm run preview  # serve the built dist — the service worker only runs in this prod build, never in dev
node scripts/gen-icons.mjs   # regenerate app icons from the ring mark (no deps)
```

## Pre-launch checklist

- [ ] `og-image.jpg` (1200×630) — real still of the descent for share cards. (App icons + manifest are done.)
- [ ] Real-device perf pass (mid Android + iPhone).
- [ ] PEAT / photosensitivity check.
- [ ] Fill `MUSIC_URL` + `FORM_ENDPOINT` (top of `src/main.js`).
- [ ] Verify chant detection on real mics; nudge `baseline*1.6+0.02` if too eager / too deaf.
- [ ] Validate fingertip-PPG (`pulse.js`) on real phones: confirm torch enables, then tune the noise floor (`sd>1.2`) and coherence scaling so lock is reliable but not jumpy.

## Spatial migration path (visionOS / WebXR — the conditional next act)

Structured so "go spatial" is a re-skin of the render + audio stages, not a rewrite:

- **Surface, not screen.** Today the shader is a fullscreen quad in screen space (`gl.js` + `descent.vert`). For spatial, swap the *vertex* stage to map the **same** `descent.frag` onto an enveloping surface — an inside-out sphere/skybox or a gently curved dome — so the descent surrounds the viewer. Feed `uv` from equirectangular or view-ray coords instead of screen coords; the fragment axis (chaos→fractal→wormhole) is unchanged.
- **Depth is already conceptual.** `wormhole()` bends *space*; spatially it can bend *actual* depth — drive throat depth from `u_dep` per eye for real parallax/stereo.
- **Spatial audio.** `audio.js` uses one `StereoPanner`; swap for `PannerNode`/Resonance so bed, sub, and shimmer sit in 3D around the listener. Keep the analyser-only mic rule.
- **Inputs carry over.** Breath (`audio` mic) and pulse (`pulse.js`) are sensor inputs, not screen inputs — unchanged. Pointer/gyro tilt becomes head pose.
- **WebXR vs native.** A WebXR immersive session is the cheapest path from this code; a native visionOS app reuses the shader (Metal port) + the signal-processing logic verbatim. Keep modules free of 2D-screen-locked assumptions so either stays open.
- **Color/HDR.** Move toward Display-P3 / extended-range output when targeting spatial displays.

Stays *conditional* per the thesis: prove the message moves people on the web first.

## Conventions that have served well

- After a shader edit, sanity-check brace/paren balance in `descent.frag` and that used uniforms are declared.
- Smoothness on a real phone is the acceptance test.
- Integrate effects into the existing field rather than compositing a new layer (the wormhole rewrite is the canonical example).
