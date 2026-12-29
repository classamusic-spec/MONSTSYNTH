import { describe, expect, it } from 'vitest';
import { PATCHES } from '../src/audio/presets';
import { setMotion, setPreset } from '../src/model/edits';
import { ALL_MONSTERS, MONSTERS } from '../src/model/monsters';
import { createProject } from '../src/model/project';
import { migrateProject } from '../src/model/schema';

describe('sound gallery', () => {
  it('maps every sound to a distinct engine preset and keeps it after loading', () => {
    const project = createProject({ monsters: ALL_MONSTERS });
    const ids: string[] = [];
    project.tracks.forEach((track, index) => {
      const presets = MONSTERS[track.monster].presets;
      expect(new Set(presets.map((p) => p.accessory)).size).toBe(presets.length);
      for (const { id } of presets) {
        ids.push(id);
        expect(migrateProject(setPreset(project, track.id, id))?.tracks[index].preset).toBe(id);
      }
    });
    expect(ids.sort()).toEqual(Object.keys(PATCHES).sort());
  });

  it.each(['pulse', 'orbit', 'shimmer'] as const)('saves and clears %s on only one performer', (motion) => {
    const project = createProject();
    const [track, sibling] = project.tracks;
    const edited = setMotion(project, track.id, motion);
    expect(edited.tracks[0].fx).toEqual({ ...track.fx, motion });
    expect(edited.tracks[0].clips).toBe(track.clips);
    expect(edited.tracks[1]).toBe(sibling);
    expect(setMotion(edited, track.id, motion)).toBe(edited);
    expect(migrateProject(JSON.parse(JSON.stringify(edited)))).toEqual(edited);
    expect(setMotion(edited, track.id)).toEqual(project);
  });

  it('ignores unknown motion while keeping legacy FX intact', () => {
    const project = createProject();
    const raw = JSON.parse(JSON.stringify(project));
    raw.tracks[0].fx.motion = 'unknown';
    expect(migrateProject(raw)).toEqual(project);
  });
});
