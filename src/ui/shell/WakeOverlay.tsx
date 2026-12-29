import { LiveBand } from '../monsters/LiveBand';
import { useRef } from 'react';
import { useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';
import { Logo } from './Logo';
import { useLookAt } from '../lab/useLookAt';

const lineUp = ['puff', 'boom', 'bloop', 'grumble', 'mimic', 'spark'] as const;

function WelcomeBand() {
  const band = useRef<HTMLSpanElement>(null);
  useLookAt(band);
  return (
    <span ref={band} className="welcome-band" aria-hidden>
      {lineUp.map((kind) => (
        <span className="performer" data-kind={kind} key={kind}>
          <MonsterArt kind={kind} />
        </span>
      ))}
    </span>
  );
}

// A single deliberate gesture anywhere on the artwork unlocks Web Audio.
export function WakeOverlay() {
  const awake = useApp((s) => s.awake);
  const ready = useApp((s) => s.ready);
  if (awake) return null;
  return (
    <button className="wake" aria-label={ready ? "Let's play! Wake up the monsters" : 'Waking up…'} onClick={() => void studio.wake()}>
      <Logo tagline={false} />
      <WelcomeBand />
      <LiveBand title />
      <span className="wake-btn">
        <Icon name="play" />
        {ready ? "Let's play!" : 'Waking up…'}
      </span>
    </button>
  );
}
