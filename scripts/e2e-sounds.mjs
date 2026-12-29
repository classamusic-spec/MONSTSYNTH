// Run against Vite. The microphone and storage in this context are synthetic.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, permissions: ['microphone'], hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(process.argv[2] || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__monster?.getState().ready);
  await page.locator('.wake').tap();
  await page.waitForFunction(() => window.__monster.getState().awake);
  await page.evaluate(() => window.__monster.actions.updateSettings({ ageMode: 'maker', hints: false }));
  const opener = page.locator('.patch-open');
  const hat = page.locator('.tool-costume:visible');
  const picker = page.locator('.sound-picker');
  const cards = picker.locator('.sound-card');
  const active = picker.locator('.sound-card[aria-pressed=true]');
  const done = picker.getByRole('button', { name: 'Done' });
  const state = () => page.evaluate(() => {
    const { project, selectedTrackId, past, transport } = window.__monster.getState();
    const { preset, ...track } = project.tracks.find((t) => t.id === selectedTrackId);
    return { preset, track, transport, history: past.length };
  });
  const initial = await state();
  await hat.tap();
  assert.notEqual((await state()).preset, initial.preset);
  await page.evaluate(() => window.__monster.studio.undo());
  assert.equal((await state()).preset, initial.preset);
  await opener.focus();
  await page.keyboard.press('Enter');
  assert.equal(await active.evaluate((el) => el === document.activeElement), true);
  const axe = new URL('../node_modules/axe-core/axe.min.js', import.meta.url);
  if (existsSync(axe)) {
    await page.addScriptTag({ content: readFileSync(axe, 'utf8') });
    const violations = await picker.evaluate(async (el) => (await window.axe.run(el)).violations.map((v) => v.id));
    assert.deepEqual(violations, []);
  }
  await page.keyboard.press('r');
  await page.keyboard.press('a');
  await page.keyboard.press('2');
  assert.deepEqual(await state(), initial);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const chosen = await state();
  assert.equal(chosen.preset, 'laser-jelly');
  await page.waitForFunction(() => window.__monster.studio.debug().level > 0.001);
  await page.keyboard.press('Space');
  assert.deepEqual(await state(), chosen);
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'detached' });
  assert.ok(await opener.evaluate((el) => el === document.activeElement));
  await page.evaluate(() => window.__monster.studio.undo());
  assert.deepEqual(await state(), initial);
  console.log('PASS  Quick cycle, gallery keyboard shortcuts, focus restoration, replay and undo');

  await page.evaluate(() => {
    const { actions, studio } = window.__monster;
    studio.invite('puff');
    actions.selectTrack(studio.invite('mimic'));
    actions.updateSettings({ micAllowed: true });
  });
  assert.ok(await page.evaluate(() => window.__monster.studio.startVoiceRecording()));
  await opener.tap();
  assert.equal(await picker.count(), 0);
  await page.waitForTimeout(900);
  assert.ok(await page.evaluate(() => window.__monster.studio.finishVoiceRecording(window.__monster.getState().selectedTrackId)));
  assert.ok((await state()).track.sampleId);
  let total = 0;
  for (let i = 1; i <= 6; i++) {
    await page.keyboard.press(String(i));
    const before = await state();
    await opener.tap();
    const count = await cards.count();
    assert.equal(count, i === 1 ? 7 : 6);
    assert.equal(await picker.locator('.monster-svg').count(), count);
    const costumes = picker.locator('[data-costume]');
    assert.equal(await costumes.count(), count - 1);
    assert.ok(await costumes.evaluateAll((nodes) => nodes.every((node) =>
      ['idle', 'sing'].every((mood) => node.querySelector('.portrait-' + mood)?.getAttribute('href')),
    )));
    const sounds = new Set();
    for (let j = 0; j < count; j++) {
      const card = cards.nth(j);
      await card.tap();
      assert.equal(await card.getAttribute('aria-pressed'), 'true');
      assert.equal(await active.count(), 1);
      const next = await state();
      assert.deepEqual(next.track, before.track);
      assert.deepEqual(next.transport, before.transport);
      sounds.add(next.preset);
    }
    assert.equal(sounds.size, count);
    total += count;
    await done.tap();
  }
  assert.equal(total, 37);
  console.log('PASS  All 37 costumes keep the original clips, effects, voice sample and transport');

  await opener.tap();
  const dry = await state();
  for (const name of ['Pulse', 'Orbit', 'Shimmer']) {
    const button = picker.getByRole('button', { name, exact: true });
    await button.tap();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    const wet = await state();
    assert.deepEqual(wet.track, { ...dry.track, fx: { ...dry.track.fx, motion: name.toLowerCase() } });
  }
  await done.tap();
  await page.evaluate(() => window.__monster.studio.undo());
  assert.deepEqual(await state(), dry);
  console.log('PASS  Motion effects retain the recording and undo independently of costume changes');

  await page.keyboard.press('1');
  await page.locator('.t-rec').tap();
  const armed = await state();
  assert.ok(armed.transport.armed || armed.transport.recording);
  await opener.tap();
  await cards.nth(1).tap();
  await done.tap();
  assert.deepEqual((await state()).track, armed.track);
  await page.locator('.t-rec').tap();
  console.log('PASS  Preview does not record notes into an armed loop');

  for (const [width, height] of [[320, 442], [320, 568], [390, 844], [820, 1180], [1024, 768], [667, 375]]) {
    await page.setViewportSize({ width, height });
    const before = await state();
    if (height < 560) {
      const box = await hat.boundingBox();
      const touch = await page.context().newCDPSession(page);
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await picker.waitFor();
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await touch.detach();
    } else {
      const toys = await page.locator('.stage-tools').boundingBox();
      const jam = await page.locator('.jam-button').boundingBox();
      assert.ok(toys.x + toys.width <= jam.x, 'Jam must clear the sound controls at ' + width);
      await opener.tap();
    }
    assert.deepEqual(await state(), before);
    assert.equal(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight), true, 'Gallery fits at ' + width);
    await done.tap();
  }
  assert.deepEqual(errors, []);
  console.log('PASS  Portrait phones, tablet layout and landscape long press');
} finally {
  await browser.close();
}
