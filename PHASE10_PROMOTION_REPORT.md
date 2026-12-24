# LUMI — Phase 10 Report: Promote `v6.2f` as Official Default Hero

**Promotion Date:** 2026-12-24  
**Official Default Hero:** **`public/models/lumi-meshy-v62f.glb`** (`868,084` bytes / `0.83 MB`, SHA-256 `E24A9E0F10F13E1F3C81AC4D9A08275B25ED979548D6424F100005F15BAA5D21`)  
**Preserved Rollback Model:** `public/models/lumi-meshy-v62e.glb` (`868,080` bytes / `0.83 MB`, SHA-256 `59BB0DA41B9197AEB7C0CABD130FB554349F2E5CD618931FC7066A8C114537D3`)  
**Modified Source File:** [lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) (SHA-256 `4DBCAD17...` → `E4205AC186E4360CC2FBA444800E3BE4A882082EA45B92FA2505CE429A40BA15`)  
**GitHub Repository:** `https://github.com/ferassay-tech/dlumi-interactive` (PRIVATE, branch `main`, baseline commit `b26d4d0`)

---

## 1. Change Applied
Only the single-point character feature switch in [lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) was changed:

- `DEFAULT_LUMI_CHARACTER`: `'meshy-v62e'` → **`'meshy-v62f'`**
- Updated doc comment above `DEFAULT_LUMI_CHARACTER` to document `meshy-v62f` as the official Hero and `meshy-v62e` as the preserved rollback option.
- **No changes** to any GLB model, texture, geometry, sculpting, `LumiMeshyV62Model.tsx`, `LumiController.tsx`, Phase 8.4 paw lifts, Phase 9.1 `LumiGroundShadow`, `InteractionZones.ts`, fallback boundary, or unrelated components.

### Runtime Selection URLs (No Rebuild Required)
- Default homepage (`/`): **`meshy-v62f`** (`lumi-meshy-v62f.glb`)
- Rollback (`/?character=meshy-v62e` or `?character=v62e`): `meshy-v62e` (`lumi-meshy-v62e.glb`)
- Earlier rollback (`/?character=meshy-v62`): `meshy-v62` (`lumi-meshy-v62.glb`)
- Procedural fallback (`/?character=procedural-v21`): `procedural-v21` (`LumiModel.tsx`)

---

## 2. Pre-Promotion & Post-Promotion Backups
- **Pre-Promotion Backup:** `D:\DLUMI_Backups\PrePhase10_Promotion\2026-12-24\src\config\lumiCharacter.ts` (SHA-256 `4DBCAD17924229AEB6FC5740A8A275B2024C62E72E2BC99ADC694C3A75013239`, verified match).
- **Post-Promotion Backup:** `D:\DLUMI_Backups\PostPhase10_Promotion\2026-12-24_v62f_Hero\` (SHA-256 verified against `SHA256_MANIFEST.txt`).
- Both GLB models (`lumi-meshy-v62e.glb` and `lumi-meshy-v62f.glb`) remain intact locally and tracked in Git LFS.

---

## 3. Verification Summary

### Automated Checks (Passed)
- **TypeScript (`tsc -b`):** **PASS** (`0` errors)
- **Production Build (`vite build`):** **PASS** (`49.13s`)
  - `dist/index.html`: `1.89 kB` (`0.91 kB` gz)
  - `dist/assets/index-D4180g8F.js`: `172.41 kB` (`57.35 kB` gz)
  - `dist/assets/r3f-DZQ-kBoT.js`: `412.10 kB` (`132.34 kB` gz)
  - `dist/assets/three-DGaqBc2v.js`: `683.97 kB` (`176.35 kB` gz)
  - `dist/assets/gsap-DdEiTQuA.js`: `70.90 kB` (`27.95 kB` gz)
- **HTTP Verification on Port `5174`** (port `5173` untouched):
  - `GET http://127.0.0.1:5174/` → `200 OK`
  - `GET /src/config/lumiCharacter.ts` → serves `export const DEFAULT_LUMI_CHARACTER = "meshy-v62f";`
  - `HEAD /models/lumi-meshy-v62f.glb` → `200 OK` (`868,084` bytes)
  - `HEAD /models/lumi-meshy-v62e.glb` → `200 OK` (`868,080` bytes)
- **SHA-256 Integrity:** Both GLBs, `LumiController.tsx` (`2441BD60...`), `LumiMeshyV62Model.tsx` (`65908BEC...`), `LumiModel.tsx`, `CharacterFallbackBoundary.tsx`, and `InteractionZones.ts` verified byte-for-byte unchanged.

### Browser Verification
- **Prior Automated QA (Phases 8.4, 9, 9.1):** Verified `lumi-meshy-v62f.glb` across `0°`, `~90°`, `~145°`, `~180°`, `~240°` desktop + `390×844` mobile, independent left/right front paw lifts, Nose Boop, Tail Swish, eye alignment/blinking, and `LumiGroundShadow` with `0` console errors.
- **Automated Webview Check Post-Edit on Port `5174`:** Blocked because no active webview browser window was connected to the Language Server (`no active webview browser windows connected to Language Server`); paused cleanly before pushing.
- **Manual User Browser Approval (2026-12-24):** User manually inspected both `v6.2f` (default `/`) and `v6.2e` (rollback `/?character=meshy-v62e`) in their browser and explicitly approved finalizing Phase 10, committing, and pushing to `origin/main`.

---

## 4. Safety & Deployment Status
- **Not deployed** (local only; GitHub repo is **PRIVATE**).
- Port `5173` (another user project) was **not touched**.
- `lumi-meshy-v62e.glb` and all previous backups remain intact.
