import { editorStep, PIANO_ROW } from '../../magic/piano';
import { LiveBand } from '../monsters/LiveBand';
import { useEffect, useRef, useState } from 'react';
import { audibleTracks } from '../../magic/sequence';
import { ALL_MONSTERS, surfaceSize } from '../../model/monsters';
import { trackHasLoop } from '../../model/project';
import { selectTrack, setLabView, setOverlay } from '../../store/actions';
import { canGrid, getState, labFace, useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { onFrame } from '../../studio/visualBus';
import { isReducedMotion } from '../hooks/useCaps';
import { Icon } from '../icons/Icon';
import { JamButton } from './JamButton';
import { LevelDisplay } from './LevelDisplay';
import { TransportRail } from '../shell/TransportRail';
import { MonsterPod } from './MonsterPod';
import { KEY_ROW, PlaySurface } from './PlaySurface';
import { PodTools } from './PodTools';
import { StageScene } from './StageScene';
import { StageSky } from './StageSky';
import { StepGrid } from './StepGrid';
import { useLookAt } from './useLookAt';

// THE MONSTER LAB — every monster on stage at once (tap one to put it on the
// keys), and eight big keys for the monster in the spotlight. The keys flip
// over into Beat Hop, a grid of stepping stones for the same loop.

/** The stage feels the pulse: a soft light on every beat, the moon glows on each bar,
 *  and every monster whose loop you can hear bobs along (not one asleep or left out
 *  by a solo; the spotlight one has its own moves). */
function beatDance(stage: HTMLElement, beat: number) {
  if (typeof stage.animate !== 'function') return;
  stage.querySelector('.stage-pulse')?.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out' });
  if (beat % 4 === 0) {
    stage.querySelector('.moon-glow')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  }
  const s = getState();
  const ms = Math.min(240, (60000 / s.project.tempo) * 0.5);
  const dancing = new Set(audibleTracks(s.project).filter((t) => t.id !== s.selectedTrackId && trackHasLoop(t)).map((t) => t.id));
  stage.querySelectorAll<HTMLElement>('.pod').forEach((pod) => {
    if (!dancing.has(pod.dataset.track ?? '')) return;
    pod.querySelector('.squish')?.animate([{ translate: '0 0' }, { translate: '0 -3%' }, { translate: '0 0' }], { duration: ms, easing: 'ease-out', id: 'beat-bob' });
  });
}

export function LabScreen() {
  const tracks = useApp((s) => s.project.tracks);
  const selectedId = useApp((s) => s.selectedTrackId);
  const face = useApp(labFace);
  const selected = tracks.find((t) => t.id === selectedId) ?? tracks[0];
  const [piano, setPiano] = useState(() => {
    try { return localStorage.getItem('monster-synth.keyboard') === 'piano'; }
    catch { return false; }
  });
  function toggleLayout() {
    setPiano(!piano);
    try { localStorage.setItem('monster-synth.keyboard', piano ? 'pads' : 'piano'); }
    catch { /* A private window can still switch layouts. */ }
  }
  const full = tracks.length >= ALL_MONSTERS.length;
  const stageRef = useRef<HTMLDivElement>(null);
  useLookAt(stageRef);

  // Move with the music: one small imperative animation set per beat, never React state.
  useEffect(() => {
    let lastBeat = -1;
    return onFrame((p) => {
      const stage = stageRef.current;
      if (!p.playing || p.beat < 0 || !stage) {
        lastBeat = -1;
        return;
      }
      const beat = Math.floor(p.beat);
      if (beat === lastBeat) return;
      lastBeat = beat;
      if (!isReducedMotion()) beatDance(stage, beat);
    });
  }, []);

  // Computer keyboards (Chromebooks, desktops): A–K play, 1–6 pick a monster.
  useEffect(() => {
    const held = new Map<string, { id: number; button?: HTMLButtonElement }>();
    const down = (e: KeyboardEvent) => {
      const s = getState();
      if (e.metaKey || e.ctrlKey || e.altKey || s.overlay || !s.awake || s.resting) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const key = e.key.toLowerCase();
      const track = s.project.tracks.find((t) => t.id === s.selectedTrackId) ?? s.project.tracks[0];
      // ⇧G flips the keys over to Beat Hop's grid and back (plain G is a key).
      if (e.key === 'G' && e.shiftKey) {
        // Held down, it flips once (a repeating key would flip back and forth).
        if (!e.repeat && canGrid(track, s.project.loopBeats)) setLabView(labFace(s) === 'grid' ? 'keys' : 'grid');
        return;
      }
      const chromatic = track.monster !== 'boom' && (piano || !!stageRef.current?.parentElement?.querySelector('.step-grid[data-layout="piano"]'));
      const idx = (chromatic ? PIANO_ROW : KEY_ROW).indexOf(key);
      // Only the keys on screen play (Little mode shows six drums: J and K rest).
      if (idx >= 0 && idx < (chromatic ? PIANO_ROW.length : surfaceSize(track.monster, s.settings.ageMode))) {
        e.preventDefault();
        if (e.repeat || held.has(key)) return;
        const step = chromatic ? editorStep(idx, s.project.scale, s.project.key) : idx;
        const id = studio.press(track.id, step, { vel: 0.85, piano: chromatic ? idx : undefined }, { at: e.timeStamp });
        if (id >= 0) {
          const button = stageRef.current?.parentElement?.querySelectorAll<HTMLButtonElement>('.keys .key')[idx];
          if (button) button.dataset.keyboard = 'true';
          held.set(key, { id, button });
        }
        return;
      }
      const n = Number(key);
      if (n >= 1 && n <= s.project.tracks.length) {
        selectTrack(s.project.tracks[n - 1].id);
        return;
      }
      // Inside the grid the arrows move between stones, not between monsters.
      if ((key === 'arrowright' || key === 'arrowleft') && !target?.closest?.('.step-grid')) {
        const i = s.project.tracks.findIndex((t) => t.id === track.id);
        const next = s.project.tracks[(i + (key === 'arrowright' ? 1 : -1) + s.project.tracks.length) % s.project.tracks.length];
        selectTrack(next.id);
      }
    };
    const up = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const note = held.get(key);
      if (note) {
        studio.release(note.id, e.timeStamp);
        if (note.button) delete note.button.dataset.keyboard;
        held.delete(key);
      }
    };
    // Keys still down when the window loses focus never send keyup: let them go.
    const releaseHeld = () => {
      held.forEach(({ id, button }) => {
        studio.release(id);
        if (button) delete button.dataset.keyboard;
      });
      held.clear();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', releaseHeld);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', releaseHeld);
      releaseHeld();
    };
  }, [piano]);

  return (
    <section className="lab" data-view={face} aria-label="Monster Lab">
      <div className="stage" ref={stageRef}>
        <StageScene />
        <LiveBand />
        <StageSky stageRef={stageRef} />
        {tracks.map((t) => (
          <MonsterPod key={t.id} track={t} selected={t.id === selected.id} />
        ))}
        <div className="console">
          <PodTools track={selected} className="pod-tools stage-tools" />
          <LevelDisplay />
          <JamButton />
          <TransportRail />
        </div>
        {/* With every friend on stage there is no one left to add: no "+", the seat shows the friends (the tray still sends one home). */}
        <button className="add-seat" data-full={full} aria-label={full ? 'Monster friends' : 'Add Monster'} onClick={() => setOverlay('tray')}>
          <Icon name={full ? 'friends' : 'plus'} />
          <span>{full ? 'Friends' : 'Add'}</span>
        </button>
      </div>
      {face === 'grid' ? <StepGrid key={selected.id} track={selected} piano={piano && selected.monster !== 'boom'} /> : <PlaySurface track={selected} piano={piano && selected.monster !== 'boom'} toggleLayout={toggleLayout} />}
    </section>
  );
}
