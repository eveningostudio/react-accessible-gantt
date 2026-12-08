// Captures the README screenshots and the keyboard GIF from the built Storybook.
// Usage: npm run build-storybook && node scripts/capture-media.mjs  (needs ffmpeg for the GIF)
// Key presses must happen one after another, so awaiting in loops is intended here.
/* oxlint-disable no-await-in-loop */
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const root = join(import.meta.dirname, '..');
const staticDir = join(root, 'storybook-static');
const outDir = join(root, 'docs/images');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

if (!existsSync(staticDir)) throw new Error('Run `npm run build-storybook` first.');

const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(
    /^(\.\.[/\\])+/,
    '',
  );
  const file = join(staticDir, path.endsWith('/') ? `${path}index.html` : path);
  if (!file.startsWith(staticDir) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/iframe.html?viewMode=story&id=gantt--`;

const browser = await chromium.launch();
const viewport = { width: 1280, height: 600 };

async function shot(story, file, { colorScheme = 'light', keys = [] } = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, colorScheme });
  await page.goto(base + story);
  await page.locator('.rag').first().waitFor();
  for (const key of keys) await page.keyboard.press(key);
  await page.waitForTimeout(200);
  await page.locator('#storybook-root').screenshot({ path: join(outDir, file) });
  await page.close();
  console.log(`docs/images/${file}`);
}

await shot('default', 'chart-light.png');
await shot('dark-theme', 'chart-dark.png', { colorScheme: 'dark' });
await shot('table-view', 'table-view.png');
await shot('day-zoom', 'day-zoom-focus.png', {
  keys: [
    'Tab',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'End',
  ],
});

// Keyboard walkthrough, recorded as video and converted to GIF.
const videoDir = mkdtempSync(join(tmpdir(), 'rag-video-'));
const context = await browser.newContext({
  viewport: { width: 1100, height: 520 },
  recordVideo: { dir: videoDir, size: { width: 1100, height: 520 } },
});
const page = await context.newPage();
await page.goto(`${base}selection`);
await page.locator('.rag').first().waitFor();
await page.waitForTimeout(600);
const steps = [
  'Tab',
  'ArrowDown',
  'ArrowDown',
  'ArrowRight',
  'ArrowRight',
  'End',
  'ArrowDown',
  'ArrowDown',
  ' ',
  'Home',
  'ArrowUp',
  'ArrowUp',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
];
for (const key of steps) {
  await page.keyboard.press(key);
  await page.waitForTimeout(550);
}
await page.waitForTimeout(800);
await context.close();
const video = join(videoDir, readdirSync(videoDir)[0]);
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  video,
  '-vf',
  'fps=10,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer',
  join(outDir, 'keyboard.gif'),
]);
rmSync(videoDir, { recursive: true });
console.log('docs/images/keyboard.gif');

await browser.close();
server.close();
