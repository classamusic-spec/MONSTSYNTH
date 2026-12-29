import { memo, useEffect, useRef } from 'react';
import { onFrame } from '../../studio/visualBus';
import { isReducedMotion } from '../hooks/useCaps';
import type { locations } from './World';

type Habitat = typeof locations[number]['id'];

// A luminous visitor to the forest. Its wings close towards the body.
function Moth() {
  return (
    <svg className="night-moth" viewBox="0 0 86 68" fill="currentColor">
      {[1, -1].map((side) => (
        <g key={side} transform={`translate(43 41) scale(${side} 1)`}>
          <g className="moth-wing">
            <path d="M0 0 Q4-27 38-36 Q41-7 9 0 Q33 2 23 21 Q4 20 0 0Z" opacity=".85" />
            <path d="M2-4Q12-24 33-30Q28-11 2-4" fill="#fff" />
            <path d="M5 0Q24 4 21 15Q14 15 5 0" fill="#fff" opacity=".7" />
            <circle cx="29" cy="-12" r="2.5" fill="#fff" />
          </g>
          <path d="M0 0Q-2-11 7-17" fill="none" stroke="#fff" strokeWidth="2" />
        </g>
      ))}
      <ellipse cx="43" cy="42" rx="3" ry="11" fill="#fffad7" />
    </svg>
  );
}

function Shoal() {
  return (
    <svg viewBox="0 0 225 110" className="shoal" fill="currentColor">
      {[[32, 48, .8], [9, 14, .48], [81, 18, .66], [123, 48, .98], [88, 79, .53], [3, 75, .41]].map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <path fill="#024c8d" opacity=".7" d="M16 0Q39-26 66-6L72 0Q58 17 29 9L16 4Z" />
          <path d="M16 0Q44-33 72 0Q44-13 16 3Z" />
          <path d="M25-4 46-24 51-11M29 7 40 19 50 8" />
          <path className="fish-tail" d="M20 1 0-13Q6 0 0 14Z" />
          <circle cx="59" cy="-2" r="2" fill="white" />
        </g>
      ))}
    </svg>
  );
}

// Only a single opacity pulse per downbeat. The audio clock owns the tempo.
export const Wildlife = memo(function Wildlife({ world }: { world: Habitat }) {
  const flare = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let last = -1;
    return onFrame(({ playing, beat }) => {
      const bar = playing ? Math.floor(beat / 4) : -1;
      if (bar === last) return;
      last = bar;
      if (bar >= 0 && !isReducedMotion()) {
        flare.current?.animate?.([{ opacity: .68 }, { opacity: 0 }], { duration: 940, easing: 'ease-out' });
      }
    });
  }, []);
  return (
    <div className="habitat">
      <div className="horizon-light" ref={flare} />
      {world === 'valley' && [0, 1, 2].map((i) => <div key={i} className="flutter"><Moth /></div>)}
      {world === 'reef' && <><div className="sunshafts" /><Shoal /><Shoal /></>}
      {world === 'canyon' && [0, 1, 2].map((i) => <div key={i} className="comet" />)}
    </div>
  );
});
