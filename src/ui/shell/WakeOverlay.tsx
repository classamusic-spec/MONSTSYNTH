import { trick, wave } from '../monsters/tricks';
import { LiveBand } from '../monsters/LiveBand';
import { useRef } from 'react';
import { useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';
import { Logo } from './Logo';
import { locations } from './World';
import { useLookAt } from '../lab/useLookAt';

const lineUp = ['puff', 'boom', 'bloop', 'grumble', 'mimic', 'spark'] as const;

function WelcomeBand() {
  const band = useRef<HTMLSpanElement>(null);
  useLookAt(band);
  return (
    <span ref={band} className="welcome-band" aria-hidden>
      {lineUp.map((kind) => (
        <span className="performer" onPointerEnter={(e) => trick(e.currentTarget)} data-kind={kind} key={kind}>
          <MonsterArt kind={kind} />
        </span>
      ))}
    </span>
  );
}

// A single deliberate gesture anywhere on the artwork unlocks Web Audio.
export function WakeOverlay({ place, onChange }: { place: number; onChange: (index: number) => void }) {
  const awake = useApp((s) => s.awake);
  const ready = useApp((s) => s.ready);
  if (awake) return null;
  return (
    <>
      <button className="wake" aria-label={ready ? "Let's play! Wake up the monsters" : 'Waking up…'} onClick={() => void studio.wake()}>
        <span className="overture" aria-hidden>
          {[0,1,2,3].map((i) => <i key={i}><Icon name="note" /></i>)}
        </span>
        <Logo dance tagline={false} />
        <WelcomeBand />
        <LiveBand title />
        <span className="wake-btn">
          <Icon name="play" />
          {ready ? "Let's play!" : 'Waking up…'}
        </span>
      </button>
      <div className="world-choices" role="group" aria-label="Choose a world">
        {locations.map(({ id, name }, index) => (
          <button
            key={id}
            type="button"
            className="world-choice"
            aria-pressed={index === place}
            onClick={(e) => {
              onChange(index);
              const cast = e.currentTarget.closest('.app')?.querySelector<HTMLElement>('.welcome-band');
              if (cast) wave(cast);
            }}
            aria-label={name}
            title={name}
          >
            <i className={`vista-${id}`} aria-hidden />
            <span>{name}</span>
            {index === place && <Icon name="check" />}
          </button>
        ))}
      </div>
    </>
  );
}
