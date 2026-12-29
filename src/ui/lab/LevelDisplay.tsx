import { useEffect, useRef } from 'react';
import { useApp } from '../../store/store';
import { onFrame } from '../../studio/visualBus';
import { useReducedMotion } from '../hooks/useCaps';

// The trace is a rolling history of the master meter. Slower sampling than
// the audio clock keeps this work off the critical path of playing a key.
export function LevelDisplay() {
  const meter = useRef<SVGPolylineElement>(null);
  const tempo = useApp((s) => s.project.tempo);
  const reduced = useReducedMotion();
  useEffect(() => {
    const clearTrace = () => meter.current?.setAttribute('points', '0,20 117,20');
    clearTrace();
    if (reduced) return;
    const samples = Array<number>(40).fill(0);
    let last = 0;
    let quiet = samples.length;
    let reset: number | undefined;
    const stop = onFrame((p) => {
      const now = performance.now();
      if (now - last < 45 || !meter.current) return;
      last = now;
      const level = Math.min(1, Math.sqrt(p.level) * 2.2);
      quiet = level < 0.02 ? quiet + 1 : 0;
      if (quiet > samples.length) return;
      // Let the studio go idle promptly. One timer clears any remaining tail.
      clearTimeout(reset);
      if (!p.playing) reset = window.setTimeout(() => {
        samples.fill(0);
        quiet = samples.length;
        clearTrace();
      }, 240);
      samples.shift();
      samples.push(level);
      meter.current.setAttribute('points', samples.map((v, i) => `${i * 3},${20 + (i % 2 ? 1 : -1) * v * 17}`).join(' '));
    });
    return () => {
      stop();
      clearTimeout(reset);
    };
  }, [reduced]);
  return (
    <div className="level-display">
      <svg aria-hidden viewBox="0 0 117 40" preserveAspectRatio="none">
        <polyline ref={meter} points="0,20 117,20" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" />
      </svg>
      <span>{tempo} <small>BPM</small></span>
    </div>
  );
}
