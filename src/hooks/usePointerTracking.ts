import { useEffect, useRef } from 'react';
import type { LumiPointerState } from '../types/lumi';

/**
 * Global zero-re-render pointer & touch tracker.
 * Works seamlessly across both desktop mouse and mobile touchscreens without triggering React renders.
 */
export function usePointerTracking() {
  const pointerRef = useRef<LumiPointerState>({
    x: 0,
    y: 0,
    sx: 0,
    sy: 0,
    distance: 0.65,
    active: false,
    lastActiveAt: 0,
    hoveringLumi: false,
    hoveredZone: null,
    isDown: false,
  });

  useEffect(() => {
    const updateFromClient = (clientX: number, clientY: number) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = (clientX / w) * 2 - 1;
      const ny = -(clientY / h) * 2 + 1;

      const p = pointerRef.current;
      p.x = Math.max(-1, Math.min(1, nx));
      p.y = Math.max(-1, Math.min(1, ny));
      // Approximate proximity distance to hero mascot zone
      const focusX = w >= 768 ? 0.25 : 0.0;
      const focusY = w >= 768 ? 0.0 : -0.15;
      p.distance = Math.min(1.6, Math.hypot(nx - focusX, ny - focusY));
      p.lastActiveAt = performance.now();
      p.active = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updateFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onDown = (e: PointerEvent) => {
      pointerRef.current.isDown = true;
      updateFromClient(e.clientX, e.clientY);
    };

    const onUp = () => {
      pointerRef.current.isDown = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  return pointerRef;
}
