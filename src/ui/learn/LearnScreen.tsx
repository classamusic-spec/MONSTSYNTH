import { LiveBand } from '../monsters/LiveBand';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  bandMonsters,
  findSong,
  judgeLessonKey,
  LESSON_KEYS,
  lessonStars,
  nextLessonNote,
  PHRASE_BEATS,
  phraseBand,
  phraseNotes,
  songLengthBeats,
  songNotes,
  TEACH_SONGS,
  type LessonTopic,
  type SongPicture,
  type TeachSong,
} from '../../magic/lessons';
import { keyNames } from '../../magic/noteNames';
import { MONSTERS } from '../../model/monsters';
import { recordLessonStars, saveLessonAsSong, startFirstBeat } from '../../store/actions';
import { getState, useApp } from '../../store/store';
import { studio, type LessonEvent } from '../../studio/studio';
import { onNote } from '../../studio/visualBus';
import { glow } from '../common/glow';
import { isReducedMotion } from '../hooks/useCaps';
import { useNoteNameStyle } from '../hooks/useKeyNames';
import { Icon } from '../icons/Icon';
import { KeyGlyph, KeyName, NoteText } from '../lab/glyphs';
import { MonsterArt } from '../monsters/MonsterArt';
import { reactToNote } from '../monsters/react';
import clock from '../../assets/lessons/clock.webp';
import bay from '../../assets/lessons/bay.webp';
import honey from '../../assets/lessons/honey.webp';
import kite from '../../assets/lessons/kite.webp';
import robot from '../../assets/lessons/robot.webp';
import treasure from '../../assets/lessons/treasure.webp';
import ladder from '../../assets/lessons/ladder.webp';
import cave from '../../assets/lessons/cave.webp';
import rocket from '../../assets/lessons/rocket.webp';
import drums from '../../assets/lessons/beat.webp';
import buns from '../../assets/lessons/buns.webp';
import lamb from '../../assets/lessons/lamb.webp';
import star from '../../assets/lessons/twinkle.webp';
import boat from '../../assets/lessons/boat.webp';
import farm from '../../assets/lessons/farm.webp';
import bridge from '../../assets/lessons/bridge.webp';
import joy from '../../assets/lessons/joy.webp';
import bells from '../../assets/lessons/bells.webp';
import { EarGame } from './EarGame';
import { teacherGiggle, wordHop } from './touchAnswers';

// LEARN — a monster teaches a song, one phrase at a time.
//   listen → the teacher sings the phrase, the keys light up as it goes
//   play   → the next key glows (a hand points at it); the child plays at their
//            own pace. With Magic help on, any key plays the right note.
//   cheer  → stars, then the next phrase
//   done   → stars for the song, hear it with the band, or keep it as a song
// No timing to fail, no "wrong" buzzers: a wrong key still makes music.
// Every touch answers: tapping the teacher (or the stage around it) makes it
// giggle and sing the note you need next, a hint by ear; tapping a word makes
// it hop and sing its own note. Neither ever counts as a try.

const HUES: Record<SongPicture, number> = {
  buns: 28, lamb: 195, star: 245, boat: 205, farm: 125, bridge: 170, joy: 320, bells: 350,
  ladder: 240, cave: 184, rocket: 320, clock: 30, bay: 185, honey: 38, kite: 150, robot: 285, treasure: 168,
};
const KEYBOARD = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
const CHEER_MS = 1300;
/** A tapped teacher sings at most this often; a tapped word a little more often (a run along the words). */
const TEACHER_GAP_MS = 300;
const WORD_GAP_MS = 150;
/** A stage tap this soon after a key press is a palm resting on the screen, not a tap. */
const PALM_MS = 80;
/** No hint this close to the teacher starting the next phrase (its first note would stutter). */
const HANDOFF_MS = 450;

const TOPICS = ['All', 'Basics', 'Rhythm', 'Melody'] as const satisfies readonly ('All' | LessonTopic)[];
type Topic = (typeof TOPICS)[number];

