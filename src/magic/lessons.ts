import { newId } from '../model/ids';
import { createClip, createProject, DEFAULT_LOOP_BEATS } from '../model/project';
import type { Clip, MonsterKind, NoteEvent, Project, Track } from '../model/types';
import { PAINT_ROW } from '../model/types';

// ─────────────────────────────────────────────────────────────────────────────
// MONSTER MAGIC · song lessons ("Learn").
//
// A monster teaches a tune one phrase at a time: it sings a
// phrase, the next key glows, the child plays it back at their own pace. Every
// phrase is exactly one block (8 beats), so a learned song turns straight into
// a Monster Blocks song — melody, beat, bass and sparkles — to keep and remix.
//
// Original exercises and traditional / public-domain tunes use steps of the major
// scale in the song's key (0 = do … 7 = high do): exactly the eight keys.
// Ode to Joy uses new, monster-themed words.
// ─────────────────────────────────────────────────────────────────────────────

export const LESSON_KEYS = 8;
export const PHRASE_BEATS = DEFAULT_LOOP_BEATS;

export type SongPicture = 'buns' | 'lamb' | 'star' | 'boat' | 'farm' | 'bridge' | 'joy' | 'bells' | 'ladder' | 'cave' | 'rocket'
  | 'clock' | 'bay' | 'honey' | 'kite' | 'robot' | 'treasure';

export type LessonTopic = 'Basics' | 'Rhythm' | 'Melody';

/** [beat inside the phrase, scale step 0..7, length in beats, sung word or syllable] */
export type LessonNote = [beat: number, step: number, dur: number, word: string];

export interface Phrase {
  notes: LessonNote[];
  /** Harmony, one chord per half bar (2 beats), as the scale step of the chord's root. */
  chords: [number, number, number, number];
}

export interface TeachSong {
  id: string;
  title: string;
  picture: SongPicture;
  topic: LessonTopic;
  /** Shelf label and a short, playable idea for the listening phase. */
  skill: string;
  tip: string;
  /** Who sings it (and plays the melody when it becomes a song). */
  teacher: MonsterKind;
  tempo: number;
  /** Root pitch class of the major key (0 = C). */
  key: number;
  /** 1 = first songs (three to five notes), 3 = longest. */
  level: 1 | 2 | 3;
  phrases: Phrase[];
}

const q = (beat: number, step: number, word: string, dur = 1): LessonNote => [beat, step, dur, word];

// ── The songs ────────────────────────────────────────────────────────────────

const HOT_CROSS_BUNS: TeachSong = {
  id: 'hot-cross-buns',
  title: 'Hot Cross Buns',
  picture: 'buns',
  topic: 'Basics',
  skill: 'Three keys',
  tip: 'Walk down three keys, then repeat.',
  teacher: 'bloop',
  tempo: 96,
  key: 0,
  level: 1,
  phrases: [
    { notes: [q(0, 2, 'Hot'), q(1, 1, 'cross'), q(2, 0, 'buns', 2), q(4, 2, 'Hot'), q(5, 1, 'cross'), q(6, 0, 'buns', 2)], chords: [0, 0, 0, 0] },
    {
      notes: [
        q(0, 0, 'One', 0.5), q(0.5, 0, 'a', 0.5), q(1, 0, 'pen', 0.5), q(1.5, 0, 'ny', 0.5),
        q(2, 1, 'two', 0.5), q(2.5, 1, 'a', 0.5), q(3, 1, 'pen', 0.5), q(3.5, 1, 'ny', 0.5),
        q(4, 2, 'Hot'), q(5, 1, 'cross'), q(6, 0, 'buns', 2),
      ],
      chords: [0, 4, 0, 0],
    },
  ],
};

