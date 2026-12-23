import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LumiTextureSet {
  furColor: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  furRoughness: THREE.CanvasTexture;
  furShellMask: THREE.DataTexture;
  earInnerColor: THREE.CanvasTexture;
  noseBump: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates seamless warm creamy white kitten fur textures (albedo, bump, roughness),
 * a high-density procedural volumetric shell-fur hair height mask (`furShellMask`),
 * inner ear blush gradient, and subtle nose micro-pebble bump.
 */
export function createLumiTextures(): LumiTextureSet {
  const size = 512;
  const rng = mulberry32(9103);

  // 1. Base creamy alabaster fur albedo
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = '#F6F0E9';
  cCtx.fillRect(0, 0, size, size);

  // 2. Bump height map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // 3. Roughness map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  // Fine directional overlapping hair strokes for base skin/undercoat
  const strokeCount = 13500;
  for (let i = 0; i < strokeCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 10 + rng() * 19;
    const angle = Math.PI * 0.5 + (rng() - 0.5) * 0.30;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;
    const width = 0.7 + rng() * 1.35;
    const shade = rng();

    // Warm ivory / soft oatmeal cream undercoat matching lumi-turnaround.jpg
    const cR = Math.floor(232 + shade * 23);
    const cG = Math.floor(224 + shade * 27);
    const cB = Math.floor(215 + shade * 30);
    const bumpVal = Math.floor(85 + shade * 165);
    const roughVal = Math.floor(172 + (1 - shade) * 72);

    const drawStroke = (ox: number, oy: number) => {
      cCtx.strokeStyle = `rgba(${cR}, ${cG}, ${cB}, ${0.26 + shade * 0.28})`;
      cCtx.lineWidth = width;
      cCtx.beginPath();
      cCtx.moveTo(x + ox, y + oy);
      cCtx.quadraticCurveTo(
        x + ox + dx * 0.5 + (rng() - 0.5) * 2.2,
        y + oy + dy * 0.5,
        x + ox + dx,
        y + oy + dy
      );
      cCtx.stroke();

      bCtx.strokeStyle = `rgba(${bumpVal}, ${bumpVal}, ${bumpVal}, 0.42)`;
      bCtx.lineWidth = width * 1.1;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, y + oy);
      bCtx.lineTo(x + ox + dx, y + oy + dy);
      bCtx.stroke();

      rCtx.strokeStyle = `rgba(${roughVal}, ${roughVal}, ${roughVal}, 0.34)`;
      rCtx.lineWidth = width;
      rCtx.beginPath();
      rCtx.moveTo(x + ox, y + oy);
      rCtx.lineTo(x + ox + dx, y + oy + dy);
      rCtx.stroke();
    };

    drawStroke(0, 0);
    if (x < 24) drawStroke(size, 0);
    if (x > size - 24) drawStroke(-size, 0);
    if (y < 24) drawStroke(0, size);
    if (y > size - 24) drawStroke(0, -size);
  }

  // 4. High-density GPU volumetric shell-fur hair height mask (512x512 RGBA)
  //    R = strand height (0..1, tapered tip survives to upper shells!)
  //    G = warm-cool strand tone variation
  //    B = gentle clump/thickness mask
  const shellSize = 512;
  const shellData = new Uint8Array(shellSize * shellSize * 4);
  // Seed background softly near 0 (empty space between hair tips)
  for (let i = 0; i < shellSize * shellSize; i++) {
    shellData[i * 4 + 0] = 0;
    shellData[i * 4 + 1] = 128;
    shellData[i * 4 + 2] = 0;
    shellData[i * 4 + 3] = 255;
  }

  // Stamp ~42,000 tiny crisp plush kitten hairs across seamless wrapped grid
  // Each hair occupies a tiny soft teardrop cluster giving silky dense fluffy coverage!
  const hairRng = mulberry32(13377);
  const hairCount = 44000;
  for (let h = 0; h < hairCount; h++) {
    const cx = hairRng() * shellSize;
    const cy = hairRng() * shellSize;
    // Slight natural length distribution: most hairs 0.45..1.0, soft undercoat shorter
    const lenRoll = hairRng();
    const height = Math.min(255, Math.floor((0.28 + Math.pow(lenRoll, 0.58) * 0.72) * 255));
    const tone = Math.floor(hairRng() * 255);
    const clump = Math.floor((0.55 + hairRng() * 0.45) * 255);
    const radius = hairRng() < 0.35 ? 2 : 1;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const distSq = dx * dx + dy * dy;
        if (distSq > radius * radius + 0.3) continue;
        const falloff = distSq === 0 ? 1.0 : distSq === 1 ? 0.78 : 0.52;
        const val = Math.floor(height * falloff);
        const px = (Math.floor(cx) + dx + shellSize) % shellSize;
        const py = (Math.floor(cy) + dy + shellSize) % shellSize;
        const idx = (py * shellSize + px) * 4;
        if (val > shellData[idx]) {
          shellData[idx] = val;
          shellData[idx + 1] = tone;
          shellData[idx + 2] = clump;
        }
      }
    }
  }

  const furShellMask = new THREE.DataTexture(shellData, shellSize, shellSize, THREE.RGBAFormat);
  furShellMask.wrapS = THREE.RepeatWrapping;
  furShellMask.wrapT = THREE.RepeatWrapping;
  furShellMask.magFilter = THREE.LinearFilter;
  furShellMask.minFilter = THREE.LinearMipmapLinearFilter;
  furShellMask.generateMipmaps = true;
  furShellMask.needsUpdate = true;

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean, repeat = 2.6) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  // 5. Realistic soft peach-pink inner ear gradient matching lumi-turnaround.jpg
  const earCanvas = document.createElement('canvas');
  earCanvas.width = 256;
  earCanvas.height = 256;
  const eCtx = earCanvas.getContext('2d')!;
  const earGrad = eCtx.createLinearGradient(0, 0, 0, 256);
  earGrad.addColorStop(0.0, '#F6DAE0');
  earGrad.addColorStop(0.42, '#EEC0CB');
  earGrad.addColorStop(0.78, '#E4A3B4');
  earGrad.addColorStop(1.0, '#D48A9F');
  eCtx.fillStyle = earGrad;
  eCtx.fillRect(0, 0, 256, 256);
  // Subtle delicate vein/softness shadow along middle crease
  const earRad = eCtx.createRadialGradient(128, 170, 10, 128, 155, 115);
  earRad.addColorStop(0, 'rgba(195, 108, 130, 0.25)');
  earRad.addColorStop(1, 'rgba(255, 225, 232, 0.0)');
  eCtx.fillStyle = earRad;
  eCtx.fillRect(0, 0, 256, 256);
  const earInnerColor = configureTex(earCanvas, true, 1);

  // 6. Nose micro-pebble bump
  const noseCanvas = document.createElement('canvas');
  noseCanvas.width = 128;
  noseCanvas.height = 128;
  const nCtx = noseCanvas.getContext('2d')!;
  nCtx.fillStyle = '#808080';
  nCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const x = rng() * 128;
    const y = rng() * 128;
    const v = Math.floor(110 + rng() * 48);
    nCtx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    nCtx.beginPath();
    nCtx.arc(x, y, 0.9 + rng() * 1.1, 0, Math.PI * 2);
    nCtx.fill();
  }
  const noseBump = configureTex(noseCanvas, false, 1);

  const furColor = configureTex(colorCanvas, true, 2.4);
  const furBump = configureTex(bumpCanvas, false, 2.8);
  const furRoughness = configureTex(roughCanvas, false, 2.4);

  return {
    furColor,
    furBump,
    furRoughness,
    furShellMask,
    earInnerColor,
    noseBump,
    dispose: () => {
      furColor.dispose();
      furBump.dispose();
      furRoughness.dispose();
      furShellMask.dispose();
      earInnerColor.dispose();
      noseBump.dispose();
    },
  };
}

