import { glyphs, titleLetters } from './lettering';

// Scalable stage lettering while Three loads and for software-only devices.
export function TitleArt() {
  return (
    <svg className="title-art" viewBox="0 0 700 350" aria-hidden="true">
      <defs>
        {['#0bb327', '#ff4104', '#00b1f0'].map((base, i) => (
          <linearGradient key={base} id={'letter' + i} x2="0" y2="1">
            <stop stopColor="#fffef2" />
            <stop offset=".11" stopColor={['#dcff11', '#fff715', '#abfff7'][i]} />
            <stop offset=".84" stopColor={base} />
            <stop offset="1" stopColor={['#007c31', '#cf1830', '#166aca'][i]} />
          </linearGradient>
        ))}
        <linearGradient id="tooth" x2="1" y2=".28">
          <stop stopColor="#ad697e" />
          <stop offset=".6" stopColor="#fff5d1" />
          <stop offset="1" stopColor="#ffc8c2" />
        </linearGradient>
      </defs>
      {titleLetters.map(([char, x, y, roll, scale], i) => {
        const [width, path, counter] = glyphs[char];
        const d = path + (counter ?? '');
        const row = i < 7 ? 0 : i < 12 ? 1 : 2;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${roll}) scale(${scale})`}>
            <g className="dancer" style={{ animationDelay: (i < 7 ? i * 0.11 : (12 - i) * 0.14) - 2 + 's' }}>
              {(i === 0 || i === 6) && (
                <path
                  transform={i === 6 ? 'scale(-1 1)' : ''}
                  d="M-40-38Q-67-77-11-102Q-41-65-2-49Z"
                  stroke="#3b1055"
                  strokeWidth="6"
                  fill="url(#tooth)"
                />
              )}
              <g
                transform={`translate(${-width / 2} ${char === 'note' ? -39 : -50})`}
                strokeLinejoin="round"
                fillRule="evenodd"
              >
                <path d={d} transform="translate(0 9)" fill="#280638" stroke="#280638" strokeWidth="19" />
                <path d={d} fill="#5c1470" stroke="#5c1470" strokeWidth="16" />
                <path d={d} fill={`url(#letter${row})`} stroke={`url(#letter${row})`} strokeWidth={row === 2 ? 4 : 8} />
              </g>
              {(i === 7 || i === 11) && (
                <path d="M-14 55Q0 50 14 55L3 80Q0 85-3 80Z" fill="url(#tooth)" stroke="#3d1059" strokeWidth="3" />
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
