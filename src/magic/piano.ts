import type { ScaleId } from '../model/types';
import { stepToSemitone } from './scales';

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
