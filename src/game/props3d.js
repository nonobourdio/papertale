import * as THREE from 'three';

/**
 * Merges an array of `{ geo, shade }` BufferGeometry parts into a single clean non-indexed
 * BufferGeometry (optionally baking scalar or RGB vertex color tints) and disposes sources.
 */
export function mergeGeometriesWithShade(parts, withVertexColors = false) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = withVertexColors ? [] : null;

  for (let s = 0; s < parts.length; s++) {
    const { geo: src, shade = 1.0, rgb = null } = parts[s];
    const ni = src.index ? src.toNonIndexed() : src;
    if (!ni.attributes.normal) ni.computeVertexNormals();
    const p = ni.attributes.position.array;
    const n = ni.attributes.normal.array;
    const u = ni.attributes.uv ? ni.attributes.uv.array : null;

    for (let i = 0; i < p.length; i++) positions.push(p[i]);
    for (let i = 0; i < n.length; i++) normals.push(n[i]);
    if (u) {
      for (let i = 0; i < u.length; i++) uvs.push(u[i]);
    } else {
      for (let i = 0; i < (p.length / 3) * 2; i++) uvs.push(0);
    }
    if (colors) {
      if (rgb) {
        const vertCount = p.length / 3;
        for (let i = 0; i < vertCount; i++) {
          colors.push(rgb[0], rgb[1], rgb[2]);
        }
      } else {
        for (let i = 0; i < p.length; i++) colors.push(shade);
      }
    }

    if (ni !== src) ni.dispose();
    src.dispose();
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  return geo;
}

