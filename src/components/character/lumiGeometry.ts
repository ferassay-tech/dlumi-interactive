import * as THREE from 'three';

/**
 * LUMI v2 — Anatomically refined continuous kitten sculpture helpers.
 * Guided directly by `public/images/lumi-turnaround.jpg` and `lumi-expressions.jpg`:
 * - Zero donut neck collar
 * - Zero detached earmuff spheres on cheeks
 * - Natural slightly triangular plush kitten ears with concave blush hollows
 * - Smooth organic head-to-cheek-to-muzzle silhouette
 * - Natural tapered front legs & small cute oval kitten paws
 * - Per-vertex `aFurWeight` attribute driving real-time GPU volumetric shell fur
 *   (short silky fur on muzzle/paws, zero fur inside eye sockets/nose, lush feathery fur on cheeks/chest/tail!)
 */

/**
 * Attaches per-vertex `aFurWeight` attribute controlling volumetric shell-fur length.
 */
export function attachFurWeights(
  geo: THREE.BufferGeometry,
  weightFn: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number
) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const weights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    weights[i] = THREE.MathUtils.clamp(
      weightFn(
        pos.getX(i),
        pos.getY(i),
        pos.getZ(i),
        norm ? norm.getX(i) : 0,
        norm ? norm.getY(i) : 1,
        norm ? norm.getZ(i) : 0
      ),
      0,
      1.35
    );
  }
  geo.setAttribute('aFurWeight', new THREE.BufferAttribute(weights, 1));
  return geo;
}

/**
 * Seamless sculpted pear-shaped seated kitten torso (no donut collar!).
 * Matches the graceful front, 3/4, side, and back silhouettes of `lumi-turnaround.jpg`.
 */
export function createTorsoGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.01, -0.01],
    [0.26, 0.0],
    [0.39, 0.09],
    [0.44, 0.25],
    [0.43, 0.42],
    [0.39, 0.59],
    [0.34, 0.74],
    [0.31, 0.88],
    [0.30, 0.99],
    [0.27, 1.08],
    [0.16, 1.13],
    [0.01, 1.14],
  ];
  const geo = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    48
  );
  // Rotate Lathe UV seam straight to the back so front chest has ZERO vertical seam!
  geo.rotateY(Math.PI);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const h = THREE.MathUtils.clamp(y / 1.14, 0, 1);
    // Natural slightly wider lower seated haunches
    const hipSwell = 1.0 + Math.pow(1.0 - h, 1.4) * 0.14;
    x *= hipSwell * 0.96;
    z *= 0.98 + Math.pow(1.0 - h, 1.3) * 0.14;

    // Gentle soft front chest puff curving seamlessly into V-mane ruff!
    if (z > 0) {
      const chestBulge = Math.exp(-Math.pow((h - 0.70) / 0.22, 2)) * 0.09;
      z += chestBulge * Math.min(1, z / 0.25);
    } else {
      // Gentle arched kitten back spine
      const backCurve = Math.sin(h * Math.PI) * 0.075;
      z -= backCurve * Math.min(1, -z / 0.25);
    }

    // Soft side-cheek/collar blend near top
    if (h > 0.88) {
      const topT = (h - 0.88) / 0.12;
      z -= topT * 0.025;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  // Longer lush feathery fur along chest V-bib & back flank, softer on lower base
  attachFurWeights(geo, (x, y, z) => {
    const h = THREE.MathUtils.clamp(y / 1.14, 0, 1);
    let w = 0.78 + Math.sin(h * Math.PI) * 0.14;
    // Extra fluffy kitten chest mane bib (front center upper torso)
    if (z > 0.08 && h > 0.48 && h < 0.90) {
      const bib = Math.exp(-Math.pow(x / 0.28, 2)) * Math.exp(-Math.pow((h - 0.72) / 0.20, 2));
      w += bib * 0.42;
    }
    // Trim right near floor contact so paws look neat
    if (h < 0.10) w *= THREE.MathUtils.smoothstep(h, 0.0, 0.10) * 0.65 + 0.35;
    return w;
  });
  return geo;
}

/**
 * Continuous sculpted kitten head matching `lumi-turnaround.jpg` (ZERO earmuff spheres!).
 * Features: gentle rounded crown, seamless outward-flaring fluffy lower cheeks,
 * delicate rounded muzzle dome, soft tucked chin, and shallow recessed eye beds.
 */
