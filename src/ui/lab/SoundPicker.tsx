import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { setMotion, setPreset } from '../../model/edits';
import { MONSTERS, presetInfo } from '../../model/monsters';
import type { SoundMotion, Track } from '../../model/types';
import { commit, useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';

const effects = [
  { id: undefined, name: 'Off', hint: 'No motion', path: 'M4 12h16' },
  { id: 'pulse', name: 'Pulse', hint: 'Volume pulses up and down', path: 'M2 12h4l3-9 5 18 3-9h5' },
  { id: 'orbit', name: 'Orbit', hint: 'Swirl from left to right', path: 'M3 12c0-8 18-8 18 0s-18 8-18 0m12 3 3 2 1-4' },
  { id: 'shimmer', name: 'Shimmer', hint: 'A shimmering chorus', path: 'M3 9q4-5 9 0t9 0M3 16q4-5 9 0t9 0' },
] as const;

const portraits = import.meta.glob<string>('../../assets/costumes/*.webp', { eager: true, query: '?url', import: 'default' });

function Costume({ preset }: { preset: string }) {
  const art = (mood: string) => portraits[`../../assets/costumes/${preset}-${mood}.webp`];
  return (
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" className="monster-svg" data-costume={preset} aria-hidden>
      <image className="portrait-idle" href={art('idle')} width="200" height="200" />
      <image className="portrait-sing" href={art('sing')} width="200" height="200" />
    </svg>
  );
}

export function SoundPicker({ track, onDone }: { track: Track; onDone: () => void }) {
  const info = MONSTERS[track.monster];
  const current = presetInfo(track.monster, track.preset);
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedInside = useRef(false);
  const session = useId();
  const [singing, setSinging] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const available = useApp((s) => s.awake && !s.resting && !s.overlay && s.selectedTrackId === track.id);

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    return () => {
      clearTimeout(timer.current);
      el.close();
    };
  }, []);

  useLayoutEffect(() => {
    if (!available) onDone();
  }, [available, onDone]);

  const preview = (preset: string) => {
    studio.preview(track.id);
    clearTimeout(timer.current);
    setSinging(preset);
    timer.current = setTimeout(() => setSinging(''), 490);
  };

  const choose = (preset: string) => {
    if (studio.micBusy) return;
    // Rapid auditions are one undo step. Replays leave the project alone.
    commit((p) => setPreset(p, track.id, preset), { coalesce: session });
    preview(preset);
  };

  const motion = (mode?: SoundMotion) => {
    if (studio.micBusy) return;
    commit((p) => setMotion(p, track.id, mode), { coalesce: session + '-motion' });
    preview(current.id);
  };

  const navigate = (event: KeyboardEvent<HTMLDialogElement>) => {
    // Don't trigger the underlying Lab piano, record or transport shortcuts.
    // Keyup still reaches the Lab so a held piano note can finish.
    event.stopPropagation();
    const group = (event.target as HTMLElement).closest('.sound-cards, .motion-fx');
    if (!group) return;
    const cards = Array.from(group.querySelectorAll<HTMLButtonElement>('button'));
    const i = cards.indexOf(event.target as HTMLButtonElement);
    if (i < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -i, End: cards.length - 1 - i }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    cards[(i + step + cards.length) % cards.length].focus();
  };

  // Keep the modal in the theme root when rotating between the two toolbars.
  return createPortal(
    <dialog
      ref={dialog}
      className="sound-picker"
      aria-labelledby={session}
      aria-describedby={`${session}-hint`}
      onKeyDown={navigate}
      onCancel={onDone}
      onPointerDownCapture={() => { pressedInside.current = true; }}
      onClickCapture={(e) => {
        // A long press on the hat can end above a card. Ignore the browser's
        // synthetic click from that release, but keep keyboard/AT activation.
        if (e.detail && !pressedInside.current) e.stopPropagation();
        pressedInside.current = false;
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onDone(); }}
    >
      <div className="sound-stage">
        <header>
          <div>
            <h2 id={session}>{info.name}’s sounds</h2>
            <p id={`${session}-hint`}>Tap a costume to hear it</p>
          </div>
          <button type="button" className="sound-done" onClick={onDone}><Icon name="check" />Done</button>
        </header>
        <div className="sound-cards">
          {info.presets.map((preset) => {
            const selected = current.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className="sound-card"
                data-singing={singing === preset.id}
                aria-pressed={selected}
                onClick={() => choose(preset.id)}
              >
                <span className="sound-portrait">
                  {preset.accessory === 'none' ? <MonsterArt kind={track.monster} /> : <Costume preset={preset.id} />}
                </span>
                <span className="sound-name">{preset.name}</span>
                <span className="sound-mark" aria-hidden><Icon name={selected ? 'check' : 'speaker'} /></span>
              </button>
            );
          })}
        </div>
        <div className="motion-fx" role="group" aria-label="Motion effects">
          <span>Motion FX</span>
          {effects.map((effect) => (
            <button
              type="button"
              key={effect.name}
              aria-pressed={effect.id === track.fx.motion}
              title={effect.hint}
              aria-description={effect.hint}
              onClick={() => motion(effect.id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={effect.path} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
              </svg>
              {effect.name}
            </button>
          ))}
        </div>
      </div>
    </dialog>,
    document.querySelector('.app')!,
  );
}
