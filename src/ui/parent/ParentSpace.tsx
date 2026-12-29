import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { micSupported } from '../../audio/mic';
import type { MotionPreference, NoteNameStyle, ProjectMeta } from '../../model/types';
import { deleteEverything, deleteSong, duplicateSong, openSong, renameSong, setOverlay, startFirstBeat, updateSettings } from '../../store/actions';
import { storageWarning, watchStorage } from '../../store/idb';
import { loadProject } from '../../store/persistence';
import { SESSION_CHOICES } from '../../model/schema';
import { getState, useApp } from '../../store/store';
import { exportSongWav, safeFileName, saveFile } from '../../studio/export';
import { studio } from '../../studio/studio';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';
import { SongBackup } from './SongBackup';
import { IS_DEMO } from '../../env';

declare const __APP_VERSION__: string;

// ─────────────────────────────────────────────────────────────────────────────
// PARENT SPACE — everything a grown-up may want to decide, kept out of the
// child's creative space. Plain language, standard controls, screen-reader
// friendly. No accounts, no ads, no purchases, no sharing with strangers.
// ─────────────────────────────────────────────────────────────────────────────

function formatDate(ts: number) {
  try {
    return new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return new Date(ts).toISOString();
  }
}

function SongRow({ meta, current }: { meta: ProjectMeta; current: boolean }) {
  const [name, setName] = useState(meta.name);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [feedback, setFeedback] = useState('');
  useEffect(() => setName(meta.name), [meta.name]);

  const exportWav = async () => {
    setFeedback('');
    setBusy('Making the audio file…');
    try {
      const p = current ? getState().project : await loadProject(meta.id);
      if (!p) {
        setFeedback('This song could not be opened. Try again.');
        return;
      }
      const blob = await exportSongWav(p);
      const action = await saveFile(blob, `${safeFileName(p.name)}.wav`);
      setFeedback(action === 'cancelled' ? 'Sharing cancelled.' : action === 'shared' ? 'Audio shared.' : 'WAV download started.');
    } catch {
      setFeedback('This device could not save the audio. Try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="ps-song" data-current={current}>
      <div className="ps-song-main">
        <label className="sr-only" htmlFor={`name-${meta.id}`}>
          Song name
        </label>
        <input
          id={`name-${meta.id}`}
          className="ps-input"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name !== meta.name && void renameSong(meta.id, name)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="ps-meta">
          {current ? 'Open now · ' : ''}Changed {formatDate(meta.modifiedAt)} · {meta.filled.length} loop{meta.filled.length === 1 ? '' : 's'}
        </span>
        {(busy || feedback) && <span className="ps-meta" role="status">{busy || feedback}</span>}
      </div>
      <div className="ps-song-actions">
        {!current && (
          <button className="btn-secondary" onClick={() => void openSong(meta.id)}>
            Open
          </button>
        )}
        <button className="btn-secondary" onClick={() => void duplicateSong(meta.id)}>
          Copy
        </button>
        {!IS_DEMO && (
          <button className="btn-secondary" disabled={!!busy} onClick={() => void exportWav()}>
            <Icon name="download" /> Save audio
          </button>
        )}
        {confirm ? (
          <>
            <button className="btn-danger" disabled={!!busy} onClick={async () => {
              setBusy('Deleting…');
              if (!(await deleteSong(meta.id))) {
                setFeedback('Could not delete this song. Check browser storage and try again.');
                setBusy(null);
              }
            }}>
              Yes, delete
            </button>
            <button className="btn-secondary" onClick={() => setConfirm(false)}>
              Keep
            </button>
          </>
        ) : (
          <button className="btn-secondary" aria-label={`Delete ${meta.name}`} onClick={() => setConfirm(true)}>
            <Icon name="trash" />
          </button>
        )}
      </div>
    </li>
  );
}

export function ParentSpace() {
  const scrim = useRef<HTMLDialogElement>(null);
  const settings = useApp((s) => s.settings);
  const songs = useApp((s) => s.songs);
  const currentId = useApp((s) => s.project.id);
  const [micMsg, setMicMsg] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ used: string; persisted: boolean } | null>(null);
  const warning = useSyncExternalStore(watchStorage, storageWarning);
  const [wipeMessage, setWipeMessage] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [wipe, setWipe] = useState(false);
  const [askingMic, setAskingMic] = useState(false);

  // A native modal keeps Tab and switch access away from the instruments
  // behind the panel and returns focus to the opener on exit.
  useLayoutEffect(() => {
    const dialog = scrim.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const est = await navigator.storage?.estimate?.();
        const persisted = (await navigator.storage?.persisted?.()) ?? false;
        const mb = est?.usage ? (est.usage / 1024 / 1024).toFixed(1) : '0';
        setStorage({ used: `${mb} MB`, persisted });
      } catch {
        setStorage(null);
      }
    })();
  }, [songs.length]);

  const toggleMic = async (on: boolean) => {
    if (!on) {
      studio.releaseMic();
      updateSettings({ micAllowed: false });
      setMicMsg('Microphone is off. Mimic will sing with its own voice.');
      return;
    }
    if (!micSupported()) {
      setMicMsg('This browser does not support recording from the microphone.');
      return;
    }
    setMicMsg('Your browser will now ask for permission…');
    setAskingMic(true);
    const ok = await studio.requestMic();
    setAskingMic(false);
    if (ok) {
      updateSettings({ micAllowed: true });
      setMicMsg('Microphone is on. Recordings stay here unless you save or share them.');
    } else {
      updateSettings({ micAllowed: false });
      setMicMsg('Permission was not given. You can allow it in the browser’s site settings.');
    }
  };

  const close = () => setOverlay(null);
  const jump = (id: string) => {
    const dialog = scrim.current;
    const title = dialog?.querySelector<HTMLElement>(`#${id}`);
    const header = dialog?.querySelector('.ps-head');
    if (!dialog || !title || !header) return;
    // Measure the real sticky header, including enlarged text on small screens.
    const offset = header.getBoundingClientRect().height + 32;
    dialog.scrollTop += title.getBoundingClientRect().top - offset;
    title.focus({ preventScroll: true });
  };

  return (
    <dialog ref={scrim} className="ps-scrim" aria-labelledby="ps-title" onCancel={close}>
      <div className="ps">
        <header className="ps-head">
          <h1 id="ps-title"><Icon name="grownup" /> Parent Space</h1>
          <select
            value=""
            aria-label="Jump to a Parent Space section"
            onChange={(e) => jump(e.target.value)}
          >
            <option value="" disabled>Jump to…</option>
            <option value="ps-mode">Age mode</option>
            <option value="ps-sound">Sound</option>
            <option value="ps-mic">Microphone</option>
            <option value="ps-access">Accessibility</option>
            <option value="ps-time">Play time</option>
            {!IS_DEMO && <option value="ps-backup">Song backups</option>}
            <option value="ps-songs">Songs</option>
            <option value="ps-privacy">Privacy</option>
          </select>
          <button className="btn-primary" onClick={close}>
            Back to the monsters
          </button>
        </header>

        <section className="ps-section" aria-labelledby="ps-mode">
          <h2 id="ps-mode" tabIndex={-1}><Icon name="friends" /> Who is playing?</h2>
          <div className="ps-choices" role="radiogroup" aria-labelledby="ps-mode">
            {(
              [
                ['little', 'Little Monster', 'About ages 3–5. Big buttons, no reading, all six monsters, extra timing help.'],
                ['maker', 'Monster Maker', 'About ages 6–10. Adds 8 drum pads, speed & mood, Chomper and Wiggle effects, solo, redo, names.'],
              ] as const
            ).map(([value, title, desc]) => (
              <label key={value} className="ps-choice" data-checked={settings.ageMode === value}>
                <input type="radio" name="age-mode" value={value} checked={settings.ageMode === value} onChange={() => updateSettings({ ageMode: value })} />
                <MonsterArt kind={value === 'little' ? 'bloop' : 'boom'} />
                <span className="ps-choice-title">{title}</span>
                <span className="ps-choice-desc">{desc}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="ps-section" aria-labelledby="ps-sound">
          <h2 id="ps-sound" tabIndex={-1}><Icon name="speaker" /> Sound</h2>
          <div className="ps-field">
            <label htmlFor="ps-volume">Volume</label>
            <input
              id="ps-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100 })}
            />
            <output htmlFor="ps-volume">{Math.round(settings.volume * 100)}%</output>
          </div>
          <div className="ps-field">
            <label htmlFor="ps-ceiling">Maximum volume (ceiling)</label>
            <input
              id="ps-ceiling"
              type="range"
              min={10}
              max={100}
              value={Math.round(settings.volumeCeiling * 100)}
              onChange={(e) => updateSettings({ volumeCeiling: Number(e.target.value) / 100 })}
            />
            <output htmlFor="ps-ceiling">{Math.round(settings.volumeCeiling * 100)}%</output>
          </div>
          <p className="ps-note">
            The ceiling limits the app’s output. Device and headphone volume controls still apply.
          </p>
          <button className="btn-secondary" onClick={() => getState().project.tracks[0] && studio.hit(getState().project.tracks[0].id, 4, {}, { record: false })}>
            <Icon name="speaker" /> Test sound
          </button>
        </section>

        {!IS_DEMO && <SongBackup />}

        <section className="ps-section" aria-labelledby="ps-mic">
          <h2 id="ps-mic" tabIndex={-1}><Icon name="mic" /> Microphone (Mimic)</h2>
          <label className="ps-toggle">
            <input type="checkbox" disabled={askingMic} checked={settings.micAllowed} onChange={(e) => void toggleMic(e.target.checked)} />
            <span>Let Mimic record short sounds with the microphone</span>
          </label>
          <p className="ps-note">
            Holding Mimic’s pink button records up to 3 seconds. Recordings stay here unless you save or share them.
            Switching the microphone off keeps existing recordings and stops new ones.
          </p>
          {micMsg && (
            <p className="ps-status" role="status">
              {micMsg}
            </p>
          )}
        </section>

        <section className="ps-section" aria-labelledby="ps-access">
          <h2 id="ps-access" tabIndex={-1}><Icon name="stars" /> Comfort & accessibility</h2>
          <div className="ps-field">
            <label htmlFor="ps-motion">Motion</label>
            <select id="ps-motion" value={settings.motion} onChange={(e) => updateSettings({ motion: e.target.value as MotionPreference })}>
              <option value="system">Follow this device</option>
              <option value="reduce">Calm (reduced motion)</option>
              <option value="full">Full bounce</option>
            </select>
          </div>
          <div className="ps-field">
            <label htmlFor="ps-note-names">Names on the keys</label>
            <select id="ps-note-names" value={settings.noteNames} onChange={(e) => updateSettings({ noteNames: e.target.value as NoteNameStyle })}>
              <option value="letters">Letters (C D E)</option>
              <option value="solfege">Do re mi</option>
              <option value="off">None (pictures only)</option>
            </select>
          </div>
          <label className="ps-toggle">
            <input type="checkbox" checked={settings.highContrast} onChange={(e) => updateSettings({ highContrast: e.target.checked })} />
            <span>High contrast panels and outlines</span>
          </label>
          <label className="ps-toggle">
            <input type="checkbox" checked={settings.hints} onChange={(e) => updateSettings({ hints: e.target.checked })} />
            <span>Show gentle picture hints (a pointing hand) for new players</span>
          </label>
          <button
            className="btn-secondary"
            onClick={() => {
              setOverlay(null);
              void startFirstBeat();
            }}
          >
            <Icon name="hand" /> Show the first-beat guide now
          </button>
          <p className="ps-note">
            “My first beat” teaches drumming one tap at a time. Replay it any time from Songs or Learn.
          </p>
          <p className="ps-note">
            Key stickers follow the song’s mood. The pictures get smaller and climb as the notes go higher.
            Drum keys use pictures and, in Monster Maker, drum names.
          </p>
          <p className="ps-note">
            On a keyboard, A–K play notes and 1–6 choose a monster. Space starts or stops playback.
            R records a loop. Undo with Ctrl or ⌘ and Z.
          </p>
        </section>

        <section className="ps-section" aria-labelledby="ps-time">
          <h2 id="ps-time" tabIndex={-1}><Icon name="moon" /> Play time</h2>
          <div className="ps-field">
            <label htmlFor="ps-session">Gentle bedtime for the monsters after</label>
            <select id="ps-session" value={settings.sessionMinutes} onChange={(e) => updateSettings({ sessionMinutes: Number(e.target.value) })}>
              {SESSION_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'No limit' : `${m} minutes`}
                </option>
              ))}
            </select>
          </div>
          <p className="ps-note">
            When time runs out, the music stops and the monsters fall asleep. To start a new session, open Parent Space
            by holding the two corner symbols together for 3 seconds, then close it.
          </p>
        </section>

        <section className="ps-section" aria-labelledby="ps-songs">
          <h2 id="ps-songs" tabIndex={-1}><Icon name="note" /> Songs on this device</h2>
          {warning ? <p className="ps-status" role="alert">{warning} {!IS_DEMO && 'Make a song backup before closing.'}</p>
            : <p className="ps-note">Tap a title to rename it. Changes save automatically.</p>}
          <ul className="ps-songs">
            {songs.map((m) => (
              <SongRow key={m.id} meta={m} current={m.id === currentId} />
            ))}
          </ul>
        </section>

        <section className="ps-section" aria-labelledby="ps-privacy">
          <h2 id="ps-privacy" tabIndex={-1}><Icon name="lock" /> Privacy & storage</h2>
          <ul className="ps-list">
            <li>No accounts, no advertising, no in-app purchases, no chat, no followers.</li>
            <li>No analytics or tracking. Nothing your child makes leaves this device unless you save or share it here.</li>
            <li>Songs and recordings use this browser’s local storage. Clearing site data removes them.</li>
          </ul>
          {IS_DEMO && (
            <p className="ps-note">
              This is the web demo: saving audio files and recording with the microphone work in the installed app, not inside this preview.
            </p>
          )}
          {storage && (
            <p className="ps-note">
              Using {storage.used}. {storage.persisted ? 'Protected from automatic clean-up by the browser.' : 'The browser may clear this data if the device runs low on space — back up favourite songs.'}
            </p>
          )}
          {warning && <p className="ps-status">{warning}</p>}
          {wipeMessage && <p className="ps-status" role="status">{wipeMessage}</p>}
          {wipe ? (
            <div className="ps-danger">
              <p>Delete every song and recording in this browser? This cannot be undone.</p>
              <button
                className="btn-danger"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  const removed = await deleteEverything();
                  setWipeMessage(removed ? 'Songs and recordings deleted from this browser.' : 'Could not delete songs and recordings. Check browser storage and try again.');
                  setWipe(false);
                  setDeleting(false);
                }}
              >
                Delete everything
              </button>
              <button className="btn-secondary" disabled={deleting} onClick={() => setWipe(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="btn-secondary" onClick={() => { setWipeMessage(''); setWipe(true); }}>
              <Icon name="trash" /> Delete songs and recordings…
            </button>
          )}
        </section>

        <footer className="ps-foot">
          <p>
            Monster Synth {__APP_VERSION__} · CRE8OR Labs · Works offline after the first full visit.
          </p>
          {!IS_DEMO && <a className="ps-credits" href="./NOTICE.txt" target="_blank" rel="noopener noreferrer">Software and font credits</a>}
        </footer>
      </div>
    </dialog>
  );
}
