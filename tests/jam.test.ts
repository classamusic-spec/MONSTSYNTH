import { describe, expect, it, vi } from 'vitest';
import { wandPattern } from '../src/magic/grooves';
import { collectEvents } from '../src/magic/sequence';
import { addJam, removeMonster, replaceLoopNotes, toggleSleep, toggleSolo } from '../src/model/edits';
import { activeClip, createClip, createProject, trackHasLoop } from '../src/model/project';
import { migrateProject } from '../src/model/schema';
import { commit, getState, redo, setProject, undo } from '../src/store/store';

vi.mock('../src/store/persistence', () => ({ scheduleSave: () => {} }));

describe('Jam', () => {
  it.each(['little', 'maker'] as const)('fills only the backing parts from the %s catalog', (mode) => {
    const song = createProject({ seed: 9 });
    const [lead, , , spark] = song.tracks;
    const jam = addJam(song, lead.id, mode);
    expect(jam.tracks[0]).toBe(lead);
    expect(jam.tracks[3]).toBe(spark);
    expect(song.tracks.some(trackHasLoop)).toBe(false);
    expect(jam.tracks.filter(trackHasLoop).map((t) => t.monster)).toEqual(['boom', 'grumble']);
    for (const track of jam.tracks.filter(trackHasLoop)) {
      const clip = activeClip(track)!;
      const expected = wandPattern(track.monster, mode, 9, { beatsPerBar: song.beatsPerBar });
      expect(clip.notes.map((n) => [n.step, n.beat])).toEqual(expected.map((n) => [n.step, n.beat]));
      expect(jam.arrangement.rows[track.id]).toEqual(Array(jam.arrangement.length).fill(clip.id));
    }
    const downbeat = collectEvents(jam, 0, 0.1, { mode: 'loop' });
    expect(new Set(downbeat.map((e) => e.monster))).toEqual(new Set(['boom', 'grumble']));
    expect(migrateProject(jam)).toEqual(jam);
  });

  it.each(['boom', 'grumble'] as const)('keeps %s free when it is on the keys', (lead) => {
    const song = createProject({ monsters: [lead, lead === 'boom' ? 'grumble' : 'boom', 'mimic'] });
    const jam = addJam(song, song.tracks[0].id, 'little');
    expect(jam.tracks.map(trackHasLoop)).toEqual([false, true, false]);
    expect(jam.tracks[0]).toBe(song.tracks[0]);
    expect(jam.tracks[2]).toBe(song.tracks[2]);
  });

  it('preserves sleep, solo, and the bench, with no edit when nobody can join', () => {
    const song = createProject();
    const [lead, boom, grumble] = song.tracks;
    const quiet = removeMonster(toggleSleep(song, boom.id), grumble.id);
    expect(addJam(quiet, lead.id, 'little')).toBe(quiet);
    const solo = toggleSolo(song, lead.id);
    expect(addJam(solo, lead.id, 'maker')).toBe(solo);
  });

  it('keeps existing music and the gaps in its Blocks row intact', () => {
    const p = createProject();
    const [lead, boom] = p.tracks;
    const song = replaceLoopNotes(p, boom.id, wandPattern('boom', 'maker', 8, p));
    song.arrangement.rows[boom.id][2] = null;
    const jam = addJam(song, lead.id, 'little');
    expect(jam.tracks[1]).toBe(song.tracks[1]);
    expect(jam.arrangement.rows[boom.id]).toEqual(song.arrangement.rows[boom.id]);
    expect(trackHasLoop(jam.tracks[2])).toBe(true);
    expect(addJam(jam, lead.id, 'little')).toBe(jam);
  });

  it('fits shorter and longer saved clips without wrapping duplicate notes or IDs', () => {
    const song = createProject({ seed: 0 });
    const [lead, boom, grumble] = song.tracks;
    for (const [track, length] of [[boom, 3.5], [grumble, 16]] as const) {
      const clip = createClip(length);
      track.clips = [clip];
      track.activeClipId = clip.id;
    }
    const jam = addJam(song, lead.id, 'little');
    const drums = activeClip(jam.tracks[1])!.notes;
    const bass = activeClip(jam.tracks[2])!.notes;
    expect(drums.length).toBeGreaterThan(0);
    expect(drums.every((n) => n.beat < 3.5)).toBe(true);
    expect(bass.some((n) => n.beat === 8)).toBe(true);
    expect(new Set(bass.map((n) => n.id)).size).toBe(bass.length);
    expect(migrateProject(jam)).toEqual(jam);
  });

  it('adds both instruments and their Blocks in one undoable step, even on repeat taps', () => {
    const song = createProject();
    setProject(song);
    const jam = () => commit((p) => addJam(p, song.tracks[0].id, 'little'));
    expect(jam()).toBe(true);
    const withBand = getState().project;
    expect(jam()).toBe(false);
    expect(getState().past).toHaveLength(1);
    expect(undo()).toBe(true);
    expect(getState().project.tracks).toBe(song.tracks);
    expect(getState().project.arrangement).toBe(song.arrangement);
    expect(redo()).toBe(true);
    expect(getState().project.tracks).toBe(withBand.tracks);
    expect(getState().project.arrangement).toBe(withBand.arrangement);
  });
});
