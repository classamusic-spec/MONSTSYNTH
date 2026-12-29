// Rebuild the app icon from the same Bloop sculpt used by the instrument.
// Embedding the small pose keeps the SVG self-contained as a favicon too.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const portrait = readFileSync('src/assets/portraits/bloop-sing.webp', 'base64');
const svg = (maskable = false) => `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="lights" cx="50%" cy="6%" r="90%">
      <stop stop-color="#ff80ca"/><stop offset=".45" stop-color="#953fff"/><stop offset=".83" stop-color="#5223c6"/><stop offset="1" stop-color="#251170"/>
    </radialGradient>
    <path id="glint" d="M0 -29Q3 -3 24 0Q3 3 0 29Q-3 3 -24 0Q-3 -3 0 -29Z" fill="#fffbba"/>
  </defs>
  <rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="url(#lights)" />
  <g transform="${maskable ? 'translate(46 46) scale(.82)' : ''}">
    <use href="#glint" x="63" y="186"/><use href="#glint" x="428" y="361"/>
    <ellipse cx="250" cy="458" rx="124" ry="20" fill="#0e096c" opacity=".6" />
    <image href="data:image/webp;base64,${portrait}" width="500" height="500" x="-1" y="6" />
    <path fill="#ffe363" stroke="#581167" stroke-width="7" stroke-linejoin="round" d="M387 99L466 80V162C466 194 413 198 413 171Q413 150 445 149V117L408 126V179C408 210 355 216 355 189Q355 168 387 166Z" />
  </g>
</svg>`;
writeFileSync('public/icons/icon.svg', svg());
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const render = async (size, file, maskable = false) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0">${svg(maskable)}</body>`);
    await page.screenshot({ path: file, omitBackground: !maskable });
  };
  await render(192, 'public/icons/icon-192.png');
  await render(512, 'public/icons/icon-512.png');
  await render(512, 'public/icons/icon-maskable-512.png', true);
  await render(180, 'public/icons/apple-touch-icon.png', true);
} finally {
  await browser.close();
}