export function fillUniformVertexColors(geo, shade = 1.0) {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  arr.fill(shade);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function mergeBoxes(specs, withVertexColors = false) {
  const parts = [];
  for (let s = 0; s < specs.length; s++) {
    const [cx, cy, cz, sx, sy, sz, rx = 0, ry = 0, rz = 0, shade = 1.0] = specs[s];
    const b = new THREE.BoxGeometry(sx, sy, sz);
    if (rx) b.rotateX(rx);
    if (ry) b.rotateY(ry);
    if (rz) b.rotateZ(rz);
    b.translate(cx, cy, cz);
    parts.push({ geo: b, shade });
  }
  return mergeGeometriesWithShade(parts, withVertexColors);
}

// ============================================================================
// 1. UPGRADED DETAILED COTTAGES (with chimney, eaves & cozy front porch)
// ============================================================================

export function createDetailedCottageWallGeo() {
  return mergeBoxes([
    [0, 1.7, 0, 5.2, 3.4, 4.3], // Main house body
    [1.7, 3.8, -1.1, 0.92, 3.2, 0.92], // Chimney shaft
    [0, 0.25, 2.35, 2.4, 0.5, 1.0], // Porch step
    [-1.0, 1.25, 2.7, 0.24, 2.0, 0.24], // Left porch post
    [1.0, 1.25, 2.7, 0.24, 2.0, 0.24], // Right porch post
  ]);
}

export function createDetailedCottageRoofGeo() {
  const mainRoof = new THREE.ConeGeometry(4.3, 2.75, 4);
  mainRoof.rotateY(Math.PI / 4);
  mainRoof.scale(1.08, 1.0, 0.95);
  mainRoof.translate(0, 4.65, 0);

  const porchAwning = new THREE.BoxGeometry(2.6, 0.24, 1.25);
  porchAwning.rotateX(0.24);
  porchAwning.translate(0, 2.35, 2.52);

  const chimneyRim = new THREE.BoxGeometry(1.16, 0.28, 1.16);
  chimneyRim.translate(1.7, 5.45, -1.1);

  return mergeGeometriesWithShade([{ geo: mainRoof }, { geo: porchAwning }, { geo: chimneyRim }]);
}

export function createDetailedCottageWindowGeo() {
  return mergeBoxes([
    [0, 1.85, 0.15, 5.42, 0.98, 1.15], // Side glowing windows
    [-1.4, 1.85, 2.18, 0.95, 0.95, 0.16], // Front left window
    [1.4, 1.85, 2.18, 0.95, 0.95, 0.16], // Front right window
    [0, 1.2, 2.18, 0.96, 1.75, 0.16], // Cozy glowing front doorway
  ]);
}

// ============================================================================
// 2. WINDMILL BLADES, TORII GATES & CRYSTALS (Enhanced Classics)
// ============================================================================

export function createWindmillBladesGeometry() {
  return mergeBoxes([
    [0, 0, 0, 0.9, 0.9, 0.7],
    [0, 3.0, 0, 0.26, 5.4, 0.16],
    [0.54, 3.3, 0.06, 1.02, 4.05, 0.08],
    [0, -3.0, 0, 0.26, 5.4, 0.16],
    [-0.54, -3.3, 0.06, 1.02, 4.05, 0.08],
    [3.0, 0, 0, 5.4, 0.26, 0.16],
    [3.3, -0.54, 0.06, 4.05, 1.02, 0.08],
    [-3.0, 0, 0, 5.4, 0.26, 0.16],
    [-3.3, 0.54, 0.06, 4.05, 1.02, 0.08],
  ]);
}

export function createToriiGateGeometry() {
  return mergeBoxes([
    [-4.4, 5.8, 0, 1.1, 11.6, 1.1],
    [4.4, 5.8, 0, 1.1, 11.6, 1.1],
    [-4.4, 0.7, 0, 1.55, 1.4, 1.55], // Pillar stone bases
    [4.4, 0.7, 0, 1.55, 1.4, 1.55],
    [0, 8.9, 0, 11.6, 0.88, 0.98], // Lower tie beam (nuki)
    [0, 11.4, 0, 13.8, 1.1, 1.38], // Upper sweeping lintel (kasagi)
    [-6.9, 11.85, 0, 2.2, 0.78, 1.32, 0, 0, 0.28], // Upturned left wingtip
    [6.9, 11.85, 0, 2.2, 0.78, 1.32, 0, 0, -0.28], // Upturned right wingtip
    [0, 10.1, 0, 1.0, 1.65, 0.95], // Center tablet
  ]);
}

export function createCrystalClusterGeometry() {
  const parts = [];
  const pushSpire = (ox, oy, oz, rx, rz, rad, h, shade) => {
    const c = new THREE.CylinderGeometry(0.14, rad, h, 6);
    c.translate(0, h * 0.5, 0);
    c.rotateX(rx);
    c.rotateZ(rz);
    c.translate(ox, oy, oz);
    parts.push({ geo: c, shade });
  };
  pushSpire(0, 0, 0, 0, 0, 1.7, 12.2, 1.0);
  pushSpire(-1.6, 0, 0.8, 0.14, 0.30, 1.1, 7.2, 0.92);
  pushSpire(1.5, 0, -0.6, -0.16, -0.26, 1.15, 8.0, 1.06);
  pushSpire(0.4, 0, 1.5, 0.28, -0.1, 0.85, 5.4, 0.96);
  return mergeGeometriesWithShade(parts, true);
}

// ============================================================================
// 3. ARCHED WOODEN RIVER BRIDGES (Flyable Underneath!)
// Span X in [-18, +18], Arch Clearance Y = ~9.8m at center!
// ============================================================================

export function createBridgeDeckGeometry() {
  const parts = [];
  const HALF_SPAN = 18.0;
  const ARCH_HEIGHT = 9.4;
  const SEG_COUNT = 8;

  // Arched deck planks + curved side support stringers
  for (let i = 0; i < SEG_COUNT; i++) {
    const t0 = -1 + (2 * i) / SEG_COUNT;
    const t1 = -1 + (2 * (i + 1)) / SEG_COUNT;
    const tm = (t0 + t1) * 0.5;
    const x0 = t0 * HALF_SPAN;
    const x1 = t1 * HALF_SPAN;
    const y0 = 1.6 + (1.0 - t0 * t0) * ARCH_HEIGHT;
    const y1 = 1.6 + (1.0 - t1 * t1) * ARCH_HEIGHT;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy) + 0.35;
    const angle = Math.atan2(dy, dx);
    const xm = (x0 + x1) * 0.5;
    const ym = (y0 + y1) * 0.5;

    const deck = new THREE.BoxGeometry(segLen, 0.65, 5.4);
    deck.rotateZ(angle);
    deck.translate(xm, ym, 0);
    parts.push({ geo: deck, shade: 0.96 + (1.0 - Math.abs(tm)) * 0.08 });

    // Twin side handrails
    for (const side of [-2.45, 2.45]) {
      const rail = new THREE.BoxGeometry(segLen, 0.34, 0.34);
      rail.rotateZ(angle);
      rail.translate(xm, ym + 1.55, side);
      parts.push({ geo: rail, shade: 1.05 });
    }
  }

  // Vertical railing balusters & twin sturdy stone/timber riverbank abutments
  for (let i = 0; i <= SEG_COUNT; i++) {
    const t = -1 + (2 * i) / SEG_COUNT;
    const x = t * HALF_SPAN;
    const y = 1.6 + (1.0 - t * t) * ARCH_HEIGHT;
    for (const side of [-2.45, 2.45]) {
      const post = new THREE.BoxGeometry(0.36, 1.85, 0.36);
      post.translate(x, y + 0.85, side);
      parts.push({ geo: post, shade: 0.9 });
    }
  }

  // Grounded bank piers on both ends (extend down to -4.5m so they never float)
  for (const endX of [-HALF_SPAN + 0.8, HALF_SPAN - 0.8]) {
    const pier = new THREE.BoxGeometry(3.2, 8.2, 6.2);
    pier.translate(endX, -1.2, 0);
    parts.push({ geo: pier, shade: 0.78 });
  }

  return mergeGeometriesWithShade(parts, true);
}

