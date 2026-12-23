# AGENTS.md — Papertale Engineering & Art Direction Guide

This document provides the architectural conventions, shader contracts, Three.js performance rules, and UI design system for **Papertale**. Read this before making upgrades so new features blend seamlessly into the existing stylized world and stay smooth at 60 FPS.

---

## 1. Quick Commands & File Map

```bash
npm install          # Install dependencies (three, vite, @fontsource/*)
npm run dev          # Start Vite dev server (default :5173)
npm run build        # Production build (must succeed with zero warnings/errors)
npm run preview      # Preview production dist/ bundle
```

### Project Layout
```
index.html                     # Semantic HTML shell + inline SVG favicon (no external CDNs)
src/
  main.js                      # UI wiring, comic wipes, speech bubbles, keyboard shortcuts
  style.css                    # mesq.me-inspired comic-pop Vanilla CSS design system
  game/
    game.js                    # WebGLRenderer, scene loop, chase camera, adaptive DPR, persistence
    biomes.js                  # 4 vibrant biomes, spatial weights, live atmosphere blending
    terrainMath.js             # Analytic height, normals, vertex colors, deterministic hash2D
    world.js                   # Pooled 3x3 terrain chunks, cel water shader, instanced props/landmarks
    sky.js                     # Halftone gradient sky dome + 2-tone fading cartoon clouds
    plane.js                   # Origami plane mesh, ink creases, chromatic wingtip ribbons, flight physics
    collectibles.js            # Golden wind rings, spiraling comic thermals, pooled particle system
    events.js                  # 4 dynamic world events (Starfall, Lanterns, Wind Rush, Bubble Bloom)
    postprocess.js             # Single-pass WebGL2 DepthTexture comic post-processor
    audio.js                   # Zero-asset procedural Web Audio soundscape & SFX
    controls.js                # Unified keyboard, canvas drag joystick, touch boost, cursor-follow
    textures.js                # Procedural 256x256 cotton-paper CanvasTexture
    shaders/
      celMaterial.js           # Shared cel uniforms, 3-band cel + Ben-Day halftone + rim ShaderMaterial
```

---

## 2. UI Design System (`mesq.me` Comic-Pop Vibe)

All UI lives in `index.html`, `src/style.css`, and `src/main.js`. Use **Vanilla CSS** (no Tailwind or UI frameworks).