export function LearnScreen() {
  const [songId, setSongId] = useState<string | null>(null);
  const [earGame, setEarGame] = useState(false);
  const [topic, setTopic] = useState<Topic>('All');
  const position = useRef({ top: 0, focus: '' });
  const song = songId ? findSong(songId) : undefined;
  useEffect(() => () => studio.lessonStop(), []);
  if (earGame) return <EarGame onExit={() => setEarGame(false)} />;
  if (song) return <Lesson key={song.id} song={song} onExit={() => setSongId(null)} />;
  return <SongPicker topic={topic} onTopic={setTopic} position={position.current} onPick={setSongId} onEarGame={() => setEarGame(true)} />;
}

// ── Picking a song ───────────────────────────────────────────────────────────

const COVERS: Record<SongPicture, string> = {
  buns, lamb, star, boat, farm, bridge, joy, bells, ladder, cave, rocket, clock, bay, honey, kite, robot, treasure,
};

interface PickerProps {
  topic: Topic;
  onTopic: (topic: Topic) => void;
  position: { top: number; focus: string };
  onPick: (id: string) => void;
  onEarGame: () => void;
}

function SongPicker({ topic, onTopic, position, onPick, onEarGame }: PickerProps) {
  const shelf = useRef<HTMLDivElement>(null);
  const earButton = useRef<HTMLButtonElement>(null);
  const stars = useApp((s) => s.settings.lessonStars);
  const total = TEACH_SONGS.reduce((n, song) => n + (stars[song.id] ?? 0), stars['first-beat'] ?? 0);
  const available = (TEACH_SONGS.length + 1) * 3;
  const songs = TEACH_SONGS.filter((s) => topic === 'All' || s.topic === topic);
  const firstBeat = topic === 'All' || topic === 'Basics';

  // Keep the child's place when returning from a tune, even near the end of
  // the phone shelf. No browsing history is saved with the project.
  useLayoutEffect(() => {
    const list = shelf.current;
    if (!list) return;
    list.scrollTop = position.top;
    if (!position.focus) return;
    const button = position.focus === 'ear' ? earButton.current : list.querySelector<HTMLButtonElement>(`[data-song="${position.focus}"]`);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest' });
  }, [position, topic]);

  const remember = (focus: string) => {
    position.focus = focus;
    position.top = shelf.current?.scrollTop ?? 0;
  };
  const card = (song?: TeachSong) => {
    const id = song?.id ?? 'first-beat';
    const title = song?.title ?? 'My first beat';
    const skill = song?.skill ?? 'Drum loop';
    const earned = stars[id] ?? 0;
    const teacher = MONSTERS[song?.teacher ?? 'boom'].name;
    return (
      <button
        key={id}
        className={song ? 'lesson-card' : 'lesson-card lesson-first-beat'}
        data-song={id}
        data-complete={earned === 3}
        aria-label={`${title} ${skill}. Level ${song?.level ?? 1} with ${teacher}. ${earned ? `${earned} of 3 stars.` : 'New!'}`}
        style={{ '--hue': song ? HUES[song.picture] : 278 } as CSSProperties}
        onClick={() => {
          if (!song) return void startFirstBeat();
          remember(id);
          onPick(id);
        }}
      >
        <span className={song ? 'lesson-cover' : 'lesson-cover first-beat-art'} aria-hidden>
          <img className="song-art" src={song ? COVERS[song.picture] : drums} width="780" height="520" alt="" draggable={false} />
        </span>
        <span className="lesson-card-title">{title}{' '}</span>
        <span className="lesson-level" aria-hidden>
          {Array.from({ length: song?.level ?? 1 }, (_, i) => <Icon key={i} name="note" />)}
          {skill}
        </span>
        <span className="lesson-card-foot">
          <Stars count={earned} />
          <span className="lesson-start" aria-hidden><Icon name="play" /></span>
        </span>
      </button>
    );
  };
  return (
    <section className="learn" aria-label="Learn a song">
      <header className="learn-head">
        <h1 className="learn-title"><Icon name="note" /> Learn a song</h1>
        <button ref={earButton} className="ear-launch" onClick={() => { remember('ear'); onEarGame(); }} aria-label="Ear game. Higher or lower?">
          <Icon name="ear" /> Ear game
        </button>
        <div className="learn-score" role="img" aria-label={`${total} of ${available} stars earned`}>
          <Icon name="star" /> {total} / {available}
        </div>
        <div className="lesson-filters" role="group" aria-label="Choose a skill">
          {TOPICS.map((name) => (
            <button key={name} aria-pressed={topic === name} onClick={() => {
              if (topic === name) return;
              position.top = 0;
              position.focus = '';
              onTopic(name);
            }}>
              {name}
            </button>
          ))}
        </div>
      </header>
      <div ref={shelf} className="lesson-shelf" data-topic={topic} role="group" aria-label="Songs to learn">
        {firstBeat && card()}
        {songs.map(card)}
      </div>
      <span className="sr-only" role="status">{songs.length + Number(firstBeat)} lessons</span>
    </section>
  );
}