const MARY: TeachSong = {
  id: 'mary-lamb',
  title: 'Mary Had a Little Lamb',
  picture: 'lamb',
  topic: 'Basics',
  skill: 'Same notes',
  tip: 'Listen for three taps on the same key.',
  teacher: 'mimic',
  tempo: 100,
  key: 0,
  level: 1,
  phrases: [
    { notes: [q(0, 2, 'Ma'), q(1, 1, 'ry'), q(2, 0, 'had'), q(3, 1, 'a'), q(4, 2, 'lit'), q(5, 2, 'tle'), q(6, 2, 'lamb', 2)], chords: [0, 0, 0, 0] },
    { notes: [q(0, 1, 'lit'), q(1, 1, 'tle'), q(2, 1, 'lamb', 2), q(4, 2, 'lit'), q(5, 4, 'tle'), q(6, 4, 'lamb', 2)], chords: [4, 4, 0, 0] },
    {
      notes: [q(0, 2, 'Ma'), q(1, 1, 'ry'), q(2, 0, 'had'), q(3, 1, 'a'), q(4, 2, 'lit'), q(5, 2, 'tle'), q(6, 2, 'lamb'), q(7, 2, 'its')],
      chords: [0, 0, 0, 0],
    },
    { notes: [q(0, 1, 'fleece'), q(1, 1, 'was'), q(2, 2, 'white'), q(3, 1, 'as'), q(4, 0, 'snow', 4)], chords: [4, 4, 0, 0] },
  ],
};

const TWINKLE_A: Phrase = {
  notes: [q(0, 0, 'Twin'), q(1, 0, 'kle'), q(2, 4, 'twin'), q(3, 4, 'kle'), q(4, 5, 'lit'), q(5, 5, 'tle'), q(6, 4, 'star', 2)],
  chords: [0, 0, 3, 0],
};
const TWINKLE_B: Phrase = {
  notes: [q(0, 3, 'How'), q(1, 3, 'I'), q(2, 2, 'won'), q(3, 2, 'der'), q(4, 1, 'what'), q(5, 1, 'you'), q(6, 0, 'are', 2)],
  chords: [3, 0, 4, 0],
};
const TWINKLE: TeachSong = {
  id: 'twinkle',
  title: 'Twinkle Twinkle Little Star',
  picture: 'star',
  topic: 'Melody',
  skill: 'Note pairs',
  tip: 'Play each pair on the same key.',
  teacher: 'spark',
  tempo: 96,
  key: 0,
  level: 2,
  phrases: [
    TWINKLE_A,
    TWINKLE_B,
    { notes: [q(0, 4, 'Up'), q(1, 4, 'a'), q(2, 3, 'bove'), q(3, 3, 'the'), q(4, 2, 'world'), q(5, 2, 'so'), q(6, 1, 'high', 2)], chords: [0, 3, 0, 4] },
    { notes: [q(0, 4, 'Like'), q(1, 4, 'a'), q(2, 3, 'dia'), q(3, 3, 'mond'), q(4, 2, 'in'), q(5, 2, 'the'), q(6, 1, 'sky', 2)], chords: [0, 3, 0, 4] },
    TWINKLE_A,
    TWINKLE_B,
  ],
};

const t3 = 1 / 3;
const ROW_YOUR_BOAT: TeachSong = {
  id: 'row-your-boat',
  title: 'Row Row Row Your Boat',
  picture: 'boat',
  topic: 'Rhythm',
  skill: 'Triplets',
  tip: 'Fit three quick notes into one beat.',
  teacher: 'bloop',
  tempo: 88,
  key: 0,
  level: 2,
  phrases: [
    {
      notes: [
        q(0, 0, 'Row'), q(1, 0, 'row'), q(2, 0, 'row', 2 * t3), q(2 + 2 * t3, 1, 'your', t3), q(3, 2, 'boat'),
        q(4, 2, 'gent', 2 * t3), q(4 + 2 * t3, 1, 'ly', t3), q(5, 2, 'down', 2 * t3), q(5 + 2 * t3, 3, 'the', t3), q(6, 4, 'stream', 2),
      ],
      chords: [0, 0, 0, 4],
    },
    {
      notes: [
        q(0, 7, 'Mer', t3), q(t3, 7, 'ri', t3), q(2 * t3, 7, 'ly', t3),
        q(1, 4, 'mer', t3), q(1 + t3, 4, 'ri', t3), q(1 + 2 * t3, 4, 'ly', t3),
        q(2, 2, 'mer', t3), q(2 + t3, 2, 'ri', t3), q(2 + 2 * t3, 2, 'ly', t3),
        q(3, 0, 'mer', t3), q(3 + t3, 0, 'ri', t3), q(3 + 2 * t3, 0, 'ly', t3),
        q(4, 4, 'life', 2 * t3), q(4 + 2 * t3, 3, 'is', t3), q(5, 2, 'but', 2 * t3), q(5 + 2 * t3, 1, 'a', t3), q(6, 0, 'dream', 2),
      ],
      chords: [0, 0, 4, 0],
    },
  ],
};

