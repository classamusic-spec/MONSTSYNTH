import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MAX_VOICE_SECONDS, micSupported } from '../../audio/mic';
import type { Track } from '../../model/types';
import { useApp } from '../../store/store';
import { studio } from '../../studio/studio';
import { onStudioEvent } from '../../studio/visualBus';
import { Icon } from '../icons/Icon';
import { say } from '../shell/bubbles';

// MIMIC · hold the pink button, say something ("banana!"), let go.
// Mimic trims the silence, evens out the volume and plays it back — then every
// key plays your sound higher or lower. Microphone use must be switched on by a
// grown-up in Parent Space first; recordings stay on this device.

export function VoiceButton({ track }: { track: Track }) {
  const allowed = useApp((s) => s.settings.micAllowed) && micSupported();
  const visible = useApp((s) => s.awake && !s.overlay && !s.resting);
  const [recording, setRecording] = useState(false);
  const levelRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef<symbol | null>(null);

  useEffect(
    () =>
      onStudioEvent((e) => {
        if (e.type === 'mic-level' && levelRef.current) levelRef.current.style.width = `${Math.round(e.level * 100)}%`;
      }),
    [],
  );

  const cancel = useCallback(() => {
    if (!active.current) return;
    active.current = null;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    studio.cancelVoiceRecording();
    setRecording(false);
  }, []);

  useLayoutEffect(() => {
    const hide = () => { if (document.hidden) cancel(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      cancel();
    };
  }, [cancel, allowed, visible, track.id]);

  const finish = async () => {
    if (!active.current) return;
    // Releasing while permission is pending must invalidate the request.
    if (timer.current === null) return cancel();
    active.current = null;
    clearTimeout(timer.current);
    timer.current = null;
    setRecording(false);
    const ok = await studio.finishVoiceRecording(track.id);
    say(ok ? { text: 'Mimic copied you!', icon: 'check', monster: 'mimic' } : { text: 'Say it louder!', icon: 'mic', monster: 'mimic' });
  };

  const start = async () => {
    if (!allowed) {
      // A picture for non-readers: Mimic's ear, and a grown-up (the words stay for readers).
      say({ text: 'Ask a grown-up to wake Mimic’s ears', picture: ['ear', 'grownup'], monster: 'mimic' });
      return;
    }
    if (active.current || !visible || studio.micBusy) return;
    const press = Symbol();
    active.current = press;
    setRecording(true);
    const ok = await studio.startVoiceRecording();
    if (active.current !== press) return;
    if (!ok) {
      active.current = null;
      setRecording(false);
      say({ text: 'Mimic can’t hear right now', icon: 'mic', monster: 'mimic' });
      return;
    }
    timer.current = setTimeout(() => void finish(), MAX_VOICE_SECONDS * 1000);
  };

  return (
    <button
      className="voice-btn"
      data-recording={recording}
      data-locked={!allowed}
      aria-label={allowed ? 'Hold & talk. Mimic will copy you.' : 'Mimic’s ears are off. A grown-up can turn them on.'}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.preventDefault();
        void start();
      }}
      onPointerUp={(e) => { if (e.isPrimary) void finish(); }}
      onPointerCancel={cancel}
      onPointerLeave={(e) => { if (e.isPrimary) void finish(); }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) void start();
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') void finish();
      }}
    >
      {!allowed ? (
        // Ears asleep (an ear with z's) until a grown-up wakes them: a picture, no words to read.
        <span className="lock-picture" aria-hidden>
          <span className="lock-ear">
            <Icon name="ear" />
            <Icon name="zzz" className="lock-zzz" />
          </span>
          <Icon name="grownup" className="lock-grownup" />
        </span>
      ) : (
        <>
          <Icon name="mic" />
          {recording ? (
            <span className="voice-level">
              <i ref={levelRef} />
            </span>
          ) : (
            <span>Hold &amp; talk</span>
          )}
        </>
      )}
    </button>
  );
}