/**
 * Real-time GPU Volumetric Shell-Fur ShaderMaterial.
 * Renders soft fluffy white kitten fur strands with:
 * - Warm creamy root-to-tip ambient occlusion (#DBD0C4 -> #F7F2EC -> #FFFFFF)
 * - Directional studio key/fill/backlight shading matching scene lighting
 * - Downward natural gravity droop + soft silky fresnel rim sheen
 * - Per-vertex fur length mask support (zero fur near eyes/nose/mouth!)
 */
export function createFurShellMaterial(options: {
  shellMask: THREE.Texture;
  layerIndex: number; // 0..1 normalized shell height
  furLength: number; // world-space max extrusion distance
  uvScale?: number;
  droop?: number;
  colorRoot?: string;
  colorTip?: string;
  depthWrite?: boolean;
}): THREE.ShaderMaterial {
  const {
    shellMask,
    layerIndex,
    furLength,
    uvScale = 6.0, // integer for mathematically seamless wrap across Lathe/Sphere seams!
    droop = 0.016,
    colorRoot = '#EAE3DC',
    colorTip = '#FFFFFF',
    depthWrite = layerIndex < 0.24,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uShellMask: { value: shellMask },
      uLayer: { value: layerIndex },
      uFurLength: { value: furLength },
      uUvScale: { value: Math.max(1, Math.round(uvScale)) },
      uDroop: { value: droop },
      uColorRoot: { value: new THREE.Color(colorRoot) },
      uColorTip: { value: new THREE.Color(colorTip) },
      uLightDir: { value: new THREE.Vector3(0.52, 0.72, 0.68).normalize() },
      uFillDir: { value: new THREE.Vector3(-0.78, 0.35, 0.48).normalize() },
      uBackDir: { value: new THREE.Vector3(-0.22, 0.58, -0.80).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute float aFurWeight;
      uniform float uLayer;
      uniform float uFurLength;
      uniform float uDroop;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying float vWeight;

      void main() {
        vUv = uv;
        vWeight = aFurWeight;

        float localLen = uFurLength * aFurWeight;
        float droopAmt = uDroop * aFurWeight * (uLayer * uLayer);

        vec3 displaced = position + normal * (localLen * uLayer);
        displaced.y -= droopAmt;

        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewDir = normalize(-mvPos.xyz);

        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uShellMask;
      uniform float uLayer;
      uniform float uUvScale;
      uniform vec3 uColorRoot;
      uniform vec3 uColorTip;
      uniform vec3 uLightDir;
      uniform vec3 uFillDir;
      uniform vec3 uBackDir;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying float vWeight;

      void main() {
        if (vWeight < 0.04) discard;

        vec3 sampleCol = texture2D(uShellMask, vUv * uUvScale).rgb;
        float strandH = sampleCol.r;
        float toneVar = sampleCol.g;

        // Soft silky taper from plush dense undercoat into delicate white wisps
        float tipCutoff = pow(uLayer, 1.08);
        float alpha = smoothstep(tipCutoff - 0.22, tipCutoff + 0.08, strandH);
        if (alpha < 0.06) discard;

        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(vViewDir);

        // Soft bright wrapped lighting matching creamy snow-white kitten concept art!
        float ndlKey = max(0.0, (dot(N, uLightDir) + 0.80) / 1.80);
        float ndlFill = max(0.0, (dot(N, uFillDir) + 0.65) / 1.65);
        float ndlBack = pow(max(0.0, dot(N, uBackDir)), 1.6);

        // Luminous velvety backlit rim glow (eliminates grey felt look!)
        float rim = pow(1.0 - max(0.0, abs(dot(N, V))), 2.2);

        // Gentle warm root-to-tip ambient occlusion (subtle depth, never muddy!)
        float ao = mix(0.84, 1.0, smoothstep(0.0, 0.82, uLayer));
        vec3 baseCol = mix(uColorRoot, uColorTip, smoothstep(0.02, 0.78, uLayer));
        baseCol *= mix(0.975, 1.015, toneVar);

        vec3 warmKey = vec3(1.0, 0.99, 0.97) * ndlKey * 0.42;
        vec3 coolFill = vec3(0.88, 0.95, 1.0) * ndlFill * 0.22;
        vec3 ambient = vec3(0.92, 0.94, 0.97) * 0.56;
        vec3 sheenRim = vec3(1.0, 1.0, 1.0) * (rim * 0.24 + ndlBack * 0.14) * (0.45 + 0.55 * uLayer);

        vec3 col = baseCol * (ambient + warmKey + coolFill) * ao + sheenRim * 0.38;

        float finalAlpha = alpha * mix(0.92, 0.50, uLayer * uLayer);
        gl_FragColor = vec4(col, finalAlpha);

        // CRITICAL: Match Canvas ACESFilmicToneMapping + sRGB output so white fur is luminous white, NOT linear grey!
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite,
    side: THREE.FrontSide,
  });
}

/**
 * Custom GLSL gentle expressive vivid blue kitten iris shader.
 * Matches `lumi-turnaround.jpg` and `lumi-expressions.jpg`:
 * - Large, luminous deep-velvet black kitten pupil
 * - Rich sapphire-to-cerulean-to-aqua radial gradient
 * - Soft dark upper limbal ring & recessed top lid shadow
 * - Crisp sparkling dual white catchlights
 * All smoothstep() arguments strictly ascending for 100% WebGL ES compatibility.
 */
export function createIrisMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPupilSize: { value: 0.50 },
      uGlow: { value: 1.05 },
      uShadowTop: { value: 0.36 },
      uLookOffset: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPupilSize;
      uniform float uGlow;
      uniform float uShadowTop;
      uniform vec2 uLookOffset;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        vec3 sclera = vec3(0.96, 0.975, 0.99);
        float scleraEdge = smoothstep(0.91, 0.995, r);

        float rays1 = noise(vec2(angle * 9.0, r * 4.5));
        float rays2 = noise(vec2(angle * 22.0 + 2.3, r * 6.2));
        float fineRays = sin(angle * 44.0 + rays1 * 2.2) * 0.5 + 0.5;
        float fiber = mix(rays1, rays2, 0.45) * 0.62 + fineRays * 0.38;

        // Faithful vivid blue kitten eyes from lumi-turnaround.jpg
        vec3 limbalDark = vec3(0.018, 0.11, 0.32);
        vec3 deepSapphire = vec3(0.04, 0.27, 0.68);
        vec3 vividCerulean = vec3(0.11, 0.56, 0.94);
        vec3 luminousAqua = vec3(0.46, 0.86, 1.0);

        float radialMix = smoothstep(uPupilSize, 0.88, r);
        vec3 irisCol = mix(vividCerulean, deepSapphire, radialMix);
        irisCol += (fiber - 0.48) * vec3(0.09, 0.18, 0.24);

        // Glowing lower sky-blue crescent bounce
        float belowMid = 1.0 - smoothstep(-0.68, 0.08, p.y);
        float outsidePupil = smoothstep(uPupilSize + 0.01, uPupilSize + 0.12, r);
        float insideRim = 1.0 - smoothstep(0.58, 0.91, r);
        float lowerArc = belowMid * outsidePupil * insideRim;
        irisCol = mix(irisCol, luminousAqua, lowerArc * (0.82 + 0.06 * sin(uTime * 1.4)) * uGlow);

        // Soft dark limbal edge framing iris
        float limbal = smoothstep(0.76, 0.92, r);
        irisCol = mix(irisCol, limbalDark, limbal * 0.92);

        // Deep glossy velvety dark kitten pupil
        float pupilMask = 1.0 - smoothstep(uPupilSize - 0.025, uPupilSize + 0.032, r);
        vec3 pupilCol = vec3(0.015, 0.025, 0.058);
        vec3 col = mix(irisCol, pupilCol, pupilMask);

        // Soft upper lid depth shadow
        float topShadow = smoothstep(-0.08, 0.84, p.y) * uShadowTop;
        col *= (1.0 - topShadow * 0.56);

        // Subtle corneal glass fresnel bounce
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.8);
        col += vec3(0.68, 0.88, 1.0) * fresnel * 0.14;

        col = mix(col, sclera, scleraEdge);

        // Iconic soft sparkling kitten catchlights matching lumi-expressions.jpg
        vec2 c1Pos = vec2(-0.28, 0.34) + uLookOffset * 0.035;
        float catch1 = 1.0 - smoothstep(0.125, 0.195, length((p - c1Pos) * vec2(1.0, 0.94)));

        vec2 c2Pos = vec2(0.30, -0.32) + uLookOffset * 0.02;
        float catch2 = 1.0 - smoothstep(0.045, 0.095, length(p - c2Pos));

        vec2 c3Pos = vec2(-0.07, 0.54);
        float catch3 = 1.0 - smoothstep(0.025, 0.058, length(p - c3Pos));

        float glint = clamp(catch1 * 0.98 + catch2 * 0.78 + catch3 * 0.42, 0.0, 1.0);
        col = mix(col, vec3(1.0, 1.0, 1.0), glint);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

/**
 * Retained helper for compatibility with LumiRig interface.
 */
export function createFurHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#FFFFFF') },
      uTint: { value: new THREE.Color('#EAF4FD') },
      uOpacity: { value: 0.22 },
      uPower: { value: 2.8 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uTint;
      uniform float uOpacity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndv, uPower);
        vec3 col = mix(uTint, uColor, fresnel);
        gl_FragColor = vec4(col, smoothstep(0.18, 0.9, fresnel) * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}
