import type { DemoSong } from '../../magic/demos';
import { ALL_MONSTERS } from '../../model/monsters';
import type { MonsterKind } from '../../model/types';
import { Icon } from '../icons/Icon';
import { MonsterArt } from '../monsters/MonsterArt';
import { DemoScenery } from './DemoScenery';
import './albums.css';

// The artist in the spotlight changes from one cover to the next. Costumes
// follow the actual sound used by each performer in the arrangement.
const spotlight: Record<string, MonsterKind> = {
  'demo-jungle-drum-parade': 'boom',
  'demo-disco-jellyfish': 'bloop',
  'demo-wiggle-wobble-rocket': 'spark',
  'demo-tummy-rumble': 'grumble',
  'demo-skeleton-tiptoe': 'spark',
  'demo-cloud-castle': 'puff',
  'demo-mango-tango': 'mimic',
  'demo-pixel-rally': 'bloop',
  'demo-firefly-ferry': 'spark',
};

const costumes = import.meta.glob<string>('../../assets/costumes/*.webp', { eager: true, query: '?url', import: 'default' });

function Artist({ kind, preset }: { kind: MonsterKind; preset: string }) {
  const idle = costumes[`../../assets/costumes/${preset}-idle.webp`];
  return (
    <div className="portrait-monster" data-awake="true">
      {idle ? (
        <svg className="monster-svg" data-kind={kind} data-costume={preset} viewBox="0 0 200 200" aria-hidden>
          <image className="portrait-idle" href={idle} width="200" height="200" />
          <image className="portrait-sing" href={costumes[`../../assets/costumes/${preset}-sing.webp`]} width="200" height="200" />
        </svg>
      ) : <MonsterArt kind={kind} />}
    </div>
  );
}

export function DemoCover({ demo }: { demo: DemoSong }) {
  const artists = ALL_MONSTERS.filter((kind) => demo.band[kind]);
  const lead = artists.find((kind) => kind === spotlight[demo.id]) ?? artists[0];

  return (
    <div className="portrait demo-portrait" style={{ ['--hue' as string]: demo.hue }}>
      <div className="album-stage" aria-hidden>
        <div className="portrait-sky" />
        <DemoScenery id={demo.id} />
        <div className="portrait-cluster" data-count={artists.length}>
          <Artist kind={lead} preset={demo.band[lead]!.preset} />
          <div className="album-trio">
            {artists.filter((m) => m !== lead).map((m) => <Artist key={m} kind={m} preset={demo.band[m]!.preset} />)}
          </div>
        </div>
      </div>
      <div className="album-caption">
        <span className="starter-ribbon">
          <svg viewBox="0 0 17 14" aria-hidden>
            <path d="M2 5v4m4-7v10m5-8v6m4-5v4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {demo.tempo} bpm
        </span>{' '}
        <span className="song-name">{demo.title}</span>
        <span className="demo-play" aria-hidden><Icon name="play" /></span>
      </div>
    </div>
  );
}
