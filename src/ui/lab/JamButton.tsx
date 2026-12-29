import { MONSTERS } from '../../model/monsters';
import { useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { say } from '../shell/bubbles';

/** Leave the selected monster free to play over the band's loops. */
export function JamButton() {
  const busy = useApp((s) => s.transport.recording || s.transport.armed || !!s.guide || !s.ready || !s.awake || s.resting);
  const jam = () => {
    if (studio.micBusy) {
      say({ text: 'Finish your sound first!', icon: 'mic', monster: 'mimic', chirp: null });
      return;
    }
    const joined = studio.jam();
    if (!joined) return;
    const names = joined.map((kind) => MONSTERS[kind].name).join(' & ');
    say({
      text: names ? `${names} joined in!` : 'Play along with the band!',
      monster: joined[0],
      icon: 'note',
      chirp: null,
    });
  };

  return (
    <button
      className="jam-button"
      type="button"
      disabled={busy}
      aria-label="Jam with the band. Add drums and bass to empty loops on other monsters."
      title="Jam with the band"
      onClick={jam}
    >
      <svg className="icon" viewBox="0 0 28 28" width="1em" height="1em" fill="currentColor" aria-hidden>
        <path d="M10 10a2 2 0 0 1 1.5-2l12-3.4A1.8 1.8 0 0 1 26 6.3v12c0 5-8.5 6.2-8.5 1.5 0-2.3 2.9-4.5 5.5-4.1v-6l-10 2.9V22c0 5-8.5 6.1-8.5 1.4 0-2.3 2.9-4.4 5.5-4.1Z" />
        <path d="m5.8 1 .9 3.1 3.1.9a.6.6 0 0 1 0 1.2l-3.1.9-.9 3.1a.6.6 0 0 1-1.2 0l-.9-3.1-3-.9a.6.6 0 0 1 0-1.2l3-.9.9-3.1a.6.6 0 0 1 1.2 0Z" />
      </svg>
      <span>Jam</span>
    </button>
  );
}
