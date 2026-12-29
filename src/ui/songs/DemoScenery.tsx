import type { ReactElement } from 'react';

// Each single has its own landmark, readable without the title. A fixed
// illustration area keeps a round moon round on both wide and square sleeves.
function Glint({ x, y, size = 8 }: { x: number; y: number; size?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 10})`} d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10" fill="#fffcdf" />;
}

function Drum({ x, y, scale, tilt }: { x: number; y: number; scale: number; tilt: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
      <path d="M-32 0h64l-7 47q-24 15-50 0Z" fill="url(#parade-wood)" stroke="#6e2536" strokeWidth="2" />
      <path d="M-29 7q28 13 58 0l-2 12q-25 13-54 0Z" fill="#1db899" />
      <path d="M-29 8l9 33 7-25L0 47l14-31 6 25 9-33" stroke="#ffe897" strokeWidth="3.2" strokeLinejoin="round" fill="none" />
      <path d="M-27 39q28 13 54 0l-1 9q-26 14-52 0Z" fill="url(#parade-brass)" />
      <ellipse cy="5" rx="34" ry="12" fill="#942c39" />
      <ellipse rx="34" ry="12" fill="url(#parade-brass)" />
      <ellipse cy="-2" rx="30" ry="9" fill="#ffe994" stroke="#fff6c5" strokeWidth="3" />
      <path d="M-21-4q18-6 38-1" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  );
}

const jungle = (
  <>
    <defs>
      <linearGradient id="parade-wood">
        <stop stopColor="#872038"/><stop offset=".36" stopColor="#ff7843"/><stop offset=".67" stopColor="#e74728"/><stop offset="1" stopColor="#631735"/>
      </linearGradient>
      <linearGradient id="parade-brass">
        <stop stopColor="#bc4d21"/><stop offset=".28" stopColor="#fff285"/><stop offset=".7" stopColor="#ffbc23"/><stop offset="1" stopColor="#c7531e"/>
      </linearGradient>
      <linearGradient id="parade-leaf" x2=".6" y2="1">
        <stop stopColor="#caee4f"/><stop offset=".38" stopColor="#27be79"/><stop offset="1" stopColor="#055864"/>
      </linearGradient>
      <radialGradient id="parade-sun">
        <stop stopColor="#fffddd"/><stop offset=".6" stopColor="#ffed60"/><stop offset=".63" stopColor="#ffcb14" stopOpacity=".8"/><stop offset="1" stopColor="#ffa114" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="86" cy="55" r="64" fill="url(#parade-sun)" />
    <path d="M141 96q11-36-10-67l7-4q28 30 16 73z" fill="#763138"/>
    <path d="M136 34q-28-16-60 8 7-21 34-23L92 5q26-2 40 15 8-15 35-12l-16 10q23 2 34 24-17-11-33-9 20 10 19 33l-20-16-2-9-4 4-7-4q-17 8-23 21 1-20 21-28Z" fill="url(#parade-leaf)" />
    <path d="M78 119Q9 110 13 58q10 2 24 14l-2 7 8-3q14 9 17 26Q52 65 65 48q25 28 13 71Zm37-7q9-42 55-45l-7 21-13 4 9 4q-17 16-44 16Z" fill="url(#parade-leaf)" />
    <g fill="none" stroke="#fffec0" strokeWidth="4" strokeLinecap="round">
      <path d="M40 44 31 34m25 7-4-16m43 22 10-9"/>
    </g>
    <Drum x={116} y={66} tilt={15} scale={.82} />
    <Drum x={63} y={57} tilt={-11} scale={1} />
    <Glint x={19} y={24}/><Glint x={147} y={73} size={10}/>
  </>
);

const disco = (
  <>
    <defs>
      <radialGradient id="disco-jelly" cx=".32" cy=".2" r=".84">
        <stop stopColor="#fff4ff"/><stop offset=".25" stopColor="#ffa5ee"/><stop offset=".68" stopColor="#ff45b8"/><stop offset="1" stopColor="#9123d3"/>
      </radialGradient>
      <linearGradient id="disco-stream" x2="0" y2="1">
        <stop stopColor="#ff68e3"/><stop offset=".5" stopColor="#fccef5"/><stop offset="1" stopColor="#56eaff"/>
      </linearGradient>
      <radialGradient id="disco-bubble" cx=".39" cy=".38" r=".63">
        <stop stopColor="#4ef7fd" stopOpacity=".12"/><stop offset=".72" stopColor="#5af6ff" stopOpacity=".35"/><stop offset="1" stopColor="#dcffff"/>
      </radialGradient>
    </defs>
    <g fill="#ffa9fc" opacity=".38">
      <path d="M87 51-52 10v-31ZM87 51-64 92l-8 32ZM87 51 210 4l-7-26ZM87 51l95 23 11 33Z"/>
    </g>
    {[[-2, 58, 10], [27, 31, 6], [142, 33, 7], [164, 57, 11], [143, 86, 4], [34, 79, 8]].map(([x, y, r]) => (
      <g key={x}><circle cx={x} cy={y} r={r} fill="url(#disco-bubble)"/><circle cx={x - r * .38} cy={y - r * .4} r={r * .2} fill="white"/></g>
    ))}
    <g fill="none" stroke="url(#disco-stream)" strokeWidth="7" strokeLinecap="round">
      <path d="M61 63c-2 11-17 13-7 26s-4 14-8 20M78 64c4 16-15 14-5 30s0 12-3 20M100 62c-8 15 13 17 4 31s-1 16 1 22M117 62c3 13 16 12 10 25s5 11 9 20"/>
    </g>
    <path d="M45 60c1-60 87-67 90 0q-6 18-22 9-11 11-23 2-14 10-24-2-15 8-21-9Z" fill="url(#disco-jelly)" stroke="#ffd1ff" strokeWidth="2.2"/>
    <path d="M52 40q14-34 51-19M50 48l1-2" stroke="white" strokeWidth="4" strokeLinecap="round" fill="none"/>
    <g fill="#4b1152">
      <ellipse cx="73" cy="51" rx="5" ry="7"/><ellipse cx="106" cy="51" rx="5" ry="7"/>
      <path d="M83 54q7 4 14 0-6 15-14 0"/>
    </g>
    <g fill="white"><circle cx="72" cy="48" r="2"/><circle cx="105" cy="48" r="2"/></g>
    <path d="M58 60h7m49 0h7" stroke="#ff9fb8" strokeWidth="5" strokeLinecap="round"/>
    <Glint x={119} y={25} size={12}/><Glint x={26} y={60}/><Glint x={155} y={15} size={6}/>
  </>
);

const rocket = (
  <>
    <defs>
      <linearGradient id="rocket-aluminium">
        <stop stopColor="#beceff"/><stop offset=".35" stopColor="white"/><stop offset=".6" stopColor="#c9e8ff"/><stop offset="1" stopColor="#548ce2"/>
      </linearGradient>
      <linearGradient id="rocket-red" x1="0" x2=".85" y2=".55">
        <stop stopColor="#ff8e7c"/><stop offset=".5" stopColor="#ff3352"/><stop offset="1" stopColor="#ab2155"/>
      </linearGradient>
      <linearGradient id="rocket-fire" x2="0" y2="1">
        <stop stopColor="#ffffbd"/><stop offset=".3" stopColor="#ffdd48"/><stop offset=".75" stopColor="#ff5a20"/><stop offset="1" stopColor="#ff3b19" stopOpacity="0"/>
      </linearGradient>
      <radialGradient id="rocket-planet" cx=".25" cy=".15" r=".88">
        <stop stopColor="#ffe1a8"/><stop offset=".47" stopColor="#ff85be"/><stop offset="1" stopColor="#9843d8"/>
      </radialGradient>
    </defs>
    <g transform="translate(40 34) rotate(-23)">
      <circle r="17" fill="url(#rocket-planet)"/>
      <path d="M-16-4c-46 10 76 13 32 0" fill="none" stroke="#ffd3a4" strokeWidth="4"/>
    </g>
    <g transform="translate(102 55) rotate(45)">
      <path d="M-14 23Q-20 55 0 113 14 68 14 23Z" fill="url(#rocket-fire)"/>
      <path d="M-9 28Q-8 55 0 76 9 46 9 28Z" fill="#fff7b2"/>
      <path d="M-17 12h34l2 21h-38Z" fill="#5765ac" stroke="#8a9de7" strokeWidth="2"/>
      <path d="M-18-8Q-42 4-39 39l21-17h36l21 17Q42 4 18-8" fill="url(#rocket-red)" stroke="#ff746e" strokeWidth="2"/>
      <path d="M0-59Q-34-28-19 26h38Q34-28 0-59" fill="url(#rocket-aluminium)"/>
      <path d="M0-59q-12 10-18 29 19 6 36 0Q13-49 0-59" fill="url(#rocket-red)"/>
      <path d="M-21 12q20 8 42 0l-1 7q-21 8-40 0Z" fill="url(#rocket-red)"/>
      <circle cy="-6" r="15" fill="#485596" stroke="white" strokeWidth="2"/>
      <circle cy="-6" r="11" fill="#2188f9"/>
      <path d="M-10-2Q-9-20 7-14" fill="#65eaff"/>
      <circle cx="-4" cy="-11" r="3.5" fill="white"/>
    </g>
    <Glint x={82} y={16}/><Glint x={22} y={86} size={5}/><Glint x={147} y={71} size={12}/><Glint x={120} y={98} size={5}/>
  </>
);

const rumble = (
  <>
    <defs>
      <linearGradient id="bass-box" x2=".56" y2="1">
        <stop stopColor="#5263a3"/><stop offset="1" stopColor="#130c36"/>
      </linearGradient>
      <radialGradient id="bass-cone">
        <stop stopColor="#151438"/><stop offset=".6" stopColor="#343a75"/><stop offset=".76" stopColor="#394894"/><stop offset=".87" stopColor="#130e36"/><stop offset="1" stopColor="#408d93"/>
      </radialGradient>
      <radialGradient id="bass-dome" cx=".34" cy=".21" r=".75">
        <stop stopColor="#7effed"/><stop offset=".4" stopColor="#46dac0"/><stop offset="1" stopColor="#16788e"/>
      </radialGradient>
    </defs>
    <g stroke="#93ff88" strokeWidth="5" strokeLinecap="round">
      {[10, 21, 36, 16, 62, 27, 44, 17, 37, 63, 33, 51, 49, 47, 30, 66, 49, 30, 13, 26, 15].map((height, i) =>
        <path key={i} d={`M${i * 8.4 + 6} ${65 - height / 2}v${height}`} />
      )}
    </g>
    <g transform="translate(92 63) rotate(-10)">
      <rect x="-43" y="-48" width="89" height="101" rx="14" fill="#12182e" stroke="#65d8ca" strokeWidth="2"/>
      <rect x="-46" y="-52" width="88" height="99" rx="12" fill="url(#bass-box)" stroke="#86f4d8" strokeWidth="2"/>
      <path d="M-29-41h54" stroke="#101734" strokeWidth="8" strokeLinecap="round"/>
      <path d="M-29-41h36m7 0h2m6 0h2" stroke="#ffeb63" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="-2" cy="5" r="37" fill="url(#bass-cone)" stroke="#9bff67" strokeWidth="4"/>
      <circle cx="-2" cy="5" r="22" fill="#151439" stroke="#52feec" strokeWidth="1.5"/>
      <circle cx="-2" cy="5" r="18" fill="url(#bass-dome)"/>
      <path d="M-10-4q7-7 15-3" stroke="#dfffe6" strokeWidth="3" strokeLinecap="round" fill="none"/>
    </g>
    <path d="m23 15 16-7-5 16 11-3-16 23 1-14-10 3Zm128 5 18-6-7 14 9-2-22 23 6-16-11 4Z" fill="#ffde54" stroke="#fffbc6" strokeWidth="1.4" strokeLinejoin="round"/>
    <Glint x={40} y={91}/><Glint x={122} y={28} size={10}/>
  </>
);

const night = (
  <>
    <defs>
      <radialGradient id="tiptoe-moon" cx=".4" cy=".3" r=".8">
        <stop stopColor="#ffffed"/><stop offset=".6" stopColor="#ffeca2"/><stop offset="1" stopColor="#ffae54"/>
      </radialGradient>
      <linearGradient id="tiptoe-bone" x2=".38" y2="1">
        <stop stopColor="#ffffff"/><stop offset=".55" stopColor="#e7e9ff"/><stop offset="1" stopColor="#b2a4f1"/>
      </linearGradient>
    </defs>
    <circle cx="95" cy="59" r="50" fill="#ffcc84" opacity=".28"/>
    <circle cx="95" cy="59" r="45" fill="url(#tiptoe-moon)"/>
    <g fill="#f9c569" opacity=".52"><circle cx="74" cy="33" r="6"/><circle cx="86" cy="28" r="3"/><circle cx="118" cy="47" r="9"/></g>
    <path d="M88 109q27-24 60-19l-3-8-10 1-7-29 11 3-7-11-1-9 4 6 3-20 1 21 5-11-1 16 13-7-15 15-7 4 4 12 5-11-1 8 14-13 7-22-1 19 13-5-3 6-12 7-12 14 4 13q31-4 52 18Z" fill="#201333"/>
    <path d="M14 46q6-10 16-8l3-4 4 3q9-6 19-1-13 2-9 9-8-2-10 7-6-5-11 0 2-9-12-6Zm94-31q6-2 10 4l3-1 2 3q9-2 13 7-7-5-10 0-4-5-8 1-1-5-7-4 4-6-3-10Z" fill="#170d36" stroke="#8552bd" strokeWidth="1.2"/>
    <g transform="translate(84 58) rotate(-13)" stroke="#462b79" strokeWidth="2.4">
      <path d="M-7 29h14v28H-7ZM-8 33q-8-8-18-3t-12-7q4-13-6-10-2-10-10-4-8 9 5 15 1 21 22 17l20 6M7 32Q31 22 40 4q-3-11 6-9 6-8 10 0t-5 13Q43 39 8 46" fill="url(#tiptoe-bone)"/>
      <path d="M-19 28q-1 7 19 7t19-7v-7q12-4 12-19c0-37-62-37-62 0q0 14 12 19Z" fill="url(#tiptoe-bone)"/>
      <path d="M-7 34v-6m14 6v-6" strokeLinecap="round"/>
      <g fill="#24143f" stroke="none">
        <ellipse cx="-12" cy="4" rx="8" ry="9"/><ellipse cx="12" cy="4" rx="8" ry="9"/>
        <path d="M-4 19q4-15 8 0Z"/>
        <path d="M-17 15h5m24 0h5" stroke="#fc96bb" strokeWidth="4" strokeLinecap="round"/>
        <circle cx="-14" cy="1" r="3" fill="white"/><circle cx="10" cy="1" r="3" fill="white"/>
      </g>
    </g>
    <Glint x={39} y={18}/><Glint x={158} y={26} size={6}/>
  </>
);

function Turret({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-14 58V0h28v58" fill="url(#castle-wall)"/>
      <path d="M-4 24v-9a4 4 0 0 1 8 0v9Z" fill="#6956b4" stroke="#ffe2c2" strokeWidth="1.7"/>
      <path d="m-19 1 19-35L19 1q-17 6-38 0Z" fill="url(#castle-roof)" stroke="#ffe6b3" strokeWidth="1.5"/>
      <path d="M-10-3 0-27-4-3Z" fill="#fad5ff"/>
      <circle cy="-33" r="3.8" fill="#ffcf37" stroke="#fff5bd" strokeWidth="1.5"/>
    </g>
  );
}
const castle = (
  <>
    <defs>
      <linearGradient id="castle-wall">
        <stop stopColor="#ffcea3"/><stop offset=".35" stopColor="#fffdea"/><stop offset="1" stopColor="#cd8deb"/>
      </linearGradient>
      <linearGradient id="castle-roof">
        <stop stopColor="#6947dc"/><stop offset=".32" stopColor="#e584fb"/><stop offset=".74" stopColor="#8659dc"/><stop offset="1" stopColor="#392c8d"/>
      </linearGradient>
      <linearGradient id="castle-cloud" x2="0" y2="1">
        <stop stopColor="#ffffff"/><stop offset=".54" stopColor="#dbf0ff"/><stop offset="1" stopColor="#b9a1fb"/>
      </linearGradient>
    </defs>
    <g fill="none" strokeWidth="7" opacity=".75">
      <path d="M-16 92q76-148 179-1" stroke="#ff749b"/>
      <path d="M-15 101q76-148 179-1" stroke="#ffed96"/>
      <path d="M-14 110q76-148 179-1" stroke="#6ffde8"/>
    </g>
    <path d="M91 19V2" stroke="#ac4994" strokeWidth="2"/>
    <path d="M91 1q9 7 24 4-9 9-24 7Z" fill="#ff558d"/>
    <Turret x={91} y={51} scale={1.02}/>
    <path d="M54 100V67h10v6h7v-6h9v6h7v-6h9v6h7v-6h9v6h7v-6h10v33Z" fill="url(#castle-wall)" stroke="#ffddb0" strokeWidth="2"/>
    <path d="M83 100v-8a8 8 0 0 1 16 0v8" fill="#733ca4" stroke="#ffbe70" strokeWidth="3"/>
    <Turret x={59} y={64} scale={.86}/><Turret x={123} y={63} scale={.84}/>
    <path d="M6 100Q0 77 26 78q5-11 19-8 11 0 16 14 19-5 22 11 12-8 23 1 7-18 23-10 12-25 32-9 25 19-1 30H26q-17 2-20-7Z" fill="url(#castle-cloud)"/>
    <Glint x={31} y={35} size={9}/><Glint x={146} y={28}/><Glint x={77} y={58} size={6}/>
  </>
);

function Maraca({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d="M-4 8h8l2 33q-6 9-12 0Z" fill="#b85236" stroke="#793048" strokeWidth="2" />
      <path d="M-1 14v26" stroke="#ffcb67" strokeWidth="4" strokeLinecap="round" />
      <ellipse rx="14" ry="20" fill="url(#tango-shaker)" stroke="#fff192" strokeWidth="2" />
      <path d="M-13-6-6 1 0-6 6 1 13-6M-13 7h26" stroke="#fff2a3" strokeWidth="3" strokeLinejoin="round" fill="none" />
      <path d="M-8-9q2-6 7-7" stroke="white" strokeWidth="2.7" strokeLinecap="round" fill="none"/>
    </g>
  );
}

const mango = (
  <>
    <defs>
      <radialGradient id="tango-fruit" cx=".25" cy=".34" r=".74">
        <stop stopColor="#fff77e"/><stop offset=".43" stopColor="#ffce1b"/><stop offset=".79" stopColor="#ff6a24"/><stop offset="1" stopColor="#df2654"/>
      </radialGradient>
      <linearGradient id="tango-shaker" x2=".95" y2=".54">
        <stop stopColor="#acfebb"/><stop offset=".46" stopColor="#07dba2"/><stop offset="1" stopColor="#036784"/>
      </linearGradient>
      <linearGradient id="tango-leaf" x2=".75" y2=".8">
        <stop stopColor="#f9fd5b"/><stop offset=".51" stopColor="#7dd824"/><stop offset="1" stopColor="#00845b"/>
      </linearGradient>
    </defs>
    <path d="M91 65-21 16 1-9ZM91 65 156-12l23 3ZM91 65l97 27-8 24ZM91 65-2 109v-8Z" fill="#fff6a4" opacity=".44" />
    <path d="M43 67q-26-3-27-20m104 21q17 11 31-13" fill="none" stroke="#872337" strokeWidth="5" strokeLinecap="round" />
    <Maraca x={24} y={35} angle={-25} /><Maraca x={152} y={45} angle={28} />
    <path d="M94 22c-20-6-48 2-50 32-2 22-19 23-20 38-1 26 57 31 86 7 31-26 27-64-16-77Z" fill="url(#tango-fruit)" stroke="#fff281" strokeWidth="2.2"/>
    <path d="M91 24q3-13 16-17" fill="none" stroke="#843543" strokeWidth="5" strokeLinecap="round"/>
    <path d="M97 17Q82-6 50 11q22 23 47 6m-2 2q20-20 43 3-24 13-43-3" fill="url(#tango-leaf)" stroke="#349354" strokeWidth="1.5" />
    <path d="M96 18 63 12m39 7 26 1" fill="none" stroke="#d9ff63" strokeWidth="2"/>
    <path d="M54 48q4-14 19-16M52 56l-.4 2" stroke="#fffeda" strokeWidth="5" strokeLinecap="round" fill="none" />
    <g fill="none" strokeLinecap="round">
      <path d="M64 61q4-11 12-4m22 0q5-11 12-4" stroke="#5e1626" strokeWidth="4"/>
      <path d="M58 71l9-2m42-5 8-2" stroke="#fb624e" strokeWidth="6"/>
      <path d="M10 22 3 17m29-1 1-8m130 21 8-6m-23 3-3-8" stroke="#fff6a9" strokeWidth="4"/>
    </g>
    <path d="M76 68q12 1 23-5-1 25-23 5" fill="#661345"/>
    <path d="M81 74q4-6 15-4-5 11-15 4" fill="#ff86a9"/>
    <Glint x={42} y={28} size={6}/><Glint x={128} y={78} size={9}/><Glint x={6} y={62} size={7}/>
  </>
);

function Wheel({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r/16})`}>
      <circle r="16" fill="#17163e" stroke="#6d5297" strokeWidth="2.5"/>
      <circle r="11" fill="url(#rally-chrome)" />
      <path d="M0-9 3-4 8-4 5 1 6 7 0 4-6 7-5 1-8-4-3-4Z" fill="#54345c" />
      <circle r="3.6" fill="#ffdf58"/>
    </g>
  );
}

