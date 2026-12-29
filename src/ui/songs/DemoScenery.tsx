// The same quartet can play several songs. Give each demo a landmark a
// non-reader can recognise, even in the smallest version of the album art.
const skies = {
  'demo-jungle-drum-parade': (
    <>
      <circle cx="64" cy="41" r="16" fill="#ffec83" />
      <path fill="#f9bf48" d="M46 45h36v2H46zM50 51h29v3H50z" />
      <path fill="#195865" d="M3 79q17-26 13-44-12 1-15 13-3-14 10-19-8-1-15 2 6-10 17-8l-8-12q12 2 14 11 8-11 20-10L25 24q16-1 21 15-12-8-20-6l5 11-10-8q5 24-5 43z" />
      <path fill="#163353" d="M100 32Q83 28 76 59q4-6 12-9l-2 6 6-3-5 10 14-8z" />
    </>
  ),
  'demo-disco-jellyfish': (
    <>
      <path d="m42 32-45 27v-9zm1 3-15 44H4zm6 3 11 38 15 1zm2-3 56 20v-9z" fill="#ffdcdf" opacity=".33" />
      <g fill="none" stroke="#ffbdea" strokeWidth="3" strokeLinecap="round">
        <path d="M33 41q-8 5-3 10t-4 11M40 42q-5 5 0 10t-3 10M49 41q-4 4 1 10t-2 10M57 40q6 6 2 12t4 10" />
      </g>
      <path fill="#ff6ec9" d="M26 39a19 19 0 0 1 38 0q-2 6-9 2-4 5-10 0-4 5-10 0-5 5-9-2" />
      <path d="M31 33q1-5 7-8" fill="none" stroke="#ffe3ef" strokeWidth="3" strokeLinecap="round" />
      <g fill="#351942"><circle cx="40" cy="34" r="1.8"/><circle cx="50" cy="34" r="1.8"/></g>
    </>
  ),
  'demo-wiggle-wobble-rocket': (
    <g transform="translate(53 39) rotate(32)">
      <path fill="#ffb63c" d="M-6 11 0 41 6 11z"/>
      <path fill="#fff2a1" d="M-3 11 0 28 3 11z"/>
      <path fill="#ff5083" d="M-7 0-15 16 0 10 15 16 7 0z"/>
      <path fill="#dfefff" d="M-9 12Q-12-9 0-22 12-9 9 12z" />
      <path fill="#ff5682" d="M-6-12 0-22 6-12z" />
      <circle r="5" fill="#346bbd" stroke="#a9abdc" strokeWidth="2" />
      <circle cx="-1.5" cy="-1" r="1.6" fill="white" />
    </g>
  ),
  'demo-tummy-rumble': (
    <>
      <g stroke="#bbff79" strokeWidth="3" strokeLinecap="round">
        {[4, 9, 16, 6, 14, 25, 8, 13, 5, 9, 23, 15, 6, 4, 11, 20, 9, 14, 4].map((h, i) =>
          <path key={i} d={`M${5 * (i + 1)} ${41 - h / 2}v${h}`} />
        )}
      </g>
      <path fill="#214659" d="M0 34 12 20l3 13L30 9l6 16L53 4l8 14 8-4 9 16 10-8 12 9V0H0z" />
    </>
  ),
  'demo-skeleton-tiptoe': (
    <>
      <circle cx="54" cy="31" r="19" fill="#ffe28c" />
      <path d="M0 59Q31 44 49 53L74 47Q92 40 100 46V79H0Z" fill="#402461" />
      <path d="M33 51V36l-5 2 10-17 8 10 9-7 12 12h-4v18z" fill="#2a1c4e" />
      <path fill="#fd9e67" d="M37 32h3v6h-3zm8 6h3v5h-3zm9-5h3v5h-3z" />
      <path d="M67 12q3-2 6 2 3-5 7-4-2 2-6 9zM18 28q4 0 5 3 2-4 6-3l-5 7z" fill="#24184c" />
    </>
  ),
  'demo-cloud-castle': (
    <>
      <path fill="#e1dfff" d="M34 37h8v6h4V23h10v20h4v-9h8v23H34z" />
      <path fill="#9563e6" d="m31 37 7-12 7 12zm20-26 8 12H43zm6 23 7-13 7 13z" />
      <path fill="#fd9ed6" d="M51 12V4l9 4z"/>
      <path fill="#fff" d="M0 46Q17 34 22 48q10-10 19 4 4-8 18-3 6-6 13-2 20-18 28 0v15H0Z"/>
      <path fill="#7389e1" d="M0 55Q16 46 22 53q12-5 19 4 5-7 15-3 10-3 19 0 16-9 25-2v12H0Z"/>
    </>
  ),
};

export function DemoScenery({ id }: { id: string }) {
  return (
    <svg className="demo-scenery" aria-hidden viewBox="0 0 100 78" preserveAspectRatio="xMidYMid slice">
      {skies[id as keyof typeof skies]}
    </svg>
  );
}
