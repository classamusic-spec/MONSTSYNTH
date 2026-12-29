import { TitleArt } from './TitleArt';
import mark from '../../assets/logo.webp';

export function Logo({ dance = false, tagline = true, size = 'l' }: { dance?: boolean; tagline?: boolean; size?: 'l' | 'm' }) {
  return (
    <div className={`logo logo-${size}`}>
      <img className="logo-word" src={mark} draggable={false} alt="Monster Synth" />
      {dance && <TitleArt />}
      {tagline && <p className="logo-tag">Make Noise. Make Monsters. Make Music.</p>}
    </div>
  );
}
