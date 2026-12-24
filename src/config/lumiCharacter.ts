export type LumiCharacterEngine =
  | 'meshy-v62f'
  | 'meshy-v62e'
  | 'meshy-v62'
  | 'procedural-v21';

export type LumiActiveEngine =
  | 'meshy-v62f'
  | 'meshy-v62e'
  | 'meshy-v62'
  | 'procedural-v21'
  | 'procedural-v21-fallback';

/**
 * GLB asset URL for each Meshy hero engine variant.
 * All previous model versions remain intact for instant zero-edit rollback.
 */
export const LUMI_ENGINE_MODEL_URLS: Record<
  Exclude<LumiCharacterEngine, 'procedural-v21'>,
  string
> = {
  'meshy-v62f': '/models/lumi-meshy-v62f.glb',
  'meshy-v62e': '/models/lumi-meshy-v62e.glb',
  'meshy-v62': '/models/lumi-meshy-v62.glb',
};

/**
 * PHASE 10 SINGLE-POINT FEATURE SWITCH
 * ------------------------------------
 * Active default: `'meshy-v62f'` (official promoted Hero: polished rear neck,
 * cleaned AO stripe, rounded rear-torso/rump silhouette, Phase 8.4 paw lifts,
 * and Phase 9.1 rotation-locked `LumiGroundShadow`).
 *
 * Instant runtime rollback & comparison options (no rebuild required):
 *   - `/?character=meshy-v62f`     (or `v62f` — active default)
 *   - `/?character=meshy-v62e`     (or `v62e` — preserved rollback model)
 *   - `/?character=meshy-v62`      (or `v62` / `meshy`)
 *   - `/?character=procedural-v21` (or `procedural` / `v21`)
 *
 * Build-time override (`.env` / CI):
 *   - `VITE_LUMI_CHARACTER=meshy-v62f | meshy-v62e | meshy-v62 | procedural-v21`
 */
export const DEFAULT_LUMI_CHARACTER: LumiCharacterEngine = 'meshy-v62f';

function parseEngineToken(raw: string | null | undefined): LumiCharacterEngine | null {
  const token = raw?.toLowerCase().trim();
  if (!token) return null;
  if (token === 'meshy-v62f' || token === 'v62f') return 'meshy-v62f';
  if (token === 'meshy-v62e' || token === 'v62e') return 'meshy-v62e';
  if (token === 'meshy-v62' || token === 'v62' || token === 'meshy') return 'meshy-v62';
  if (token === 'procedural-v21' || token === 'procedural' || token === 'v21') {
    return 'procedural-v21';
  }
  return null;
}

export function resolveLumiCharacterEngine(): LumiCharacterEngine {
  if (typeof window !== 'undefined') {
    const fromQuery = parseEngineToken(
      new URLSearchParams(window.location.search).get('character')
    );
    if (fromQuery) return fromQuery;
  }

  const fromEnv = parseEngineToken(
    import.meta.env.VITE_LUMI_CHARACTER as string | undefined
  );
  if (fromEnv) return fromEnv;

  return DEFAULT_LUMI_CHARACTER;
}

/**
 * DEV-ONLY helper to verify real `useGLTF` loading-failure fallback in QA
 * via `/?testFallback=1`. Always returns `undefined` in production builds.
 */
export function resolveDevFallbackTestUrl(): string | undefined {
  if (!import.meta.env.DEV || typeof window === 'undefined') return undefined;
  const flag = new URLSearchParams(window.location.search).get('testFallback');
  if (flag === '1' || flag === 'true') {
    return '/models/__phase7_missing_fallback_test__.glb';
  }
  return undefined;
}
