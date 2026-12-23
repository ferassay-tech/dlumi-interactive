import * as THREE from 'three';
import {
  attachFurWeights,
  createArmGeometry,
  createCurvedIrisGeometry,
  createEarFurnishingTuft,
  createEarInnerGeometry,
  createEarOuterGeometry,
  createHappyEyeArcGeometry,
  createHeadGeometry,
  createNoseGeometry,
  createPawGeometry,
  createSmileHalfGeometry,
  createTorsoGeometry,
  createWhiskerGeometry,
} from './lumiGeometry';
import {
  createFurHaloMaterial,
  createFurShellMaterial,
  createIrisMaterial,
  createLumiTextures,
  type LumiTextureSet,
} from './lumiTextures';
import type { LumiTouchZone } from '../../types/lumi';

export interface LumiRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  chestRuff: THREE.Group;
  headGroup: THREE.Group;
  jawMouthGroup: THREE.Group;
  openMouthMesh: THREE.Mesh;
  noseGroup: THREE.Group;
  eyeLeftGroup: THREE.Group;
  eyeRightGroup: THREE.Group;
  eyeBallLeft: THREE.Group;
  eyeBallRight: THREE.Group;
  eyelidUpperLeft: THREE.Group;
  eyelidUpperRight: THREE.Group;
  eyelidLowerLeft: THREE.Group;
  eyelidLowerRight: THREE.Group;
  happyArcLeft: THREE.Mesh;
  happyArcRight: THREE.Mesh;
  blushLeftMat: THREE.MeshBasicMaterial;
  blushRightMat: THREE.MeshBasicMaterial;
  earLeft: THREE.Group;
  earRight: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  pawLeft: THREE.Group;
  pawRight: THREE.Group;
  haunchLeft: THREE.Group;
  haunchRight: THREE.Group;
  tailSegments: THREE.Group[];
  whiskersLeft: THREE.Group;
  whiskersRight: THREE.Group;
  irisMaterial: THREE.ShaderMaterial;
  furHaloMaterial: THREE.ShaderMaterial;
  textures: LumiTextureSet | null;
  dispose: () => void;
}

function tagZone(obj: THREE.Object3D, zone: LumiTouchZone) {
  obj.userData.touchZone = zone;
  obj.traverse((child) => {
    child.userData.touchZone = zone;
  });
}

function createSoftBlushTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(244, 152, 174, 0.58)');
  grad.addColorStop(0.55, 'rgba(246, 178, 194, 0.25)');
  grad.addColorStop(1, 'rgba(246, 178, 194, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * LUMI v2 — High-fidelity white fluffy kitten rig faithful to `lumi-turnaround.jpg`.
 *
 * Key upgrades over v1:
 * - Real-time 14-layer GPU Volumetric Shell-Fur system (root-to-tip creamy AO,
 *   natural gravity droop, soft wrapped studio lighting & silky backlit rim sheen)
 * - ZERO donut neck collar & ZERO detached earmuff cheek spheres
 * - Sculpted continuous organic head, feathered cheeks, triangular kitten ears
 *   with concave blush hollows & wispy white ear furnishings
 * - Gentle sweet wide-open vivid sapphire blue eyes (NO angry hovering brow bar!)
 * - Dainty small pink kitten nose & delicate rosy-taupe `:3` smile
 * - Slender tapered front kitten legs & compact oval paws with pink toe beans
 * - Plush continuous seamless curled kitten tail with extra-long feathery shell fur
 */
export function buildLumiRig(options: { headless?: boolean } = {}): LumiRig {
  const headless = Boolean(options.headless);
  const textures = headless ? null : createLumiTextures();
  const blushTex = headless ? null : createSoftBlushTexture();

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Detect lightweight mobile shell count cleanly
  const isCompactDevice =
    typeof window !== 'undefined' && (window.innerWidth < 768 || (window.devicePixelRatio || 1) > 2.5);
  const shellCount = isCompactDevice ? 8 : 13;

  // Brighter warm creamy base undercoat matching luminous white shell fur & eyelids!
  const furBaseMat = headless
    ? track(
        new THREE.MeshStandardMaterial({
          color: '#FAF6F2',
          roughness: 0.88,
          metalness: 0.0,
        })
      )
    : track(
        new THREE.MeshPhysicalMaterial({
          color: '#FAF5EF',
          map: textures?.furColor ?? null,
          bumpMap: textures?.furBump ?? null,
          bumpScale: 0.012,
          roughnessMap: textures?.furRoughness ?? null,
          roughness: 0.90,
          metalness: 0.0,
          sheen: 1.0,
          sheenRoughness: 0.68,
          sheenColor: new THREE.Color('#FFFFFF'),
          envMapIntensity: 0.65,
        })
      );

  // Soft slightly warmer cream material for eyelids & muzzle pads (no shell distraction)
  const smoothCreamMat = headless
    ? track(
        new THREE.MeshStandardMaterial({
          color: '#F8F2EC',
          roughness: 0.88,
          metalness: 0.0,
        })
      )
    : track(
        new THREE.MeshPhysicalMaterial({
          color: '#FAF5EF',
          map: textures?.furColor ?? null,
          bumpMap: textures?.furBump ?? null,
          bumpScale: 0.008,
          roughness: 0.9,
          metalness: 0.0,
          sheen: 0.9,
          sheenRoughness: 0.65,
          sheenColor: new THREE.Color('#FFFFFF'),
          envMapIntensity: 0.58,
        })
      );

  // Realistic soft peach-pink inner ear with polygonOffset safety
  const earInnerMaterial = headless
    ? track(
        new THREE.MeshStandardMaterial({
          color: '#EEB4C2',
          roughness: 0.72,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    : track(
        new THREE.MeshPhysicalMaterial({
          color: '#F2BECB',
          map: textures?.earInnerColor ?? null,
          roughness: 0.76,
          metalness: 0.0,
          sheen: 0.45,
          sheenColor: new THREE.Color('#FFE8EE'),
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );

  // Dainty soft satin pink kitten nose
  const noseMaterial = headless
    ? track(
        new THREE.MeshStandardMaterial({
          color: '#EC9CB0',
          roughness: 0.36,
          metalness: 0.02,
        })
      )
    : track(
        new THREE.MeshPhysicalMaterial({
          color: '#EE9BB0',
          bumpMap: textures?.noseBump ?? null,
          bumpScale: 0.003,
          roughness: 0.32,
          metalness: 0.0,
          clearcoat: 0.58,
          clearcoatRoughness: 0.28,
        })
      );

  const toeBeanMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#EF9FB2',
      roughness: 0.46,
      metalness: 0.0,
    })
  );

  // Delicate warm rosy-taupe kitten smile line (much softer & gentler than dark maroon!)
  const mouthLineMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#9A6C79',
      roughness: 0.56,
      metalness: 0.0,
    })
  );

  const openMouthInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: '#E18298',
      roughness: 0.48,
      metalness: 0.0,
    })
  );

  // Soft charcoal-slate lash tone (gentler than harsh pure black)
  const lashMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#282E3E',
      roughness: 0.44,
      metalness: 0.04,
    })
  );

  // Delicate pearl-ivory translucent kitten whiskers
  const whiskerMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#DAE4EE',
      roughness: 0.32,
      metalness: 0.04,
      transparent: !headless,
      opacity: headless ? 1.0 : 0.72,
    })
  );

  const scleraMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#F7FAFE',
      roughness: 0.08,
      metalness: 0.0,
    })
  );

  const corneaMaterial = headless
    ? track(
        new THREE.MeshStandardMaterial({
          color: '#2882E0',
          roughness: 0.08,
          metalness: 0.05,
        })
      )
    : track(
        new THREE.MeshPhysicalMaterial({
          color: '#FFFFFF',
          transparent: true,
          opacity: 0.14,
          roughness: 0.02,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          reflectivity: 1.0,
          depthWrite: false,
        })
      );

  const irisMaterial = track(createIrisMaterial());
  const furHaloMaterial = track(createFurHaloMaterial());

  const blushLeftMat = track(
    new THREE.MeshBasicMaterial({
      color: '#F6A4B8',
      map: blushTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  const blushRightMat = track(
    new THREE.MeshBasicMaterial({
      color: '#F6A4B8',
      map: blushTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    cast = true,
    receive = true
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  };

  // Pre-build shared volumetric shell-fur material sets with STRICT INTEGER uvScale (zero seams!)
  const createShellSet = (furLength: number, uvScale: number, droop: number, forceNoDepthWrite = false) => {
    if (headless || !textures) return [] as THREE.ShaderMaterial[];
    const mats: THREE.ShaderMaterial[] = [];
    for (let i = 1; i <= shellCount; i++) {
      const layer = i / shellCount;
      mats.push(
        track(
          createFurShellMaterial({
            shellMask: textures.furShellMask,
            layerIndex: layer,
            furLength,
            uvScale,
            droop,
            depthWrite: forceNoDepthWrite ? false : layer < 0.22,
          })
        )
      );
    }
    return mats;
  };

  const headShellMats = createShellSet(0.056, 6, 0.018);
  const bodyShellMats = createShellSet(0.064, 5, 0.022);
  const earShellMats = createShellSet(0.036, 5, 0.010);
  const limbShellMats = createShellSet(0.034, 4, 0.012);
  // Seamless soft non-banded tail plume shells (depthWrite: false!)
  const tailShellMats = createShellSet(0.046, 4, 0.014, true);

  const attachShells = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mats: THREE.ShaderMaterial[],
    namePrefix: string,
    pos?: THREE.Vector3,
    rot?: THREE.Euler,
    scale?: THREE.Vector3
  ) => {
    if (headless || mats.length === 0) return;
    for (let i = 0; i < mats.length; i++) {
      const shell = new THREE.Mesh(geo, mats[i]);
      shell.name = `${namePrefix}_Shell_${i}`;
      if (pos) shell.position.copy(pos);
      if (rot) shell.rotation.copy(rot);
      if (scale) shell.scale.copy(scale);
      shell.castShadow = false;
      shell.receiveShadow = false;
      // Keep raycasting clean on base solid mesh only
      shell.raycast = () => {};
      parent.add(shell);
    }
  };

  // --- Root Hierarchy ---
  const root = new THREE.Group();
  root.name = 'Lumi_Root';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'Body_Group';
  root.add(bodyGroup);

  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'Torso_Group';
  bodyGroup.add(torsoGroup);

  // Continuous sculpted pear-shaped kitten torso (ZERO donut neck collar!)
  const torsoGeo = track(createTorsoGeometry());
  const torsoPos = new THREE.Vector3(0, 0.01, -0.01);
  const torsoMesh = makeMesh(torsoGeo, furBaseMat, 'Torso');
  torsoMesh.position.copy(torsoPos);
  torsoGroup.add(torsoMesh);
  attachShells(torsoGroup, torsoGeo, bodyShellMats, 'Torso', torsoPos);

  // Soft volumetric chest-ruff V-mane anchor (uses gentle feathered fur shells flowing downward!)
  const chestRuff = new THREE.Group();
  chestRuff.name = 'Chest_Ruff';
  chestRuff.position.set(0, 0.80, 0.25);
  torsoGroup.add(chestRuff);

  const bibGeo = track(new THREE.SphereGeometry(0.24, 30, 22));
  bibGeo.scale(1.06, 0.94, 0.62);
  attachFurWeights(bibGeo, (x, y, z) => {
    // Feathered V-tip pointing downward between front legs!
    const t = THREE.MathUtils.clamp((0.22 - y) / 0.44, 0, 1);
    return z > -0.04 ? 0.65 + t * 0.62 * Math.max(0.2, 1.0 - Math.abs(x) / 0.26) : 0.0;
  });
  const bibMesh = makeMesh(bibGeo, furBaseMat, 'Chest_Mane_Bib');
  chestRuff.add(bibMesh);
  attachShells(chestRuff, bibGeo, bodyShellMats, 'Chest_Mane_Bib');

  // --- Seated Hind Haunches & Back Paws ---
  const buildHaunch = (side: -1 | 1) => {
    const group = new THREE.Group();
    group.name = side < 0 ? 'Haunch_Left' : 'Haunch_Right';
    group.position.set(side * 0.30, 0.27, -0.08);

    const thighGeo = track(new THREE.SphereGeometry(0.27, 28, 22));
    thighGeo.scale(0.84, 0.96, 1.12);
    attachFurWeights(thighGeo, () => 0.82);
    const thighRot = new THREE.Euler(0.18, side * 0.16, -side * 0.14);
    const thigh = makeMesh(thighGeo, furBaseMat, `${group.name}_Thigh`);
    thigh.rotation.copy(thighRot);
    group.add(thigh);
    attachShells(group, thighGeo, bodyShellMats, `${group.name}_Thigh`, undefined, thighRot);

    const backPawGeo = track(createPawGeometry());
    const backPawPos = new THREE.Vector3(side * 0.04, -0.20, 0.20);
    const backPawRot = new THREE.Euler(0, side * 0.18, 0);
    const backPawScale = new THREE.Vector3(0.92, 0.88, 1.08);
    const backPaw = makeMesh(backPawGeo, furBaseMat, `${group.name}_BackPaw`);
    backPaw.position.copy(backPawPos);
    backPaw.rotation.copy(backPawRot);
    backPaw.scale.copy(backPawScale);
    group.add(backPaw);
    attachShells(group, backPawGeo, limbShellMats, `${group.name}_BackPaw`, backPawPos, backPawRot, backPawScale);

    return group;
  };
  const haunchLeft = buildHaunch(-1);
  const haunchRight = buildHaunch(1);
  torsoGroup.add(haunchLeft, haunchRight);

  // --- Graceful Tapered Front Legs & Compact Kitten Paws with Rosy Toe Beans ---
  const armGeo = track(createArmGeometry());
  const pawGeo = track(createPawGeometry());
  const toeFrontGeo = track(new THREE.SphereGeometry(0.036, 14, 12));
  const beanCenterGeo = track(new THREE.SphereGeometry(0.045, 14, 10));
  beanCenterGeo.scale(1.16, 0.34, 1.0);
  const beanToeGeo = track(new THREE.SphereGeometry(0.022, 10, 8));
  beanToeGeo.scale(1.0, 0.42, 1.12);

  const buildFrontArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'Arm_Left' : 'Arm_Right';
    arm.position.set(side * 0.165, 0.56, 0.24);

    const upperRot = new THREE.Euler(-0.08, 0, -side * 0.04);
    const upper = makeMesh(armGeo, furBaseMat, `${arm.name}_Limb`);
    upper.rotation.copy(upperRot);
    arm.add(upper);
    attachShells(arm, armGeo, limbShellMats, `${arm.name}_Limb`, undefined, upperRot);

    const paw = new THREE.Group();
    paw.name = side < 0 ? 'Paw_Left' : 'Paw_Right';
    paw.position.set(side * 0.015, -0.455, 0.075);
    arm.add(paw);

    const pawMesh = makeMesh(pawGeo, smoothCreamMat, `${paw.name}_Cushion`);
    paw.add(pawMesh);
    attachShells(paw, pawGeo, limbShellMats, `${paw.name}_Cushion`);

    // 4 neat subtle kitten toe lobes + rosy pink toe beans underneath
    [-0.058, -0.019, 0.019, 0.058].forEach((tx, idx) => {
      const zBump = idx === 1 || idx === 2 ? 0.106 : 0.090;
      const toe = makeMesh(toeFrontGeo, smoothCreamMat, `${paw.name}_Toe_${idx}`);
      toe.position.set(tx, -0.008, zBump);
      toe.scale.set(0.84, 0.80, 1.1);
      paw.add(toe);

      const bean = makeMesh(beanToeGeo, toeBeanMaterial, `${paw.name}_Bean_${idx}`, false, false);
      // Tucked cleanly inside sole so pink toe beans hide on floor and reveal when waving!
      bean.position.set(tx, -0.048, zBump * 0.72);
      paw.add(bean);
    });

    const mainPad = makeMesh(beanCenterGeo, toeBeanMaterial, `${paw.name}_MainPad`, false, false);
    mainPad.position.set(0, -0.052, 0.01);
    paw.add(mainPad);

    tagZone(arm, side < 0 ? 'pawLeft' : 'pawRight');
    return { arm, paw };
  };
  const { arm: armLeft, paw: pawLeft } = buildFrontArm(-1);
  const { arm: armRight, paw: pawRight } = buildFrontArm(1);
  torsoGroup.add(armLeft, armRight);

  // --- Plush Curled Kitten Tail (7 articulated segments wrapped in feathery shell fur!) ---
  const tailSegments: THREE.Group[] = [];
  const tailRoot = new THREE.Group();
  tailRoot.name = 'Tail_Root';
  tailRoot.position.set(0.11, 0.17, -0.32);
  torsoGroup.add(tailRoot);

  // Longer plush curled kitten tail sweeping gracefully around right flank like lumi-turnaround.jpg
  const tailSegRadii = [0.118, 0.132, 0.144, 0.148, 0.142, 0.128, 0.106];
  const tailSegLengths = [0.18, 0.18, 0.175, 0.165, 0.155, 0.14, 0.12];
  const tailBaseRot: Array<[number, number, number]> = [
    [0.02, 0.68, -0.05],
    [0.0, 0.56, 0.04],
    [0.0, 0.44, 0.16],
    [-0.04, 0.30, 0.28],
    [-0.06, 0.16, 0.34],
    [-0.04, 0.06, 0.30],
    [-0.02, 0.0, 0.18],
  ];

  let parentTail: THREE.Group = tailRoot;
  for (let i = 0; i < tailSegRadii.length; i++) {
    const seg = new THREE.Group();
    seg.name = `Tail_Seg_${i}`;
    seg.userData.baseRot = [...tailBaseRot[i]];
    seg.rotation.set(...tailBaseRot[i]);
    if (i > 0) {
      seg.position.set(tailSegLengths[i - 1] * 0.84, 0, 0);
    }

    const r = tailSegRadii[i];
    const l = tailSegLengths[i];
    const segGeo = track(new THREE.CapsuleGeometry(r, l * 0.88, 12, 22));
    segGeo.rotateZ(Math.PI * 0.5);
    // Longer fluffy plumage swelling naturally toward mid-tail and tip!
    const puff = 0.72 + Math.sin(((i + 0.5) / tailSegRadii.length) * Math.PI) * 0.42;
    attachFurWeights(segGeo, () => puff);
    const segPos = new THREE.Vector3(l * 0.44, 0, 0);
    const mesh = makeMesh(segGeo, furBaseMat, `Tail_Mesh_${i}`);
    mesh.position.copy(segPos);
    seg.add(mesh);
    attachShells(seg, segGeo, tailShellMats, `Tail_Mesh_${i}`, segPos);

    parentTail.add(seg);
    tailSegments.push(seg);
    parentTail = seg;
  }
  tagZone(tailRoot, 'tail');

  // --- Head Hierarchy (Continuous seamless plush kitten skull — ZERO earmuff spheres!) ---
  const headGroup = new THREE.Group();
  headGroup.name = 'Head_Group';
  headGroup.position.set(0, 1.03, 0.03);
  bodyGroup.add(headGroup);

  const headPivotOffsetY = 0.40;

  const craniumGeo = track(createHeadGeometry());
  const craniumPos = new THREE.Vector3(0, headPivotOffsetY, 0);
  const craniumMesh = makeMesh(craniumGeo, furBaseMat, 'Cranium');
  craniumMesh.position.copy(craniumPos);
  headGroup.add(craniumMesh);
  attachShells(headGroup, craniumGeo, headShellMats, 'Cranium', craniumPos);

  // --- Soft Plump Whisker Pads (Muzzle) snugly framed below the nose ---
  const muzzlePadGeo = track(new THREE.SphereGeometry(0.088, 22, 16));
  muzzlePadGeo.scale(1.16, 0.80, 0.68);
  [-1, 1].forEach((side) => {
    const pad = makeMesh(
      muzzlePadGeo,
      smoothCreamMat,
      side < 0 ? 'Muzzle_Pad_Left' : 'Muzzle_Pad_Right'
    );
    pad.position.set(side * 0.064, headPivotOffsetY - 0.132, 0.492);
    pad.rotation.set(0.08, side * 0.16, 0);
    headGroup.add(pad);
  });

  // --- Small Dainty Pink Kitten Nose (Interactive Boop Zone!) ---
  const noseGroup = new THREE.Group();
  noseGroup.name = 'Nose_Group';
  noseGroup.position.set(0, headPivotOffsetY - 0.086, 0.556);
  headGroup.add(noseGroup);

  const noseGeo = track(createNoseGeometry());
  const noseMesh = makeMesh(noseGeo, noseMaterial, 'Nose_Tip');
  noseGroup.add(noseMesh);
  tagZone(noseGroup, 'nose');

  // --- Delicate Gentle `:3` Kitten Smile ---
  const jawMouthGroup = new THREE.Group();
  jawMouthGroup.name = 'Jaw_Mouth';
  jawMouthGroup.position.set(0, headPivotOffsetY - 0.146, 0.546);
  headGroup.add(jawMouthGroup);

  const smileL = makeMesh(track(createSmileHalfGeometry(-1)), mouthLineMaterial, 'Smile_Left', false, false);
  const smileR = makeMesh(track(createSmileHalfGeometry(1)), mouthLineMaterial, 'Smile_Right', false, false);
  jawMouthGroup.add(smileL, smileR);

  const openMouthGeo = track(new THREE.SphereGeometry(0.052, 18, 14));
  openMouthGeo.scale(1.08, 0.86, 0.48);
  const openMouthMesh = makeMesh(openMouthGeo, openMouthInnerMat, 'Open_Mouth_Joy', false, false);
  openMouthMesh.position.set(0, -0.020, -0.008);
  openMouthMesh.visible = false;
  jawMouthGroup.add(openMouthMesh);

  // --- Soft Feathered Peach-Pink Cheek Blush ---
  const blushGeo = track(new THREE.PlaneGeometry(0.24, 0.14));
  const blushLeft = new THREE.Mesh(blushGeo, blushLeftMat);
  blushLeft.name = 'Blush_Left';
  blushLeft.position.set(-0.31, headPivotOffsetY - 0.105, 0.442);
  blushLeft.rotation.set(0.08, -0.58, 0.08);
  headGroup.add(blushLeft);

  const blushRight = new THREE.Mesh(blushGeo, blushRightMat);
  blushRight.name = 'Blush_Right';
  blushRight.position.set(0.31, headPivotOffsetY - 0.105, 0.442);
  blushRight.rotation.set(0.08, 0.58, -0.08);
  headGroup.add(blushRight);

  // --- Delicate Fine Kitten Whiskers ---
  const buildWhiskers = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.name = side < 0 ? 'Whiskers_Left' : 'Whiskers_Right';
    wg.position.set(side * 0.138, headPivotOffsetY - 0.128, 0.506);
    ([0, 1, 2] as const).forEach((idx) => {
      const wGeo = track(createWhiskerGeometry(side, idx));
      const wMesh = makeMesh(wGeo, whiskerMaterial, `${wg.name}_${idx}`, false, false);
      wg.add(wMesh);
    });
    return wg;
  };
  const whiskersLeft = buildWhiskers(-1);
  const whiskersRight = buildWhiskers(1);
  headGroup.add(whiskersLeft, whiskersRight);

  // --- Gentle Round Luminous Blue Kitten Eyes (flush lash line, ZERO hovering angry brow!) ---
  const happyArcGeo = track(createHappyEyeArcGeometry());
  const scleraGeo = track(new THREE.SphereGeometry(0.154, 34, 24));
  const irisCapGeo = track(createCurvedIrisGeometry(0.158, 0.94));
  const corneaGeo = track(new THREE.SphereGeometry(0.166, 34, 24));
  // Solid smooth eyelids strictly larger than cornea (0.186 > 0.166 > 0.158 -> ZERO poke-through!)
  const upperLidCapGeo = track(
    new THREE.SphereGeometry(0.186, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.54)
  );
  const lowerLidCapGeo = track(
    new THREE.SphereGeometry(0.184, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.50)
  );
  // Subtle delicate lash curve tucked cleanly on the closing rim of the upper eyelid
  const lidLashGeo = track(
    new THREE.TorusGeometry(0.186, 0.0072, 10, 28, Math.PI * 0.58)
  );

  const buildEye = (side: -1 | 1) => {
    const socket = new THREE.Group();
    socket.name = side < 0 ? 'Eye_Socket_Left' : 'Eye_Socket_Right';
    // Natural wider-set adorable kitten eye spacing matching lumi-turnaround.jpg
    socket.position.set(side * 0.205, headPivotOffsetY + 0.008, 0.348);
    socket.rotation.set(-0.03, side * 0.27, -side * 0.03);

    const eyeBall = new THREE.Group();
    eyeBall.name = side < 0 ? 'Eye_Ball_Left' : 'Eye_Ball_Right';
    socket.add(eyeBall);

    const sclera = makeMesh(scleraGeo, scleraMaterial, `${eyeBall.name}_Sclera`, false, false);
    eyeBall.add(sclera);

    if (!headless) {
      const iris = makeMesh(irisCapGeo, irisMaterial, `${eyeBall.name}_Iris`, false, false);
      eyeBall.add(iris);

      const cornea = makeMesh(corneaGeo, corneaMaterial, `${eyeBall.name}_Cornea`, false, false);
      eyeBall.add(cornea);
    } else {
      const irisFallbackMat = track(
        new THREE.MeshStandardMaterial({ color: '#1E7BE0', roughness: 0.1, metalness: 0.05 })
      );
      const iris = makeMesh(irisCapGeo, irisFallbackMat, `${eyeBall.name}_Iris`, false, false);
      eyeBall.add(iris);

      const pupilFallbackMat = track(
        new THREE.MeshStandardMaterial({ color: '#071022', roughness: 0.08 })
      );
      const pupil = makeMesh(
        track(createCurvedIrisGeometry(0.160, 0.45)),
        pupilFallbackMat,
        `${eyeBall.name}_Pupil`,
        false,
        false
      );
      eyeBall.add(pupil);
    }

    // Upper solid eyelid (resting angle tucked cleanly higher so open eyes look gentle & wide!)
    const upperLid = new THREE.Group();
    upperLid.name = side < 0 ? 'Eyelid_Upper_Left' : 'Eyelid_Upper_Right';
    const upperCap = makeMesh(upperLidCapGeo, smoothCreamMat, `${upperLid.name}_Mesh`, false, false);
    upperLid.add(upperCap);

    const lidLash = makeMesh(lidLashGeo, lashMaterial, `${upperLid.name}_Lash`, false, false);
    lidLash.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.21);
    lidLash.position.set(0, -0.012, 0.0);
    upperLid.add(lidLash);
    // Open resting tilt hides lash slightly back so Lumi has ZERO floating eyebrows!
    upperLid.rotation.set(-1.18, 0, 0);
    socket.add(upperLid);

    // Lower solid eyelid
    const lowerLid = new THREE.Group();
    lowerLid.name = side < 0 ? 'Eyelid_Lower_Left' : 'Eyelid_Lower_Right';
    const lowerCap = makeMesh(lowerLidCapGeo, smoothCreamMat, `${lowerLid.name}_Mesh`, false, false);
    lowerCap.rotation.set(Math.PI, 0, 0);
    lowerLid.add(lowerCap);
    lowerLid.rotation.set(0.95, 0, 0);
    socket.add(lowerLid);

    // Joyful smiling crescent eye arc shown during happy/petHead reactions
    const happyArc = makeMesh(happyArcGeo, lashMaterial, `${socket.name}_HappyArc`, false, false);
    happyArc.position.set(0, 0.012, 0.172);
    happyArc.visible = false;
    socket.add(happyArc);

    return { socket, eyeBall, upperLid, lowerLid, happyArc };
  };

  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);
  headGroup.add(leftEye.socket, rightEye.socket);

  // --- Articulated Triangular Kitten Ears with Peach-Pink Inner Hollow & Wispy Hair Tufts ---
  const earOuterGeo = track(createEarOuterGeometry());
  const earInnerGeo = track(createEarInnerGeometry());
  const furnishingGeo = track(createEarFurnishingTuft());

  const buildEar = (side: -1 | 1) => {
    const ear = new THREE.Group();
    ear.name = side < 0 ? 'Ear_Left' : 'Ear_Right';
    ear.position.set(side * 0.34, headPivotOffsetY + 0.28, -0.02);
    ear.rotation.set(0.06, side * 0.14, -side * 0.36);

    const outer = makeMesh(earOuterGeo, furBaseMat, `${ear.name}_Outer`);
    ear.add(outer);
    attachShells(ear, earOuterGeo, earShellMats, `${ear.name}_Outer`);

    // Smooth recessed peach-pink inner skin with zero Z-fighting
    const inner = makeMesh(earInnerGeo, earInnerMaterial, `${ear.name}_Inner`, false, true);
    inner.position.set(0, 0.028, 0.072);
    ear.add(inner);

    // Soft fluffy white inner-ear hair puffs nestled naturally at the lower inner edge!
    const puff1 = makeMesh(furnishingGeo, smoothCreamMat, `${ear.name}_Puff_0`, false, false);
    puff1.position.set(-side * 0.088, 0.072, 0.088);
    puff1.rotation.set(0.08, 0, side < 0 ? 0.35 : -0.35);
    puff1.scale.set(0.92, 0.85, 0.72);
    ear.add(puff1);

    const puff2 = makeMesh(furnishingGeo, smoothCreamMat, `${ear.name}_Puff_1`, false, false);
    puff2.position.set(-side * 0.068, 0.125, 0.084);
    puff2.rotation.set(0.10, 0, side < 0 ? 0.55 : -0.55);
    puff2.scale.set(0.68, 0.65, 0.60);
    ear.add(puff2);

    tagZone(ear, 'ear');
    return ear;
  };
  const earLeft = buildEar(-1);
  const earRight = buildEar(1);
  headGroup.add(earLeft, earRight);

  // --- Tag All 7 Interactive Raycast Touch Zones ---
  tagZone(torsoGroup, 'body');
  tagZone(haunchLeft, 'body');
  tagZone(haunchRight, 'body');
  tagZone(armLeft, 'pawLeft');
  tagZone(armRight, 'pawRight');
  tagZone(tailRoot, 'tail');

  craniumMesh.userData.touchZone = 'head';
  blushLeft.userData.touchZone = 'head';
  blushRight.userData.touchZone = 'head';
  headGroup.userData.touchZone = 'head';

  // Ground paws strictly at y = 0
  root.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(bbox.min.y)) {
    bodyGroup.position.y -= bbox.min.y;
  }

  return {
    root,
    bodyGroup,
    torsoGroup,
    chestRuff,
    headGroup,
    jawMouthGroup,
    openMouthMesh,
    noseGroup,
    eyeLeftGroup: leftEye.socket,
    eyeRightGroup: rightEye.socket,
    eyeBallLeft: leftEye.eyeBall,
    eyeBallRight: rightEye.eyeBall,
    eyelidUpperLeft: leftEye.upperLid,
    eyelidUpperRight: rightEye.upperLid,
    eyelidLowerLeft: leftEye.lowerLid,
    eyelidLowerRight: rightEye.lowerLid,
    happyArcLeft: leftEye.happyArc,
    happyArcRight: rightEye.happyArc,
    blushLeftMat,
    blushRightMat,
    earLeft,
    earRight,
    armLeft,
    armRight,
    pawLeft,
    pawRight,
    haunchLeft,
    haunchRight,
    tailSegments,
    whiskersLeft,
    whiskersRight,
    irisMaterial,
    furHaloMaterial,
    textures,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      textures?.dispose();
      blushTex?.dispose();
    },
  };
}
