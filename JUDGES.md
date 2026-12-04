# SolQuant: Judge Guide

Track 3: Trading & Financial Markets. Everything below can be checked from a browser or `curl`, with no wallet and no API key.

**Live app:** https://solquant-markets.vercel.app

## What it is

A strategy backtester, concentrated-liquidity impermanent-loss planner and crypto-plus-RWA risk terminal. Every backtest charges an explicit DEX fee and slippage on each fill and reports net return, alpha against buy and hold, Sharpe ratio and drawdown.

## Check it in a few minutes

1. Open the Backtester, pick an asset and a strategy (SMA 7/21 crossover, RSI 14 mean reversion, rolling grid, weekly DCA) and read the fee-and-slippage drag next to net return.
2. Paste any Solana DEX pool address into the backtester to test a long-tail pool instead of a listed coin.
3. Open the CLMM planner for capital efficiency and the LP-versus-HODL curve, then the RWA risk tab for the correlation matrix and the stress test.
4. Call `/api/backtest` (above). The `dataTier` field shows which CoinGecko tier served the data.

```bash
curl -s "https://solquant-markets.vercel.app/api/backtest?asset=solana&strategy=sma_crossover&days=90"
curl -s https://solquant-markets.vercel.app/api/lp-pools
curl -s https://solquant-markets.vercel.app/api/rwa-risk
curl -s https://solquant-markets.vercel.app/actions.json
```

## Data sources

- **CoinGecko:** CoinGecko daily market charts for backtests and risk, and CoinGecko Onchain pool endpoints for the LP planner and pool backtests.
- **Solana:** Solana Onchain pool data, a Memo-program attestation of a backtest snapshot, and a Solana Actions v2 Blink at `/api/actions/trade`.

## What is live and what is only built

| Part | Status |
|---|---|
| Backtester, LP planner and RWA risk on live CoinGecko data | **Live** |
| Blink endpoint (`/actions.json`, `/api/actions/trade`) | **Live** |
| Memo-program backtest attestation | **Built**: needs a connected wallet to sign, so it is not exercised without one |
| Automated tests | **None.** The repository has no test suite; CI runs a type check and a production build |

## Where to look in the code

- [`lib/quant.ts`](lib/quant.ts): Backtest, fee and slippage model, Sharpe and drawdown math
- [`app/api/`](app/api/): API routes (backtest, lp-pools, rwa-risk, attest, actions)

## Build locally

```bash
npm ci
npx tsc --noEmit
npm run build
```

GitHub Actions runs the same steps on every push. License: MIT.
