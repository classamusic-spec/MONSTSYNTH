import { describe, expect, it } from 'vitest';
import type { Clip, NoteEvent } from '../src/model/types';
import { insertRecordedNote } from '../src/magic/recorder';
import { PIANO_CENTRES, NATURALS, editorStep, moveRollCell, pianoKeyAt, rollNotes, rollPitch, rollVoice, writeRollCell } from '../src/magic/piano';
import { SCALE_ORDER } from '../src/magic/scales';
import { collectEvents } from '../src/magic/sequence';
import { projectGrid, snapNotes, type CellWrite } from '../src/magic/steps';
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

  it('spreads the fallback pad indices when a song starts on A', () => {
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

describe('Chromatic piano roll', () => {
  const tuning = { scale: 'pentatonicMajor', key: 0 } as const;
  const blank: Clip = { id: 'loop', notes: [], lengthBeats: 8 };
  const cell = (step: number, col: number, target: 'one' | 'off' = 'one'): CellWrite => ({
    step, col, target, lengthBeats: 8, beatsPerBar: 4, isDrum: false, columnCap: 1,
    dur: .75, newId: () => 'note-' + step + '-' + col,
  });
  const note = (piano: number, id: string): NoteEvent => ({
    id, beat: 0, dur: .5, vel: .8, tone: .6, ...rollVoice(piano, tuning),
  });

  it('creates, projects and removes every key of the octave in every mood', () => {
    const pitches = PIANO_CENTRES.map((_, pitch) => pitch);
    for (const scale of SCALE_ORDER) for (const key of [0, 3, 9]) {
      const song = { scale, key };
      let clip = blank;
      pitches.forEach((pitch) => {
        clip = writeRollCell(clip, cell(pitch, pitch % 8), song).clip;
      });
      const grid = projectGrid(rollNotes(clip.notes, song), 8, pitches, { sustain: false });
      for (const [pitch, n] of clip.notes.entries()) {
        expect(n.piano).toBe(pitch);
        expect(grid.noteCell.get(n.id)).toEqual([pitch, pitch % 8]);
        expect(noteRequest(song, 'bloop', 'lead', n.step, n).midi).toEqual([60 + pitch]);
      }
      for (const pitch of pitches) clip = writeRollCell(clip, cell(pitch, pitch % 8, 'off'), song).clip;
      expect(clip.notes).toEqual([]);
    }
  });

  it('retunes only the dragged pitch, even on the same pad, keeping timing and expression', () => {
    const c = note(0, 'c');
    const high = note(12, 'hi');
    const off = { ...note(0, 'and'), beat: .5 };
    const start = { ...blank, notes: [c, high, off] };
    const moved = moveRollCell(start, 0, 0, 1, tuning);
    expect(moved.notes).toEqual([{ ...c, piano: 1 }, high, { ...off, piano: 1 }]);
    expect(moveRollCell(moved, 0, 1, 12, tuning)).toBe(moved);
    expect(writeRollCell(moved, cell(1, 0, 'off'), tuning).clip.notes).toEqual([high]);
    expect(start.notes[0].piano).toBe(0);
  });

  it('preserves scale notes and their octaves, including chords and pitches above high C', () => {
    const pad = { id: 'pad', step: 7, beat: 2, dur: 1.9, vel: .9, tone: .42 };
    const clip = { ...blank, notes: [pad] };
    expect(rollPitch(pad, tuning)).toBe(16);
    expect(rollVoice(16, tuning)).toEqual({ step: 7 });
    const edited = writeRollCell(clip, { ...cell(5, 3), trimPrevious: true }, tuning).clip;
    expect(edited.notes[0]).toBe(pad);
    expect(noteRequest(tuning, 'puff', 'pad', pad.step, pad).midi).toHaveLength(3);
    expect(edited.notes[1].piano).toBe(5);
    const moved = moveRollCell(edited, 2, 16, 2, tuning);
    expect(moved.notes[0]).toEqual({ ...pad, piano: 2, step: 1 });
    expect(moveRollCell(moved, 2, 2, 16, tuning).notes[0]).toEqual(pad);
  });

  it('keeps adjacent pitches from previous passes and refuses a fourth simultaneous key without eviction', () => {
    const options = { isDrum: false, grid: .5, protectedIds: new Set<string>() };
    let clip = blank;
    for (const pitch of [0, 1, 12, 1]) clip = insertRecordedNote(clip, note(pitch, 'n' + pitch), options);
    expect(clip.notes.map((n) => n.piano)).toEqual([0, 12, 1]);
    const full = writeRollCell(clip, cell(2, 0), tuning);
    expect(full.result).toBe('full');
    expect(full.clip).toBe(clip);
    const left = writeRollCell(clip, cell(0, 0, 'off'), tuning);
    expect(left.clip.notes.map((n) => n.piano)).toEqual([12, 1]);
  });
});