// Old MacDonald is in D major so the whole tune fits on the keys (G = step 3).
const MAC_A: Phrase = {
  notes: [q(0, 3, 'Old'), q(1, 3, 'Mac'), q(2, 3, 'Don'), q(3, 0, 'ald'), q(4, 1, 'had'), q(5, 1, 'a'), q(6, 0, 'farm', 2)],
  chords: [3, 3, 1, 3],
};
const MAC_EIEIO: Phrase = {
  notes: [q(0, 5, 'E'), q(1, 5, 'I'), q(2, 4, 'E'), q(3, 4, 'I'), q(4, 3, 'O', 3)],
  chords: [3, 0, 3, 3],
};
const OLD_MACDONALD: TeachSong = {
  id: 'old-macdonald',
  title: 'Old MacDonald',
  picture: 'farm',
  topic: 'Rhythm',
  skill: 'Refrains',
  tip: 'Listen for the return of E–I–E–I–O.',
  teacher: 'bloop',
  tempo: 108,
  key: 2,
  level: 2,
  phrases: [
    MAC_A,
    MAC_EIEIO,
    {
      notes: [q(0, 0, 'And'), q(1, 3, 'on'), q(2, 3, 'his'), q(3, 3, 'farm'), q(4, 0, 'he', 0.5), q(4.5, 1, 'had', 0.5), q(5, 1, 'a'), q(6, 0, 'cow', 2)],
      chords: [3, 3, 1, 3],
    },
    MAC_EIEIO,
    {
      notes: [
        q(0, 0, 'With', 0.5), q(0.5, 0, 'a', 0.5), q(1, 3, 'moo'), q(2, 3, 'moo'), q(3, 3, 'here'),
        q(4, 0, 'and', 0.5), q(4.5, 0, 'a', 0.5), q(5, 3, 'moo'), q(6, 3, 'moo'), q(7, 3, 'there'),
      ],
      chords: [3, 3, 3, 3],
    },
    {
      notes: [
        q(0, 3, 'Here', 0.5), q(0.5, 3, 'a', 0.5), q(1, 3, 'moo'), q(2, 3, 'there', 0.5), q(2.5, 3, 'a', 0.5), q(3, 3, 'moo'),
        q(4, 3, 'ev', 0.5), q(4.5, 3, 'ery', 0.5), q(5, 3, 'where', 0.5), q(5.5, 3, 'a', 0.5), q(6, 3, 'moo'), q(7, 3, 'moo'),
      ],
      chords: [3, 3, 0, 3],
    },
    MAC_A,
    MAC_EIEIO,
  ],
};

const LONDON_A: Phrase = {
  notes: [q(0, 4, 'Lon', 1.5), q(1.5, 5, 'don', 0.5), q(2, 4, 'Bridge'), q(3, 3, 'is'), q(4, 2, 'fall'), q(5, 3, 'ing'), q(6, 4, 'down', 2)],
  chords: [0, 0, 0, 0],
};
const LONDON_BRIDGE: TeachSong = {
  id: 'london-bridge',
  title: 'London Bridge',
  picture: 'bridge',
  topic: 'Melody',
  skill: 'Up & down',
  tip: 'Follow the notes as they dip and rise.',
  teacher: 'bloop',
  tempo: 104,
  key: 0,
  level: 2,
  phrases: [
    LONDON_A,
    { notes: [q(0, 1, 'fall'), q(1, 2, 'ing'), q(2, 3, 'down', 2), q(4, 2, 'fall'), q(5, 3, 'ing'), q(6, 4, 'down', 2)], chords: [4, 4, 0, 0] },
    LONDON_A,
    { notes: [q(0, 1, 'My', 2), q(2, 4, 'fair', 2), q(4, 2, 'la'), q(5, 0, 'dy', 3)], chords: [4, 4, 0, 0] },
  ],
};

