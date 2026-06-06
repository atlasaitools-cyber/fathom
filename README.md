# FATHOM

Free, mobile-first biofeedback descent experience. Vanilla WebGL1 + Web Audio, one fragment shader, no runtime dependencies. Vite is here only for dev convenience (hot reload) and an optional production bundle.

## Run

```bash
npm install
npm run dev      # opens locally; also serves on your LAN for real-device testing
```

Test on your phone: with `npm run dev` running, open the Network URL Vite prints (e.g. `http://192.168.x.x:5173`) on a device on the same Wi-Fi. Real-device feel — especially smoothness — is the acceptance test.

```bash
npm run build    # -> dist/  (still a self-contained static site)
npm run preview
```

## Where things are

- `index.html` — markup + all CSS (inline `<style>`), plus the module entry.
- `src/main.js` — the experience controller: state machine (site / attune / descending), the render loop, input wiring, and the `MUSIC_URL` / `FORM_ENDPOINT` config blanks (top of file). Wires the modules together.
- `src/gl.js` — WebGL setup + the fullscreen draw + the adaptive quality fraction.
- `src/audio.js` — generative soundscape, mic capture, chant/drone tones.
- `src/attune.js` — the AUM attunement ritual + voice reactivity (returns the bloom level the shader uses).
- `src/pulse.js` — real fingertip-camera pulse (PPG): heart rate + a cardiac–respiratory coherence proxy that drives the descent when you opt in. Falls back to a guided ramp without a camera.
- `src/perf.js` — adaptive-resolution guard (drops quality before frames).
- `src/ui.js` — scroll reveals, pointer-glow cursor, sweep label, email capture, and the two 2D-canvas overlays (motes + heart-rhythm trace).
- `src/env.js` — shared flags (reduced-motion, low-power) + a `$` DOM helper.
- `src/descent.frag` — the fragment shader. **This is where the descent axis lives** (chaos -> psychedelic fractal -> wormhole-curved cosmos, cluster dissolves). Edit + save = instant reload.
- `src/descent.vert` — fullscreen-triangle vertex shader.
- `public/` — PWA manifest, service worker (production-only), and app icons; `scripts/gen-icons.mjs` regenerates the icons.

## Read this first

`CLAUDE.md` holds the design intent, the non-negotiable guardrails (honest claims, photosensitivity, reduced-motion, performance), the subsystem map, the calibration dials with the exact lines to touch, and the pre-launch checklist. Claude Code reads it automatically.

## Architecture notes

`main.js` has been split into focused modules (`gl` / `audio` / `attune` / `pulse` / `perf` / `ui` + `env`); it's now just the controller + loop. No framework — it doesn't need one. The modules talk through small explicit function calls, not a shared global, so each can be read in isolation. The render loop allocates nothing per frame (the breath cue and the rhythm trace both reuse fixed buffers), which keeps frame times even on lag-sensitive devices. The GL context self-heals from loss and audio suspends when backgrounded. It's an installable, offline-capable PWA, and the architecture is kept spatial-ready — see the visionOS / WebXR migration path in `CLAUDE.md`.

## Before launch

See the checklist in `CLAUDE.md`: `og-image.jpg` (1200x630), real-device perf pass, PEAT photosensitivity check, fill `MUSIC_URL` + `FORM_ENDPOINT` (top of `src/main.js`), verify chant detection on real mics, and validate/tune the fingertip-PPG (`src/pulse.js`) on real phones.