export function createBridgeAccentGeometry() {
  const parts = [];
  const HALF_SPAN = 18.0;
  const ARCH_HEIGHT = 9.4;
  // Bright comic lantern finials at bridge crown and entrances
  const ts = [-0.96, 0.0, 0.96];
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    const x = t * HALF_SPAN;
    const y = 1.6 + (1.0 - t * t) * ARCH_HEIGHT + 2.25;
    for (const side of [-2.45, 2.45]) {
      const cap = new THREE.OctahedronGeometry(0.58, 0);
      cap.translate(x, y, side);
      parts.push({ geo: cap });
    }
  }
  return mergeGeometriesWithShade(parts, false);
}

// ============================================================================
// 4. ORIGAMI PAPER SAILBOATS (Animated Bobbing & Gliding on Water!)
// ============================================================================

export function createOrigamiBoatHullGeo() {
  // Faceted folded paper boat hull with pointed prow/stern and raised origami center peak
  const hullVerts = [
    // Starboard outer wall (2 triangles)
    0.0, 0.85, -3.2,   1.35, 0.95, 0.0,   0.95, 0.0, -1.7,
    1.35, 0.95, 0.0,   0.95, 0.0, 1.7,    0.95, 0.0, -1.7,
    1.35, 0.95, 0.0,   0.0, 0.85, 3.2,    0.95, 0.0, 1.7,
    // Port outer wall
    0.0, 0.85, -3.2,   -0.95, 0.0, -1.7,  -1.35, 0.95, 0.0,
    -1.35, 0.95, 0.0,  -0.95, 0.0, -1.7,  -0.95, 0.0, 1.7,
    -1.35, 0.95, 0.0,  -0.95, 0.0, 1.7,   0.0, 0.85, 3.2,
    // Deck & cockpit rim
    0.0, 0.85, -3.2,   0.0, 0.48, 0.0,    1.35, 0.95, 0.0,
    0.0, 0.85, -3.2,   -1.35, 0.95, 0.0,  0.0, 0.48, 0.0,
    0.0, 0.85, 3.2,    1.35, 0.95, 0.0,   0.0, 0.48, 0.0,
    0.0, 0.85, 3.2,    0.0, 0.48, 0.0,    -1.35, 0.95, 0.0,
    // Classic origami center paper cone fold
    0.0, 1.85, 0.0,    0.72, 0.65, -0.9,  0.72, 0.65, 0.9,
    0.0, 1.85, 0.0,    -0.72, 0.65, 0.9,  -0.72, 0.65, -0.9,
    0.0, 1.85, 0.0,    -0.72, 0.65, -0.9, 0.72, 0.65, -0.9,
    0.0, 1.85, 0.0,    0.72, 0.65, 0.9,   -0.72, 0.65, 0.9,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(hullVerts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((hullVerts.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return geo;
}

export function createOrigamiBoatSailGeo() {
  const parts = [];
  // Mast
  const mast = new THREE.CylinderGeometry(0.08, 0.1, 5.1, 5);
  mast.translate(0, 2.9, -0.1);
  parts.push({ geo: mast, shade: 0.72 });

  // Main sweeping triangular comic sail (double-faced thin wedge for solid silhouette)
  const mainSailVerts = [
    0.0, 5.25, -0.1,   0.22, 1.35, 1.95,   0.0, 1.35, -0.1,
    0.0, 5.25, -0.1,   0.0, 1.35, -0.1,    0.22, 1.35, 1.95,
    // Front jib sail
    0.0, 4.55, -0.25,  0.0, 1.3, -0.25,    -0.16, 1.2, -2.25,
    0.0, 4.55, -0.25,  -0.16, 1.2, -2.25,  0.0, 1.3, -0.25,
    // Tiny top wind pennant flag
    0.0, 5.45, -0.1,   0.0, 5.05, -0.1,    0.1, 5.25, 0.95,
    0.0, 5.45, -0.1,   0.1, 5.25, 0.95,    0.0, 5.05, -0.1,
  ];
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute(mainSailVerts, 3));
  sailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((mainSailVerts.length / 3) * 2), 2));
  sailGeo.computeVertexNormals();
  parts.push({ geo: sailGeo, shade: 1.04 });

  return mergeGeometriesWithShade(parts, true);
}

// ============================================================================
// 5. FLOATING LILY PADS & LOTUS BLOOMS
// ============================================================================

export function createLilyPadGeo() {
  // Classic pie-notched floating emerald lily pad (310-degree arc)
  const pad = new THREE.CylinderGeometry(1.45, 1.38, 0.16, 11, 1, false, 0.35, Math.PI * 1.78);
  pad.translate(0, 0.08, 0);
  return pad;
}

export function createLotusBloomGeo() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.ConeGeometry(0.24, 0.56, 4);
    petal.rotateX(0.55);
    petal.rotateY(a);
    petal.translate(Math.sin(a) * 0.22 + 0.28, 0.32, Math.cos(a) * 0.22 - 0.15);
    parts.push({ geo: petal, shade: i % 2 === 0 ? 1.06 : 0.94 });
  }
  const core = new THREE.OctahedronGeometry(0.22, 0);
  core.translate(0.28, 0.38, -0.15);
  parts.push({ geo: core, shade: 1.15 });
  return mergeGeometriesWithShade(parts, true);
}

