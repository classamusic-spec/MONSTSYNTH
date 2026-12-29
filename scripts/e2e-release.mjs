// Run only against a production preview or published HTTPS site. A disposable
// browser profile exercises the actual controls, with no development hooks.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  const snap = async (name) => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(450);
    await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
  };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== new URL(url).origin) errors.push(r.url());
  });
  page.setDefaultTimeout(9000);
  await page.goto(url, { waitUntil: 'networkidle', timeout: 35000 });
  await page.locator('.wake-btn').waitFor();
  assert.equal(await page.evaluate(() => '__monster' in window), false);
  const entry = await page.locator('script[type=module]').first().getAttribute('src');
  console.log('Production entry', entry);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, { timeout: 30000 });
  await page.locator('.world-choice').nth(1).tap();
  await page.locator('.wake-btn').tap();
  await page.locator('.layout-switch').tap();
  assert.equal(await page.locator('.keys .key').count(), 13);
  const roll = () => page.locator('.surface-flip[aria-label="Open piano roll"]').tap();
  const cell = (pitch, col) => page.locator('.bead-spot[data-step="' + pitch + '"][data-col="' + col + '"]');
  const pitches = [
    [0, 0],
    [1, 0],
    [12, 0],
    [4, 1],
    [6, 2],
    [7, 3],
    [8, 4],
    [5, 5],
    [4, 6],
    [2, 7],
  ];
  await roll();
  assert.equal(await page.locator('[data-grid-row][data-piano]').count(), 13);
  for (const [pitch, col] of pitches) await cell(pitch, col).tap();
  for (const [pitch, col] of pitches) assert.equal(await cell(pitch, col).getAttribute('aria-selected'), 'true');
  await snap('roll-live');
  await page.locator('.roll-range [data-range=Low]').tap();
  await cell(1, 0).tap();
  await page.getByRole('button', { name: 'Undo', exact: true }).tap();
  await page.locator('.roll-range [data-range=All]').tap();
  assert.equal(await cell(1, 0).getAttribute('aria-selected'), 'true');
  await page.setViewportSize({ width: 1180, height: 820 });
  await snap('roll-tablet');
  await page.setViewportSize({ width: 390, height: 844 });
  const dock = (screen) => page.locator('.dock-btn[data-screen=' + screen + ']').tap();
  await dock('learn');
  assert.equal(await page.locator('.lesson-card:not(.lesson-first-beat)').count(), 17);
  await snap('lessons');
  await page.locator('.lesson-filters button').filter({ hasText: 'Rhythm' }).tap();
  await page.locator('.lesson-card').filter({ hasText: 'Robo Bounce' }).tap();
  await page.locator('.lesson').waitFor();
  await snap('robo');
  await page.getByRole('button', { name: 'Other songs' }).tap();
  await dock('songs');
  assert.equal(await page.locator('.song-demo').count(), 9);
  await page.locator('.song-jumps button').last().tap();
  await page.locator('.song-demo').last().scrollIntoViewIfNeeded();
  await snap('album-shelf');
  console.log('PASS 13 rows, simultaneous pitches, undo, zoom, rotation, skills, lesson launch and nine demos');
  if (!process.env.WEBKIT) await context.setOffline(true);
  await page.reload({ waitUntil: 'networkidle', timeout: 25000 });
  assert.equal(await page.locator('.app').getAttribute('data-world'), 'reef');
  await page.locator('.wake-btn').tap();
  await roll();
  for (const [pitch, col] of pitches) assert.equal(await cell(pitch, col).getAttribute('aria-selected'), 'true');
  await page.locator('.t-play[data-playing=false]').tap();
  await page.locator('.t-play[data-playing=true]').tap();
  assert.deepEqual(errors, []);
  console.log('PASS restored piano roll, playback, world and no page errors', process.env.WEBKIT ? 'WebKit' : 'Chromium offline');
} finally {
  await browser.close();
}
