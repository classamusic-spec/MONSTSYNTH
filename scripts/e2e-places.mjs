// Secondary screens, from choosing a song to arranging and painting.
// Usage: node scripts/e2e-places.mjs [url]
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.setDefaultTimeout(7000);

async function visit(screen) {
  await page.evaluate((id) => window.__monster.actions.setScreen(id), screen);
  await page.locator(`.app[data-screen="${screen}"]`).waitFor();
}

// A system gesture may cancel the active touch before a finger lifts.
async function cancelGesture(selector) {
  await page.locator(selector).dispatchEvent('pointercancel', { pointerId: 1 });
  await page.mouse.up();
}

try {
  await page.goto(process.argv[2] || 'http://127.0.0.1:5173/');
  await page.waitForFunction(() => window.__monster?.getState().ready);
  await page.locator('.wake').click();
  await page.waitForFunction(() => window.__monster.getState().awake);
  await page.evaluate(async () => {
    const { actions } = window.__monster;
    actions.updateSettings({ hints: false, motion: 'reduce' });
    await actions.newSong('band');
  });

  await visit('songs');
  const jumps = page.locator('.song-jumps button');
  for (const [index, destination] of [[2, '.song-demo'], [0, '.song-new'], [1, '.song-card[data-current]']]) {
    await jumps.nth(index).click();
    const landed = await page.evaluate((selector) => {
      const el = document.activeElement;
      const r = el.getBoundingClientRect();
      return el.matches(selector) && r.top >= 0 && r.bottom <= innerHeight;
    }, destination);
    assert.ok(landed, `Shelf shortcut reaches ${destination}`);
  }
  console.log('PASS  Shelf shortcuts move focus and reveal the chosen group');

  await visit('learn');
  await page.evaluate(() => {
    const { studio } = window.__monster;
    const play = studio.lessonPlay.bind(studio);
    window.tempos = [];
    studio.lessonPlay = (events, options) => {
      window.tempos.push(options.tempo);
      return play(events, options);
    };
  });
  await page.locator('.lesson-card[data-song="hot-cross-buns"]').click();
  await page.locator('.lesson-slow').click();
  await page.getByRole('button', { name: 'Listen again', exact: true }).click();
  // Development StrictMode may play the first demo twice on mount.
  const [normal, slow, replay] = await page.evaluate(() => window.tempos.slice(-3));
  assert.ok(slow < normal && replay === normal);
  console.log('PASS  Slow replay leaves the normal lesson tempo unchanged');

  await visit('blocks');
  const arrangement = () => page.evaluate(() => window.__monster.getState().project.arrangement);
  const before = await arrangement();
  const cell = await page.locator('.block-row[data-monster="bloop"] .block[data-on="true"]').first().boundingBox();
  await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height / 2);
  await page.mouse.down();
  await cancelGesture('.blocks-grid');
  assert.deepEqual(await arrangement(), before);
  await page.mouse.down();
  await page.mouse.move(cell.x - cell.width * 2, cell.y + cell.height / 2, { steps: 7 });
  assert.equal(await page.locator('.block[data-drop="true"]').count(), 1);
  await page.mouse.move(cell.x - cell.width * 2, cell.y + 2 * cell.height, { steps: 6 });
  await page.mouse.up();
  assert.deepEqual(await arrangement(), before);
  console.log('PASS  A cancelled press or off-row drop keeps the blocks in place');

  await visit('paint');
  await page.evaluate(() => {
    window.brushNotes = [];
    window.__monster.bus.onNote((n) => {
      if (n.source === 'live') window.brushNotes.push(n.monster);
    });
  });
  await page.locator('.swatch[data-brush="boom"]').click();
  assert.equal(await page.evaluate(() => window.brushNotes.at(-1)), 'boom');
  const area = await page.locator('.paint-canvas').boundingBox();
  await page.mouse.click(area.x + area.width / 2, area.y + area.height / 2);
  const strokes = () => page.evaluate(() => window.__monster.getState().project.painting.strokes);
  const drawing = await strokes();
  assert.equal(drawing.length, 1);
  await page.locator('.paint-tool').nth(2).click();
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await cancelGesture('.paint-canvas');
  assert.deepEqual(await strokes(), drawing);
  await page.locator('.t-play').click();
  await page.locator('.paint-beats [data-now="true"]').first().waitFor();
  await page.locator('.t-play').click();
  console.log('PASS  Paint previews the selected voice, respects cancellation and follows the beat');

  await page.evaluate(() => window.__monster.actions.setOverlay('parent'));
  await page.locator('.ps-head select').selectOption('ps-songs');
  assert.ok(await page.evaluate(() =>
    document.activeElement.id === 'ps-songs' &&
    document.activeElement.getBoundingClientRect().top > document.querySelector('.ps-head').getBoundingClientRect().bottom
  ));
  await page.keyboard.press('Escape');
  await page.locator('.ps-scrim').waitFor({ state: 'detached' });
  console.log('PASS  Parent Space focuses the chosen section and closes with Escape');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
