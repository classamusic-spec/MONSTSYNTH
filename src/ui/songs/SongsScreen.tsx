import { storageWarning, watchStorage } from '../../store/idb';
import { useRef, useSyncExternalStore } from 'react';
import { useApp } from '../../store/store';
import { DEMO_SONGS } from '../../magic/demos';
import { TEACH_SONGS } from '../../magic/lessons';
import { isUntouchedDemo, newSong, openDemo, openSong, setScreen, startFirstBeat } from '../../store/actions';
import { studio } from '../../studio/studio';
import { isReducedMotion } from '../hooks/useCaps';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';
import { DemoCover } from './DemoCover';
import drum from '../../assets/toys/drum.webp';
import pads from '../../assets/toys/pads.webp';
import mic from '../../assets/toys/mic.webp';
import book from '../../assets/toys/book.webp';
import './shelf.css';
import { SongPortrait } from './SongPortrait';

// Each shelf is a jump target and scrolls vertically, including with a mouse wheel.
// No filenames, no save dialogs, nothing to delete by accident.
const sets = {
  drum: { toy: drum, cast: ['boom'], world: 'valley' },
  mic: { toy: mic, cast: ['boom','grumble','spark','bloop'], world: 'canyon' },
  pads: { toy: pads, cast: ['boom'], world: 'canyon' },
  book: { toy: book, cast: ['bloop','spark'], world: 'reef' },
} as const;

function StarterCover({ scene }: { scene: keyof typeof sets }) {
  const { toy, cast, world } = sets[scene];
  return (
    <div className="portrait starter-cover" aria-hidden="true" data-scene={scene}>
      <div className={`starter-land vista-${world}`} />
      <i className="starter-lights" />
      {cast.map((kind) => <MonsterArt kind={kind} key={kind} className="starter-friend" />)}
      <img src={toy} alt="" draggable={false} className="starter-toy" />
      <Icon name="note" className="song-note" />
      <Icon name="stars" className="song-glint" />
      {scene === 'book' && <span className="starter-ribbon">{TEACH_SONGS.length} songs</span>}
    </div>
  );
}

export function SongsScreen() {
  const warning = useSyncExternalStore(watchStorage, storageWarning);
  const songs = useApp((s) => s.songs);
  const currentId = useApp((s) => s.project.id);
  const firstBeatDone = useApp((s) => !!s.settings.lessonStars['first-beat']);
  const mine = songs.filter((m) => !isUntouchedDemo(m));
  const create = useRef<HTMLDivElement>(null);
  const saved = useRef<HTMLDivElement>(null);
  const demos = useRef<HTMLDivElement>(null);

  const jump = (group: HTMLDivElement | null) => {
    group?.querySelector('button')?.focus({ preventScroll: true });
    group?.scrollIntoView({ block: 'start', behavior: isReducedMotion() ? 'instant' : 'smooth' });
  };

  return (
    <section className="songs" aria-label="My songs">
      <header className="songs-head">
        <h1><Icon name="note" /> Song shelf</h1>
        <div className="song-jumps" role="group" aria-label="Find songs">
          <button onClick={() => jump(create.current)}><Icon name="plus" /> Create</button>
          {mine.length > 0 && (
            <button onClick={() => jump(saved.current)}><Icon name="home" /> My songs <b>{mine.length}</b></button>
          )}
          <button onClick={() => jump(demos.current)}><Icon name="play" /> Listen</button>
        </div>
      </header>
      <div className="song-shelf" role="group" aria-label="Songs">
        {warning && <p className="storage-warning" role="alert">{warning} Ask a grown-up for help.</p>}
        <div className="song-group song-starters" ref={create} role="group" aria-label="Create">
          <button className="song-card song-new" aria-label="Start a new song" onClick={() => void newSong('blank')}>
            <span className="song-new-art">
              <span className="song-new-plus"><Icon name="plus" /></span>
              <Icon name="stars" className="song-glint" />
              <Icon name="note" className="song-note" />
            </span>
            <span className="song-name">New song</span>
          </button>
          <button className="song-card song-first-beat" data-done={firstBeatDone} aria-label="My first beat: Boom shows you how" onClick={() => void startFirstBeat()}>
            <StarterCover scene="drum" />
            <span className="song-name">My first beat {firstBeatDone && <Icon name="star" />}</span>
          </button>
          <button className="song-card song-band" aria-label="Start a band with the monsters" onClick={() => void newSong('band')}>
            <StarterCover scene="mic" />
            <span className="song-name">Start a band</span>
          </button>
          <button className="song-card song-beat" aria-label="Make a beat with Boom" onClick={() => void newSong('beat')}>
            <StarterCover scene="pads" />
            <span className="song-name">Make a beat</span>
          </button>
          <button className="song-card song-learn" onClick={() => setScreen('learn')}>
            <StarterCover scene="book" />
            <span className="song-name">Learn a song<span className="sr-only"> with the monsters</span></span>
          </button>
        </div>
        {mine.length > 0 && (
          <div className="song-group song-library" ref={saved} role="group" aria-labelledby="saved-songs">
            <h2 id="saved-songs"><Icon name="home" /> My songs</h2>
            {mine.map((meta) => (
              <button
                key={meta.id}
                className="song-card"
                data-current={meta.id === currentId}
                aria-current={meta.id === currentId ? 'true' : undefined}
                aria-label={`Open ${meta.name}`}
                onClick={() => void openSong(meta.id)}
              >
                <SongPortrait meta={meta} />
                <span className="song-name">{meta.name}</span>
              </button>
            ))}
          </div>
        )}
        <div className="song-group song-demos" ref={demos} role="group" aria-labelledby="listen-songs">
          <h2 id="listen-songs"><Icon name="play" /> Listen to the band</h2>
          {DEMO_SONGS.map((demo) => (
            <button
              key={demo.id}
              className="song-card song-demo"
              data-demo={demo.id}
              aria-label={`${demo.tempo} bpm ${demo.title}. Listen to the band.`}
              onClick={() => void openDemo(demo.id).then((ok) => ok && studio.play())}
            >
              <DemoCover demo={demo} />
            </button>
          ))}
        </div>
      </div>
      <p className="grown-ups">
        Grown-ups can hold <Icon name="moon" /> and <Icon name="star" /> together for 3 seconds to open settings.
      </p>
    </section>
  );
}
