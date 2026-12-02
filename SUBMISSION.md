# Superteam Earn Submission Kit — SolQuant (Track 3: Trading & Financial Markets)

Copy and paste directly into the **Long Tail: Build on Solana with CoinGecko Data** submission form for the **Trading & Financial Markets** track.

---

### 1. Project name and one-line pitch `*`
```text
SolQuant — A Solana quantitative trading and risk terminal featuring fee-and-slippage-explicit strategy backtesting (including custom DEX pools), closed-form CLMM Impermanent Loss modeling, and Crypto + Tokenized RWA correlation stress-testing powered by CoinGecko.
```

### 2. What role does Coingecko API play in your project? `*`
```text
CoinGecko supplies all historical, DEX pool, and tokenized RWA market data inside SolQuant. We use /coins/{id}/market_chart (90-day daily series) for multi-asset strategy backtesting, annualized volatility, 95% historical daily VaR, and a live 6x6 Pearson correlation matrix across SOL, JUP, BONK, RAY, PAXG (Tokenized Gold), and ONDO; plus CoinGecko Onchain endpoints (/networks/solana/pools, /trending_pools, and /pools/{address}/ohlcv/day) for live CLMM pool selection and zero-survivorship-bias custom Solana DEX pool backtests. All API keys remain strictly server-side with Pro/Analyst, Demo, and public fallback support.
```

### 3. How does your project use Solana? `*`
```text
SolQuant integrates Solana across three components: (1) Zero-survivorship-bias backtesting directly on any Solana DEX pool address via CoinGecko Onchain pool OHLCV + live Raydium, Meteora, Orca, and PumpSwap CLMM pool planning; (2) Wallet Standard support (Phantom/Solflare) enabling traders to sign an on-chain Solana Memo Program transaction attesting their verified strategy metrics and execution-cost assumptions; and (3) A native Solana Actions v2.1.3 / Blink endpoint (/actions.json and /api/actions/trade) so traders on X or Dialect can inspect live backtest metrics and anchor risk snapshots on-chain.
```

### 4. Team members' X handles `*`
Fill in your X handle (e.g., `@your_x_handle`).

### 5. Any feedback on building with Coingecko API?
```text
Having both CoinGecko market_chart historical series (including tokenized RWAs like PAXG) and CoinGecko Onchain Solana pool OHLCV under a unified server-side integration made cross-asset correlation and custom DEX backtesting clean to build. Exposing pool fee tier metadata directly inside /networks/solana/pools attributes would make automated CLMM APR modeling even more exact.
```

### 6. Anything Else?
Replace `<VIDEO_URL>` after uploading `demo/solquant-demo.mp4` to YouTube or Loom:
```text
GitHub Repository: https://github.com/TranDuy-eth/solquant-markets
Live App (Vercel): https://solquant-markets.vercel.app
Demo Video (<3m): <VIDEO_URL>
Solana Trade Blink Endpoint: https://solquant-markets.vercel.app/api/actions/trade
```
