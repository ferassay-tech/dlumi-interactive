# DLUMI Interactive — Resume Instructions (For Future AI Agents)

Read [CURRENT_STATUS.md](file:///d:/DLUMI%20Interactive/CURRENT_STATUS.md), [PROJECT_HANDOVER.md](file:///d:/DLUMI%20Interactive/PROJECT_HANDOVER.md), and [CHECKPOINT_SHA256_MANIFEST.txt](file:///d:/DLUMI%20Interactive/CHECKPOINT_SHA256_MANIFEST.txt) **before** making any changes.

---

## 1. First-Turn Inspection Checklist
1. Confirm working directory is `D:\DLUMI Interactive`.
2. Note there is **no `.git` directory** in this project (do not assume `git status` / `git diff` works).
3. Verify critical file integrity against [CHECKPOINT_SHA256_MANIFEST.txt](file:///d:/DLUMI%20Interactive/CHECKPOINT_SHA256_MANIFEST.txt):
   - `public/models/lumi-meshy-v62e.glb`: `59BB0DA41B9197AEB7C0CABD130FB554349F2E5CD618931FC7066A8C114537D3`
   - `public/models/lumi-meshy-v62f.glb`: `E24A9E0F10F13E1F3C81AC4D9A08275B25ED979548D6424F100005F15BAA5D21`
   - `src/config/lumiCharacter.ts`: `4DBCAD17924229AEB6FC5740A8A275B2024C62E72E2BC99ADC694C3A75013239`
   - `src/components/character/LumiController.tsx`: `2441BD6002CD01E69B87B094BFB58876F2D31CAECEDE14659D2891EA5D0D49A9`
   - `src/components/character/LumiMeshyV62Model.tsx`: `65908BEC6FBB6D32D2814019492EF81DD427E54C14449D2FB9626C6FDEECE6B7`
4. Check which ports are occupied **before** starting any dev server.
5. Check Blender availability if any 3D sculpting is requested: `D:\tools\blender-5.3.1\blender.exe`.

---

## 2. How to Run LUMI Safely (Multi-Project Rule)
**CRITICAL:** Another project uses **port `5173`**. **NEVER stop, restart, kill, or modify any process on port `5173`!**

1. Check port `5174` first (and check `5176+` if occupied; `5175` was previously used by another process):
   ```powershell
   Get-NetTCPConnection -LocalPort 5174 -ErrorAction SilentlyContinue
   ```
2. If free (or substitute the next verified free port), start Vite in strict port mode:
   ```powershell
   npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
   ```
3. URLs:
   - Default active Hero (`meshy-v62e`): `http://127.0.0.1:5174/`
   - Experimental preview (`meshy-v62f`): `http://127.0.0.1:5174/?character=meshy-v62f`
   - Rollback (`meshy-v62`): `http://127.0.0.1:5174/?character=meshy-v62`
   - Procedural fallback (`procedural-v21`): `http://127.0.0.1:5174/?character=procedural-v21`
4. Build checks (PowerShell 5.1 — use `;`, not `&&`):
   ```powershell
   .\node_modules\.bin\tsc.cmd -b; if ($LASTEXITCODE -eq 0) { .\node_modules\.bin\vite.cmd build }
   ```

---

## 3. Files, Models & Backups That Must NEVER Be Overwritten
- **Never overwrite or delete any existing GLB in `public/models/`**, especially:
  - `lumi.glb` (procedural fallback)
  - `lumi-v1-backup.glb`
  - `lumi (2).glb` (raw source)
  - `lumi-meshy-v62.glb`, `v62b`, `v62c`, `v62d`, **`v62e`** (active default), **`v62f`** (experimental candidate)
  - `lumi-meshy-v63-*.glb` (archived experimental Blender work)
- Always export new geometry changes to a **new versioned GLB** (e.g., `lumi-meshy-v62g.glb`) after creating a fresh timestamped SHA-256 backup.
- **Never modify or delete any directory under `D:\DLUMI_Backups\`.**
  - Note: `D:\DLUMI_Backups\PrePhase9_RearSilhouette\2026-12-23\` is an **incomplete interrupted copy** (do NOT restore from it). Use `2026-12-23_Verified\` instead.
- Do **not** touch the verified `v5.3` eye UV constants, Phase 8.3 blink/seamFix logic, or Phase 8.4 `aPawW` paw-lift shader in `LumiMeshyV62Model.tsx` unless explicitly instructed.
- Do **not** reintroduce `<ContactShadows frames={1} />` in `LumiController.tsx`; keep `LumiGroundShadow` (or replace only with a scene-isolated solution free of `FloatingElements` shadow contamination).

---

## 4. Actions Requiring Explicit User Approval
Always ask before:
- Promoting `lumi-meshy-v62f.glb` (changing `DEFAULT_LUMI_CHARACTER` in `src/config/lumiCharacter.ts` from `'meshy-v62e'` to `'meshy-v62f'`).
- Overwriting or deleting any model, texture, script, or backup.
- Initializing Git, committing, pushing to GitHub, or deploying/publishing.
- Reopening the archived `v6.3` Blender paw-separation branch.
- Stopping or restarting any server process you did not start.

---

## 5. Key Reference Reports
- [PHASE83_IMPLEMENTATION_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE83_IMPLEMENTATION_REPORT.md) — Eye blink fix & left foreleg raycast boundary
- [PHASE84_PAW_INTERACTION_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE84_PAW_INTERACTION_REPORT.md) — Independent front-paw GPU lift
- [PHASE9_REAR_SILHOUETTE_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE9_REAR_SILHOUETTE_REPORT.md) — `v6.2f` rear silhouette refinement
- [PHASE91_SHADOW_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE91_SHADOW_REPORT.md) — `LumiGroundShadow` replacing `ContactShadows`
- [PHASE75_PROMOTION_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE75_PROMOTION_REPORT.md) — Promotion of `v6.2e` to default Hero
- [RECOVERY_GUIDE.md](file:///d:/DLUMI%20Interactive/RECOVERY_GUIDE.md) — Earlier Phase 6.3 recovery checkpoint
