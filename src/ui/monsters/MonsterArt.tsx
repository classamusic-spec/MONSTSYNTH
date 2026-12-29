import { memo, useId } from 'react';
import type { Accessory } from '../../model/monsters';
import type { MonsterKind } from '../../model/types';
import { Accessory as AccessoryArt, ACCESSORY_ANCHORS, EYE_LINE } from './accessories';

export interface MonsterArtProps {
  kind: MonsterKind;
  accessory?: Accessory;
  className?: string;
  /** Echo copies behind the monster (visualises the delay). */
  echoes?: boolean;
  title?: string;
  /** Interactive instruments also need a giggle pose for tickles and lessons. */
  instrument?: boolean;
}

// Thumbnails share pre-rendered poses of the full-resolution Three.js
// models. A shelf of 30 songs still costs zero WebGL contexts.
const portraits = import.meta.glob<string>('../../assets/portraits/*.webp', { eager: true, query: '?url', import: 'default' });
function portrait(kind: MonsterKind, pose: string) {
  return portraits[`../../assets/portraits/${kind}-${pose}.webp`];
}

export const MonsterArt = memo(function MonsterArt({ kind, accessory = 'none', className, echoes, title, instrument }: MonsterArtProps) {
  const uid = `m${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const anchor = ACCESSORY_ANCHORS[kind];
  return (
    <svg
      className={`monster-svg ${className ?? ''}`}
      viewBox="0 0 200 200"
      data-kind={kind}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      preserveAspectRatio="xMidYMax meet"
    >
      {echoes && (
        <defs>
          <filter id={`${uid}-ghost`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 0.24  0 0 0 0 0.88  0 0 0 0 0.78  0 0 0 0.75 0" />
          </filter>
        </defs>
      )}
      <ellipse className="m-shadow" cx={100} cy={192} rx={kind === 'grumble' ? 70 : 52} ry={6.5} fill="#050622" opacity={0.35} />
      {echoes && (
        <g className="m-echoes" aria-hidden>
          <use href={`#${uid}-figure`} className="m-echo m-echo-1" filter={`url(#${uid}-ghost)`} />
          <use href={`#${uid}-figure`} className="m-echo m-echo-2" filter={`url(#${uid}-ghost)`} />
        </g>
      )}
      <g className="m-body" style={{ transformOrigin: '100px 190px' }}>
        <g id={`${uid}-figure`}>
          <g className="portrait-poses">
            <image href={portrait(kind, 'idle')} className="portrait-idle" width={200} height={200} />
            <image href={portrait(kind, 'sing')} className="portrait-sing" width={200} height={200} />
            <image href={portrait(kind, 'sleep')} className="portrait-sleep" width={200} height={200} />
            {instrument && <image href={portrait(kind, 'happy')} className="portrait-happy" width={200} height={200} />}
          </g>
          {accessory !== 'none' && (
            <g className="m-accessory" data-accessory={accessory} transform={`translate(${anchor.x} ${anchor.y}) scale(${anchor.s}) rotate(${anchor.r ?? 0})`}>
              {/* An inner group to animate (a costume change drops it in; the giggles lift shades): `.m-accessory` keeps its anchor. */}
              <g className="m-hat">
                <AccessoryArt kind={accessory} uid={uid} eyeY={EYE_LINE[kind]} />
              </g>
            </g>
          )}
        </g>
      </g>
    </svg>
  );
});
