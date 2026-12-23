# LUMI — Interactive 3D Mascot Experience

An original, interactive 3D mascot website featuring **Lumi**, a fluffy white cat with large vivid blue eyes, soft plush fur shaders, raycast touch interaction zones, and smooth real-time mouse/touch tracking.

Built with **React**, **TypeScript**, **Three.js**, **React Three Fiber**, **@react-three/drei**, **GSAP + ScrollTrigger**, and **Tailwind CSS**.

---

## Highlights

- **Original Character Design & Assets** — Consistent character turnaround sheet (`public/images/lumi-turnaround.jpg`), expression sheet (`public/images/lumi-expressions.jpg`), and dreamy world showcase render (`public/images/lumi-world.jpg`).
- **Real 3D Character & GLB Asset** — Fully articulated procedural 3D rig (85 meshes, 60,096 triangles) including sculpted cranium, cheek pillows, soft chest bib, articulated ears with blush inner shells and tufts, pink heart nose, `:3` smile, arched whiskers, front limbs with **rosy pink toe beans underneath**, hind haunches, and a 7-segment seamless plush curled tail. Exported to **`public/models/lumi.glb` (1,225.1 KB binary glTF 2.0)**.
- **Custom GLSL Shaders** —
  - **Vivid Blue Iris Shader** (`createIrisMaterial`): radial fibrous striations, sapphire limbal ring, luminous lower caustic crescent, dynamic cursor-proximity pupil dilation, and dual studio window catchlights.
  - **Velvet Fur Fresnel Halo** (`createFurHaloMaterial`): backlit downy rim fuzz breaking up the white silhouette cleanly against the soft sky-blue atmosphere.
  - **Procedural Canvas Fur Textures**: seamless 512×512 directional hair-stroke albedo, bump, and roughness maps plus inner ear blush gradient and nose micro-pebble bump.
- **Interactive Mouse & Touch Engine** —
  - Smooth damped **eye tracking** with stereo convergence and natural feline angular limits.
  - **Head & upper-body tracking** responding smoothly to cursor/touch position and distance.
  - **7 Raycast Touch Zones** directly on Lumi's 3D geometry: `head`, `nose`, `body`, `pawLeft`, `pawRight`, `ear`, `tail`.
- **12+ Procedural Animations** — Idle breathing, natural blinking (with occasional double-blinks), looking around, head tilting, independent ear micro-twitches, 7-segment traveling-wave tail motion, sitting poise, stretching, happy crescent-eye reaction, curious reaction, playful paw-wave/wink reaction, sleepy rest state, plus nose boop, head pat, and body roll reactions.
- **Editorial Web Experience** — Full-screen Hero (`MEET LUMI.`), Interact guide, live-synced Personality cards (`Curious`, `Playful`, `Sleepy`, `Friendly`), Discover gallery showcasing original project assets + GLB download, minimal glass navbar, loading veil, and WebGL error boundary.
- **Performance & Accessibility** — Single persistent WebGL canvas, adaptive DPR (`[1, 1.5]` mobile / `[1, 2]` desktop), procedural `<Environment>` lightformers (zero external HDR downloads), zero per-frame React re-renders, resource disposal on unmount, optional Web Audio interaction chimes, and `prefers-reduced-motion` support.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | React 18 + TypeScript + Vite 6 |
| 3D Engine | Three.js, React Three Fiber, `@react-three/drei` |
| Motion | GSAP 3 + ScrollTrigger |
| Styling | Tailwind CSS 3 + custom frosted glass utilities |
| Icons | `lucide-react` |
| Audio | Optional procedural Web Audio API chimes (muted by default) |

---

## Getting Started

### Prerequisites
- Node.js `>= 18` (Node `22+` recommended)
- `pnpm` (or `npm`)

### Installation

```bash
pnpm install
```

### Run Development Server

