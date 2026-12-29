import { describe, expect, it } from 'vitest';
import { encodeWav } from '../src/audio/wav';
import { demoProject, DEMO_SONGS } from '../src/magic/demos';
import { lessonProject, TEACH_SONGS } from '../src/magic/lessons';
import { monsterBandProject } from '../src/magic/templates';
import { BackupError, MAX_BACKUP_BYTES, makeCopies, validateSongs, voiceIds, withoutRecordings } from '../src/model/backup';
import { addStroke, removeMonster, replaceLoopNotes } from '../src/model/edits';
import { createProject } from '../src/model/project';
import { buildBackup, readBackup } from '../src/store/backup';
import { saveProjectNow, saveSample } from '../src/store/persistence';

function song() {
  const p = createProject({ monsters: ['bloop', 'mimic'] });
  p.tracks[0].fx.motion = 'shimmer';
  p.tracks[1].sampleId = 'v-clip';
  const notes = [0, 1, 12].map((piano) => ({ piano, id: 'n-' + piano, step: 0, vel: 0.87, tone: -0.25, beat: 0.25, dur: 0.5 }));
  const withNotes = replaceLoopNotes(p, p.tracks[0].id, notes);
  return addStroke(withNotes, { id: 's-1', brush: 'rainbow', kind: 'line', points: [0, 1, 1, 0], weight: 0.5 });
}

describe('portable song files', () => {
  it('keeps every lesson and demo, including multi-clip arrangements', () => {
    const songs = [
      createProject(),
      monsterBandProject(),
      ...TEACH_SONGS.map((s) => lessonProject(s)),
      ...DEMO_SONGS.map((s) => demoProject(s)),
    ];
    expect(validateSongs(songs)).toEqual(songs);
  });

  it('preserves notes, voices, effects and drawings, including a benched Mimic and copies sharing a take', async () => {
    const original = song();
    const bench = { ...removeMonster(original, original.tracks[1].id), id: 'p-copy' };
    const wav = encodeWav([new Float32Array([0.1, 0.12, 0.23, -0.11])], 48000);
    await saveSample('v-clip', wav);
    await saveProjectNow(original);
    await saveProjectNow(bench);
    const file = await buildBackup([original.id, bench.id], true);
    expect(file.voiceCount).toBe(1);
    const parsed = await readBackup(file.blob);
    expect(parsed.songs).toEqual([original, bench]);
    expect(parsed.voices.get('v-clip')).toEqual(await wav.arrayBuffer());
    const a = makeCopies(parsed, [original.name]);
    const b = makeCopies(
      parsed,
      a.songs.map((p) => p.name),
    );
    expect(new Set(a.songs.map((p) => p.name)).size).toBe(2);
    expect(a.songs[0].name).toContain('restored');
    expect(a.songs[0].id).not.toBe(b.songs[0].id);
    expect(a.songs[0].tracks[0].id).not.toBe(original.tracks[0].id);
    expect(validateSongs(a.songs)).toEqual(a.songs);
    expect(a.songs[0].tracks[0].clips[0].notes.map((n) => n.piano)).toEqual([0, 1, 12]);
    expect(a.songs[0].arrangement.rows[a.songs[0].tracks[0].id]).toEqual(original.arrangement.rows[original.tracks[0].id]);
    expect(a.songs[0].tracks[1].sampleId).toBe(a.songs[1].bench[0].track.sampleId);
    expect([...voiceIds(a.songs)]).toEqual([...a.voices.keys()]);
    expect([...a.voices.keys()]).not.toEqual([...b.voices.keys()]);
    expect([...a.voices.keys()]).not.toContain('v-clip');
  });

  it('exports without voice data on request and never changes the source', async () => {
    const p = song();
    await saveProjectNow(p);
    const { blob } = await buildBackup([p.id], false);
    const copy = await readBackup(blob);
    expect(copy.voices.size).toBe(0);
    expect(copy.songs[0]).toEqual(withoutRecordings(p));
    expect(await blob.text()).not.toContain('v-clip');
    expect(p.tracks[1].sampleId).toBe('v-clip');
  });

  it('detects edits to a valid file and rejects unsupported backups', async () => {
    const p = song();
    await saveProjectNow(p);
    const { blob } = await buildBackup([p.id], false);
    const data = JSON.parse(await blob.text());
    data.data.songs[0].tempo = 112;
    await expect(readBackup(new Blob([JSON.stringify(data)]))).rejects.toThrow(/damaged/);
    data.data.version = 999;
    await expect(readBackup(new Blob([JSON.stringify(data)]))).rejects.toThrow(/newer/);
    await expect(readBackup(new Blob(['bad']))).rejects.toThrow(BackupError);
    await expect(readBackup(new Blob(['{}']))).rejects.toThrow(BackupError);
    await expect(readBackup({ size: MAX_BACKUP_BYTES + 1 } as Blob)).rejects.toThrow(/24 MB/);
  });

  it('rejects broken, oversized and foreign references before applying any music', () => {
    const p = song();
    expect(() => validateSongs([p, p])).toThrow(BackupError);
    expect(() => validateSongs([{ ...p, name: '' }])).toThrow(BackupError);
    expect(() => validateSongs([{ ...p, id: '__proto__' }])).toThrow(BackupError);
    expect(() => validateSongs([{ ...p, schemaVersion: 999 }])).toThrow(/newer/);
    expect(() => validateSongs([{ ...p, tracks: Array(7).fill(p.tracks[0]) }])).toThrow(BackupError);
    expect(() => makeCopies({ createdAt: 1, songs: [p], voices: new Map() }, [])).toThrow(BackupError);
    p.arrangement.rows[p.tracks[0].id][0] = 'unknown';
    expect(() => validateSongs([p])).toThrow(BackupError);
  });

  it('refuses to silently drop a missing voice or pass arbitrary bytes as audio', async () => {
    const p = song();
    p.tracks[1].sampleId = 'v-missing';
    await saveProjectNow(p);
    await expect(buildBackup([p.id], true)).rejects.toThrow(/Mimic/);
    await saveSample('v-missing', new Blob([new Uint8Array(80)]));
    await expect(buildBackup([p.id], true)).rejects.toThrow(/Mimic/);
  });
});