### Core Tokens (`:root` in `src/style.css`)
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--paper` | `#fffdf6` | Warm cream-white surface for pills, cards, Start Dial, speech bubbles |
| `--white` | `#f6f6f4` | Off-white biome navigation pills |
| `--ink` | `#1b1540` | Deep indigo-navy borders, text, dark badges, 3D ink outlines |
| `--black` | `#0b0b0c` | Hard zero-blur shadows on numbered navigation pills |
| `--cyan` | `#62e3ff` | Chromatic offset shadow (+X/+Y), halftone sprays, switch track |
| `--pink` | `#ff4fa6` | Chromatic offset shadow (-X/-Y), kicker tag shadows, event accents |
| `--star` | `#ffd23a` | Pop-yellow highlights (active event pill, streak badge, wipe slab) |
| `--blue` | `#1a6dff` | Interactive pill hover/active background flip |
| `--spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Playful overshoot spring transition on all interactive elements |

### Typography (100% Local — Zero External Requests)
- Fonts are bundled locally via `@fontsource/manrope` (`600`, `800`) and `@fontsource/ibm-plex-mono` (`700`) imported at the top of `src/main.js`.
- **Never** add Google Fonts `<link>` tags or remote CDN assets to `index.html` (they fail in offline/restricted environments and slow load times).
- **Display & UI copy**: `var(--sans)` (`Manrope`), bold (`800`) for pills, headings, and speech bubble text; semibold (`600`) for settings rows.
- **Codes, tags, telemetry & mono buttons**: `var(--mono)` (`IBM Plex Mono`, `700`), uppercase with `letter-spacing: 0.12em–0.16em` and `font-variant-numeric: tabular-nums`.

### Signature Visual Conventions
1. **Hard Zero-Blur Offset Shadows**:
   - Primary pills & cards use **chromatic dual offsets**: `border: 2.5px–3.2px solid var(--ink)` + `box-shadow: 3px 3px 0 0 var(--cyan), -2px -2px 0 0 var(--pink)` (scaled up to `7px`/`-4px` on large cards).
   - Menu navigation pills (`.mesq-pill`) use a **hard black offset**: `box-shadow: 4px 4px 0 0 var(--black)`, flipping from `--white`/`--black` to `--blue`/`--white` on hover/active, with a circular numbered `.mesq-num` badge (`01`, `02`, …).
   - Kicker tags (`.kicker-tag`, `.biome-tag`, `.speech-speaker`) are dark `--ink` rectangles rotated `-2deg` to `-3.5deg` with a `3px 3px 0 0 var(--pink)` shadow.
2. **Corner Halftone Sprays**: Add subtle staggered cyan dot gradients (`radial-gradient` masked to the upper-right corner) inside large cream surfaces (`.dial-halftone`, `.speech-halftone`, `.card-halftone`).
3. **Playful Tilt + Spring Motion**: Buttons rest at slight angles (`-4deg` to `+1.6deg`) and flip angle + scale smoothly with `var(--spring)` on hover/press.
4. **Feedback Patterns**:
   - **Major transitions** (launch, biome warp, manual event trigger): call `triggerComicWipe(label)` for the skewed yellow halftone slab wipe.
   - **Callouts** (entering a biome, event start/end, flow streaks): call `showSpeech(speaker, message)` to pop the bottom-left mascot speech bubble.
   - Keep the active flight HUD light—never obscure the center viewport where the paper plane glides.

---

## 3. Shader & Post-Processing Architecture

### Color Space & Tone Mapping Rules (Critical!)
- `renderer.outputColorSpace = THREE.SRGBColorSpace` and `renderer.toneMapping = THREE.NoToneMapping`.
  - **Why `NoToneMapping`?** ACES Filmic desaturates neon `#62e3ff` cyan and `#ff4fa6` hot pink. Keeping `NoToneMapping` preserves crisp comic-print saturation.
- Every custom `ShaderMaterial` that renders directly into the 3D scene **must** end its fragment shader with `#include <colorspace_fragment>` so Three.js linear `THREE.Color` uniforms encode accurately to sRGB in the render target.
- In `src/game/postprocess.js`, `tColor` is already sRGB-encoded from the scene pass. Any linear `THREE.Color` uniform blended directly inside the post-process shader (`uOutlineColor`, `uRimCyan`, `uRimPink`) **must** be converted via `toSrgb(...)` first.

### Shared Cel Uniform Contract (`src/game/shaders/celMaterial.js`)
All cel-shaded materials should be created with `createCelMaterial(sharedUniforms, options)` so they automatically react to live biome transitions, sun direction, fog color, and the user's Halftone toggle without per-material update loops:
- **3-Band Cel Lighting**: `smoothstep(-0.08, 0.04, ndl)` and `smoothstep(0.34, 0.44, ndl)` blending richly tinted `uShadowTint`, `midTone`, and `uSunColor` highlights.
- **Rotated 28° Ben-Day Halftone Dots**: Screen-space (`gl_FragCoord.xy`) comic dots applied inside shadow and mid-shadow bands, attenuated by distance (`exp(-dist * 0.0055)`) and gated by `uHalftoneGlobal`.
- **Dual Chromatic Rim**: View-space Fresnel rim split left/right between `uRimPink` and `uRimCyan`.
- **Instancing Compatibility**: The vertex shader supports both `#ifdef USE_COLOR` (vertex colors on terrain) and `#ifdef USE_INSTANCING` / `#ifdef USE_INSTANCING_COLOR` (all `InstancedMesh` props) automatically.
- **Avoid `dFdx`/`dFdy` in fragment shaders**: Use precomputed geometry normals (`vWorldNormal`) to keep fragment fillrate fast on integrated GPUs and software rasterizers.

