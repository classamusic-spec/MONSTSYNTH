// Run with the Vite dev server up after changes to the sculpt. Small stickers
// and browsers without WebGL use these poses from the same meshes as the Lab.
import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.route('**/portrait-studio', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await page.goto(new URL('/portrait-studio', process.argv[2] || 'http://127.0.0.1:5173/').href);
  const portraits = await page.evaluate(async () => {
    const { sculpt } = await import('/src/ui/monsters/sculpt/index.ts');
    const { ALL_MONSTERS } = await import('/src/model/monsters.ts');
    const { WebGLRenderer, OrthographicCamera, Scene } = await import('/node_modules/three/build/three.module.js');
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(400, 400);
    const camera = new OrthographicCamera(-1.03, 1.03, 1.03, -1.03, .1, 20);
    camera.position.z = 5;
    const scene = new Scene();
    const result = {};
    for (const kind of ALL_MONSTERS) {
      const actor = sculpt(kind);
      scene.add(actor.root);
      for (const mood of ['idle', 'sleep', 'sing', 'happy']) {
        actor.pose({
          time: 2, x: 0, y: 0, blink: 0, sing: Number(mood === 'sing'),
          happy: mood === 'happy', sleeping: mood === 'sleep', reduced: false,
        });
        renderer.render(scene, camera);
        result[kind + '-' + mood] = renderer.domElement.toDataURL('image/webp', .93).split(',')[1];
      }
      scene.remove(actor.root);
    }
    return result;
  });
  await mkdir('src/assets/portraits', { recursive: true });
  for (const [name, data] of Object.entries(portraits)) {
    await writeFile('src/assets/portraits/' + name + '.webp', Buffer.from(data, 'base64'));
  }
} finally {
  await browser.close();
}