const rally = (
  <>
    <defs>
      <linearGradient id="rally-chrome" x2=".3" y2="1">
        <stop stopColor="#fffeff"/><stop offset=".5" stopColor="#65e6ff"/><stop offset=".52" stopColor="#4085ed"/><stop offset="1" stopColor="#ffefea"/>
      </linearGradient>
      <linearGradient id="rally-body" x2=".12" y2="1">
        <stop stopColor="#ffeca3"/><stop offset=".25" stopColor="#ff7655"/><stop offset=".6" stopColor="#ff1a51"/><stop offset="1" stopColor="#8d1355"/>
      </linearGradient>
      <pattern id="rally-checks" width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="20" height="20" fill="#fffafa"/><path d="M0 0h10v10H0ZM10 10h10v10H10Z" fill="#241438"/>
      </pattern>
    </defs>
    <g transform="translate(99 9) rotate(18)">
      <path d="M0-3v69" stroke="#efedff" strokeWidth="4" strokeLinecap="round"/>
      <path d="M0 0c28-14 40 8 65-4v39c-28 12-38-11-65 4Z" fill="url(#rally-checks)" stroke="#fff" strokeWidth="2"/>
    </g>
    <g transform="translate(90 64) rotate(-13)" strokeLinejoin="round">
      <path d="M-81-19h40m-53 47h78M-81 38h106" stroke="#ff7dc5" strokeWidth="4" strokeLinecap="round"/>
      <path d="M-50-2h-51l37 9-17 6h35" fill="#ffcd38"/>
      <path d="M-36-2q22-42 52-23L41-4" fill="#4befed" stroke="url(#rally-body)" strokeWidth="6"/>
      <path d="M-7-26 1-3l33-1-19-18q-10-6-22-4" fill="#1650a1" />
      <path d="m5-20 6 14h12" fill="none" stroke="#8acbff" strokeWidth="3" />
      <path d="M-52 7-66-13l24-2 6 13" fill="#e2144a" stroke="#ffaf55" strokeWidth="3"/>
      <path d="M-66-14h26" stroke="#ffe488" strokeWidth="7" strokeLinecap="round"/>
      <path d="M-62 3Q-47-4-23-3L44-4q20 2 26 21l-5 9H-56Z" fill="url(#rally-body)" stroke="#ffa99f" strokeWidth="2"/>
      <path d="M-41 19h78v6h-78Z" fill="#ffb51b"/>
      <path d="M-6-2h19L1 7h13l-31 15 9-11h-9Z" fill="#ffffb2" />
      <path d="M49 1q13 1 16 10L54 9Z" fill="white"/>
      <Wheel x={-36} y={22} r={18}/><Wheel x={37} y={22} r={16}/>
    </g>
    <Glint x={53} y={26} size={9}/><Glint x={155} y={54} size={8}/>
  </>
);

