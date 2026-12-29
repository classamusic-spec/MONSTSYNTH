import { useEffect, useRef } from 'react';
import { useApp } from '../../store/store';
import { keyLabel, spellStep } from '../../magic/noteNames';
import { DRUM_PADS } from '../../model/monsters';
import { getState } from '../../store/store';
import { onFrame, onNote } from '../../studio/visualBus';
import { useReducedMotion } from '../hooks/useCaps';

// The trace is a rolling history of the master meter. Slower sampling than
// the audio clock keeps this work off the critical path of playing a key.
export function LevelDisplay() {
  const readout = useRef<HTMLOutputElement>(null);
  const meter = useRef<SVGPolylineElement>(null);
  const ticks = useRef<HTMLDivElement>(null);
  const beats = useApp((s) => s.project.loopBeats);
  const tempo = useApp((s) => s.project.tempo);
  const reduced = useReducedMotion();
  // The little tuner follows what is actually heard. No extra text is
  // announced on every note. The keys have their own accessible labels.
  useEffect(() => {
    let clear: number;
    const stop = onNote((n) => {
      const el = readout.current;
      const s = getState();
      if (!el || n.source === 'laugh' || n.source === 'sky' || n.trackId !== s.selectedTrackId) return;
      if (n.monster === 'mimic' && s.project.tracks.find((t) => t.id === n.trackId)?.sampleId) {
        delete el.dataset.lit;
        return;
      }
      const name =
        n.piano === undefined ? spellStep(n.step, s.project.scale, s.project.key) : spellStep(n.piano, 'chromatic', 0);
      const label = n.monster === 'boom' ? DRUM_PADS[n.step]?.short : keyLabel(name, s.settings.noteNames);
      if (!label) return;
      el.textContent = label;
      el.style.color = 'var(--' + n.monster + '-light)';
      el.dataset.lit = '';
      clearTimeout(clear);
      clear = window.setTimeout(() => {
        delete el.dataset.lit;
      }, 650);
    });
    return () => {
      stop();
      clearTimeout(clear);
    };
  }, []);
  // Keep the beat position legible through silence and rests without
  // rerendering the panel or adding a second clock.
  useEffect(() => {
    let previous = -1;
    return onFrame(({ playing, beat }) => {
      const current = playing && beat >= 0 ? Math.floor(beat) % beats : -1;
      const row = ticks.current;
      if (!row || current === previous) return;
      row.children[previous]?.removeAttribute('data-now');
      row.children[current]?.setAttribute('data-now', '');
      previous = current;
    });
  }, [beats]);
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
      if (!p.playing)
        reset = window.setTimeout(() => {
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
      <div key={beats} ref={ticks} className="beat-markers" aria-hidden>
        {Array.from({ length: beats }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <svg aria-hidden viewBox="0 0 117 40" preserveAspectRatio="none">
        <polyline
          ref={meter}
          points="0,20 117,20"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
      <output ref={readout} aria-hidden="true" className="note-readout" />
      <span>
        {tempo} <small>BPM</small>
      </span>
    </div>
  );
}