function Stars({ count, big = false }: { count: number; big?: boolean }) {
  return (
    <span className={big ? 'lesson-stars lesson-stars-big' : 'lesson-stars'} aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className="lesson-star" data-on={i < count} style={{ '--i': i } as CSSProperties}>
          <Icon name="star" />
        </span>
      ))}
    </span>
  );
}

// ── A lesson ─────────────────────────────────────────────────────────────────

type Phase = 'listen' | 'play' | 'cheer' | 'done' | 'band';

function phraseEvents(song: TeachSong, phrase: number): LessonEvent[] {
  return phraseNotes(song, phrase).map((n) => ({
    absBeat: n.absBeat - phrase * PHRASE_BEATS,
    monster: song.teacher,
    step: n.step,
    dur: n.dur,
    vel: 0.85,
    tag: `${phrase}:${n.index}`,
  }));
}

function bandEvents(song: TeachSong): LessonEvent[] {
  const events: LessonEvent[] = songNotes(song).map((n) => ({
    absBeat: n.absBeat,
    monster: song.teacher,
    step: n.step,
    dur: n.dur,
    vel: 0.85,
    tag: `${n.phrase}:${n.index}`,
  }));
  const sparkles = bandMonsters(song).includes('spark');
  song.phrases.forEach((phrase, i) => {
    for (const b of phraseBand(phrase, sparkles)) {
      events.push({ absBeat: i * PHRASE_BEATS + b.beat, monster: b.monster, step: b.step, dur: b.dur, vel: b.vel * 0.85 });
    }
  });
  return events;
}