export function createHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.515, 64, 48);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    // Faithful kitten head proportions from turnaround sheet (balanced, adorable, NOT ballooned!)
    x *= 1.07;
    y *= 0.93;
    z *= 0.97;

    // Natural seamless soft kitten cheek puff tapering gently outward
    const cheekBand = Math.exp(-Math.pow((ny + 0.18) / 0.36, 2));
    const cheekSide = Math.pow(Math.max(0, Math.abs(nx) - 0.20), 1.3);
    const cheekForward = 0.62 + 0.38 * Math.max(0, nz);
    x += Math.sign(x) * cheekBand * cheekSide * cheekForward * 0.135;

    // Gentle muzzle / snout cushion forward at center-lower front
    const snoutDist = Math.hypot(nx * 1.45, (ny + 0.28) * 1.72);
    if (nz > 0.2 && snoutDist < 0.78) {
      const s = Math.cos((snoutDist / 0.78) * Math.PI * 0.5);
      z += Math.pow(s, 1.3) * 0.088 * Math.max(0, nz);
    }

    // Subtle soft eye socket hollow so large round blue eyes sit organically inside the skull
    if (nz > 0.32) {
      const dL = Math.hypot((nx + 0.39) * 1.05, ny + 0.02);
      const dR = Math.hypot((nx - 0.39) * 1.05, ny + 0.02);
      const eyeRecess = Math.exp(-Math.pow(dL / 0.26, 2)) + Math.exp(-Math.pow(dR / 0.26, 2));
      z -= eyeRecess * 0.045;
    }

    // Subtle softening right under the chin so head rests cozily on chest ruff
    if (ny < -0.62) {
      y *= 0.94;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  // Detailed fur-length map:
  //   - ZERO fur directly over eye openings, nose tip, and mouth crease!
  //   - SHORT velvety fur on snout bridge & chin
  //   - PLUSH medium fur on forehead, crown, back of head
  //   - EXTRA FLUFFY feathered fur radiating from outer cheeks!
  attachFurWeights(geo, (x, y, z) => {
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    let w = 0.72;

    // Lush longer fur along outward cheeks (seamless fluffy cheek ruffs!)
    const cheek = Math.exp(-Math.pow((ny + 0.16) / 0.32, 2)) * Math.max(0, Math.abs(nx) - 0.32);
    w += cheek * 0.78;

    // Subtle soft crown puff
    if (ny > 0.55) w += 0.12;

    // Clear fur cleanly around both eyes so eyes sparkle razor-sharp!
    if (nz > 0.3) {
      const dL = Math.hypot((nx + 0.39) * 1.08, ny + 0.02);
      const dR = Math.hypot((nx - 0.39) * 1.08, ny + 0.02);
      const eyeClear = Math.min(dL, dR);
      w *= THREE.MathUtils.smoothstep(eyeClear, 0.22, 0.37);

      // Keep muzzle nose/mouth area short velvety plush
      const snoutD = Math.hypot(nx * 1.35, (ny + 0.27) * 1.45);
      w *= 0.28 + 0.72 * THREE.MathUtils.smoothstep(snoutD, 0.16, 0.44);
    }

    return w;
  });

  return geo;
}

/**
 * Refined triangular-rounded fluffy kitten ear outer shell matching `lumi-turnaround.jpg`.
 * Real concave inner hollow so pink inner ear sits deeply with ZERO Z-fighting!
 */
export function createEarOuterGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.225, 34, 26);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const t = THREE.MathUtils.clamp((y + 0.225) / 0.45, 0, 1);
    // Natural kitten triangular taper with soft rounded tip
    const widthTaper = 1.04 - Math.pow(t, 1.12) * 0.78;
    const thickness = 0.52 * (1.0 - t * 0.30);

    x *= widthTaper;
    y = t * 0.43;
    z *= thickness;
    z += Math.pow(t, 1.7) * 0.028;

    // Gentle concave cup across front face
    if (z > 0) {
      const center = Math.max(0, 1.0 - Math.abs(x) / 0.15);
      z -= center * Math.sin(t * Math.PI) * 0.042;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  // Short velvety fur on front edge, plush on back of ear
  attachFurWeights(geo, (_x, y, z) => {
    const t = THREE.MathUtils.clamp(y / 0.43, 0, 1);
    if (z > 0.015) return 0.16; // Keep inner edge tidy near pink skin
    return 0.58 * (1.0 - t * 0.25);
  });
  return geo;
}

/**
 * Smooth recessed realistic blush-pink inner ear skin.
 */