```bash
pnpm dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Production Build & Preview

```bash
pnpm build
pnpm preview
```

### Re-export the Binary `.glb` Model

If you customize Lumi's geometry inside `src/components/character/buildLumiRig.ts` or `lumiGeometry.ts`, regenerate `public/models/lumi.glb` with:

```bash
pnpm export-model
```

---

## Project Architecture

```text
DLUMI Interactive/
├── public/
│   ├── images/
│   │   ├── lumi-turnaround.jpg     # Front, 3/4, profile, back concept sheet
│   │   ├── lumi-expressions.jpg    # 2x2 mood portraits (Curious, Playful, Sleepy, Friendly)
│   │   └── lumi-world.jpg          # Atmospheric world showcase render
│   └── models/
│       └── lumi.glb                # Exported binary glTF 2.0 character model (1.2 MB)
├── scripts/
│   └── export-lumi-glb.mjs         # Node.js GLTFExporter pipeline
└── src/
    ├── components/
    │   ├── character/
    │   │   ├── lumiGeometry.ts     # Sculpted Lathe/Buffer/Tube/Extrude builders
    │   │   ├── lumiTextures.ts     # Procedural fur maps + GLSL iris & fur-halo shaders
    │   │   ├── buildLumiRig.ts     # Full articulated hierarchy & touch-zone tagging
    │   │   ├── EyeTracking.ts      # Damped gaze, saccades, convergence & pupil dilation
    │   │   ├── CharacterAnimations.ts  # 12+ blended procedural animations
    │   │   ├── InteractionZones.ts # Raycast zone resolver & reaction feedback
    │   │   ├── LumiModel.tsx       # R3F character host & pointer handlers
    │   │   └── LumiController.tsx  # Persistent adaptive WebGL Canvas & lighting stage
    │   ├── effects/
    │   │   ├── FloatingElements.tsx # Frosted glass orbs, ring halo & sparkles
    │   │   └── ErrorBoundary.tsx    # Graceful WebGL fallback with original art
    │   ├── navigation/
    │   │   └── Navbar.tsx          # Minimal frosted-glass floating nav
    │   ├── sections/
    │   │   ├── HeroSection.tsx
    │   │   ├── InteractSection.tsx
    │   │   ├── PersonalitySection.tsx
    │   │   ├── DiscoverSection.tsx
    │   │   └── FooterSection.tsx
    │   └── ui/
    │       ├── LoadingScreen.tsx
    │       └── ReactionBadge.tsx
    ├── hooks/
    │   ├── usePointerTracking.ts
    │   ├── useScrollChoreography.ts
    │   └── useReducedMotion.ts
    ├── styles/index.css
    ├── types/lumi.ts
    ├── utils/audioChime.ts
    ├── App.tsx
    └── main.tsx
```

---

## Character Interaction Guide

| Zone / Control | Behavior |
| --- | --- |
| Move cursor / drag touch | Smooth eye tracking, head turn, subtle upper-body lean, ear swivel, and pupil dilation based on proximity. |
| Click / tap **Head** | Happy crescent eye squints, gentle purr vibration, and warm cheek blush. |
| Click / tap **Nose** | Playful nose boop recoil, brief squint, happy hop, and giggle feedback. |
| Click / tap **Body** | Cozy cloud stretch-and-roll with tail lift. |
| Click / tap **Paws** | Raises paw high to wave, revealing **rosy pink toe beans** with a cheeky wink. |
| Click / tap **Ears** | Alert ear swivel and curious head tilt. |
| Click / tap **Tail** | Lively fluffy tail swish and playful bounce. |
| **Orbit View** buttons (Hero) | Rotate Lumi around 360° to inspect side, back, and curled plush tail silhouette. |
| **Personality Cards** | Smoothly transition Lumi's live 3D mood between `Curious`, `Playful`, `Sleepy`, and `Friendly`. |
| **Sound Toggle** (Navbar) | Opt-in soft procedural Web Audio chirps & purrs (muted by default). |
| **Motion Toggle** (Navbar) | Switches between full animation and reduced-motion calm mode. |

---

## Notes & Known Limitations

- **Character Creation Pipeline**: Local Blender and external image-to-3D APIs were not present in this environment. Rather than using a flat image or unrelated stock model, Lumi is constructed from high-craft original procedural 3D geometry guided directly by the generated turnaround and expression reference sheets, paired with custom GLSL eye and fur shaders, and exported to a valid binary glTF 2.0 file (`public/models/lumi.glb`).
- **Live GLSL Materials vs. GLB Export**: `public/models/lumi.glb` uses universal PBR `MeshStandardMaterial` surfaces so it opens cleanly in Blender and third-party glTF viewers. The live website mounts the shared rig builder directly to apply custom GLSL iris/fur-halo shaders and canvas textures in real time with zero decode delay.
- **Software/Headless WebGL**: Very low-end GPUs or browsers with WebGL disabled automatically fall back to the `SceneErrorBoundary` displaying Lumi's original character artwork.