// ============================================================================
// 6. COASTAL WOODEN PIER & BOBBING STRIPED BUOY
// ============================================================================

export function createWoodenPierGeo() {
  const parts = [];
  // Main timber walkway extending along +Z (0 -> 9m)
  const deck = new THREE.BoxGeometry(3.2, 0.32, 9.2);
  deck.translate(0, 0.95, 4.4);
  parts.push({ geo: deck, shade: 1.0 });

  // Cross planks for tactile silhouette
  for (let i = 0; i < 5; i++) {
    const plank = new THREE.BoxGeometry(3.5, 0.14, 0.65);
    plank.translate(0, 1.14, 0.8 + i * 1.9);
    parts.push({ geo: plank, shade: 1.08 });
  }

  // 6 grounded piling posts
  for (const px of [-1.45, 1.45]) {
    for (const pz of [1.2, 4.8, 8.4]) {
      const post = new THREE.CylinderGeometry(0.22, 0.26, 4.6, 6);
      post.translate(px, -0.35, pz);
      parts.push({ geo: post, shade: 0.78 });
    }
  }
  return mergeGeometriesWithShade(parts, true);
}

export function createBuoyBodyGeo() {
  const parts = [];
  const base = new THREE.CylinderGeometry(1.1, 1.35, 1.2, 8);
  base.translate(0, 0.35, 0);
  parts.push({ geo: base, shade: 1.0 });
  const cone = new THREE.CylinderGeometry(0.42, 0.92, 2.2, 8);
  cone.translate(0, 1.9, 0);
  parts.push({ geo: cone, shade: 1.1 });
  return mergeGeometriesWithShade(parts, true);
}

