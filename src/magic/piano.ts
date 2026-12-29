import type { Clip, NoteEvent, Project, ScaleId } from '../model/types';
import { stepToSemitone } from './scales';
import { cellState, fineSlot, moveCell, writeCell, type CellWrite, type WriteResult } from './steps';

export const PIANO_ROW = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k'];
export const NATURALS = [0, 2, 4, 5, 7, 9, 11, 12];
/** Position in the eight lower keys. A raised key sits between its neighbours. */
export const PIANO_CENTRES = [0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7.5];

export function pianoKeyAt(x: number, y: number) {
  const centre = 8 * Math.max(0, Math.min(0.99999, x));
  if (y < 0.57) {
    const edge = Math.round(centre);
    if (edge > 0 && edge < 7 && edge !== 3 && Math.abs(centre - edge) < 0.355) return NATURALS[edge] - 1;
  }
  return NATURALS[Math.floor(centre)];
}

/** A recorded piano note keeps its exact C–C pitch AND a lane for the
 * compact scale editor. Changing the layout never retunes a clip. */
export function editorStep(piano: number, scale: ScaleId, key: number) {
  // Fold the keyboard into the same octave as the current root. Otherwise
  // all notes below a high root would pile onto the lowest bead.
  const target = piano < key ? piano + 12 : piano;
  let nearest = 0;
  let distance = Infinity;
  for (let i = 0; i < 8; i++) {
    const d = Math.abs(stepToSemitone(i, scale) + key - target);
    if (d < distance) {
      distance = d;
      nearest = i;
    }
  }
  return nearest;
}

/** The roll uses semitones relative to this instrument's C. A pad can be
 * above high C, especially in transposed loops. Keep its actual register. */
export type PianoTuning = Pick<Project, 'key' | 'scale'>;

export function rollPitch(n: { step: number; piano?: number }, tuning: PianoTuning): number {
  return n.piano ?? tuning.key + stepToSemitone(n.step, tuning.scale);
}

/** Project a copy for the existing grid geometry. Nothing is written to
 * the song until a note is added, removed or dragged to a different pitch. */
export function rollNotes(notes: readonly NoteEvent[], tuning: PianoTuning): NoteEvent[] {
  return notes.map((n) => ({ ...n, step: rollPitch(n, tuning) }));
}

/** Only extra rows belonging to real pad keys may appear above high C. */
export function rollVoice(pitch: number, tuning: PianoTuning): { step: number; piano?: number } {
  if (Number.isInteger(pitch) && pitch >= 0 && pitch < PIANO_ROW.length) {
    return { step: editorStep(pitch, tuning.scale, tuning.key), piano: pitch };
  }
  for (let step = 0; step <= 15; step++) {
    if (rollPitch({ step }, tuning) === pitch) return { step };
  }
  throw new RangeError('No instrument key for this row');
}

/** Restore the original representation for untouched notes, including pad
 * chords, sample playback, timing, and expression. Only the edited key is
 * replaced. The eight-pad step is a fallback and never decides row identity. */
function restorePitch(clip: Clip, edited: Clip, tuning: PianoTuning): Clip {
  const original = new Map(clip.notes.map((n) => [n.id, n]));
  const notes = edited.notes.map((n) => {
    const before = original.get(n.id);
    if (before && rollPitch(before, tuning) === n.step) return before;
    const next = { ...n, ...rollVoice(n.step, tuning) };
    if (n.step >= PIANO_ROW.length) delete next.piano;
    return next;
  });
  return { ...clip, notes };
}

/** The recorder accepts three simultaneous pitches. Never silently evict
 * a neighbour or shorten a different voice when adding a key to a chord. */
export function writeRollCell(clip: Clip, w: CellWrite, tuning: PianoTuning): { clip: Clip; result: WriteResult } {
  const notes = rollNotes(clip.notes, tuning);
  const at = (n: NoteEvent) => fineSlot(n.beat, clip.lengthBeats);
  if (w.target !== 'off') {
    const starts = w.target === 'double' ? [4 * w.col, 4 * w.col + 2] : [4 * w.col];
    if (starts.some((slot) => notes.filter((n) => n.step !== w.step && at(n) === slot).length >= 3)) {
      return { clip, result: 'full' };
    }
  }
  const edit = writeCell({ ...clip, notes }, { ...w, isDrum: false, columnCap: Infinity, trimPrevious: false });
  return { clip: edit.result === 'changed' ? restorePitch(clip, edit.clip, tuning) : clip, result: edit.result };
}

/** A drag cannot overwrite a chord partner or a syncopated hit. */
export function moveRollCell(clip: Clip, col: number, from: number, to: number, tuning: PianoTuning): Clip {
  const projected = { ...clip, notes: rollNotes(clip.notes, tuning) };
  if (cellState(projected.notes, to, col, clip.lengthBeats) !== 'off') return clip;
  const changed = moveCell(projected, col, from, to, clip.lengthBeats, to);
  return changed === projected ? clip : restorePitch(clip, changed, tuning);
}