### Seamless Horizon & Cloud Dissolve Contract
When adding any new world shader (water, props, particles, sky objects, event meshes), match the **exact** horizon veil so nothing pops at chunk boundaries (`CHUNK_SIZE = 200`, 3×3 grid = `600×600`):
1. **Opaque / World Shaders** (`celMaterial.js`, water in `world.js`): Apply the two-stage mist blend:
   ```glsl
   float dist = length(cameraPosition - vWorldPos);
   float horizDist = length(vWorldPos.xz - cameraPosition.xz);
   float expFog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
   float veil = smoothstep(88.0, 194.0, horizDist);
   veil = veil * veil * (3.0 - 2.0 * veil);
   float fogFactor = clamp(max(expFog, veil), 0.0, 1.0);
   col = mix(col, uFogColor, fogFactor);
   ```
2. **Sky Dome** (`sky.js`): Blends its lower band (`h <= 0.11`) directly to `sharedUniforms.uFogColor` so the horizon seam is mathematically invisible.
3. **Transparent Sky Effects** (thermals, ring halos, clouds): Fade `alpha` to `0.0` smoothly before the chunk/wrap edge and set `depthWrite: false` so the post-process depth-outline pass never draws harsh dark outlines around fading transparent shapes.
4. **Clouds** (`sky.js`): Wrap toroidally over `CLOUD_SPAN = 640`, with both fragment alpha fade (`165 → 295`) and smooth cubic instance scale-in (`215 → 312`) plus outer puffs drawn before the central dome.

### Single-Pass Post-Processing (`src/game/postprocess.js`)
- Renders the scene once into a `WebGLRenderTarget` with an attached `DepthTexture` (`UnsignedIntType`), then composites a single fullscreen triangle pass:
  1. Radial chromatic aberration (`uChromaticAmount`, pulsed on ring collects, boosts, and events).
  2. Fast **3-tap** forward-difference depth silhouette outlines (`dC`, `dR`, `dU`) in `uOutlineColor`, faded smoothly to zero between `52` and `152` units before the horizon mist begins.
  3. Subtle comic halftone dot kiss in dark shadows and viewport corners (`uHalftoneOverlay`).
  4. Animated radial anime speed-lines (`uSpeedLines`, white + cyan + pink streaks during high-speed dives, Breeze Boosts, and Wind Rush).
  5. Slight comic saturation pop (`1.09`), animated risograph grain (`0.042`), and soft vignette.
- **Budget rule**: Keep post-processing strictly single-pass and avoid extra render targets or blur passes unless gated behind an optional high-tier toggle.

---

## 4. Three.js World, Biomes, Events & Performance Rules

### Performance & Memory Discipline
- **Zero Per-Frame Allocations**: Never construct `new THREE.Vector3()`, `new THREE.Matrix4()`, `new THREE.Quaternion()`, `new THREE.Euler()`, or `new THREE.Color()` inside `update()` or `frame()`. Declare module-level scratch instances (`_pos`, `_mat`, `_quat`, `_euler`, `_color`, etc.) and reuse them.
- **Instancing Everywhere**: Trees, cottages, flowers, stones, landmarks, wind rings, thermals, clouds, particles, and all event entities use pre-allocated `InstancedMesh` pools with `frustumCulled = false` and updated `.count`. Keep total draw calls low (~30–40 draw calls for the entire scene).
- **Deterministic Procedural World**: Always use `hash2D(ix, iz, salt)` from `src/game/terrainMath.js` for chunk prop placement so chunk recycles are 100% deterministic and seamless.
- **Adaptive DPR & Paused Rendering** (`src/game/game.js`):
  - Hardware GPUs cap DPR at `1.5` (`crisp`) or `1.0` (`cozy`); software rasterizers (`SwiftShader` / `llvmpipe`) cap at `0.85`.
  - When `mode === 'paused'`, `frame()` skips WebGL rendering unless `pausedNeedsRender` is set (on pause entry, resize, or shader toggle change).