function Lesson({ song, onExit }: { song: TeachSong; onExit: () => void }) {
  const awake = useApp((s) => s.awake);
  const [phrase, setPhrase] = useState(0);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('listen');
  const [slowDemo, setSlowDemo] = useState(false);
  const [helper, setHelper] = useState(() => getState().settings.ageMode === 'little');
  const [stars, setStars] = useState(0);
  const mistakes = useRef(0);
  /** Wrong keys Magic help turned into the right note (help on a right key counts for nothing). */
  const helped = useRef(0);
  /** When a tap on the teacher or a word last made the teacher sing. */
  const lastSung = useRef(0);
  /** When a key was last pressed (a palm resting on the stage is not a second tap). */
  const lastPress = useRef(0);
  /** When the cheer moves on to the next phrase (the teacher then sings it from the top). */
  const cheerEnds = useRef(0);
  const phraseRef = useRef(phrase);
  phraseRef.current = phrase;
  const keyEls = useRef<(HTMLButtonElement | null)[]>([]);
  const beatEls = useRef<(HTMLElement | null)[]>([]);
  const wordEls = useRef<(HTMLSpanElement | null)[]>([]);
  const teacherRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const notes = song.phrases[phrase].notes;
  const target = phase === 'play' ? notes[index] : undefined;
  const spb = 60 / song.tempo;
  const teacher = MONSTERS[song.teacher];
  // Lessons are always in the major scale of the song's key (Old MacDonald is in D).
  // Do re mi starts on the tune's home note, where it ends (Old MacDonald: G).
  const style = useNoteNameStyle();
  const names = useMemo(() => {
    const last = song.phrases[song.phrases.length - 1].notes;
    return keyNames(LESSON_KEYS, 'major', song.key, last[last.length - 1][1]);
  }, [song]);
  const spoken = useMemo(
    () => names.map((n, k) => (names.slice(0, k).some((m) => m.spoken === n.spoken) ? `${n.spoken} (higher)` : n.spoken)),
    [names],
  );

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const listen = useCallback(
    (p: number, slowly = false) => {
      clearTimer();
      setSlowDemo(slowly);
      setPhrase(p);
      setIndex(0);
      setPhase('listen');
      const events = phraseEvents(song, p);
      const end = Math.max(...events.map((e) => e.absBeat + e.dur));
      // Slow listening is a one-phrase replay. The next part and saved song keep their tempo.
      const ok = studio.lessonPlay(events, {
        tempo: slowly ? Math.round(song.tempo * 0.65) : song.tempo,
        key: song.key,
        // Finish the block, including a final rest (as in Bubble Bay).
        lengthBeats: Math.max(PHRASE_BEATS, end + 0.35),
        onEnd: () => setPhase((ph) => (ph === 'listen' ? 'play' : ph)),
      });
      if (!ok) setPhase('play');
    },
    [song],
  );

  // The teacher sings the current phrase whenever the monsters are (re)awake;
  // the cleanup stops it (leaving, or the audio going to sleep).
  useEffect(() => {
    if (!awake || phaseRef.current === 'done') return;
    listen(phraseRef.current);
    return () => {
      clearTimer();
      studio.lessonStop();
    };
  }, [awake, listen]);

  // Sound → the teacher bounces, keys light up, the words follow along.
  useEffect(() => {
    const opts = { monster: song.teacher, echo: 0, gloop: 0, tempo: song.tempo, reduced: false };
    return onNote((v) => {
      if (v.trackId !== null) return;
      if (v.monster === song.teacher && teacherRef.current) reactToNote(teacherRef.current, v, { ...opts, reduced: isReducedMotion() });
      if (v.source !== 'loop' || !v.noteId?.startsWith('lesson:')) return;
      const [p, i] = v.noteId.slice(7).split(':').map(Number);
      if (p !== phraseRef.current) setPhrase(p);
      const key = keyEls.current[v.step];
      if (key) glow(key, Math.min(450, Math.max(140, v.dur * 1000)));
      requestAnimationFrame(() => {
        // An eager press may have stopped the teacher since: no word stays lit into "Your turn".
        if (phaseRef.current !== 'listen' && phaseRef.current !== 'band') return;
        const beat = beatEls.current[i];
        if (beat) glow(beat, v.dur * 1000);
        wordEls.current.forEach((w, j) => {
          if (w) w.dataset.now = String(j === i);
        });
      });
    });
  }, [song]);

  // Karaoke highlights belong to the teacher's singing only (cleared before the
  // next paint, so a word never stays lit into "Your turn").
  useLayoutEffect(() => {
    if (phase === 'listen' || phase === 'band') return;
    wordEls.current.forEach((w) => {
      if (w) w.dataset.now = 'false';
    });
  }, [phase, phrase]);

  const flash = (k: number, attr: 'down' | 'wrong' | 'hint', ms: number) => {
    const el = keyEls.current[k];
    if (el) glow(el, ms, attr);
  };

  const finish = () => {
    const earned = lessonStars(mistakes.current, helped.current);
    setStars(earned);
    setPhase('done');
    recordLessonStars(song.id, earned);
    // A little fanfare from the teacher.
    studio.lessonPlay(
      [0, 2, 4, 7].map((step, i) => ({ absBeat: i * 0.5, monster: song.teacher, step, dur: i === 3 ? 1.5 : 0.45, vel: 0.8 })),
      { tempo: 120, key: song.key, lengthBeats: 3.5 },
    );
  };

  const phraseDone = () => {
    setPhase('cheer');
    clearTimer();
    cheerEnds.current = performance.now() + CHEER_MS;
    timer.current = setTimeout(() => {
      const next = phraseRef.current + 1;
      if (next < song.phrases.length) listen(next);
      else finish();
    }, CHEER_MS);
  };

  const press = (k: number) => {
    lastPress.current = performance.now();
    flash(k, 'down', 140);
    if (phase !== 'listen' && phase !== 'play') {
      // Between lessons the keys are free to play.
      studio.lessonHit(song.teacher, k, song.key, { durSec: 0.4 });
      return;
    }
    let i = index;
    if (phase === 'listen') {
      // An eager player: stop the demo and start from the top of the phrase.
      studio.lessonStop();
      phaseRef.current = 'play';
      setPhase('play');
      i = 0;
    }
    const note = notes[i];
    if (!note) return;
    const [, step, dur] = note;
    const verdict = judgeLessonKey(k, step, helper);
    if (verdict !== 'slip') {
      if (verdict === 'helped') helped.current++;
      studio.lessonHit(song.teacher, step, song.key, { durSec: Math.min(1.2, Math.max(0.25, dur * spb)) });
      if (verdict === 'helped') flash(step, 'down', 180);
      if (i + 1 >= notes.length) {
        setIndex(notes.length);
        phraseDone();
      } else setIndex(i + 1);
    } else {
      mistakes.current++;
      studio.lessonHit(song.teacher, k, song.key, { durSec: 0.3, vel: 0.5 });
      flash(k, 'wrong', 380);
      flash(step, 'hint', 700);
      if (i !== index) setIndex(i);
    }
  };
  const pressRef = useRef(press);
  pressRef.current = press;

  // Computer keyboards: A–K play the eight keys.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = getState();
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || s.overlay || !s.awake || s.resting) return;
      const k = KEYBOARD.indexOf(e.key.toLowerCase());
      if (k < 0) return;
      e.preventDefault();
      pressRef.current(k);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  const again = () => {
    mistakes.current = 0;
    helped.current = 0;
    listen(0);
  };

  // ── Touches that are not tries: the teacher and the words sing ──────────────

  /**
   * The teacher sings one note for a tap, unless it is singing a phrase (or the
   * band plays), or is about to: then the child is already hearing it, and a
   * hint would stutter the phrase's first note. A palm resting on the stage
   * while a finger plays a key is not a tap either. The teacher's hint lights
   * its key ("this one"); a word only makes the picture on its key pop, so it
   * never looks like the key to play next.
   */
  const singFor = (step: number, beats: number, gapMs: number, light: 'glow' | 'peek') => {
    const ph = phaseRef.current;
    if (ph !== 'play' && ph !== 'cheer') return;
    const now = performance.now();
    if (now - lastSung.current < gapMs || now - lastPress.current < PALM_MS) return;
    if (ph === 'cheer' && cheerEnds.current - now < HANDOFF_MS) return;
    if (!studio.lessonSing(song.teacher, step, song.key, Math.min(1, Math.max(0.3, beats * spb)))) return;
    lastSung.current = now;
    const key = keyEls.current[step];
    if (key) glow(key, 320, light);
  };

  /** A hint by ear: the note the child needs next (never a try, never a step on). */
  const tapTeacher = () => {
    const next = nextLessonNote(song, phraseRef.current, index);
    if (next) singFor(next[1], next[2], TEACHER_GAP_MS, 'glow');
    // After the teacher's note: its happy ^ ^ eyes cover the singing face's wide eyes.
    teacherGiggle(teacherRef.current);
  };

  /** Another way to sing along: a word sings its own note. */
  const tapWord = (i: number) => {
    const note = notes[i];
    if (note) singFor(note[1], note[2], WORD_GAP_MS, 'peek');
    wordHop(wordEls.current[i]);
  };

  const withBand = () => {
    clearTimer();
    setPhase('band');
    setPhrase(0);
    const ok = studio.lessonPlay(bandEvents(song), {
      tempo: song.tempo,
      key: song.key,
      lengthBeats: songLengthBeats(song) + 0.5,
      onEnd: () => setPhase((ph) => (ph === 'band' ? 'done' : ph)),
    });
    if (!ok) setPhase('done');
  };

  const stopBand = () => {
    studio.lessonStop();
    setPhase('done');
  };

  const toggleHelper = () => setHelper((h) => !h);

  const words = notes.map((n) => n[3]);
  const lastPhrase = song.phrases.length - 1;

  return (
    <section className="lesson" data-phase={phase} aria-label={`Learning ${song.title}`} style={{ '--song-hue': HUES[song.picture] } as CSSProperties}>
      <header className="lesson-bar">
        <button className="lesson-btn" aria-label="Other songs" onClick={onExit}>
          <Icon name="close" />
        </button>
        <div className="lesson-heading">
          <span className="lesson-name">{song.title}</span>
          <span className="lesson-dots" role="img" aria-label={`Part ${Math.min(phrase + 1, song.phrases.length)} of ${song.phrases.length}`}>
            {song.phrases.map((_, i) => (
              <i key={i} data-state={i < phrase || phase === 'done' || (i === phrase && phase === 'cheer') ? 'done' : i === phrase ? 'now' : 'todo'} />
            ))}
          </span>
        </div>
        {phase !== 'band' && (
          <button
            className="lesson-btn lesson-slow"
            aria-label="Slow replay"
            title="Listen more slowly"
            disabled={phase === 'done' || phase === 'cheer'}
            data-on={phase === 'listen' && slowDemo}
            onClick={() => listen(phrase, true)}
          >
            <Icon name="turtle" />
            <span>Slow</span>
          </button>
        )}
        {phase === 'band' ? (
          <button className="lesson-btn" aria-label="Stop" onClick={stopBand}>
            <Icon name="stop" />
          </button>
        ) : (
          <button
            className="lesson-btn"
            aria-label="Listen again"
            title="Listen again"
            disabled={phase === 'done' || phase === 'cheer'}
            onClick={() => listen(phrase)}
          >
            <Icon name="speaker" />
          </button>
        )}
        <button className="lesson-btn lesson-helper" aria-label="Magic help: any key plays the right note" aria-pressed={helper} onClick={toggleHelper}>
          <Icon name="wand" />
        </button>
      </header>

      <div
        className="lesson-stage"
        onPointerDown={(e) => {
          // A word sings its note; the teacher, or anywhere else on the stage, gets the teacher's hint.
          if (e.button > 0) return;
          const t = e.target as Element;
          if (t.closest('.lesson-done')) return;
          const word = t.closest<HTMLElement>('.lesson-word');
          if (word) tapWord(Number(word.dataset.i));
          else tapTeacher();
        }}
      >
        <button
          className="lesson-teacher"
          ref={teacherRef}
          data-monster={song.teacher}
          aria-label={`${teacher.name}: hear the next note`}
          onClick={(e) => {
            // Keyboard / switch access (pointer presses were handled by the stage on pointerdown).
            if (e.detail === 0) tapTeacher();
          }}
        >
          <MonsterArt instrument kind={song.teacher} />
          <LiveBand />
        </button>
        <div className="lesson-bubble">
          <div className="lesson-prompt">
            <span className="lesson-cue" data-phase={phase}>
              {phase === 'listen' && (
                <>
                  <Icon name={slowDemo ? 'turtle' : 'speaker'} /> {slowDemo ? 'Slowly…' : 'Listen…'}
                </>
              )}
              {phase === 'play' && (
                <>
                  <Icon name="hand" /> Your turn!
                </>
              )}
              {phase === 'cheer' && (
                <>
                  <Icon name="star" /> {phrase === lastPhrase ? 'You did it!' : 'Yay!'}
                </>
              )}
              {phase === 'band' && (
                <>
                  <Icon name="note" /> {teacher.name} and the band
                </>
              )}
              {phase === 'done' && (
                <>
                  <Icon name="star" /> Well played!
                </>
              )}
            </span>
            {phase !== 'done' && phase !== 'band' && <span className="lesson-tip">{song.tip}</span>}
          </div>
          {phase !== 'done' && (
            <p className="lesson-words" aria-live="polite">
              {words.map((w, i) => (
                <span
                  key={`${phrase}-${i}`}
                  ref={(el) => {
                    wordEls.current[i] = el;
                  }}
                  data-i={i}
                  className="lesson-word"
                  style={{ '--k': `var(--key-${notes[i][1]})` } as CSSProperties}
                  data-state={phase === 'play' ? (i < index ? 'sung' : i === index ? 'next' : 'todo') : phase === 'cheer' ? 'sung' : 'todo'}
                >
                  {/* A tag in the key's colour, so non-readers can follow the colours and readers the names. */}
                  <i className="word-note" style={{ '--k': `var(--key-${notes[i][1]})` } as CSSProperties} aria-hidden>
                    <NoteText name={names[notes[i][1]]} style={style} />
                  </i>
                  <span className="word-text">{w}</span>
                </span>
              ))}
            </p>
          )}
          {phase !== 'done' && (
            <div className="lesson-rhythm" aria-hidden>
              {notes.map(([beat, step, dur], i) => (
                <i
                  key={`${phrase}-beat-${i}`}
                  ref={(el) => { beatEls.current[i] = el; }}
                  data-next={phase === 'play' && i === index}
                  style={{ left: (beat / PHRASE_BEATS * 100) + '%', width: (dur / PHRASE_BEATS * 100) + '%', '--k': `var(--key-${step})` } as CSSProperties}
                />
              ))}
            </div>
          )}
        </div>
        {phase === 'cheer' && (
          <div className="lesson-burst" key={`burst-${phrase}`} aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} style={{ '--a': `${i * 45}deg` } as CSSProperties}>
                <Icon name="star" />
              </span>
            ))}
          </div>
        )}
        {phase === 'done' && (
          <div className="lesson-done" role="dialog" aria-label="Song finished">
            <Stars count={stars} big />
            <p className="lesson-done-title">You played {song.title}!</p>
            <div className="lesson-actions">
              <button className="lesson-action" onClick={withBand}>
                <Icon name="play" />
                <span>With the band</span>
              </button>
              <button className="lesson-action lesson-keep" onClick={() => void saveLessonAsSong(song)}>
                <Icon name="blocks" />
                <span>Keep my song</span>
              </button>
              <button className="lesson-action" onClick={again}>
                <Icon name="loop" />
                <span>Again</span>
              </button>
              <button className="lesson-action" onClick={onExit}>
                <Icon name="note" />
                <span>More songs</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="lesson-keys" role="group" aria-label={`${teacher.name}'s keys`} data-names={style !== 'off'}>
        {Array.from({ length: LESSON_KEYS }, (_, k) => {
          const next = !!target && target[1] === k;
          return (
            <button
              key={k}
              ref={(el) => {
                keyEls.current[k] = el;
              }}
              className="key lesson-key"
              data-next={next}
              style={{ '--k': `var(--key-${k})` } as CSSProperties}
              aria-label={`${spoken[k]}${next ? ', play this one' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                press(k);
              }}
              onClick={(e) => {
                // Keyboard / switch access (pointer presses were handled on pointerdown).
                if (e.detail === 0) press(k);
              }}
            >
              <KeyGlyph glyph={teacher.glyph} index={k} count={LESSON_KEYS} />
              <KeyName name={names[k]} style={style} />
              {next && (
                <span className="lesson-hand" data-helper={helper} aria-hidden>
                  <Icon name="hand" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
