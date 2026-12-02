import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const APP_URL = process.env.DEMO_APP_URL || 'http://localhost:3000';
const OUT_DIR = path.join(process.cwd(), 'demo', 'tmp');

async function verifyEndpoints() {
  const checks = [
    {
      name: 'backtest_sol',
      url: '/api/backtest?asset=solana&strategy=sma_crossover&days=90&capital=10000&feeBps=25&slippageBps=30',
      method: 'GET'
    },
    { name: 'lp_pools', url: '/api/lp-pools', method: 'GET' },
    { name: 'rwa_risk', url: '/api/rwa-risk', method: 'GET' },
    { name: 'actions_manifest', url: '/actions.json', method: 'GET' },
    { name: 'blink_get', url: '/api/actions/trade', method: 'GET' },
    {
      name: 'blink_post',
      url: '/api/actions/trade?strategy=sma_crossover',
      method: 'POST',
      body: { account: 'FkaLnX17cXZGyeu3kZGdHCNdFMJJzBrPPYVvd18B3MZp' }
    }
  ];

  for (const c of checks) {
    const res = await fetch(`${APP_URL}${c.url}`, {
      method: c.method,
      headers: c.body ? { 'Content-Type': 'application/json' } : undefined,
      body: c.body ? JSON.stringify(c.body) : undefined
    });
    const text = await res.text();
    const json = JSON.parse(text);
    if (!res.ok) throw new Error(`${c.name} failed ${res.status}: ${text.slice(0, 200)}`);

    if (c.name === 'backtest_sol') {
      console.log(
        `[PASS] backtest_sol: bars=${json.result?.barsCount} net=${json.result?.netReturnPct}% sharpe=${json.result?.sharpeRatio}`
      );
    } else if (c.name === 'lp_pools') {
      console.log(`[PASS] lp_pools: ${json.pools?.length} Solana pools`);
    } else if (c.name === 'rwa_risk') {
      console.log(`[PASS] rwa_risk: ${json.assets?.length} assets in correlation matrix`);
    } else if (c.name === 'blink_post') {
      if (!json.transaction) throw new Error('blink_post missing transaction');
      console.log(`[PASS] blink_post: txLen=${json.transaction.length}`);
    } else {
      console.log(`[PASS] ${c.name}: ok`);
    }
  }
}

async function verifyUiAndScreenshots() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const consoleErrors = [];
  const pageErrors = [];

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Net Strategy Equity vs Buy', { timeout: 25000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'ui_backtest.png') });

  await page.click('[data-tab="lp"]');
  await page.waitForSelector('text=CLMM LP Position vs HODL', { timeout: 25000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'ui_lp.png') });

  await page.click('[data-tab="rwa"]');
  await page.waitForSelector('text=90-Day Pearson Correlation Matrix', { timeout: 25000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'ui_rwa.png') });

  await page.click('[data-tab="blink"]');
  await page.waitForSelector('text=Live Blink Preview', { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'ui_blink.png') });

  await browser.close();
  console.log(`Console errors: ${consoleErrors.length}`, consoleErrors);
  console.log(`Page errors: ${pageErrors.length}`, pageErrors);
  if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join('; ')}`);
}

await verifyEndpoints();
await verifyUiAndScreenshots();
console.log('ALL SOLQUANT VERIFICATION CHECKS PASSED');