const ODE_A = (words: string[]): Phrase => ({
  notes: [2, 2, 3, 4, 4, 3, 2, 1].map((step, i) => q(i, step, words[i])),
  chords: [0, 0, 0, 4],
});
const ODE_TO_JOY: TeachSong = {
  id: 'ode-to-joy',
  title: 'Ode to Joy',
  picture: 'joy',
  topic: 'Melody',
  skill: 'Same tune',
  tip: 'New words can fit a tune you know.',
  teacher: 'spark',
  tempo: 100,
  key: 0,
  level: 3,
  phrases: [
    ODE_A(['Hap', 'py', 'mon', 'sters', 'sing', 'to', 'geth', 'er']),
    { notes: [q(0, 0, 'Play'), q(1, 0, 'a'), q(2, 1, 'song'), q(3, 2, 'for'), q(4, 2, 'ev', 1.5), q(5.5, 1, 'ery', 0.5), q(6, 1, 'one', 2)], chords: [0, 0, 0, 4] },
    ODE_A(['Stomp', 'and', 'bloop', 'and', 'boom', 'and', 'grum', 'ble']),
    { notes: [q(0, 0, 'Mon'), q(1, 0, 'ster'), q(2, 1, 'mu'), q(3, 2, 'sic'), q(4, 1, 'all', 1.5), q(5.5, 0, 'day', 0.5), q(6, 0, 'long', 2)], chords: [0, 0, 4, 0] },
  ],
};

const JINGLE_A: Phrase = {
  notes: [q(0, 2, 'Jin'), q(1, 2, 'gle'), q(2, 2, 'bells', 2), q(4, 2, 'jin'), q(5, 2, 'gle'), q(6, 2, 'bells', 2)],
  chords: [0, 0, 0, 0],
};
const JINGLE_B: Phrase = {
  notes: [q(0, 2, 'jin'), q(1, 4, 'gle'), q(2, 0, 'all', 1.5), q(3.5, 1, 'the', 0.5), q(4, 2, 'way', 4)],
  chords: [0, 0, 0, 0],
};
const JINGLE_C: Phrase = {
  notes: [
    q(0, 3, 'Oh'), q(1, 3, 'what'), q(2, 3, 'fun', 1.5), q(3.5, 3, 'it', 0.5),
    q(4, 3, 'is'), q(5, 2, 'to'), q(6, 2, 'ride'), q(7, 2, 'in', 0.5), q(7.5, 2, 'a', 0.5),
  ],
  chords: [3, 3, 0, 0],
};
const JINGLE_BELLS: TeachSong = {
  id: 'jingle-bells',
  title: 'Jingle Bells',
  picture: 'bells',
  topic: 'Rhythm',
  skill: 'Beat patterns',
  tip: 'Listen for the short groups of three.',
  teacher: 'spark',
  tempo: 116,
  key: 0,
  level: 3,
  phrases: [
    JINGLE_A,
    JINGLE_B,
    JINGLE_C,
    { notes: [q(0, 2, 'one'), q(1, 1, 'horse'), q(2, 1, 'o'), q(3, 2, 'pen'), q(4, 1, 'sleigh', 2), q(6, 4, 'hey!', 2)], chords: [1, 1, 4, 4] },
    JINGLE_A,
    JINGLE_B,
    JINGLE_C,
    { notes: [q(0, 4, 'one'), q(1, 4, 'horse'), q(2, 3, 'o'), q(3, 1, 'pen'), q(4, 0, 'sleigh', 4)], chords: [4, 4, 0, 0] },
  ],
};

// Original Monster Synth exercises. Words give a cue for the movement
// to make with the fingers. Each phrase can be played as its own loop.
const CLOUD_LADDER: TeachSong = {
  id: 'cloud-ladder',
  title: 'Cloud Ladder',
  picture: 'ladder',
  topic: 'Basics',
  skill: 'Step by step',
  tip: 'Move to the next key, then back down.',
  teacher: 'puff',
  tempo: 90,
  key: 0,
  level: 1,
  phrases: [
    { notes: [q(0, 0, 'Puff'), q(1, 0, 'Puff'), q(2, 1, 'step', 2), q(4, 2, 'up'), q(5, 3, 'one'), q(6, 4, 'cloud', 2)], chords: [0, 4, 3, 0] },
    { notes: [q(0, 4, 'Float', 2), q(2, 3, 'down'), q(3, 2, 'soft'), q(4, 2, 'as'), q(5, 1, 'the'), q(6, 0, 'snow', 2)], chords: [0, 3, 4, 0] },
  ],
};

