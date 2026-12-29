#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to an evidence directory outside the project}"

now_ms() { date +%s%3N; }
timed() {
  local label="$1" start end rc
  shift
  start="$(now_ms)"
  if "$@"; then rc=0; else rc=$?; fi
  end="$(now_ms)"
  printf '[timing] %s: %d ms (exit %d)\n' "$label" "$((end-start))" "$rc" >&2
  return "$rc"
}

[[ "$CAPTURE_URL" == http://* || "$CAPTURE_URL" == https://* ]] || { echo 'CAPTURE_URL must be an HTTP(S) URL.' >&2; exit 1; }
if [[ "$CAPTURE_DIR" == "$PROJECT_DIR" || "$CAPTURE_DIR" == "$PROJECT_DIR/"* ]]; then
  echo 'CAPTURE_DIR must be outside the project source directory.' >&2
  exit 1
fi
timed 'create capture directory' mkdir -p "$CAPTURE_DIR"

# Use the worker's installed Playwright/Chromium, own the browser lifecycle, and
# distinguish transient navigation infrastructure failures (75) from defects (1).
timed 'browser capture' node - "$CAPTURE_URL" "$CAPTURE_DIR" "${HOME:?}/.local/share/omgithub-playwright" <<'NODE'
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [url, output, runtime] = process.argv.slice(2);
const requireFromRuntime = createRequire(join(runtime, 'package.json'));
const { chromium } = requireFromRuntime('playwright');
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'));
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim();
const transient = error => Object.assign(error instanceof Error ? error : new Error(String(error)), { exitCode: 75 });
const timed = async (label, action) => {
  const start = Date.now();
  try { return await action(); }
  finally { console.error(`[timing] ${label}: ${Date.now() - start} ms`); }
};
let browser;
let exitCode = 0;
try {
  browser = await timed('Chromium launch', () => chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(transient));
  for (const view of [
    { name: 'desktop', width: 1440, height: 900, mobile: false },
    { name: 'mobile', width: 390, height: 844, mobile: true },
  ]) {
    const context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
      isMobile: view.mobile,
      hasTouch: view.mobile,
    }).catch(transient);
    const page = await context.newPage().catch(transient);
    page.setDefaultTimeout(20000);
    const pageErrors = [];
    const badResponses = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        badResponses.push(`${response.status()} ${response.url()}`);
      }
    });
    console.log(`Opening exact preview URL for ${view.name}: ${url}`);
    let response;
    try {
      response = await timed(`${view.name} navigation and render`, async () => {
        const result = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
        if (!result) throw transient(new Error('Navigation completed without an HTTP response.'));
        const status = result.status();
        if (status === 408 || status === 429 || status >= 500) {
          throw Object.assign(new Error(`Preview temporarily unavailable (HTTP ${status}).`), { exitCode: 75 });
        }
        if (!result.ok()) throw new Error(`Preview returned HTTP ${status}.`);
        try {
          await page.waitForFunction(() => {
            const game = document.querySelector('body > canvas');
            const brand = document.querySelector('#brand');
            const map = document.querySelector('#map');
            return !!game && game.width > 0 && game.height > 0 && !!brand && !!map;
          }, { timeout: 20000 });
          await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 10000 });
        } catch (error) {
          throw new Error(`Game did not render its WebGL canvas and HUD: ${error.message}`);
        }
        await page.waitForTimeout(1200);
        return result;
      });
      if (pageErrors.length) throw new Error(`Page rendering error: ${pageErrors.join('; ')}`);
      if (badResponses.length) throw new Error(`Preview assets failed: ${badResponses.join('; ')}`);
      await timed(`${view.name} screenshot`, () => page.screenshot({
        path: join(output, `final-${view.name}.png`),
        fullPage: false,
        animations: 'disabled',
        timeout: 30000,
      }).catch(error => {
        if (error.name === 'TimeoutError' || !browser.isConnected()) throw transient(error);
        throw error;
      }));
    } catch (error) {
      if (error.exitCode === 75) throw error;
      if (error.name === 'TimeoutError' || /net::ERR_(?:NAME_NOT_RESOLVED|CONNECTION|TIMED_OUT|TUNNEL_CONNECTION_FAILED|CERT_AUTHORITY_INVALID)/i.test(error.message)) {
        throw transient(error);
      }
      throw error;
    } finally {
      await context.close().catch(error => console.error(`Browser context cleanup failed: ${error.message}`));
    }
  }
} catch (error) {
  console.error(error.stack || error);
  exitCode = error.exitCode || 1;
} finally {
  if (browser) {
    try { await timed('close owned browser', () => browser.close()); }
    catch (error) { console.error(`Could not close the capture browser: ${error.message}`); exitCode ||= 75; }
  }
}
process.exitCode = exitCode;
NODE
