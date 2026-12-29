import { newId } from './ids';
import { PROJECT_SCHEMA_VERSION } from './project';
import { migrateProject } from './schema';
import { PAINT_ROW, type Project, type Track } from './types';

// Import is stricter than local crash recovery. A file must round-trip without
// repairing notes, guessing a missing row or referring to audio on this device.
export class BackupError extends Error {}
export const MAX_SONGS = 256;
export const MAX_BACKUP_BYTES = 24 * 1024 * 1024;
export const FILE_LIMIT = 'Each backup can hold up to 256 songs and 24 MB. Try fewer songs.';
export const INVALID_FILE = 'This file is incomplete or damaged. Choose a different Monster Synth backup.';
export const NEWER_FILE = 'This backup needs a newer version of Monster Synth. Update the app and try again.';
type RecordValue = Record<string, unknown>;
export const isRecord = (v: unknown): v is RecordValue => typeof v === 'object' && v !== null && !Array.isArray(v);
export function requireValid(test: unknown, message = INVALID_FILE): asserts test {
  if (!test) throw new BackupError(message);
}
function validId(id: unknown): asserts id is string {
  requireValid(typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._~-]{0,127}$/.test(id) && !(id in Object.prototype));
}
function unique(items: unknown[], max: number) {
  requireValid(items.length <= max);
  const seen = new Set<string>();
  for (const item of items) {
    requireValid(isRecord(item));
    validId(item.id);
    requireValid(!seen.has(item.id));
    seen.add(item.id);
  }
}
function equalData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => equalData(v, b[i]));
  if (!isRecord(a) || !isRecord(b)) return false;
  const keys = Object.keys(b);
  return Object.keys(a).length === keys.length && keys.every((k) => Object.hasOwn(a, k) && equalData(a[k], b[k]));
}
export function validateSongs(input: unknown): Project[] {
  requireValid(Array.isArray(input) && input.length > 0);
  requireValid(input.length <= MAX_SONGS, FILE_LIMIT);
  unique(input, MAX_SONGS);
  return input.map((raw: unknown) => {
    requireValid(isRecord(raw));
    requireValid(typeof raw.schemaVersion === 'number' && Number.isInteger(raw.schemaVersion) && raw.schemaVersion >= 1);
    requireValid(raw.schemaVersion <= PROJECT_SCHEMA_VERSION, NEWER_FILE);
    requireValid(Array.isArray(raw.tracks) && raw.tracks.length > 0 && raw.tracks.length <= 6);
    requireValid(Array.isArray(raw.bench) && raw.bench.length <= 5);
    const tracks = [...raw.tracks, ...raw.bench.map((b: unknown) => (isRecord(b) ? b.track : null))];
    unique(tracks, 6);
    for (const t of tracks) {
      requireValid(isRecord(t) && t.id !== PAINT_ROW && Array.isArray(t.clips));
      if (t.sampleId !== null) {
        requireValid(t.monster === 'mimic');
        validId(t.sampleId);
      }
      unique(t.clips, 32);
      for (const c of t.clips) {
        requireValid(isRecord(c) && Array.isArray(c.notes));
        unique(c.notes, 256);
      }
    }
    requireValid(isRecord(raw.painting) && Array.isArray(raw.painting.strokes));
    unique(raw.painting.strokes, 4096);
    const song = migrateProject(raw);
    requireValid(song && equalData({ ...raw, schemaVersion: PROJECT_SCHEMA_VERSION }, song));
    return song;
  });
}

export function voiceIds(songs: Project[]) {
  const ids = new Set<string>();
  for (const p of songs) {
    for (const t of [...p.tracks, ...p.bench.map((b) => b.track)]) if (t.sampleId) ids.add(t.sampleId);
  }
  return ids;
}

function mapTracks(song: Project, fn: (track: Track) => Track): Project {
  const rows = song.arrangement.rows;
  const updated: typeof rows = { [PAINT_ROW]: rows[PAINT_ROW] };
  const tracks = song.tracks.map((old) => {
    const track = fn(old);
    updated[track.id] = rows[old.id];
    return track;
  });
  const bench = song.bench.map((b) => ({ ...b, track: fn(b.track) }));
  return { ...song, tracks, bench, arrangement: { ...song.arrangement, rows: updated } };
}

export function withoutRecordings(song: Project) {
  return mapTracks(song, (t) => (t.sampleId ? { ...t, sampleId: null } : t));
}

export interface BackupContents {
  createdAt: number;
  songs: Project[];
  voices: Map<string, ArrayBuffer>;
}

/** Give each import its own namespace, even when restoring the same file twice.
 * Within a batch, copies still share their original Mimic take. */
export function makeCopies(backup: BackupContents, names: string[], now = Date.now()) {
  const taken = new Set(names.map((n) => n.toLowerCase()));
  const sampleIds = new Map<string, string>();
  const voices = new Map<string, ArrayBuffer>();
  for (const id of voiceIds(backup.songs)) {
    const audio = backup.voices.get(id);
    requireValid(audio);
    const next = newId('v');
    sampleIds.set(id, next);
    voices.set(next, audio);
  }
  const songs = backup.songs.map((song) => {
    let name = song.name;
    let i = 1;
    while (taken.has(name.toLowerCase())) {
      const suffix = i === 1 ? ' (restored)' : ' (restored ' + i + ')';
      name = song.name.slice(0, 60 - suffix.length).trimEnd() + suffix;
      i++;
    }
    taken.add(name.toLowerCase());
    const copy = mapTracks(song, (t) => ({
      ...t,
      id: newId('t'),
      sampleId: t.sampleId ? sampleIds.get(t.sampleId)! : null,
    }));
    return { ...copy, name, id: newId('p'), modifiedAt: now };
  });
  return { songs, voices };
}