export function createBuoyBeaconGeo() {
  const lamp = new THREE.OctahedronGeometry(0.5, 0);
  lamp.translate(0, 3.35, 0);
  return lamp;
}

// ============================================================================
// 7. TROPICAL CURVED PALM TREES & STRIPED BEACH PARASOLS (Mint Archipelago)
// ============================================================================

export function createPalmTrunkGeo() {
  const parts = [];
  // 5-segment gracefully leaning segmented palm trunk
  const segs = [
    [0.0, 0.0, 0.42, 0.35, 1.8, 0.08],
    [0.18, 1.6, 0.36, 0.30, 1.8, 0.16],
    [0.50, 3.15, 0.31, 0.25, 1.8, 0.24],
    [0.95, 4.65, 0.26, 0.21, 1.7, 0.30],
    [1.48, 6.05, 0.22, 0.17, 1.5, 0.22],
  ];
  for (let i = 0; i < segs.length; i++) {
    const [x, y, rBot, rTop, h, tilt] = segs[i];
    const c = new THREE.CylinderGeometry(rTop, rBot, h, 6);
    c.translate(0, h * 0.5, 0);
    c.rotateZ(-tilt);
    c.translate(x, y, 0);
    parts.push({ geo: c, shade: 0.88 + i * 0.04 });
  }
  return mergeGeometriesWithShade(parts, true);
}

export function createPalmCrownGeo() {
  const parts = [];
  const crownX = 1.82;
  const crownY = 7.35;
  const frondCount = 6;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + 0.25;
    // Inner frond blade rising slightly
    const f1 = new THREE.BoxGeometry(1.15, 0.16, 2.35);
    f1.rotateX(-0.22);
    f1.translate(0, 0.25, 1.15);
    f1.rotateY(angle);
    f1.translate(crownX, crownY, 0);
    parts.push({ geo: f1, shade: 1.06 });

    // Outer drooping frond tip
    const f2 = new THREE.ConeGeometry(0.68, 2.55, 4);
    f2.scale(1.15, 1.0, 0.28);
    f2.rotateX(Math.PI * 0.5 + 0.52);
    f2.translate(0, -0.35, 3.15);
    f2.rotateY(angle);
    f2.translate(crownX, crownY, 0);
    parts.push({ geo: f2, shade: 0.92 });
  }
  // Center crown bud
  const bud = new THREE.DodecahedronGeometry(0.62, 0);
  bud.translate(crownX, crownY + 0.1, 0);
  parts.push({ geo: bud, shade: 1.12 });
  return mergeGeometriesWithShade(parts, true);
}

export function createBeachUmbrellaPoleGeo() {
  const pole = new THREE.CylinderGeometry(0.1, 0.12, 3.6, 5);
  pole.translate(0, 1.8, 0);
  pole.rotateZ(0.14);
  return pole;
}

export function createBeachUmbrellaCanopyGeo() {
  const canopy = new THREE.ConeGeometry(2.45, 1.05, 8);
  canopy.translate(0, 3.55, 0);
  canopy.rotateZ(0.14);
  return canopy;
}

// ============================================================================
// 8. SAKURA CANYON — MULTI-TIERED PAGODA & CARVED STONE LANTERN (TŌRŌ)
// ============================================================================

export function createPagodaBodyGeo() {
  return mergeBoxes([
    [0, 0.8, 0, 7.6, 1.6, 7.6], // Stone plinth base
    [0, 3.1, 0, 5.4, 3.0, 5.4], // Tier 1 walls
    [0, 6.8, 0, 4.2, 2.7, 4.2], // Tier 2 walls
    [0, 10.1, 0, 3.1, 2.4, 3.1], // Tier 3 walls
  ]);
}

