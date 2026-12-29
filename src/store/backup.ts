import { MAX_VOICE_SECONDS } from '../audio/mic';
import {
  BackupError,
  FILE_LIMIT,
  INVALID_FILE,
  MAX_BACKUP_BYTES,
  MAX_SONGS,
  NEWER_FILE,
  isRecord,
  makeCopies,
  requireValid,
  validateSongs,
  voiceIds,
  withoutRecordings,
  type BackupContents,
} from '../model/backup';
import { projectMeta } from '../model/project';
import type { Project } from '../model/types';
import { addMusic } from './idb';
import { flushSave, loadProject, loadSample } from './persistence';
import { getState, setState } from './store';

// Portable, versioned JSON. The checksum detects accidental changes. Files are
// readable and can include private audio, so sharing takes a separate gesture.
const FORMAT = 'monster-synth/songs';
const VERSION = 1;
const VOICE_ERROR = 'A Mimic recording is missing or damaged. Try backing up without recordings.';
const WRONG_FILE = 'Choose a Monster Synth backup ending in .monster.json. Audio files cannot be restored as songs.';

function checkWav(buffer: ArrayBuffer, message: string) {
  const v = new DataView(buffer);
  const size = v.byteLength;
  const u16 = (i: number) => v.getUint16(i, true);
  const u32 = (i: number) => v.getUint32(i, true);
  requireValid(size > 44 && size % 2 === 0, message);
  const rate = u32(24);
  // Only the short, mono PCM WAVs that Mimic writes. No arbitrary file types
  // or extensions are passed through to browser decoders.
  requireValid(
    v.getUint32(0) === 0x52494646 &&
      u32(4) === size - 8 &&
      v.getUint32(8) === 0x57415645 &&
      v.getUint32(12) === 0x666d7420 &&
      u32(16) === 16 &&
      u16(20) === 1 &&
      u16(22) === 1 &&
      rate >= 8000 &&
      rate <= 192000 &&
      u32(28) === rate * 2 &&
      u16(32) === 2 &&
      u16(34) === 16 &&
      v.getUint32(36) === 0x64617461 &&
      u32(40) === size - 44 &&
      size - 44 <= MAX_VOICE_SECONDS * rate * 2,
    message,
  );
}

function base64(bytes: Uint8Array) {
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

async function checksum(data: unknown) {
  if (!globalThis.crypto?.subtle) throw new BackupError('Open Monster Synth over HTTPS to use backups.');
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return base64(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export async function buildBackup(ids: string[], includeVoices: boolean) {
  requireValid(ids.length <= MAX_SONGS, FILE_LIMIT);
  await flushSave();
  const current = getState().project;
  const songs: Project[] = [];
  let budget = MAX_BACKUP_BYTES;
  for (const id of ids) {
    const project = id === current.id ? current : await loadProject(id);
    requireValid(project, 'A song could not be opened. Choose another song and try again.');
    const song = includeVoices ? project : withoutRecordings(project);
    budget -= JSON.stringify(song).length;
    requireValid(budget > 0, FILE_LIMIT);
    songs.push(song);
  }
  const valid = validateSongs(songs);
  const voices = [];
  for (const id of voiceIds(valid)) {
    const blob = await loadSample(id);
    requireValid(blob && blob.size <= 44 + MAX_VOICE_SECONDS * 192000 * 2, VOICE_ERROR);
    budget -= Math.ceil(blob.size / 3) * 4;
    requireValid(budget > 0, FILE_LIMIT);
    const wav = await blob.arrayBuffer();
    checkWav(wav, VOICE_ERROR);
    voices.push({ id, wav: base64(new Uint8Array(wav)) });
  }
  const data = { format: FORMAT, version: VERSION, createdAt: Date.now(), songs: valid, voices };
  const blob = new Blob([JSON.stringify({ data, checksum: await checksum(data) })], { type: 'application/json' });
  requireValid(blob.size <= MAX_BACKUP_BYTES, FILE_LIMIT);
  const date = new Date(data.createdAt).toISOString().slice(0, 10);
  return { blob, filename: 'Monster-Synth-' + date + '.monster.json', count: songs.length, voiceCount: voices.length };
}

export async function readBackup(file: Blob): Promise<BackupContents> {
  requireValid(file.size <= MAX_BACKUP_BYTES, FILE_LIMIT);
  try {
    const raw: unknown = JSON.parse(await file.text());
    requireValid(isRecord(raw) && isRecord(raw.data) && raw.data.format === FORMAT, WRONG_FILE);
    const data = raw.data;
    requireValid(data.version === VERSION, NEWER_FILE);
    requireValid(
      typeof data.createdAt === 'number' &&
        Number.isSafeInteger(data.createdAt) &&
        data.createdAt > 0 &&
        data.createdAt <= 8640000000000000,
    );
    requireValid(typeof raw.checksum === 'string' && raw.checksum === (await checksum(data)));
    const songs = validateSongs(data.songs);
    const needed = voiceIds(songs);
    requireValid(Array.isArray(data.voices) && data.voices.length === needed.size);
    const voices = new Map<string, ArrayBuffer>();
    for (const recording of data.voices) {
      requireValid(isRecord(recording) && typeof recording.id === 'string' && needed.delete(recording.id));
      requireValid(typeof recording.wav === 'string' && recording.wav.length <= 1600000);
      const rawBytes = atob(recording.wav);
      const bytes = new Uint8Array(rawBytes.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = rawBytes.charCodeAt(i);
      checkWav(bytes.buffer, INVALID_FILE);
      voices.set(recording.id, bytes.buffer);
    }
    return { songs, voices, createdAt: data.createdAt };
  } catch (error) {
    if (error instanceof BackupError) throw error;
    throw new BackupError(error instanceof SyntaxError ? WRONG_FILE : INVALID_FILE);
  }
}

/** Only call after a parent has reviewed and confirmed a parsed file. */
export async function restoreBackup(backup: BackupContents, onlyId?: string) {
  const selected = onlyId ? backup.songs.filter((p) => p.id === onlyId) : backup.songs;
  requireValid(selected.length > 0);
  await flushSave();
  const { songs, voices } = makeCopies(
    { ...backup, songs: selected },
    getState().songs.map((s) => s.name),
  );
  if (!(await addMusic(songs, voices))) {
    throw new BackupError(
      'Could not save the copies. Check free space and browser storage, then retry. Your current songs are unchanged.',
    );
  }
  setState({ songs: [...songs.map(projectMeta), ...getState().songs] });
  return songs;
}
