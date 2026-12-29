// Run with the Vite dev server up after changes to the sculpt. Small stickers
// and browsers without WebGL use these poses from the same meshes as the Lab.
// Usage: node scripts/render-portraits.mjs [url] [--missing]
import { chromium } from 'playwright';
import { writeFile, mkdir, readdir } from 'node:fs/promises';

const url = process.argv.slice(2).find((arg) => arg !== '--missing') ?? 'http://127.0.0.1:5173/';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });
  await page.route('**/portrait-studio', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await page.goto(new URL('/portrait-studio', url).href);
  // For newly added voices, keep previously approved renders untouched.
  const existing = process.argv.includes('--missing')
    ? await readdir('src/assets/costumes').catch(() => [])
    : null;
  const portraits = await page.evaluate(async (existing) => {
    const { sculpt } = await import('/src/ui/monsters/sculpt/index.ts');
    const { ALL_MONSTERS, MONSTERS } = await import('/src/model/monsters.ts');
    const { WebGLRenderer, OrthographicCamera, Scene } = await import('/node_modules/three/build/three.module.js');
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    // Supersample the fine iris fibres, fur and finger contours. Retain the
    // same logical dimensions and transparent edge as the in-app stickers.
    const size = 400;
    renderer.setSize(size * 2, size * 2);
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const ctx = sprite.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const camera = new OrthographicCamera(-1.03, 1.03, 1.03, -1.03, 0.1, 20);
    camera.position.z = 5;
    const scene = new Scene();
    const result = {};
    function render(kind, accessory, name, moods, outputSize) {
      const actor = sculpt(kind, accessory);
      sprite.width = sprite.height = outputSize;
      ctx.imageSmoothingQuality = 'high';
      scene.add(actor.root);
      for (const mood of moods) {
        actor.pose({
          time: 2,
          x: 0,
          y: 0,
          blink: 0,
          sing: Number(mood === 'sing'),
          happy: mood === 'happy',
          sleeping: mood === 'sleep',
          reduced: false,
        });
        renderer.render(scene, camera);
        ctx.clearRect(0, 0, outputSize, outputSize);
        ctx.drawImage(renderer.domElement, 0, 0, outputSize, outputSize);
        if (!ctx.getImageData(outputSize / 2, outputSize / 2, 1, 1).data[3]) throw new Error('Empty portrait for ' + kind);
        result[name + '-' + mood] = sprite.toDataURL('image/webp', outputSize === size ? 0.93 : 0.87).split(',')[1];
      }
      scene.remove(actor.root);
    }
    for (const kind of ALL_MONSTERS) {
      if (!existing) render(kind, 'none', 'portraits/' + kind, ['idle', 'sleep', 'sing', 'happy'], size);
      // The gallery previews the real wearable, including its occlusion and
      // materials. A device only decodes the chosen performer's options.
      for (const preset of MONSTERS[kind].presets) {
        if (existing?.includes(preset.id + '-idle.webp') && existing.includes(preset.id + '-sing.webp')) continue;
        if (preset.accessory !== 'none') render(kind, preset.accessory, 'costumes/' + preset.id, ['idle', 'sing'], 256);
      }
    }
    renderer.dispose();
    return result;
  }, existing);
  if (failures.length) throw new Error(failures.join('\n'));
  await mkdir('src/assets/portraits', { recursive: true });
  await mkdir('src/assets/costumes', { recursive: true });
  for (const [name, data] of Object.entries(portraits)) {
    await writeFile('src/assets/' + name + '.webp', Buffer.from(data, 'base64'));
  }
} finally {
  await browser.close();
}
