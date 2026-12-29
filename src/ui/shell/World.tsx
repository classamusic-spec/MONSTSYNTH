import { Resonance } from './Resonance';
import { useRef } from 'react';
import { updateSettings } from '../../store/actions';
import { useApp } from '../../store/store';
import { Icon } from '../icons/Icon';
import { Wildlife } from './Wildlife';
import { say } from './bubbles';

export const locations = [
  { id: 'valley', name: 'Echo Valley' },
  { id: 'reef', name: 'Bubble Reef' },
  { id: 'canyon', name: 'Crystal Canyon' },
] as const;

const storageKey = 'monster-synth.world';
export function initialPlace() {
  try {
    const saved = localStorage.getItem(storageKey);
    return Math.max(0, locations.findIndex(({ id }) => id === saved));
  } catch {
    return 0;
  }
}

export function rememberPlace(place: number) {
  try {
    localStorage.setItem(storageKey, locations[place].id);
  } catch {
    // Private sessions can still travel between worlds.
  }
}

export function WorldControls({ place, onChange }: { place: number; onChange: (place: number) => void }) {
  const volume = useApp((s) => s.settings.volume);
  const beforeMute = useRef(0.8);
  const next = (place + 1) % locations.length;
  return (
    <div className="world-actions">
      <button
        className="change-world"
        title={`Visit ${locations[next].name}`}
        aria-label={`${locations[place].name}. Change world to ${locations[next].name}`}
        onClick={() => {
          onChange(next);
          say({ icon: 'stars', text: locations[next].name, chirp: null });
        }}
      >
        <svg aria-hidden viewBox="0 0 32 32" fill="currentColor">
          <path d="M5 16a11 11 0 0 1 20-6C18 11 10 16 5 19Z" />
          <path d="M27 15a11 11 0 0 1-19 9c6-1 14-5 19-9Z" />
          <ellipse cx="16" cy="16" rx="16" ry="4" fill="none" stroke="currentColor" strokeWidth="2.4" transform="rotate(-25 16 16)" />
          <path d="m26 1 1.2 3.1L30 5.3l-2.8 1L26 9l-1.1-2.7L22 5.2l2.9-1Z" />
        </svg>
        <span className="place-name">{locations[place].name}</span>
      </button>
      <button className="volume-toggle" title={volume ? 'Mute' : 'Sound on'} aria-label={volume ? 'Mute' : 'Sound on'}
        onClick={() => {
          if (volume) beforeMute.current = volume;
          updateSettings({ volume: volume ? 0 : beforeMute.current });
        }}
      >
        {volume ? <Icon name="speaker" /> : <svg aria-hidden viewBox="0 0 24 24"><path fill="currentColor" d="M2 8h5l6-5v18l-6-5H2Z" /><path d="m16 9 6 6m-6 0 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg>}
      </button>
    </div>
  );
}

export function World({ place }: { place: number }) {
  return (
    <div className="world" aria-hidden>
      {locations.map(({ id }, index) => <div className={`vista vista-${id}`} data-active={index === place} key={id} />)}
      <Resonance world={locations[place].id} />
      <Wildlife key={place} world={locations[place].id} />
      <div className="fireflies">
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 23.6 + 2) % 100}%`, top: `${12 + (i * 13.4) % 75}%`, animationDelay: `${-i * 1.47}s` }} />
        ))}
      </div>
    </div>
  );
}