- **Clean Disposal**: Every module exposes a `dispose()` method that disposes all geometries, materials, textures, render targets, and event listeners.

### Flight Physics Philosophy (`src/game/plane.js`)
Papertale should feel **cozy, expressive, and player-owned**—never stiff or on rails:
- **Unforced Rolling & Turning**:
  - Active steering banks smoothly (`rollRate = 4.6`), and active counter-steering levels quickly (`rollRate = 6.8`).
  - Releasing steering lets the plane hold its banked inclination and drift back to horizontal **very slowly** (`rollRate = 0.55` during play).
  - Keep bank-to-yaw coupling gentle (`0.62 * roll - 0.52 * steer`) so banking doesn't violently yank heading.
- **Unforced Pitch**: Passive pitch settling is slow (`0.38`) so climbs and dives hold naturally.
- **Zero Harsh Game-Overs**: Diving to the ground or river triggers a warm cushion breeze that smoothly lifts the plane back into flight with a particle puff and gentle gust SFX.

---

## 5. How to Extend Papertale

### Adding a New Biome
1. **`src/game/biomes.js`**:
   - Add the biome entry to `BIOMES` (with `id`, `code`, `name`, `subtitle`, sky/fog/water/cloud/terrain colors, and `anchorX`/`anchorZ`) and append its ID to `BIOME_ORDER`.
   - Update `sampleBiomeWeights(x, z, out)` and `blendFourColors(...)` to include the new weight (normalize weights so they sum to `1.0`).
2. **`src/game/terrainMath.js`**:
   - Add a distinct topographic height contribution in `getTerrainHeight(x, z)` and blend its terrain color stops in `blendBiomeColor(...)`.
3. **`src/game/world.js`**:
   - Add a color entry in `BIOME_TREE_PALETTES` and optionally a signature `InstancedMesh` landmark inside `rebuildPropsForGrid(...)`.
4. **UI (`index.html` & `src/main.js`)**:
   - Add a `.mesq-pill[data-biome="<id>"]` button to `.mesq-pill-stack` and optionally a keyboard warp shortcut.

### Adding a New Dynamic World Event
1. **`src/game/events.js`**:
   - Register the event metadata + optional atmospheric `mood` override in `EVENT_DEFS` and add its ID to `EVENT_ORDER`.
   - Create a pre-allocated `InstancedMesh` pool (use `createCelMaterial` or a custom fading shader) and implement spawning in `spawnEventEntities(...)` plus per-frame behavior/collision in `update(...)`.
   - Return any flight/post-process modifiers (`tailwindBoost`, `chromaticBoost`, `speedLineBoost`, `scoreMultiplier`).
2. **`src/game/game.js` & `src/game/audio.js`**:
   - Wire any new collectible callback in `events.update(...)` and add a matching procedural Web Audio cue in `audio.js`.
3. **UI (`index.html`)**:
   - Add a `.event-chip[data-event="<id>"]` quick-launch chip in `.event-quick-grid`.

### Adding New Audio Cues
- Keep `src/game/audio.js` 100% procedural Web Audio (zero external `.mp3`/`.wav` assets).
- Pitch musical chimes to the Dmaj9 pentatonic `CHIME_SCALE` so every collectible harmonizes with the ambient chord pad.

---

## 6. Verification Checklist Before Pushing

1. Run `npm run build` and verify zero build errors.
2. Load the app in a browser and confirm **zero** JS console errors, **zero** network errors (no external font/asset fetches), and **zero** WebGL shader compilation warnings.
3. Visually check:
   - Title Start Dial & skewed comic wipe into flight.
   - Smooth horizon/cloud transitions (no dark outlines on fading clouds, no visible chunk edges).
   - At least two biomes and one live world event.
   - Flight Deck pause menu and live shader toggles (`Ink Outlines & Print Grain`, `Halftone Dot Shading`).
