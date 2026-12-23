# Papertale

A cozy, stylized Three.js paper plane gliding game built with custom cel-shading, Ben-Day halftone shaders, depth-based comic ink outlines, seamlessly blending biomes, dynamic sky events, and a tactile comic-pop UI inspired by [mesq.me](https://mesq.me/).

## Features

- **Custom Cel-Shading & Comic Print Shaders**: 3-band stylized cel lighting, rotated 28° screen-space halftone dots in shadows, dual cyan/hot-pink Fresnel rims, single-pass WebGL2 depth-outline post-processing, risograph chromatic offset, radial anime speed-lines, and subtle print grain.
- **Four Seamlessly Blending Biomes**:
  - `01` **Cobalt Meadow** — cobalt-to-cyan skies, candy-belly clouds, emerald hills, cottages, and spinning windmills.
  - `02` **Sakura Canyon** — coral-rose skies, terraced blossom cliffs, cherry groves, and scarlet Torii archways.
  - `03` **Mint Archipelago** — turquoise lagoons, golden sandbars, pop-art groves, and striped lighthouses.
  - `04` **Starlight Indigo** — starry cosmic twilight, plum ridges, glowing windows, and luminous crystal spires.
- **Four Dynamic World Events**:
  - `EV-01` **Starfall Shower** — shooting stars and spinning Star Orbs (`+3` chimes).
  - `EV-02` **Lantern Festival** — rising glowing paper lanterns (`+2` chimes).
  - `EV-03` **Chromatic Wind Rush** — zipping wind ribbons, unlimited Breeze Boost, speed-lines, and `2×` ring chimes.
  - `EV-04` **Bubble Bloom** — giant iridescent Fresnel soap bubbles that pop with bouncy air-hops.
- **Expressive, Unforced Paper-Plane Physics**: Smooth gliding with gentle dihedral self-leveling, energy-conserving dives/climbs, skimming petal/water spray, thermal updrafts, and a soft cushion breeze near the ground.
- **Zero-Asset Procedural Audio**: Web Audio breeze, pentatonic kalimba chimes, starfall harp arpeggios, bubble pops, and warm breathing ambient chords.

## Controls

| Input | Action |
| :--- | :--- |
| `WASD` / `Arrow Keys` / Drag Canvas | Glide, bank & pitch |
| `Space` / `Shift` | Breeze Boost |
| `1` `2` `3` `4` | Warp between biomes |
| `E` | Trigger next dynamic world event |
| `M` | Mute / unmute procedural audio |
| `Esc` / `P` | Open Flight Deck (biomes, events & shader toggles) |

## Local Development

```bash
npm install
npm run dev      # Start Vite dev server at http://localhost:5173
npm run build    # Build production bundle to dist/
npm run preview  # Preview production build
```

## Contributing & Agent Instructions

See **[AGENTS.md](./AGENTS.md)** for full technical instructions on the `mesq.me`-inspired UI design system, custom GLSL shader contracts, Three.js performance discipline, and step-by-step recipes for adding new biomes, shaders, or world events.
