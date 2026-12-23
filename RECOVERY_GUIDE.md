# LUMI — Interactive 3D Mascot Experience · Recovery Guide

**Checkpoint Date:** `2026-12-22` (Post Phase 6.3 Blender Pipeline & QA)  
**Project Root:** `D:\DLUMI Interactive`  
**Backup Root:** `D:\DLUMI_Backups\PreRestart_Checkpoint\2026-12-22_Phase63`  
**Portable Blender:** `D:\tools\blender-5.3.1\blender.exe` (`5.3.1`, SHA-256 verified)  
**Production Status:** **UNTOUCHED** (`LumiModel.tsx` + `public/models/lumi.glb` remain on procedural `v2.1`)

---

## 1. Current Project Status Summary

| Asset / Version | Path | Size | Status |
| --- | --- | --- | --- |
| **Production Hero (v2.1)** | `public/models/lumi.glb` + `src/components/character/LumiModel.tsx` | `1.32 MB` | Untouched, active on `/` |
| **Backup v1** | `public/models/lumi-v1-backup.glb` | `1.20 MB` | Untouched backup |
| **Original 4-Cat Meshy Source** | `public/models/lumi (2).glb` | `11.09 MB` | Untouched source |
| **Isolated Meshy Cat #1** | `public/models/lumi-meshy-single.glb` | `9.57 MB` | Extracted Cat #1 |
| **Optimized Meshy v5.3 (Rollback)** | `public/models/lumi-meshy-single-opt.glb` + `LumiMeshyHybridModel.tsx` | `0.82 MB` | Verified v5.3 symmetrical UV eye shader |
| **Meshy v6.1 (Smooth Tail)** | `public/models/lumi-meshy-v6.glb` + `LumiMeshyV6Model.tsx` | `0.82 MB` | Continuous Catmull-Rom plush tail + 5 moods |
| **Meshy v6.2 (Sculpted Rear + Eye Fix)** | `public/models/lumi-meshy-v62.glb` + `LumiMeshyV62Model.tsx` | `0.82 MB` | **Best clean seated silhouette right now**; rear lobes removed, neck bridged, `Happy / Pat` UV-seam lower-rim sliver fixed |
| **Meshy v6.3 (Blender Rig + Toe Beans)** | `public/models/lumi-meshy-v63-blender.glb` + `LumiMeshyV63Model.tsx` | `1.44 MB` | Real 5-bone Blender armature (`Lumi_Rig`) + spotless white waving paw sole with **4 pink toe beans + 1 palm pad**; editable in `blender/lumi_v63_master.blend` |

### Completed & Verified
- Official portable **Blender 5.3.1** installed & SHA-256 verified at `D:\tools\blender-5.3.1\blender.exe` (official ZIP SHA-256: `7545c1e6e505297e8ba63d2cd6939daeba6c90c91946a8f6b7ef741e334b8005`).
- Automated Blender sculpting, separation, toe-bean modeling, rigging & GLB export script: `scripts/blender-sculpt-v63.py`.
- Editable master Blender project: `blender/lumi_v63_master.blend` (+ `.blend1` + untouched `blender/lumi_v63_source_backup.blend`).
- `27` host-verified QA screenshots permanently archived inside `qa-screenshots/phase6/`.
- TypeScript check & production Vite build passed (`exit 0`, production bundle `138.14 kB` — all experimental routes stay dev-only).
- `0` console/WebGL/GLSL errors, `49/49` HTTP `200 OK` requests verified in browser QA.

### Known Remaining Polish Items (Experimental Only)
- **`Meshy v6.3` waving arm collar:** Planar triangle cut around `Lumi_Arm_L` shows a jagged rim edge during `Hold Wave` (`qa-screenshots/phase6/9dd25061_final_step_309.png`) and a pale inner plug between front legs at rest. Requires clean manual edge-loop sculpting / retopology in `blender/lumi_v63_master.blend`.
- **`Meshy v6.3` rear shell seam:** Watertight (`0` blue-sky gaps / `0` floating ribbons) and softened neck curve, but shows an oval perimeter seam where `Lumi_Smooth_Rear_Shell` meets the textured flanks (`qa-screenshots/phase6/9dd25061_final_step_276.png`).
- **`Meshy v6.2` note:** Cleanest seated silhouette with spotless `Happy / Pat` eyes (`9dd25061_final_step_214.png`), ready if you prefer promoting a non-waving seated hero first.

---

## 2. How to Resume After Windows Restart

1. **Open terminal in project root:**
   ```powershell
   cd "D:\DLUMI Interactive"
   ```
2. **Start the dev server** *(dependencies are already installed; run `pnpm install` only if `node_modules` is missing)*:
   ```powershell
   .\node_modules\.bin\vite.cmd --port 5173 --strictPort --host 127.0.0.1
   ```
3. **Open the isolated comparison preview:**
   - Main production app (untouched procedural `v2.1`): `http://127.0.0.1:5173/`
   - Experimental comparison studio (`v6.2 vs v6.3`, `Hold Wave`, `Back`, `Side`, `3/4`, `Front`): `http://127.0.0.1:5173/?compare=meshy`
4. **Type-check & build:**
   ```powershell
   .\node_modules\.bin\tsc.cmd -b; if ($LASTEXITCODE -eq 0) { .\node_modules\.bin\vite.cmd build }
   ```
5. **Re-run or edit Blender 5.3.1:**
   - Open GUI: `& "D:\tools\blender-5.3.1\blender.exe" "D:\DLUMI Interactive\blender\lumi_v63_master.blend"`
   - Re-run automated export: `& "D:\tools\blender-5.3.1\blender.exe" --background --python "D:\DLUMI Interactive\scripts\blender-sculpt-v63.py"`

---

## 3. Verifying File Integrity Against Backup

A SHA-256 manifest (`CHECKSUMS_SHA256.txt`) is stored in both:
- `D:\DLUMI Interactive\CHECKSUMS_SHA256.txt`
- `D:\DLUMI_Backups\PreRestart_Checkpoint\2026-12-22_Phase63\CHECKSUMS_SHA256.txt`

To re-verify after restart:
```powershell
Get-Content "D:\DLUMI Interactive\CHECKSUMS_SHA256.txt" | ForEach-Object {
  if ($_ -match '^([0-9a-f]{64})  (.+)$') {
    $expected = $matches[1]; $rel = $matches[2]
    $actual = (Get-FileHash (Join-Path "D:\DLUMI Interactive" $rel) -Algorithm SHA256).Hash.ToLower()
    if ($actual -ne $expected) { Write-Output "MISMATCH: $rel" }
  }
}
```
*(No output = 100% match.)*

---

## 4. Next Decision Point
When ready to continue:
1. Polish the `Lumi_Arm_L` socket edge loop & rear-shell blend inside `blender/lumi_v63_master.blend`, **or**
2. Promote **`Meshy v6.2`** to production behind a fallback to procedural `v2.1` while keeping `v6.3` experimental.
