import { describe, expect, it } from 'vitest';
import { PIANO_CENTRES, NATURALS, editorStep, pianoKeyAt } from '../src/magic/piano';
import { SCALE_ORDER } from '../src/magic/scales';
import { collectEvents } from '../src/magic/sequence';
import { snapNotes } from '../src/magic/steps';
import { createProject } from '../src/model/project';
import { recordNote } from '../src/model/edits';
import { migrateProject } from '../src/model/schema';
import { noteRequest } from '../src/studio/notes';

describe('Monster piano', () => {
  it('matches every raised cap, the E–F gap, the end keys and captured touches outside the panel', () => {
    PIANO_CENTRES.forEach((x, i) => expect(pianoKeyAt(x / 8, 0.29)).toBe(i));
    NATURALS.forEach((pitch, i) => expect(pianoKeyAt((i + 0.5) / 8, 0.82)).toBe(pitch));
    expect(pianoKeyAt(3 / 8, 0.12)).toBe(5);
    expect(pianoKeyAt(-0.6, 0.85)).toBe(0);
    expect(pianoKeyAt(1.4, 0.18)).toBe(12);
  });

  it('is one chromatic octave in every mood, without transposing existing scale notes', () => {
    for (const scale of SCALE_ORDER)
      for (const key of [0, 3, 9])
        for (let piano = 0; piano <= 12; piano++) {
          const step = editorStep(piano, scale, key);
          expect(step).toBeGreaterThanOrEqual(0);
          expect(step).toBeLessThan(8);
          const req = noteRequest({ scale, key }, 'bloop', 'test', step, { vel: 0.7, piano });
          expect(req.midi).toEqual([60 + piano]);
          expect(noteRequest({ scale, key }, 'puff', 'test', step, { vel: 0.7, piano }).midi).toEqual([48 + piano]);
          expect(noteRequest({ scale, key }, 'bloop', 'test', 0, { vel: 0.7 }).midi).toEqual([60 + key]);
        }
  });

  it('spreads piano notes across the bead editor when a song starts on A', () => {
    const steps = NATURALS.map((p) => editorStep(p, 'pentatonicMinor', 9));
    expect(new Set(steps).size).toBeGreaterThanOrEqual(4);
  });

  it('keeps adjacent semitones through overdub, Tidy, JSON and the sequencer', () => {
    let p = createProject({ seed: 42 });
    const ids = new Set<string>();
    for (const piano of [0, 1]) {
      const note = { step: 0, piano, id: 'n' + piano, beat: 0.01, vel: 0.75, dur: 0.25, tone: 0 };
      p = recordNote(p, p.tracks[0].id, note, { isDrum: false, protectedIds: ids, grid: 0.5 });
      ids.add(note.id);
    }
    const saved = migrateProject(JSON.parse(JSON.stringify(p)))!;
    expect(saved).toEqual(p);
    const notes = collectEvents(saved, 0, 1, { mode: 'loop' }).map((e) => e.note);
    expect(snapNotes(notes, 0.5, 8, { isDrum: false }).map((n) => n.piano)).toEqual([0, 1]);
    for (const n of notes) expect(noteRequest(p, 'bloop', 'test', n.step, n).midi[0]).toEqual(60 + n.piano!);
    p.tracks[0].clips[0].notes[0].piano = 1000;
    expect(migrateProject(p)?.tracks[0].clips[0].notes[0].piano).toBeUndefined();
  });

  it('migrates scale-only projects without adding piano pitches', () => {
    const p = createProject({ seed: 9 });
    expect(migrateProject({ ...p, schemaVersion: 1 })).toEqual(p);
  });
});