const GLOW_CAVE: TeachSong = {
  id: 'glow-cave',
  title: 'Glow Cave',
  picture: 'cave',
  topic: 'Basics',
  skill: 'Echoes',
  tip: 'Copy each group of three notes.',
  teacher: 'mimic',
  tempo: 101,
  key: 5,
  level: 1,
  phrases: [
    { notes: [q(0, 2, 'Who'), q(1, 4, 'is'), q(2, 3, 'there', 1.5), q(4, 2, 'Who'), q(5, 4, 'is'), q(6, 3, 'there', 1.5)], chords: [0, 3, 0, 3] },
    { notes: [q(0, 2, 'It', 1.5), q(1.5, 1, 'is', .5), q(2, 0, 'me', 1.5), q(4, 2, 'It', 1.5), q(5.5, 1, 'is', .5), q(6, 0, 'me', 1.5)], chords: [4, 0, 4, 0] },
  ],
};

const ROCKET_HOP: TeachSong = {
  id: 'rocket-hop',
  title: 'Rocket Hop',
  picture: 'rocket',
  topic: 'Melody',
  skill: 'Skipping keys',
  tip: 'Skip over one key to reach the next.',
  teacher: 'bloop',
  tempo: 112,
  key: 2,
  level: 2,
  phrases: [
    { notes: [q(0, 0, 'Hop'), q(1, 2, 'skip'), q(2, 4, 'zoom', 2), q(4, 2, 'past'), q(5, 4, 'the'), q(6, 6, 'moon', 2)], chords: [0, 0, 2, 4] },
    { notes: [q(0, 1, 'Hop'), q(1, 3, 'skip'), q(2, 5, 'go', 2), q(4, 3, 'watch'), q(5, 5, 'us'), q(6, 7, 'glow', 2)], chords: [1, 3, 3, 0] },
    { notes: [q(0, 7, 'Zip'), q(1, 5, 'zap'), q(2, 3, 'drift', 2), q(4, 4, 'back'), q(5, 2, 'to'), q(6, 0, 'base', 2)], chords: [3, 1, 4, 0] },
  ],
};

// Eight evenly spaced syllables make a pulse. The second half swaps pitches
// without speeding up, so children can march through both phrases.
const TICK_TOCK_TOWN: TeachSong = {
  id: 'tick-tock-town',
  title: 'Tick Tock Town',
  picture: 'clock',
  topic: 'Basics',
  skill: 'Steady beat',
  tip: 'Tap once for every tick.',
  teacher: 'bloop',
  tempo: 88,
  key: 0,
  level: 1,
  phrases: [
    {
      notes: [q(0, 2, 'Tick'), q(1, 0, 'tock'), q(2, 2, 'tick'), q(3, 0, 'tock'),
        q(4, 2, 'Feet'), q(5, 2, 'go'), q(6, 1, 'clip'), q(7, 1, 'clop')],
      chords: [0, 0, 0, 4],
    },
    {
      notes: [q(0, 1, 'Tick'), q(1, 2, 'tock'), q(2, 1, 'tick'), q(3, 2, 'tock'),
        q(4, 0, 'Wake'), q(5, 2, 'up'), q(6, 1, 'small'), q(7, 0, 'town')],
      chords: [4, 0, 0, 0],
    },
  ],
};

// A whole beat of silence follows each pop. A second phrase moves the
// same rests to a different tune.
const BUBBLE_BAY: TeachSong = {
  id: 'bubble-bay',
  title: 'Bubble Bay',
  picture: 'bay',
  topic: 'Rhythm',
  skill: 'Rests',
  tip: 'Leave one beat of quiet after each pop.',
  teacher: 'mimic',
  tempo: 88,
  key: 2,
  level: 1,
  phrases: [
    { notes: [q(0, 0, 'Bub'), q(1, 2, 'bles'), q(2, 4, 'pop'), q(4, 3, 'Big'), q(5, 3, 'ones'), q(6, 1, 'pop')], chords: [0, 0, 3, 4] },
    { notes: [q(0, 2, 'Small'), q(1, 2, 'ones'), q(2, 0, 'pop'), q(4, 3, 'One'), q(5, 1, 'last'), q(6, 0, 'pop')], chords: [0, 0, 4, 0] },
  ],
};

