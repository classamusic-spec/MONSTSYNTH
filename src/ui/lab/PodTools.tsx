import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cycleFx, cyclePreset } from '../../model/edits';
import { FX_BUDDIES, fxStepIndex, MONSTERS, presetInfo } from '../../model/monsters';
import type { Track } from '../../model/types';
import { commit } from '../../store/store';
import { studio } from '../../studio/studio';
import { useCaps } from '../hooks/useCaps';
import { MonsterArt } from '../monsters/MonsterArt';
import { FxBuddy } from '../monsters/FxBuddy';
import { say } from '../shell/bubbles';
import { SoundPicker } from './SoundPicker';
import '../../styles/sounds.css';

// The spotlight monster's toys: a costume (= a new sound) and its effect
// buddies. Each buddy has three friendly levels: asleep, a little, a lot.
// Tablets show them in a toolbar along the top of the stage; phones on the left
// of the keys, where the play surface's own buttons (`lead`, `tail`) join them.

interface PodToolsProps {
  track: Track;
  className?: string;
  /** Buttons before the toys (the grid flip) and after them (the tidy magnet). */
  lead?: ReactNode;
  tail?: ReactNode;
  data?: Record<`data-${string}`, string | number | boolean | undefined>;
}

export function PodTools({ track, className = 'pod-tools', lead, tail, data }: PodToolsProps) {
  const caps = useCaps();
  const info = MONSTERS[track.monster];
  const preset = presetInfo(track.monster, track.preset);
  const [picker, setPicker] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const cancelHold = () => clearTimeout(timer.current);
  useEffect(() => cancelHold, [track.id]);

  const canListen = () => {
    if (!studio.micBusy) return true;
    say({ text: 'Finish your sound first!', icon: 'mic', monster: 'mimic', chirp: null });
    return false;
  };
  const open = () => {
    if (canListen()) setPicker(true);
  };

  // A tap still swaps costumes. Hold opens the gallery even on the tiny
  // landscape rail, where there's only room for the hat.
  const costume = (
    <button
      type="button"
      className="tool-btn tool-costume"
      aria-label={`${info.name} ${preset.name}. Change sound`}
      aria-description="Hold or press Alt and Down Arrow to choose a sound."
      aria-keyshortcuts="Alt+ArrowDown"
      title="Change sound · Hold to see all sounds"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        held.current = false;
        cancelHold();
        timer.current = setTimeout(() => {
          held.current = true;
          open();
        }, 500);
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={cancelHold}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' && e.altKey) {
          e.preventDefault();
          open();
        }
      }}
      onClick={(e) => {
        if ((held.current && e.detail !== 0) || !canListen()) return;
        commit((p) => cyclePreset(p, track.id));
        studio.preview(track.id);
      }}
    >
      <span className="patch-avatar" aria-hidden>
        <MonsterArt kind={track.monster} accessory={preset.accessory} />
        {track.fx.motion && <i />}
      </span>
      <span className="patch-name"><small>{info.name}</small> {preset.name}</span>
    </button>
  );
  return (
    <div className={className} data-monster={track.monster} role="group" aria-label={`${info.name}'s sound toys`} {...data}>
      {lead}
      {className.includes('stage-tools') ? (
        <div className="sound-control">
          {costume}
          <button
            type="button"
            className="patch-open"
            title={`Choose ${info.name}’s sound`}
            aria-label={`Choose ${info.name}’s sound`}
            aria-haspopup="dialog"
            aria-expanded={picker}
            onClick={open}
          >
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="m5 9 7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      ) : costume}
      {picker && <SoundPicker track={track} onDone={() => setPicker(false)} />}
      {caps.fx.map((fx) => {
        const level = fxStepIndex(track.fx[fx]);
        return (
          <button
            key={fx}
            className="tool-btn"
            data-level={level}
            style={{ ['--fx' as string]: FX_BUDDIES[fx].color }}
            aria-label={`${FX_BUDDIES[fx].name} ${FX_BUDDIES[fx].does}: ${['off', 'a little', 'a lot'][level]}`}
            onClick={() => {
              commit((p) => cycleFx(p, track.id, fx));
              // A taste of the new effect: never written into a loop.
              setTimeout(() => studio.hit(track.id, track.monster === 'boom' ? 1 : 4, {}, { record: false }), 30);
            }}
          >
            <FxBuddy kind={fx} />
            <span className="effect-name">{FX_BUDDIES[fx].name}</span>
            <span className="pips" aria-hidden>
              <i data-on={level >= 1} />
              <i data-on={level >= 2} />
            </span>
          </button>
        );
      })}
      {tail}
    </div>
  );
}
