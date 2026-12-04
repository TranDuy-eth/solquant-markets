# SolQuant — Solana DEX Strategy Backtester, CLMM LP & RWA Risk Terminal

[![CI](https://github.com/TranDuy-eth/solquant-markets/actions/workflows/ci.yml/badge.svg)](https://github.com/TranDuy-eth/solquant-markets/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**For judges:** [Judge guide (`JUDGES.md`)](JUDGES.md) · [Live app](https://solquant-markets.vercel.app)

> **Built for "Long Tail: A CoinGecko API Hackathon on Solana" (Track 3: Trading & Financial Markets)**

Numbers must be right and risk must be visible. **SolQuant** equips Solana traders, liquidity providers, and DAO treasuries with transparent, fee-and-slippage-explicit strategy backtesting, exact concentrated liquidity Impermanent Loss modeling, and Crypto + Tokenized RWA correlation stress-testing powered by the **CoinGecko API**.

---

## Key Quantitative Modules

1. **DEX & RWA Strategy Backtester (Fee & Slippage Explicit)**
   - Run **SMA 7/21 Crossover**, **RSI (14) Mean Reversion**, **10d Rolling Grid**, and **Weekly DCA** across historical CoinGecko daily market series (`SOL`, `JUP`, `BONK`, `RAY`, `WIF`, `PYTH`, `PAXG`, `ONDO`) **or any custom Solana DEX pool address** (zero survivorship bias — works on live and historical long-tail pools).
   - Deducts explicit DEX fee + slippage (in bps) on every trade fill and outputs **Net Return**, **Buy & Hold Alpha**, **Fee + Slippage Drag ($)**, **Annualized Sharpe Ratio**, **Max Drawdown**, and full trade ledger.

2. **Solana CLMM Liquidity & Impermanent Loss Planner**
   - Pulls live Raydium, Meteora, Orca, and PumpSwap pools from CoinGecko Onchain (`TVL`, `24h Volume`, `Price`).
   - Uses closed-form concentrated liquidity equations to compute **Capital Efficiency Multiplier**, **Concentrated Est. APR**, **Edge IL Break-Even Days**, and a full **LP Value vs HODL Curve** across `-60%` to `+120%` price shocks.

3. **Crypto & Tokenized RWA Risk, VaR & Correlation Matrix**
   - Evaluates 90-day Return, Annualized Volatility, Max Drawdown, Historical Daily 95% VaR, and a live **6×6 Pearson Correlation Matrix** comparing Solana assets against tokenized RWAs (**PAXG Tokenized Gold** & **ONDO**).
   - Interactive **Portfolio Stress-Test Simulator** quantifying `-40%` and `-60%` crash survivability with RWA hedging.

4. **Solana Actions v2 / Quant Signal Blink & Memo Attestation**
   - Anchor strategy backtest snapshots on-chain via **Solana Memo Program**, or share live signal cards on X/Dialect via `/actions.json` and `/api/actions/trade`.

---

## CoinGecko API Endpoints Used
- `GET /coins/{id}/market_chart?vs_currency=usd&days=90&interval=daily`
- `GET /onchain/networks/solana/pools?include=base_token&page=1`
- `GET /onchain/networks/solana/trending_pools?include=base_token&page=1`
- `GET /onchain/networks/solana/pools/{pool}/ohlcv/day?aggregate=1&limit=90`

Supports **CoinGecko Pro/Analyst API** (`x-cg-pro-api-key`), **CoinGecko Demo API** (`x-cg-demo-api-key`), and clean public fallback with strict server-side key isolation.

---

## Local Setup & Run Instructions

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