const HONEY_BUZZ: TeachSong = {
  id: 'honey-buzz',
  title: 'Honey Buzz',
  picture: 'honey',
  topic: 'Rhythm',
  skill: 'Short & long',
  tip: 'Two quick taps, then a long buzz.',
  teacher: 'puff',
  tempo: 84,
  key: 7,
  level: 1,
  phrases: [
    { notes: [q(0, 2, 'Zip', 0.5), q(0.5, 1, 'zip', 0.5), q(1, 0, 'buzz', 3), q(4, 3, 'Zip', 0.5), q(4.5, 2, 'zip', 0.5), q(5, 1, 'buzz', 3)], chords: [0, 0, 4, 4] },
    { notes: [q(0, 3, 'Sip', 0.5), q(0.5, 1, 'sip', 0.5), q(1, 4, 'buzz', 3), q(4, 4, 'Zip', 0.5), q(4.5, 2, 'zip', 0.5), q(5, 0, 'home', 3)], chords: [4, 4, 0, 0] },
  ],
};

const KITE_CHASE: TeachSong = {
  id: 'kite-chase',
  title: 'Kite Chase',
  picture: 'kite',
  topic: 'Melody',
  skill: 'Octaves',
  tip: 'The two end keys are an octave apart.',
  teacher: 'spark',
  tempo: 94,
  key: 0,
  level: 2,
  phrases: [
    { notes: [q(0, 0, 'Low', 2), q(2, 7, 'high', 2), q(4, 7, 'swoop'), q(5, 4, 'back'), q(6, 0, 'down', 2)], chords: [0, 3, 0, 0] },
    { notes: [q(0, 7, 'High', 2), q(2, 0, 'low', 2), q(4, 2, 'catch'), q(5, 4, 'the'), q(6, 7, 'wind', 2)], chords: [0, 3, 0, 0] },
    { notes: [q(0, 0, 'Red'), q(1, 7, 'kite', 2), q(3, 5, 'now'), q(4, 4, 'glide'), q(5, 1, 'back'), q(6, 0, 'home', 2)], chords: [0, 3, 4, 0] },
  ],
};

// A short pickup between the beats. The middle phrase shifts the same
// pulse onto a new note, then an answer lands squarely on the beat.
const ROBO_BOUNCE: TeachSong = {
  id: 'robo-bounce',
  title: 'Robo Bounce',
  picture: 'robot',
  topic: 'Rhythm',
  skill: 'Offbeats',
  tip: 'Count “one and two and”. Beep on “and”.',
  teacher: 'mimic',
  tempo: 92,
  key: 5,
  level: 3,
  phrases: [
    {
      notes: [q(0.5, 2, 'Beep', 0.5), q(1.5, 2, 'beep', 0.5), q(2, 4, 'turn'), q(3, 2, 'right'),
        q(4.5, 3, 'Beep', 0.5), q(5.5, 3, 'beep', 0.5), q(6, 1, 'blue'), q(7, 3, 'light')],
      chords: [0, 0, 3, 4],
    },
    {
      notes: [q(0.5, 4, 'Beep', 0.5), q(1.5, 4, 'beep', 0.5), q(2, 2, 'turn'), q(3, 0, 'left'),
        q(4.5, 1, 'Beep', 0.5), q(5.5, 1, 'beep', 0.5), q(6, 3, 'two'), q(7, 1, 'steps')],
      chords: [4, 0, 4, 4],
    },
    { notes: [q(0.5, 4, 'Beep', 0.5), q(1.5, 2, 'beep', 0.5), q(2, 0, 'spin', 2), q(4, 3, 'Land'), q(5, 1, 'and'), q(6, 0, 'grin', 2)], chords: [0, 0, 4, 0] },
  ],
};

