import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { LESSON_KEYS } from '../../magic/lessons';
import { keyNames } from '../../magic/noteNames';
import { useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { onNote } from '../../studio/visualBus';
import { useNoteNameStyle } from '../hooks/useKeyNames';
import { Icon } from '../icons/Icon';
import { NoteText } from '../lab/glyphs';
import { MonsterArt } from '../monsters/MonsterArt';
import './earGame.css';

const names = keyNames(LESSON_KEYS, 'major', 0);
const gaps = [5, 4, 3, 2, 1];

// Start with big leaps. By the last round the pitches are just one key apart.
// Shuffle a balanced set of directions so every game teaches both ways.
function makeRounds() {
  const rises = [true, true, false, false, Math.random() < 0.5];
  return gaps.map((gap) => {
    const low = Math.floor(Math.random() * (LESSON_KEYS - gap));
    const up = rises.splice(Math.floor(Math.random() * rises.length), 1)[0];
    return { up, steps: up ? [low, low + gap] : [low + gap, low] };
  });
}

export function EarGame({ onExit }: { onExit: () => void }) {
  const awake = useApp((s) => s.awake && !s.resting);
  const [rounds, setRounds] = useState(makeRounds);
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(false);
  const [retry, setRetry] = useState(false);
  const [playing, setPlaying] = useState(awake);
  const [active, setActive] = useState(-1);
  const nextRef = useRef<HTMLButtonElement>(null);
  const replayRef = useRef<HTMLButtonElement>(null);
  const style = useNoteNameStyle();
  const round = rounds[index];
  const revealed = solved || hint;
  const done = solved && index === rounds.length - 1;
  const direction = round.up ? 'higher' : 'lower';

  function playPair() {
    setActive(-1);
    setPlaying(studio.lessonPlay(
      round.steps.map((step, i) => ({ absBeat: i, monster: 'bloop', step, dur: 0.8, vel: 0.84, tag: 'ear-' + i })),
      {
        tempo: 92, key: 0, lengthBeats: 2,
        onEnd: () => { setPlaying(false); setActive(-1); },
      },
    ));
  }

  useEffect(() => {
    // Interruptions stop the studio without an end callback. Always leave Replay usable.
    const interrupted = () => {
      if (document.hidden) { setPlaying(false); setActive(-1); }
    };
    document.addEventListener('visibilitychange', interrupted);
    const off = onNote((v) => {
      if (v.noteId?.startsWith('lesson:ear-')) setActive(Number(v.noteId.slice(-1)));
    });
    return () => {
      off();
      document.removeEventListener('visibilitychange', interrupted);
    };
  }, []);

  useEffect(() => {
    replayRef.current?.focus({ preventScroll: true });
    if (awake) playPair();
    else { setPlaying(false); setActive(-1); }
    return () => studio.lessonStop();
  }, [round, awake]);

  useEffect(() => {
    if (solved) nextRef.current?.focus({ preventScroll: true });
  }, [solved]);

  function guess(up: boolean) {
    if (playing || solved) return;
    if (up === round.up) setSolved(true);
    else { setRetry(true); setHint(true); playPair(); }
  }

  function next() {
    if (done) setRounds(makeRounds());
    setIndex(done ? 0 : index + 1);
    setPlaying(awake);
    setHint(false);
    setSolved(false);
    setRetry(false);
  }

  const feedback = solved ? (done ? 'Five stars! Great listening!' : 'You got it!')
    : retry && hint ? 'Follow the notes. Try again!' : playing ? 'Listen to Bloop’s two notes…' : 'Did the second note go…';

  return (
    <section className="ear-game" aria-label="Ear game" data-phase={done ? 'done' : solved ? 'solved' : playing ? 'listen' : 'answer'}>
      <header>
        <button className="lesson-btn" aria-label="Other songs" onClick={onExit}><Icon name="close" /></button>
        <h1>Higher or lower?</h1>
        <div className="ear-score" role="img" aria-label={`${index + Number(solved)} of ${rounds.length} stars`}>
          {rounds.map((_, i) => <span key={i} data-earned={i < index || (i === index && solved)}><Icon name="star" /></span>)}
        </div>
      </header>
      <div className="ear-stage">
        <div className="ear-tutor" aria-hidden data-singing={active >= 0} data-second={active === 1} data-solved={solved}>
          <MonsterArt kind="bloop" instrument />
        </div>
        <div className="ear-staff" aria-hidden>
          {revealed && (
            <svg className="ear-path" width="100%" height="100%">
              <line x1="0" x2="100%" y1={`${100 - round.steps[0] * 100 / (LESSON_KEYS - 1)}%`}
                y2={`${100 - round.steps[1] * 100 / (LESSON_KEYS - 1)}%`} />
            </svg>
          )}
          {round.steps.map((step, i) => (
            <span className="ear-pitch" key={i} data-now={active === i}
              style={{ '--tone': revealed ? `var(--key-${step})` : '#bcedff', '--level': revealed ? step / (LESSON_KEYS - 1) : 0.5 } as CSSProperties}>
              {revealed && style !== 'off' ? <NoteText name={names[step]} style={style} /> : i + 1}
            </span>
          ))}
        </div>
        <div className="ear-controls">
          <button ref={replayRef} className="ear-button" onClick={playPair}><Icon name="speaker" /> Replay</button>
          <button className="ear-button" aria-pressed={revealed} disabled={solved} onClick={() => setHint(!hint)}>
            <Icon name="wand" /> Hint
          </button>
        </div>
      </div>
      <div className="ear-message" role="status">
        {feedback}
        {revealed && <span className={solved ? '' : 'sr-only'}> The second note is {direction}.</span>}
      </div>
      <div className="ear-answers">
        {solved ? (
          <button ref={nextRef} className="ear-button ear-next" onClick={next}>
            <Icon name={done ? 'loop' : 'play'} /> {done ? 'Play again' : 'Next pair'}
          </button>
        ) : (
          [false, true].map((up) => (
            <button key={String(up)} className="ear-button ear-answer" data-up={up} aria-disabled={playing} onClick={() => guess(up)}>
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.25">
                <path d="M4 19 19 4M7 4h12v12" />
              </svg>
              {up ? 'Higher' : 'Lower'}
            </button>
          ))
        )}
      </div>
    </section>
  );
}
