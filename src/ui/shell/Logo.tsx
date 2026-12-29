import mark from '../../assets/logo.webp';

export function Logo({ tagline = true, size = 'l' }: { tagline?: boolean; size?: 'l' | 'm' }) {
  return (
    <div className={`logo logo-${size}`}>
      <img className="logo-word" src={mark} draggable={false} alt="Monster Synth" />
      {tagline && <p className="logo-tag">Make Noise. Make Monsters. Make Music.</p>}
    </div>
  );
}