const TREASURE_TRIO: TeachSong = {
  id: 'treasure-trio',
  title: 'Treasure Trio',
  picture: 'treasure',
  topic: 'Melody',
  skill: 'Broken chords',
  tip: 'Play three chord notes one at a time.',
  teacher: 'spark',
  tempo: 105,
  key: 2,
  level: 3,
  phrases: [
    { notes: [q(0, 0, 'Turn'), q(1, 2, 'the'), q(2, 4, 'key', 2), q(4, 4, 'One'), q(5, 2, 'two'), q(6, 0, 'three', 2)], chords: [0, 0, 0, 0] },
    { notes: [q(0, 3, 'Lift'), q(1, 5, 'the'), q(2, 7, 'lid', 2), q(4, 7, 'What'), q(5, 5, 'is'), q(6, 3, 'hid', 2)], chords: [3, 3, 3, 3] },
    { notes: [q(0, 1, 'Three'), q(1, 4, 'bright'), q(2, 6, 'gems', 2), q(4, 6, 'Shine'), q(5, 4, 'for'), q(6, 1, 'us', 2)], chords: [4, 4, 4, 4] },
    { notes: [q(0, 0, 'One', 0.5), q(0.5, 2, 'two', 0.5), q(1, 4, 'three', 3), q(4, 4, 'One'), q(5, 2, 'for'), q(6, 0, 'me', 2)], chords: [0, 0, 0, 0] },
  ],
};

/** Easiest first. Each topic keeps the same order when filtered. */
export const TEACH_SONGS: TeachSong[] = [
  HOT_CROSS_BUNS,
  TICK_TOCK_TOWN,
  CLOUD_LADDER,
  BUBBLE_BAY,
  MARY,
  HONEY_BUZZ,
  GLOW_CAVE,
  KITE_CHASE,
  TWINKLE,
  ROCKET_HOP,
  LONDON_BRIDGE,
  ROW_YOUR_BOAT,
  OLD_MACDONALD,
  ROBO_BOUNCE,
  TREASURE_TRIO,
  ODE_TO_JOY,
  JINGLE_BELLS,
];

export function findSong(id: string): TeachSong | undefined {
  return TEACH_SONGS.find((s) => s.id === id);
}

// ── Timelines ────────────────────────────────────────────────────────────────

export interface TimedNote {
  /** Beat from the start of the song. */
  absBeat: number;
  phrase: number;
  /** Index inside the phrase. */
  index: number;
  step: number;
  dur: number;
  word: string;
}

export function phraseNotes(song: TeachSong, phrase: number): TimedNote[] {
  const p = song.phrases[phrase];
  if (!p) return [];
  return p.notes.map(([beat, step, dur, word], index) => ({ absBeat: phrase * PHRASE_BEATS + beat, phrase, index, step, dur, word }));
}

export function songNotes(song: TeachSong): TimedNote[] {
  return song.phrases.flatMap((_, i) => phraseNotes(song, i));
}

export function songLengthBeats(song: TeachSong): number {
  return song.phrases.length * PHRASE_BEATS;
}

/** A note for the band: `step` is a drum pad for Boom. */
export interface BandNote {
  monster: MonsterKind;
  beat: number;
  step: number;
  dur: number;
  vel: number;
}

const DRUM_PATTERN: BandNote[] = [
  ...[0, 2, 4, 6].map((beat) => ({ monster: 'boom' as const, beat, step: 0, dur: 0.5, vel: 0.8 })),
  ...[1, 3, 5, 7].map((beat) => ({ monster: 'boom' as const, beat, step: 1, dur: 0.5, vel: 0.55 })),
  ...[0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].map((beat) => ({ monster: 'boom' as const, beat, step: 2, dur: 0.5, vel: 0.4 })),
];

/** Beat, bass and sparkles for one phrase, built from its chords (never the melody). */
export function phraseBand(phrase: Phrase, withSparkles: boolean): BandNote[] {
  const out: BandNote[] = DRUM_PATTERN.map((n) => ({ ...n }));
  phrase.chords.forEach((root, i) => {
    const at = i * 2;
    out.push({ monster: 'grumble', beat: at, step: root, dur: 0.9, vel: 0.8 });
    out.push({ monster: 'grumble', beat: at + 1, step: root, dur: 0.9, vel: 0.6 });
    if (withSparkles) {
      out.push({ monster: 'spark', beat: at + 0.5, step: root + 2, dur: 0.5, vel: 0.4 });
      out.push({ monster: 'spark', beat: at + 1.5, step: root + 4, dur: 0.5, vel: 0.35 });
    }
  });
  return out.sort((a, b) => a.beat - b.beat);
}

