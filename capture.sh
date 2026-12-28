#!/usr/bin/env bash
set -euo pipefail

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node - "$CAPTURE_URL" "$CAPTURE_DIR" <<'NODE'
const { createRequire } = require('node:module');
const { join } = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

(async () => {
  const url = process.argv[2];
  const output = process.argv[3];
  let parsed;
  try { parsed = new URL(url); } catch { console.error(`Invalid CAPTURE_URL: ${url}`); process.exitCode = 1; return; }
  if (!['http:', 'https:'].includes(parsed.protocol)) { console.error('CAPTURE_URL must use HTTP or HTTPS.'); process.exitCode = 1; return; }

  const runtime = join(process.env.HOME || '', '.local/share/omgithub-playwright');
  let chromium, config;
  try {
    const require = createRequire(join(runtime, 'package.json'));
    ({ chromium } = require('playwright'));
    config = JSON.parse(fs.readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'));
  } catch (error) {
    console.error(`Browser setup unavailable: ${error.message}`);
    process.exitCode = 75;
    return;
  }
  if (process.platform === 'linux') {
    try { process.env.DISPLAY ||= ':' + fs.readFileSync(join(runtime, 'display'), 'utf8').trim(); }
    catch (error) { console.error(`Browser display unavailable: ${error.message}`); process.exitCode = 75; return; }
  }

  let browser;
  try {
    try { browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }); }
    catch (error) { console.error(`Browser launch failed: ${error.message}`); process.exitCode = 75; return; }

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(30000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    let response;
    try { response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }); }
    catch (error) { console.error(`Navigation failed: ${error.message}`); process.exitCode = 75; return; }
    if (!response || !response.ok()) {
      const status = response?.status();
      console.error(`Preview navigation returned HTTP ${status || 'no response'}.`);
      process.exitCode = !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1;
      return;
    }

    try {
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas');
        const menu = document.querySelector('#menu');
        return document.readyState === 'complete' && canvas && canvas.width > 0 && canvas.height > 0 && menu && menu.innerText.toLowerCase().includes('jugar');
      }, { timeout: 30000 });
      await page.waitForTimeout(1200);
    } catch (error) {
      console.error(`App did not render expected game content: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    if (pageErrors.length) {
      console.error(`App runtime error: ${pageErrors.join('; ')}`);
      process.exitCode = 1;
      return;
    }
    await page.screenshot({ path: join(output, 'final-desktop.png'), timeout: 30000 });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(output, 'final-mobile.png'), timeout: 30000 });
    console.log(`Captured rendered desktop and mobile views from ${url}`);
  } catch (error) {
    console.error(`Capture failed: ${error.message}`);
    process.exitCode = error.name === 'TimeoutError' || !browser?.isConnected() ? 75 : 1;
  } finally {
    if (browser) {
      try { await browser.close(); }
      catch (error) { console.error(`Could not close capture browser: ${error.message}`); process.exitCode ||= 75; }
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
NODE
