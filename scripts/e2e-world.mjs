// Run against the dev server, static build or a file:// standalone build.
// By default exercise fallback and live rendering in Chromium, even on CI
// machines with only a software GPU. WEBKIT=1 uses WebKit's native driver.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = process.env.WEBKIT ? await webkit.launch() : await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  for (const mode of ['fallback', 'live']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin) errors.push(r.url());
    });
    await page.addInitScript(({ fallback, force }) => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        if (kind === 'webgl2') {
          if (fallback) return null;
          if (force) options = { ...options, failIfMajorPerformanceCaveat: false };
        }
        return get.call(this, kind, options);
      };
    }, { fallback: mode === 'fallback', force: !process.env.WEBKIT });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.locator('.wake-btn').waitFor();
    const dev = await page.evaluate(() => !!window.__monster);
    const checkRenderer = async (selector) => {
      const element = page.locator(selector);
      if (mode === 'live') {
        await page.locator(selector + '[data-live]').waitFor({ timeout: 8000 });
        assert.ok(await element.locator('.live-band').evaluate((c) => c.width > 600 && c.height > 100));
      } else {
        assert.equal(await element.getAttribute('data-live'), null);
        assert.equal(await element.locator('.m-body').first().evaluate((e) => getComputedStyle(e).opacity), '1');
      }
    };
    await checkRenderer('.wake');
    assert.equal(await page.locator('.performer .portrait-idle').count(), 6);
    for (const world of ['reef', 'canyon', 'valley']) {
      const choice = page.locator('.world-choice').filter({ has: page.locator('.vista-' + world) });
      await choice.click();
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.app').getAttribute('data-world'), world);
      assert.equal(await page.locator('.app').getAttribute('data-awake'), 'false');
    }
    await page.locator('.wake').click();
    await page.locator('.app[data-awake=true]').waitFor();
    if (dev) await page.evaluate(() => window.__monster.actions.updateSettings({ hints: false }));
    await checkRenderer('.stage');
    assert.equal(await page.locator('.pod').count(), 4);
    if (dev) assert.equal(await page.evaluate(() => window.__monster.studio.debug().state), 'running');
    for (const world of ['reef', 'canyon', 'valley']) {
      await page.locator('.change-world').click();
      await page.locator('.vista-' + world + '[data-active="true"]').waitFor();
    }
    const volume = () => page.locator('.volume-toggle').getAttribute('aria-label');
    const initial = await volume();
    await page.locator('.volume-toggle').click();
    assert.equal(await volume(), 'Sound on');
    await page.locator('.volume-toggle').click();
    assert.equal(await volume(), initial);
    await page.keyboard.down('a');
    await page.keyboard.down('f');
    assert.equal(await page.locator('.key[data-keyboard=true]').count(), 2);
    await page.keyboard.up('f');
    await page.keyboard.up('a');
    assert.equal(await page.locator('.key[data-keyboard=true]').count(), 0);
    // Check the tone actually reaching Studio during a held note.
    if (dev) await page.evaluate(() => {
      const studio = window.__monster.studio;
      const move = studio.move.bind(studio);
      window.tones = [];
      studio.move = (id, patch) => {
        window.tones.push(patch.tone);
        return move(id, patch);
      };
    });
    const r = await page.locator('.keys').boundingBox();
    const x = r.x + r.width / 16;
    await page.mouse.move(x, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, r.y + 6);
    const tone = () => page.locator('.key-tone').evaluate((el) => parseFloat(el.style.transform.split('(')[1]));
    assert.ok((await tone()) < -40);
    await page.mouse.move(x, r.y + r.height - 6);
    assert.ok((await tone()) > 40);
    await page.mouse.up();
    assert.equal(await page.locator('.key-tone').count(), 0);
    if (dev) assert.ok(await page.evaluate(() => Math.max(...window.tones) > .8 && Math.min(...window.tones) < -.8));
    if (dev) assert.equal(await page.evaluate(() => window.__monster.studio.debug().live), 0);
    await page.locator('.jam-button').click();
    await page.locator('.t-play[data-playing=true]').waitFor();
    await page.locator('.t-play').click();
    await page.locator('.stage-tools .tool-costume').click();
    await page.locator('.pod[data-selected=true] .m-accessory').waitFor({ timeout: 3500 });
    await checkRenderer('.stage');
    await page.locator('.dock-btn[data-screen="songs"]').click();
    await page.locator('.song-band').waitFor();
    assert.equal(await page.locator('.live-band').count(), 0);
    await page.locator('.dock-btn[data-screen="lab"]').click();
    await checkRenderer('.stage');
    await page.locator('.corner-tr').click();
    await page.locator('.quiz').waitFor({ timeout: 3500 });
    assert.deepEqual(errors, []);
    console.log('PASS', mode, 'splash, Lab, worlds, volume, chords, touch expression, Jam, costume, navigation, parent gate');
    await page.close();
  }
} finally {
  await browser.close();
}
