import { useId } from 'react';
import type { MonsterKind } from '../../model/types';
import type { PaintTool } from '../../store/store';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';

const WAVE = 'M0 111 C79 111 72 3 150 38 S235 184 327 62 Q352 32 400 28';

export function PaintGuide({ painter, tool }: { painter: MonsterKind; tool: PaintTool }) {
  const id = useId();
  return (
    <div className="paint-hello" aria-hidden>
      <svg className="paint-trace" viewBox="0 0 400 140" fill="none" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id}>
            {['#55ebfc', '#8971ff', '#fb6bca', '#ff9a59', '#ffe967'].map((color, i) => (
              <stop key={color} offset={i / 4} stopColor={color} />
            ))}
          </linearGradient>
        </defs>
        <path d={WAVE} stroke={`url(#${id})`} strokeLinecap="round" strokeWidth="16" opacity=".2" />
        <path d={WAVE} stroke={`url(#${id})`} strokeLinecap="round" strokeWidth="7" />
        <path className="trace-dashes" d={WAVE} stroke="white" strokeLinecap="round" strokeWidth="2.5" strokeDasharray="2 14" />
      </svg>
      <MonsterArt kind={painter} />
      <Icon name="note" className="paint-trace-note" />
      <Icon name="stars" className="trace-sparkle" />
      {tool === 'brush' ? (
        <svg className="paint-trace-brush" viewBox="0 0 100 110">
          <defs>
            <linearGradient id={`${id}-handle`}>
              <stop stopColor="#bf441c"/><stop offset=".33" stopColor="#ffb32e"/><stop offset=".76" stopColor="#fff587"/><stop offset="1" stopColor="#e98112"/>
            </linearGradient>
            <linearGradient id={`${id}-metal`}>
              <stop stopColor="#543f98"/><stop offset=".33" stopColor="#b7c6ff"/><stop offset=".7" stopColor="#f7feff"/><stop offset="1" stopColor="#7f82d3"/>
            </linearGradient>
          </defs>
          <g transform="translate(16 89) rotate(42)">
            <path d="M-10-46Q-13-106 0-106T10-46Z" fill={`url(#${id}-handle)`} />
            <path d="M-7-32C-20-23-6-10-17 3Q18 2 9-32Z" fill="var(--paint-color)" />
            <path d="M-7-22Q-4-10-9-5" fill="none" stroke="#fff9" strokeWidth="4" strokeLinecap="round" />
            <rect x="-12" y="-48" width="24" height="21" rx="4" fill={`url(#${id}-metal)`} />
            <path d="M-12-43h24m-24 11h24" stroke="#3b337a88" strokeWidth="2"/>
          </g>
        </svg>
      ) : <Icon name={tool === 'stars' ? 'stars' : 'eraser'} className="paint-trace-brush" />}
      <span>{tool === 'stars' ? 'Tap to stamp stars!' : tool === 'eraser' ? 'Pick a monster to paint!' : 'Draw your music!'}</span>
    </div>
  );
}
