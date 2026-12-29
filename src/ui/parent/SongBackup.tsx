import { useEffect, useRef, useState } from 'react';
import { BackupError, voiceIds, type BackupContents } from '../../model/backup';
import { buildBackup, readBackup, restoreBackup } from '../../store/backup';
import { openSong } from '../../store/actions';
import { useApp } from '../../store/store';
import { Icon } from '../icons/Icon';
import bloop from '../../assets/portraits/bloop-happy.webp';
import './songBackup.css';

type Prepared = Awaited<ReturnType<typeof buildBackup>>;
type Phase =
  | { kind: 'start' }
  | { kind: 'export'; file: Prepared }
  | { kind: 'review'; contents: BackupContents }
  | { kind: 'done'; count: number; first: string };
const quantity = (count: number, noun: string) => count + ' ' + noun + (count === 1 ? '' : 's');

function fileSize(bytes: number) {
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.ceil(bytes / 1024) + ' KB';
}

function SaveBackup({ file, done }: { file: Prepared; done: () => void }) {
  const [url, setUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState(false);
  const [attachment] = useState(() => new File([file.blob], file.filename, { type: file.blob.type }));
  useEffect(() => {
    const link = URL.createObjectURL(file.blob);
    setUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [file]);
  const canShare = typeof navigator.share === 'function' && navigator.canShare?.({ files: [attachment] });
  const share = async () => {
    setSharing(true);
    try {
      await navigator.share({ files: [attachment], title: 'Monster Synth backup' });
      setNotice('Shared using your device.');
    } catch (e) {
      setNotice((e as Error)?.name === 'AbortError' ? 'Sharing cancelled.' : 'Use Download backup to save this file instead.');
    } finally {
      setSharing(false);
    }
  };
  return (
    <>
      <p className="backup-summary">
        <strong>Ready to save</strong> · {quantity(file.count, 'song')} · {fileSize(file.blob.size)}
      </p>
      <p className="backup-filename">{file.filename}</p>
      {file.voiceCount > 0 && (
        <p className="backup-warning">
          Includes {quantity(file.voiceCount, 'Mimic recording')}. Anyone with this file can hear the audio. Keep it private.
        </p>
      )}
      <div className="backup-buttons">
        {url && (
          <a
            className="backup-action"
            href={url}
            download={file.filename}
            onClick={() => setNotice('Check your Downloads or Files folder for the backup.')}
          >
            <Icon name="download" /> Download backup
          </a>
        )}
        {canShare && (
          <button className="backup-action backup-alt" disabled={sharing} onClick={() => void share()}>
            Share…
          </button>
        )}
        <button className="backup-done" onClick={done}>
          Done
        </button>
      </div>
      {notice && (
        <p className="ps-note" role="status">
          {notice}
        </p>
      )}
    </>
  );
}

export function SongBackup() {
  const songs = useApp((s) => s.songs);
  const currentId = useApp((s) => s.project.id);
  const [scope, setScope] = useState('');
  const [withVoices, setWithVoices] = useState(true);
  const [state, setState] = useState<Phase>({ kind: 'start' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selection, setSelection] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const choice = songs.some((s) => s.id === scope) ? scope : '';
  const selected = state.kind === 'review' ? state.contents.songs.filter((s) => !selection || s.id === selection) : [];
  const voiceCount = voiceIds(selected).size;

  useEffect(() => {
    if (focusNext.current) {
      focusNext.current = false;
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: 'start' });
    }
  }, [state]);

  const display = (phase: Phase) => {
    focusNext.current = true;
    setError('');
    setSelection('');
    setState(phase);
  };
  const reset = () => display({ kind: 'start' });
  const run = async (message: string, task: () => Promise<Phase>) => {
    if (busy) return;
    setError('');
    setBusy(message);
    try {
      display(await task());
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'The file could not be processed. Try again.');
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="ps-section song-backup" aria-labelledby="ps-backup" aria-busy={!!busy}>
      <div className="backup-heading">
        <div className="backup-illustration" aria-hidden="true">
          <img alt="" src={bloop} />
          <span className="backup-tape">
            <i />
            <i />
          </span>
        </div>
        <div>
          <h2 ref={title} id="ps-backup" tabIndex={-1}>
            Song backups
          </h2>
          <p className="ps-note">Keep an editable copy or move music to another device.</p>
        </div>
      </div>
      {state.kind === 'start' && (
        <>
          <label className="backup-field">
            What to back up
            <select value={choice} disabled={!!busy} onChange={(e) => setScope(e.target.value)}>
              <option value="">All songs ({songs.length})</option>
              {songs.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id === currentId ? 'Open song · ' : ''}
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="backup-check">
            <input type="checkbox" checked={withVoices} disabled={!!busy} onChange={(e) => setWithVoices(e.target.checked)} />
            <span>
              Include Mimic recordings
              <small>
                {withVoices
                  ? 'Recordings can contain voices. Keep the file private.'
                  : 'Mimic will use its built-in voice in the copy.'}
              </small>
            </span>
          </label>
          <div className="backup-buttons">
            <button
              className="backup-action"
              disabled={!!busy}
              onClick={() =>
                void run('Preparing your file…', async () => ({
                  kind: 'export',
                  file: await buildBackup(choice ? [choice] : songs.map((s) => s.id), withVoices),
                }))
              }
            >
              <Icon name="download" /> Back up
            </button>
            <button className="backup-action backup-alt" disabled={!!busy} onClick={() => input.current?.click()}>
              <Icon name="undo" /> Restore file
            </button>
            <input
              ref={input}
              type="file"
              aria-label="Choose a backup"
              hidden
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void run('Checking your file…', async () => ({ kind: 'review', contents: await readBackup(file) }));
              }}
            />
          </div>
          <p className="ps-note">
            The file includes notes, effects, Blocks and Paint. Settings and lesson stars stay on this device.
          </p>
        </>
      )}
      {state.kind === 'export' && <SaveBackup file={state.file} done={reset} />}
      {state.kind === 'review' && (
        <>
          <p className="backup-summary">
            <strong>Review backup</strong> · {new Date(state.contents.createdAt).toLocaleDateString()}
          </p>
          {state.contents.songs.length > 1 && (
            <label className="backup-field">
              What to restore
              <select disabled={!!busy} value={selection} onChange={(e) => setSelection(e.target.value)}>
                <option value="">All songs ({state.contents.songs.length})</option>
                {state.contents.songs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <ul className="backup-list" aria-label="Songs to restore">
            {selected.map((s) => (
              <li key={s.id}>
                <Icon name="note" />
                <b>{s.name}</b>
                <span>{s.tempo} BPM</span>
              </li>
            ))}
          </ul>
          <p className="ps-note">
            {voiceCount > 0 && quantity(voiceCount, 'Mimic recording') + ' included. '}Copies appear in My songs. Existing songs
            stay unchanged.
          </p>
          <div className="backup-buttons">
            <button
              className="backup-action"
              disabled={!!busy}
              onClick={() =>
                void run('Restoring songs…', async () => {
                  const added = await restoreBackup(state.contents, selection);
                  return { kind: 'done', first: added[0].id, count: added.length };
                })
              }
            >
              <Icon name="copy" /> Restore {quantity(selected.length, 'song')}
            </button>
            <button className="backup-done" disabled={!!busy} onClick={reset}>
              Cancel
            </button>
          </div>
        </>
      )}
      {state.kind === 'done' && (
        <>
          <p className="backup-summary" role="status">
            <strong>{quantity(state.count, 'song')} restored</strong> · Find your copies in My songs.
          </p>
          <div className="backup-buttons">
            {songs.some((s) => s.id === state.first) && (
              <button className="backup-action" onClick={() => void openSong(state.first)}>
                <Icon name="play" /> {state.count === 1 ? 'Open song' : 'Open first song'}
              </button>
            )}
            <button className="backup-done" onClick={reset}>
              Done
            </button>
          </div>
        </>
      )}
      {busy && (
        <p className="ps-note" role="status">
          {busy}
        </p>
      )}
      {error && (
        <p className="backup-warning" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
