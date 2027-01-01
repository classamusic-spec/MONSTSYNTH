import { useEffect, useRef } from 'react';
import { useApp } from '../../store/store';
import { lightweightGraphics } from '../hooks/graphics';

// The SVG instruments own all hit targets and still play if WebGL is
// unavailable, loading or lost. Only the visible band gets a render loop.
export function LiveBand({ title = false }: { title?: boolean }) {
  const awake = useApp((s) => s.awake);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || awake === title) return;
    // Avoid downloading Three.js on devices without usable acceleration.
    const context = el.getContext('webgl2', {
      alpha: true, antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true,
    });
    if (!context) return;
    let disposed = false;
    let release: (() => void) | undefined;
    void import('./renderBand').then(({ mountBand }) => {
      if (!disposed) release = mountBand(el, context, title);
    }).catch(() => { /* offline or graphics driver unavailable */ });
    return () => {
      disposed = true;
      release?.();
    };
  }, [awake, title]);
  return lightweightGraphics ? null : <canvas ref={canvas} aria-hidden className="live-band" />;
}