export function bandMonsters(song: TeachSong): MonsterKind[] {
  return song.teacher === 'spark' ? ['boom', 'grumble'] : ['boom', 'grumble', 'spark'];
}

// ── Stars ────────────────────────────────────────────────────────────────────

/**
 * What a press on the lesson keys was: the key the tune needed, a wrong key
 * that Magic help turned into the right note, or a slip (help off: the wrong
 * note plays and the right key is shown again).
 */
export type KeyVerdict = 'right' | 'helped' | 'slip';

export function judgeLessonKey(key: number, step: number, helper: boolean): KeyVerdict {
  if (key === step) return 'right';
  return helper ? 'helped' : 'slip';
}

/**
 * Stars for a finished song. Everyone who finishes gets at least one, and
 * nobody is told off. Magic help only counts when it actually replaced a wrong
 * key: each fix counts like a slip. So a perfect run earns three stars with
 * help on or off, and a run that help carried all the way still earns one.
 */
export function lessonStars(slips: number, helped = 0): 1 | 2 | 3 {
  const n = Math.max(0, slips) + Math.max(0, helped);
  if (n <= 2) return 3;
  if (n <= 8) return 2;
  return 1;
}

/**
 * The note the child needs next: the one at `index` in the phrase, or (once
 * the phrase is played) the first note of the next phrase. Undefined at the
 * very end of the song.
 */
export function nextLessonNote(song: TeachSong, phrase: number, index: number): LessonNote | undefined {
  const here = song.phrases[phrase]?.notes;
  if (here && index < here.length) return here[Math.max(0, index)];
  return song.phrases[phrase + 1]?.notes[0];
}

// ── From lesson to song ──────────────────────────────────────────────────────

const toEvent = (beat: number, step: number, dur: number, vel: number): NoteEvent => ({ id: newId('n'), beat, step, dur, vel, tone: 0 });

/** Blocks a kept song fills: the whole tune, repeated while it fits in 8 blocks. */
export function lessonBlocks(song: TeachSong): number {
  const n = song.phrases.length;
  return n * Math.max(1, Math.floor(8 / n));
}

/**
 * A finished lesson becomes a real song: one block per phrase (the tune repeats
 * to fill the 8 blocks when it is short), the teacher on the melody, and a band
 * that follows the chords. Repeated phrases share a loop, so Monster Blocks
 * shows the song's shape (A B C A …) and kids can rearrange it.
 */
export function lessonProject(song: TeachSong, seed?: number): Project {
  const monsters: MonsterKind[] = [song.teacher, ...bandMonsters(song)];
  const project = createProject({ monsters, seed });
  project.name = song.title;
  project.tempo = song.tempo;
  project.key = song.key;
  project.scale = 'major';
  project.loopBeats = PHRASE_BEATS;
  const length = lessonBlocks(song);
  const rows: Record<string, (string | null)[]> = { [PAINT_ROW]: new Array(length).fill(null) };

  const withClips = (track: Track, perPhrase: (phrase: Phrase) => NoteEvent[]): Track => {
    const clips: Clip[] = [];
    const bySignature = new Map<string, Clip>();
    const row = Array.from({ length }, (_, i) => song.phrases[i % song.phrases.length]).map((phrase) => {
      const notes = perPhrase(phrase);
      const signature = JSON.stringify(notes.map((n) => [n.beat, n.step, n.dur, n.vel]));
      let clip = bySignature.get(signature);
      if (!clip) {
        clip = { ...createClip(PHRASE_BEATS), notes };
        bySignature.set(signature, clip);
        clips.push(clip);
      }
      return clip.id;
    });
    rows[track.id] = row;
    return { ...track, clips, activeClipId: clips[0]?.id ?? null };
  };

  project.tracks = project.tracks.map((t) => {
    if (t.monster === song.teacher) {
      return withClips(t, (phrase) => phrase.notes.map(([beat, step, dur]) => toEvent(beat, step, dur, 0.85)));
    }
    return withClips(t, (phrase) =>
      phraseBand(phrase, true)
        .filter((n) => n.monster === t.monster)
        .map((n) => toEvent(n.beat, n.step, n.dur, n.vel)),
    );
  });
  project.arrangement = { length, rows };
  return project;
}
