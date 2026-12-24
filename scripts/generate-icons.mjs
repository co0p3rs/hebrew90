// Renders the original SVG logo to PNG icons for the PWA manifest using Playwright's Chromium.
// Usage: npm run icons
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const targets = [
  { file: 'icon-192.png', size: 192, pad: 0 },
  { file: 'icon-512.png', size: 512, pad: 0 },
  { file: 'apple-touch-icon.png', size: 180, pad: 0, bg: '#0c9b48' },
  // Maskable: content inside the 80% safe zone on a full-bleed background.
  { file: 'icon-maskable-512.png', size: 512, pad: 0.12, bg: '#0c9b48' },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  const inner = Math.round(t.size * (1 - t.pad * 2));
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;width:${t.size}px;height:${t.size}px;display:flex;align-items:center;justify-content:center;background:${t.bg ?? 'transparent'}">
      <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`,
  );
  const buf = await page.screenshot({
    omitBackground: !t.bg,
    clip: { x: 0, y: 0, width: t.size, height: t.size },
  });
  await writeFile(new URL(`../public/icons/${t.file}`, import.meta.url), buf);
  console.log('wrote', t.file);
}
await browser.close();