const ferry = (
  <>
    <defs>
      <radialGradient id="ferry-glow">
        <stop stopColor="#fffce7"/><stop offset=".41" stopColor="#ffe98c"/><stop offset=".75" stopColor="#ffbb21" stopOpacity=".4"/><stop offset="1" stopColor="#ffd525" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="ferry-hull" x2="0" y2="1">
        <stop stopColor="#fc8c68"/><stop offset=".47" stopColor="#da3b55"/><stop offset="1" stopColor="#672052"/>
      </linearGradient>
      <radialGradient id="ferry-water" cx=".54" cy=".21" r=".52">
        <stop stopColor="#1dd2bb"/><stop offset=".58" stopColor="#0ab4d2" stopOpacity=".7"/><stop offset="1" stopColor="#1f738b" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="ferry-lamp" x2=".91" y2=".35">
        <stop stopColor="#f77d27"/><stop offset=".38" stopColor="#fffba5"/><stop offset=".64" stopColor="#ffe667"/><stop offset="1" stopColor="#ff835b"/>
      </linearGradient>
    </defs>
    <path d="M1 80q27 10 46 4t79-2q22 4 53-4v59H1Z" fill="url(#ferry-water)" />
    <path d="M7 83q20 7 37 2t78-3q24 5 52-1M13 94h29m96 6h28m-25 6h18" fill="none" stroke="#96fff9" strokeWidth="2.7" strokeLinecap="round"/>
    <path d="M109 98h23m-24 5h30m-23 6h14" fill="none" stroke="#ffdd88" strokeWidth="3" strokeLinecap="round"/>
    <path d="M76 84V39q0-15 17-15h28q7 0 7 8v7" fill="none" stroke="#522246" strokeWidth="5" />
    <path d="M77 84V39q0-15 17-15h28" fill="none" stroke="#ffb54a" strokeWidth="2" />
    <circle cx="126" cy="50" r="43" fill="url(#ferry-glow)" />
    <ellipse cx="126" cy="50" rx="16" ry="20" fill="url(#ferry-lamp)" stroke="#fff883" strokeWidth="2"/>
    <path d="M120 31h12m-12 38h12" stroke="#913744" strokeWidth="5" strokeLinecap="round"/>
    <path d="M119 33q-13 20 0 34m13-34q13 20 0 34M111 45q14 3 30 0m-30 10q15 3 30 0" fill="none" stroke="#f59041" strokeWidth="1.55"/>
    <path d="M55 27q-25-11-41 15 22-5 41 9Z" fill="#f98675"/>
    <path d="M55 27 13 42q12-23 42-15" fill="#ffda72"/>
    <path d="M56 24v59" fill="none" stroke="#f6b74e" strokeWidth="3"/>
    <path d="M23 71Q75 88 158 72l-20 25H45Z" fill="url(#ferry-hull)" stroke="#ffb182" strokeWidth="2" />
    <path d="M20 70q58 18 141 0" stroke="#fff0b1" strokeWidth="5" strokeLinecap="round" fill="none"/>
    <path d="M24 96q21-7 42-2t37-1q26-7 47 1" fill="none" stroke="#66fff8" strokeWidth="6" strokeLinecap="round"/>
    {[[17, 59, 9], [33, 15, 6], [95, 46, 10], [146, 12, 8], [163, 31, 12], [59, 59, 8], [8, 29, 5]].map(([x, y, r]) =>
      <g key={x}><circle cx={x} cy={y} r={r} fill="url(#ferry-glow)"/><circle cx={x} cy={y} r={r * .32} fill="#fbffae"/></g>,
    )}
    <Glint x={120} y={43} size={8}/><Glint x={64} y={12} size={7}/><Glint x={33} y={84} size={6}/>
  </>
);

const landmarks: Record<string, ReactElement> = {
  'demo-jungle-drum-parade': jungle,
  'demo-disco-jellyfish': disco,
  'demo-wiggle-wobble-rocket': rocket,
  'demo-tummy-rumble': rumble,
  'demo-skeleton-tiptoe': night,
  'demo-cloud-castle': castle,
  'demo-mango-tango': mango,
  'demo-pixel-rally': rally,
  'demo-firefly-ferry': ferry,
};

export function DemoScenery({ id }: { id: string }) {
  return (
    <svg className="demo-scenery" aria-hidden viewBox="0 0 180 130">
      {landmarks[id]}
    </svg>
  );
}
