import { describe, expect, it } from 'vitest';
import { DEMO_SONGS, demoLoopNotes, demoProject, findDemo } from '../src/magic/demos';
import { songHasSound } from '../src/magic/sequence';
import { MONSTERS } from '../src/model/monsters';
import { migrateProject } from '../src/model/schema';

describe('demo songs', () => {
  it('has nine songs with unique ids and titles', () => {
    expect(DEMO_SONGS).toHaveLength(9);
    expect(new Set(DEMO_SONGS.map((s) => s.id)).size).toBe(DEMO_SONGS.length);
    expect(new Set(DEMO_SONGS.map((s) => s.title)).size).toBe(DEMO_SONGS.length);
  });

  it('lets Spark and Mimic trade alternating two-beat turns', () => {
    const song = findDemo('demo-mango-tango')!;
    for (const [first, second] of [['spark', 'mimic'], ['mimic', 'spark']] as const) {
      const col = first === 'spark' ? 0 : 2;
      for (const kind of [first, second]) {
        const loop = song.band[kind]!.loops[song.blocks[kind]![col]!];
        const turns = new Set(demoLoopNotes(loop).map((n) => Math.floor(n.beat / 2)));
        expect([...turns]).toEqual(kind === first ? [0, 2] : [1, 3]);
      }
    }
  });

  it('matches the kick and bass on each 3 + 3 + 2 accent', () => {
    const { band } = findDemo('demo-pixel-rally')!;
    const kicks = demoLoopNotes(band.boom!.loops.drive).filter((n) => n.step === 0).map((n) => n.beat);
    expect(kicks).toEqual([0, 1.5, 3, 4, 5.5, 7]);
    expect(demoLoopNotes(band.grumble!.loops.wheels).map((n) => n.beat)).toEqual(kicks);
  });

  it('keeps one late triplet in every two beats of the lantern pattern', () => {
    const notes = demoLoopNotes(findDemo('demo-firefly-ferry')!.band.spark!.loops.lanterns);
    const late = notes.filter((n) => !Number.isInteger(n.beat)).map((n) => n.beat);
    expect(late).toEqual([0, 2, 4, 6].map((b) => b + 2 / 3));
  });

  // Children decide in seconds: every song must sound like itself from block 1.
  const projects = DEMO_SONGS.map((song) => demoProject(song, 5));
  const openingSounds = (p: (typeof projects)[number]) =>
    new Set(p.tracks.filter((t) => p.arrangement.rows[t.id][0]).map((t) => `${t.monster}:${t.preset}`));
  const tunes = (p: (typeof projects)[number]) => p.tracks.filter((t) => t.monster !== 'boom' && t.monster !== 'grumble');

  it('opens every song with its tune, not a lone drum', () => {
    for (const p of projects) {
      expect(openingSounds(p).size, p.name).toBeGreaterThanOrEqual(2);
      expect(tunes(p).some((t) => p.arrangement.rows[t.id][0]), p.name).toBe(true);
    }
  });

  it('gives every song its own lead sound and a different speed', () => {
    const leads = projects.map((p) => tunes(p).filter((t) => p.arrangement.rows[t.id][0]).map((t) => t.preset));
    const all = leads.flat();
    expect(new Set(all).size, JSON.stringify(leads)).toBe(all.length);
    expect(new Set(projects.map((p) => p.tempo)).size).toBe(projects.length);
  });

  it('never opens two songs with more than one sound in common', () => {
    for (let a = 0; a < projects.length; a++) {
      for (let b = a + 1; b < projects.length; b++) {
        const shared = [...openingSounds(projects[a])].filter((x) => openingSounds(projects[b]).has(x));
        expect(shared.length, `${projects[a].name} / ${projects[b].name}: ${shared}`).toBeLessThanOrEqual(1);
      }
    }
  });

  for (const song of DEMO_SONGS) {
    describe(song.title, () => {
      const p = demoProject(song, 3);

      it('resolves all eight blocks to real non-empty loops or intentional rests', () => {
        for (const track of p.tracks) {
          const plan = song.blocks[track.monster]!;
          expect(plan).toHaveLength(8);
          plan.forEach((name, col) => {
            const id = p.arrangement.rows[track.id][col];
            if (name === null) return expect(id).toBeNull();
            expect(track.clips.find((clip) => clip.id === id)?.notes.length, name).toBeGreaterThan(0);
          });
        }
      });

      it('uses real sounds, at most four monsters, and a sane tempo', () => {
        expect(p.tracks.length).toBeLessThanOrEqual(4);
        expect(p.tempo).toBeGreaterThanOrEqual(70);
        expect(p.tempo).toBeLessThanOrEqual(140);
        for (const t of p.tracks) expect(MONSTERS[t.monster].presets.some((x) => x.id === t.preset), `${t.monster}:${t.preset}`).toBe(true);
      });

      it('keeps every note on the keys, inside its loop, and drums on the grid', () => {
        for (const t of p.tracks) {
          for (const c of t.clips) {
            expect(c.notes.length).toBeLessThanOrEqual(MONSTERS[t.monster].maxClipNotes);
            for (const n of c.notes) {
              expect(n.beat).toBeGreaterThanOrEqual(0);
              expect(n.beat + 1e-9).toBeLessThan(c.lengthBeats);
              expect(n.step).toBeGreaterThanOrEqual(0);
              expect(n.step).toBeLessThan(8);
              if (t.monster === 'boom') expect((n.beat * 4) % 1).toBe(0);
            }
          }
        }
      });

      it('plays something in every block and ends with the whole band', () => {
        const L = p.arrangement.length;
        for (let col = 0; col < L; col++) {
          expect(p.tracks.some((t) => !!p.arrangement.rows[t.id][col]), `block ${col + 1}`).toBe(true);
        }
        expect(p.tracks.every((t) => !!p.arrangement.rows[t.id][L - 1])).toBe(true);
        expect(songHasSound(p, 'song')).toBe(true);
      });

      it('survives save and load unchanged', () => {
        expect(migrateProject(JSON.parse(JSON.stringify(p)))).toEqual(p);
      });
    });
  }
});
