import { chromium } from 'playwright-core';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const APP_URL = process.env.DEMO_APP_URL || 'http://localhost:3000';
const ROOT_DIR = process.cwd();
const DEMO_DIR = path.join(ROOT_DIR, 'demo');
const TMP_DIR = path.join(DEMO_DIR, 'tmp');
const OUTPUT_MP4 = path.join(DEMO_DIR, 'solquant-demo.mp4');

const SCENES = [
  {
    id: '01_intro',
    title: '01 · SolQuant — Solana Trading, CLMM LP & RWA Risk Terminal',
    narration:
      'Welcome to SolQuant, a quantitative trading and risk terminal for Solana built for the CoinGecko Trading and Financial Markets track. SolQuant makes execution drag and tail risk visible before you allocate capital — combining historical CoinGecko OHLCV data, exact concentrated liquidity math, and tokenized real-world asset correlations.'
  },
  {
    id: '02_backtest',
    title: '02 · Fee & Slippage-Explicit DEX Strategy Backtester',
    narration:
      'First is the Strategy Backtester. Users can test SMA crossovers, RSI mean reversion, grid bands, or DCA across Solana assets, tokenized RWAs like PAX Gold and Ondo, or any custom Solana DEX pool address without survivorship bias. Every simulated fill deducts explicit DEX fees and slippage, reporting Net Return, Sharpe Ratio, and underwater drawdown.'
  },
  {
    id: '03_lp_planner',
    title: '03 · Concentrated Liquidity (CLMM) & Impermanent Loss Planner',
    narration:
      'Next is the CLMM LP Planner powered by live Raydium, Meteora, Orca, and PumpSwap pools from CoinGecko Onchain. Adjusting the lower and upper price bounds updates capital efficiency, concentrated APR, break-even days, and an exact Impermanent Loss curve versus holding across minus sixty to plus one hundred twenty percent price shocks.'
  },
  {
    id: '04_rwa_risk',
    title: '04 · Crypto & Tokenized RWA Correlation Matrix and Stress Test',
    narration:
      'On the RWA Risk tab, SolQuant computes ninety-day volatility, max drawdown, ninety-five percent daily Value at Risk, and a six-by-six Pearson correlation matrix comparing SOL, JUP, BONK, and RAY against tokenized gold PAXG and Ondo. Portfolio sliders stress-test how an RWA hedge cushions a forty or sixty percent crypto drawdown.'
  },
  {
    id: '05_trade_blink',
    title: '05 · Solana Actions v2 Quant Signal Blink & Memo Attestation',
    narration:
      'Finally, SolQuant exposes a live Solana Actions version two Blink endpoint. Traders can inspect the Actions JSON, share signal cards on X or Dialect, and sign an unsigned Solana Memo transaction recording their backtested risk plan on-chain.'
  },
  {
    id: '06_wrapup',
    title: '06 · CoinGecko Pro/Public Integration & Open-Source Build',
    narration:
      'Supporting CoinGecko Pro, Analyst, Demo, and public endpoints with server-side key isolation, SolQuant puts institutional-grade backtesting and risk math in every Solana trader wallet. Try SolQuant today.'
  }
];

function ensureCleanTmp() {
  fs.mkdirSync(DEMO_DIR, { recursive: true });
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
}

