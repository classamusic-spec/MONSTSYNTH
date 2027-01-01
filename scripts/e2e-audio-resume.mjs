// Run against Vite dev. Set WEBKIT=1 for Playwright WebKit. Exercise a real
// audio graph and touch gestures, simulating only OS events and failed resumes.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__monster?.getState().ready);
  const wake = async () => {
    await page.locator('.wake').tap();
    await page.waitForFunction(() => window.__monster.getState().awake && window.__monster.studio.debug().state === 'running');
  };
  await wake();
  await page.evaluate(() => {
    const { getState, studio } = window.__monster;
    studio.startRecording();
    studio.press(getState().project.tracks.find((t) => t.monster === 'bloop').id, 2);
  });
  await page.waitForFunction(() => {
    const { getState, studio } = window.__monster;
    return getState().transport.recording && studio.debug().live === 1 && studio.debug().level > 0;
  });
  await page.evaluate(() => window.__monster.studio.audioContext.suspend());
  await page.locator('.wake').waitFor();
  assert.deepEqual(await page.evaluate(() => {
    const { getState, studio } = window.__monster;
    const { live, held, playing } = studio.debug();
    return [live, held, playing, getState().transport.recording];
  }), [0, 0, false, false]);
  console.log('PASS  A visible audio interruption ends the take and releases held keys');

  // Safari may deny one resume while another app has the audio session.
  assert.equal(await page.evaluate(async () => {
    const { studio } = window.__monster;
    const ctx = studio.audioContext;
    Object.defineProperty(ctx, 'state', { configurable: true, value: 'interrupted' });
    ctx.resume = () => Promise.reject(new DOMException('Audio unavailable', 'NotAllowedError'));
    const result = await studio.wake();
    delete ctx.resume;
    delete ctx.state;
    return result;
  }), false);
  assert.equal(await page.evaluate(() => window.__monster.getState().awake), false);
  await wake();
  await page.waitForFunction(() => window.__monster.studio.debug().level > 0);
  console.log('PASS  A failed resume leaves a tappable play button and the next tap makes sound');

  await page.evaluate(() => {
    const { studio } = window.__monster;
    studio.lessonPlay([], { tempo: 90, lengthBeats: 8, key: 0 });
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await page.evaluate(() => window.__monster.studio.lessonPlaying), false);
  await page.evaluate(async () => {
    await window.__monster.studio.audioContext.suspend();
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('.wake').waitFor();
  // A delayed success from before entering Safari's page cache must not wake
  // the app or sound a second greeting after returning.
  assert.equal(await page.evaluate(async () => {
    const { studio } = window.__monster;
    const ctx = studio.audioContext;
    let finish;
    Object.defineProperty(ctx, 'state', { configurable: true, value: 'interrupted' });
    ctx.resume = () => new Promise((resolve) => { finish = resolve; });
    const late = studio.wake();
    window.dispatchEvent(new Event('pagehide'));
    Object.defineProperty(ctx, 'state', { value: 'running' });
    finish();
    const result = await late;
    delete ctx.resume;
    delete ctx.state;
    window.dispatchEvent(new Event('pageshow'));
    return result;
  }), false);
  await wake();
  console.log('PASS  Backgrounding stops lessons and invalidates pending wake-ups');
  // Use a synthetic media stream, never the device microphone.
  assert.equal(await page.evaluate(async () => {
    const { studio, actions } = window.__monster;
    const { stream } = studio.audioContext.createMediaStreamDestination();
    navigator.mediaDevices.getUserMedia = async () => stream;
    actions.updateSettings({ micAllowed: true });
    let recorder;
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function () {
      recorder = this;
      return start.call(this);
    };
    if (!(await studio.startVoiceRecording())) return false;
    const stopped = new Promise((resolve) => recorder.addEventListener('stop', resolve, { once: true }));
    recorder.stop();
    await stopped;
    const take = await Promise.race([studio.finishVoiceRecording('mimic'), new Promise((resolve) => setTimeout(resolve, 1500))]);
    return take === false && !studio.micBusy && stream.getTracks().every((track) => track.readyState === 'ended');
  }), true);
  console.log('PASS  A microphone interruption before finger-up releases the stream');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