export function createPagodaRoofGeo() {
  const parts = [];
  const tiers = [
    { y: 5.15, r: 5.6, h: 1.65, shade: 0.96 },
    { y: 8.65, r: 4.5, h: 1.55, shade: 1.02 },
    { y: 11.95, r: 3.55, h: 1.65, shade: 1.08 },
  ];
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const roof = new THREE.ConeGeometry(t.r, t.h, 4);
    roof.rotateY(Math.PI / 4);
    roof.translate(0, t.y, 0);
    parts.push({ geo: roof, shade: t.shade });
  }
  // Ornate top finial spire (sōrin)
  const spire = new THREE.CylinderGeometry(0.12, 0.34, 3.2, 6);
  spire.translate(0, 14.1, 0);
  parts.push({ geo: spire, shade: 1.15 });
  return mergeGeometriesWithShade(parts, true);
}

export function createPagodaGlowGeo() {
  return mergeBoxes([
    [0, 3.1, 0, 5.6, 1.15, 2.1],
    [0, 3.1, 0, 2.1, 1.15, 5.6],
    [0, 6.8, 0, 4.4, 1.05, 1.7],
    [0, 6.8, 0, 1.7, 1.05, 4.4],
    [0, 10.1, 0, 3.3, 0.95, 1.35],
    [0, 10.1, 0, 1.35, 0.95, 3.3],
  ]);
}

export function createStoneLanternGeo() {
  const parts = [];
  const base = new THREE.CylinderGeometry(0.85, 1.15, 0.65, 6);
  base.translate(0, 0.32, 0);
  parts.push({ geo: base, shade: 0.85 });

  const pillar = new THREE.CylinderGeometry(0.38, 0.48, 2.15, 6);
  pillar.translate(0, 1.65, 0);
  parts.push({ geo: pillar, shade: 0.95 });

  const shelf = new THREE.CylinderGeometry(1.05, 0.68, 0.42, 6);
  shelf.translate(0, 2.85, 0);
  parts.push({ geo: shelf, shade: 1.0 });

  const roof = new THREE.ConeGeometry(1.65, 0.95, 6);
  roof.translate(0, 4.35, 0);
  parts.push({ geo: roof, shade: 1.06 });

  const jewel = new THREE.OctahedronGeometry(0.28, 0);
  jewel.translate(0, 4.95, 0);
  parts.push({ geo: jewel, shade: 1.12 });

  return mergeGeometriesWithShade(parts, true);
}

export function createStoneLanternCoreGeo() {
  const core = new THREE.CylinderGeometry(0.62, 0.62, 0.92, 6);
  core.translate(0, 3.45, 0);
  return core;
}

// ============================================================================
// 9. GIANT STYLIZED TOADSTOOL MUSHROOMS & SCULPTED ROCK CAIRNS
// ============================================================================

export function createMushroomStemGeo() {
  const parts = [];
  const mainStem = new THREE.CylinderGeometry(0.45, 0.72, 2.5, 7);
  mainStem.rotateZ(0.08);
  mainStem.translate(0, 1.2, 0);
  parts.push({ geo: mainStem, shade: 1.0 });

  const babyStem = new THREE.CylinderGeometry(0.26, 0.42, 1.35, 6);
  babyStem.rotateZ(-0.18);
  babyStem.translate(1.15, 0.65, 0.45);
  parts.push({ geo: babyStem, shade: 0.94 });

  return mergeGeometriesWithShade(parts, true);
}