function generateSceneWav(scene) {
  const wavPath = path.join(TMP_DIR, `${scene.id}.wav`);
  const textEscaped = scene.narration.replace(/'/g, "''");
  const wavEscaped = wavPath.replace(/'/g, "''");
  const psScript = `
    Add-Type -AssemblyName System.Speech
    $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $voices = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }
    if ($voices -contains 'Microsoft Zira Desktop') {
      $synth.SelectVoice('Microsoft Zira Desktop')
    } elseif ($voices -contains 'Microsoft David Desktop') {
      $synth.SelectVoice('Microsoft David Desktop')
    }
    $synth.Rate = 0
    $synth.Volume = 100
    $synth.SetOutputToWaveFile('${wavEscaped}')
    $synth.Speak('${textEscaped}')
    $synth.Dispose()
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
  return wavPath;
}

function getDurationSeconds(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  return parseFloat(out);
}

function buildSilenceWav(durationSec, outPath) {
  execFileSync(
    'ffmpeg',
    ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=22050:cl=mono', '-t', durationSec.toFixed(3), '-acodec', 'pcm_s16le', outPath],
    { stdio: 'pipe' }
  );
}

function concatAudioWithPauses(wavInfos) {
  const pauseSec = 0.65;
  const pausePath = path.join(TMP_DIR, 'pause.wav');
  buildSilenceWav(pauseSec, pausePath);

  const listPath = path.join(TMP_DIR, 'audio_list.txt');
  const lines = [];
  let cursor = 0;
  const timeline = [];

  wavInfos.forEach((info, idx) => {
    const start = cursor;
    lines.push(`file '${info.wavPath.replace(/\\/g, '/')}'`);
    cursor += info.duration;
    if (idx < wavInfos.length - 1) {
      lines.push(`file '${pausePath.replace(/\\/g, '/')}'`);
      cursor += pauseSec;
    }
    timeline.push({ ...info, startSec: start, endSec: cursor });
  });

  fs.writeFileSync(listPath, lines.join('\n'), 'utf8');
  const masterWav = path.join(TMP_DIR, 'narration.wav');
  execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', masterWav], { stdio: 'pipe' });
  return { masterWav, timeline, totalDuration: cursor };
}

function writeSrtFile(timeline) {
  const srtPath = path.join(TMP_DIR, 'chapters.srt');
  const fmt = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.round((sec - Math.floor(sec)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };
  const blocks = timeline.map((t, i) => `${i + 1}\n${fmt(t.startSec)} --> ${fmt(t.endSec)}\n${t.title}\n`);
  fs.writeFileSync(srtPath, blocks.join('\n'), 'utf8');
  return srtPath;
}

async function prewarm() {
  console.log('Pre-warming SolQuant API endpoints...');
  await Promise.all([
    fetch(`${APP_URL}/api/backtest?asset=solana&strategy=sma_crossover&days=90&capital=10000&feeBps=25&slippageBps=30`),
    fetch(`${APP_URL}/api/backtest?asset=solana&strategy=rsi_mean_reversion&days=90&capital=10000&feeBps=25&slippageBps=30`),
    fetch(`${APP_URL}/api/lp-pools`),
    fetch(`${APP_URL}/api/rwa-risk`),
    fetch(`${APP_URL}/api/actions/trade`)
  ].map((p) => p.catch(() => null)));
}

async function smoothScroll(page, targetY, ms = 1200) {
  await page.evaluate(async ({ y, d }) => {
    const startY = window.scrollY;
    const diff = y - startY;
    const t0 = performance.now();
    await new Promise((res) => {
      function step(now) {
        const p = Math.min(1, (now - t0) / d);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        window.scrollTo(0, startY + diff * eased);
        if (p < 1) requestAnimationFrame(step);
        else res();
      }
      requestAnimationFrame(step);
    });
  }, { y: targetY, d: ms });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function holdUntil(startMs, targetEndSec) {
  const wait = Math.max(0, (targetEndSec - (Date.now() - startMs) / 1000) * 1000);
  if (wait > 0) await sleep(wait);
}

async function main() {
  ensureCleanTmp();
  await prewarm();

  const wavInfos = SCENES.map((s) => {
    const wavPath = generateSceneWav(s);
    const duration = getDurationSeconds(wavPath);
    console.log(`  - ${s.id}: ${duration.toFixed(2)}s`);
    return { ...s, wavPath, duration };
  });

  const { masterWav, timeline, totalDuration } = concatAudioWithPauses(wavInfos);
  console.log(`Total narration duration: ${totalDuration.toFixed(2)}s`);
  if (totalDuration >= 178) throw new Error(`Narration too long (${totalDuration.toFixed(2)}s)`);

  const srtPath = writeSrtFile(timeline);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: TMP_DIR, size: { width: 1920, height: 1080 } }
  });
  const page = await context.newPage();
  const video = page.video();

  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Net Strategy Equity vs Buy', { timeout: 25000 });
  await sleep(1000);

  const startMs = Date.now();

  // Scene 1
  await smoothScroll(page, 180, 1200);
  await holdUntil(startMs, timeline[0].endSec);

  // Scene 2: Backtester strategy switch & execution ledger
  await smoothScroll(page, 0, 700);
  await page.selectOption('[data-strategy-select="true"]', 'rsi_mean_reversion');
  await sleep(2500);
  await smoothScroll(page, 520, 1500);
  await sleep(4500);
  await smoothScroll(page, 950, 1400);
  await holdUntil(startMs, timeline[1].endSec);

  // Scene 3: CLMM LP Planner
  await smoothScroll(page, 0, 600);
  await page.click('[data-tab="lp"]');
  await page.waitForSelector('text=CLMM LP Position vs HODL', { timeout: 15000 });
  await sleep(3000);
  await smoothScroll(page, 420, 1600);
  await sleep(5000);
  await smoothScroll(page, 0, 800);
  await holdUntil(startMs, timeline[2].endSec);

  // Scene 4: RWA Risk & Correlation Matrix
  await page.click('[data-tab="rwa"]');
  await page.waitForSelector('text=90-Day Pearson Correlation Matrix', { timeout: 15000 });
  await sleep(3000);
  await smoothScroll(page, 520, 1600);
  await sleep(5000);
  await smoothScroll(page, 0, 800);
  await holdUntil(startMs, timeline[3].endSec);

  // Scene 5: Trade Blink
  await page.click('[data-tab="blink"]');
  await page.waitForSelector('text=Live Blink Preview', { timeout: 15000 });
  await sleep(2500);
  const jsonBtn = page.getByRole('button', { name: /Inspect Actions JSON/i });
  if ((await jsonBtn.count()) > 0) await jsonBtn.click();
  await holdUntil(startMs, timeline[4].endSec);

  // Scene 6: Wrap-up
  await page.click('[data-tab="backtest"]');
  await smoothScroll(page, 0, 600);
  await holdUntil(startMs, timeline[5].endSec + 1.2);

  await context.close();
  const rawWebm = await video.path();
  await browser.close();

  const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
  const subtitleFilter = `subtitles='${escapedSrt}':force_style='FontName=Arial,FontSize=15,PrimaryColour=&H00F1F5F9,BackColour=&H9906090F,BorderStyle=3,Outline=1,Shadow=0,MarginV=22,Alignment=2'`;

  const res = spawnSync(
    'ffmpeg',
    [
      '-y', '-i', rawWebm, '-i', masterWav,
      '-filter_complex', `[0:v]scale=1920:1080:flags=lanczos,${subtitleFilter}[v];[1:a]loudnorm=I=-16:TP=-1.5:LRA=11[a]`,
      '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '30', '-crf', '20', '-preset', 'medium',
      '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart',
      OUTPUT_MP4
    ],
    { stdio: 'inherit' }
  );
  if (res.status !== 0) throw new Error(`ffmpeg exited ${res.status}`);

  console.log(`DONE! Final video: ${OUTPUT_MP4} (${getDurationSeconds(OUTPUT_MP4).toFixed(2)}s)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