export function createEarInnerGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.155, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const t = THREE.MathUtils.clamp((y + 0.155) / 0.31, 0, 1);
    const widthTaper = 1.02 - Math.pow(t, 1.12) * 0.78;
    x *= widthTaper;
    y = t * 0.32;
    z *= 0.20;
    z += Math.pow(t, 1.7) * 0.022;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Soft plush teardrop tuft for delicate inner-ear hair furnishings (no jagged stripes!).
 */
export function createEarFurnishingTuft(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.055, 16, 12);
  geo.scale(1.45, 0.72, 0.52);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Small dainty delicate pink triangular kitten nose matching `lumi-turnaround.jpg`.
 */
export function createNoseGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.032);
  shape.bezierCurveTo(0.028, -0.026, 0.052, 0.008, 0.048, 0.026);
  shape.bezierCurveTo(0.044, 0.042, 0.016, 0.042, 0, 0.034);
  shape.bezierCurveTo(-0.016, 0.042, -0.044, 0.042, -0.048, 0.026);
  shape.bezierCurveTo(-0.052, 0.008, -0.028, -0.026, 0, -0.032);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.020,
    bevelSize: 0.013,
    bevelSegments: 6,
    curveSegments: 18,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Delicate arched silky kitten whisker filament.
 */
export function createWhiskerGeometry(side: -1 | 1, index: 0 | 1 | 2): THREE.BufferGeometry {
  const yOffset = (1 - index) * 0.028;
  const droop = index === 0 ? 0.014 : index === 1 ? -0.018 : -0.058;
  const spread = index === 0 ? 0.34 : index === 1 ? 0.38 : 0.33;
  const zSweep = index === 0 ? -0.055 : index === 1 ? -0.085 : -0.105;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, yOffset, 0),
    new THREE.Vector3(side * spread * 0.42, yOffset + 0.014 + droop * 0.2, 0.018),
    new THREE.Vector3(side * spread * 0.78, yOffset + droop * 0.65, zSweep * 0.5),
    new THREE.Vector3(side * spread, yOffset + droop, zSweep),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.0046, 6, false);
}

/**
 * Gentle delicate kitten smile half-curve (`:3`).
 */
export function createSmileHalfGeometry(side: -1 | 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.012, 0.014),
    new THREE.Vector3(side * 0.016, -0.014, 0.014),
    new THREE.Vector3(side * 0.048, -0.018, 0.008),
    new THREE.Vector3(side * 0.082, 0.004, -0.008),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.0078, 8, false);
}

/**
 * Joyful smiling crescent eye arc matching the Friendly/Happy portrait in `lumi-expressions.jpg`.
 */
export function createHappyEyeArcGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.128, -0.012, 0.0),
    new THREE.Vector3(-0.068, 0.056, 0.028),
    new THREE.Vector3(0.0, 0.072, 0.036),
    new THREE.Vector3(0.068, 0.056, 0.028),
    new THREE.Vector3(0.128, -0.012, 0.0),
  ]);
  return new THREE.TubeGeometry(curve, 22, 0.0175, 10, false);
}

/**
 * Curved spherical iris cap with centered polar-planar UVs [0..1].
 */
export function createCurvedIrisGeometry(radius = 0.158, halfAngle = 0.94): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 38, 22, 0, Math.PI * 2, 0, halfAngle);
  geo.rotateX(Math.PI * 0.5);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const maxXY = radius * Math.sin(halfAngle);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) / (maxXY * 2.0), 0.5 + pos.getY(i) / (maxXY * 2.0));
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Graceful tapered front kitten forearm emerging naturally from chest shoulders.
 */
export function createArmGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.01, -0.45],
    [0.095, -0.43],
    [0.102, -0.30],
    [0.114, -0.15],
    [0.138, 0.0],
    [0.132, 0.12],
    [0.01, 0.15],
  ];
  const geo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    26
  );
  geo.computeVertexNormals();

  attachFurWeights(geo, (_x, y) => {
    const t = THREE.MathUtils.clamp((y + 0.45) / 0.60, 0, 1);
    return 0.42 + t * 0.40; // Neat velvety wrist, plush upper arm
  });
  return geo;
}

/**
 * Cute compact kitten paw cushion matching `lumi-turnaround.jpg`.
 */
export function createPawGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.116, 26, 18);
  geo.scale(1.04, 0.64, 1.24);
  geo.computeVertexNormals();
  attachFurWeights(geo, (_x, y) => (y < -0.025 ? 0.0 : 0.30)); // Bare pink beans area underneath!
  return geo;
}