export function createMushroomCapGeo() {
  const parts = [];
  const mainCap = new THREE.SphereGeometry(1.85, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
  mainCap.scale(1.05, 0.78, 1.05);
  mainCap.rotateZ(0.08);
  mainCap.translate(-0.1, 2.2, 0);
  parts.push({ geo: mainCap, shade: 1.02 });

  const babyCap = new THREE.SphereGeometry(0.95, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.58);
  babyCap.scale(1.05, 0.82, 1.05);
  babyCap.rotateZ(-0.18);
  babyCap.translate(1.26, 1.25, 0.45);
  parts.push({ geo: babyCap, shade: 1.08 });

  return mergeGeometriesWithShade(parts, true);
}

export function createRockClusterGeo() {
  const parts = [];
  const r1 = new THREE.DodecahedronGeometry(1.55, 0);
  r1.scale(1.35, 0.72, 1.08);
  r1.translate(0, 0.48, 0);
  parts.push({ geo: r1, shade: 1.0 });

  const r2 = new THREE.DodecahedronGeometry(0.98, 0);
  r2.scale(1.1, 0.88, 0.95);
  r2.rotateY(0.7);
  r2.translate(1.45, 0.35, 0.65);
  parts.push({ geo: r2, shade: 0.88 });

  const r3 = new THREE.DodecahedronGeometry(0.76, 0);
  r3.scale(1.0, 0.68, 1.2);
  r3.translate(-1.25, 0.25, -0.55);
  parts.push({ geo: r3, shade: 1.08 });

  return mergeGeometriesWithShade(parts, true);
}

// ============================================================================
// 10. STARLIGHT INDIGO — FLOATING RUNE ARCH & OBSERVATORY DOME
// ============================================================================

export function createMonolithArchGeo() {
  const parts = [];
  const leftPillar = new THREE.BoxGeometry(1.85, 13.5, 2.2);
  leftPillar.rotateZ(-0.14);
  leftPillar.translate(-6.2, 6.2, 0);
  parts.push({ geo: leftPillar, shade: 0.95 });

  const rightPillar = new THREE.BoxGeometry(1.85, 13.5, 2.2);
  rightPillar.rotateZ(0.14);
  rightPillar.translate(6.2, 6.2, 0);
  parts.push({ geo: rightPillar, shade: 1.02 });

  const leftBase = new THREE.BoxGeometry(3.2, 2.2, 3.2);
  leftBase.translate(-7.1, 0.9, 0);
  parts.push({ geo: leftBase, shade: 0.82 });

  const rightBase = new THREE.BoxGeometry(3.2, 2.2, 3.2);
  rightBase.translate(7.1, 0.9, 0);
  parts.push({ geo: rightBase, shade: 0.82 });

  return mergeGeometriesWithShade(parts, true);
}

export function createMonolithRingGeo() {
  // Floating glowing octahedral rune ring spinning between monolith pillars!
  const ring = new THREE.TorusGeometry(4.4, 0.42, 6, 16);
  return ring;
}

export function createObservatoryBaseGeo() {
  const parts = [];
  const base = new THREE.CylinderGeometry(3.5, 4.1, 6.2, 10);
  base.translate(0, 3.1, 0);
  parts.push({ geo: base, shade: 0.95 });

  const balcony = new THREE.CylinderGeometry(4.4, 4.2, 0.7, 10);
  balcony.translate(0, 6.3, 0);
  parts.push({ geo: balcony, shade: 1.08 });
  return mergeGeometriesWithShade(parts, true);
}

export function createObservatoryDomeGeo() {
  const parts = [];
  const dome = new THREE.SphereGeometry(3.65, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.54);
  dome.translate(0, 6.5, 0);
  parts.push({ geo: dome, shade: 1.0 });

  const scope = new THREE.CylinderGeometry(0.55, 0.72, 4.2, 8);
  scope.rotateX(Math.PI * 0.34);
  scope.translate(0, 8.85, 2.45);
  parts.push({ geo: scope, shade: 1.15 });
  return mergeGeometriesWithShade(parts, true);
}

export function createObservatoryGlowGeo() {
  const lens = new THREE.CylinderGeometry(0.56, 0.56, 0.35, 8);
  lens.rotateX(Math.PI * 0.34);
  lens.translate(0, 9.85, 4.32);
  return lens;
}

// ============================================================================
// 11. LIGHTHOUSE ROTATING LIGHT BEAM CONE (Double-Ended)
// ============================================================================

export function createLighthouseBeamGeo() {
  const parts = [];
  // Cone extending +Z
  const c1 = new THREE.ConeGeometry(5.8, 34.0, 12, 1, true);
  c1.rotateX(-Math.PI * 0.5);
  c1.translate(0, 0, 17.4);
  parts.push({ geo: c1 });

  // Opposite cone extending -Z
  const c2 = new THREE.ConeGeometry(5.8, 34.0, 12, 1, true);
  c2.rotateX(Math.PI * 0.5);
  c2.translate(0, 0, -17.4);
  parts.push({ geo: c2 });

  return mergeGeometriesWithShade(parts, false);
}
