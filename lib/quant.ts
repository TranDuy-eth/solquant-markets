import type { PriceBar, SolanaLpPool } from './coingecko';

export type StrategyId = 'sma_crossover' | 'rsi_mean_reversion' | 'dca' | 'grid';

export interface BacktestParams {
  strategy: StrategyId;
  initialCapital: number;
  feeBps: number;
  slippageBps: number;
}

export interface BacktestEquityPoint {
  date: string;
  price: number;
  strategyEquity: number;
  buyHoldEquity: number;
  drawdownPct: number;
}

export interface BacktestTrade {
  date: string;
  side: 'BUY' | 'SELL';
  price: number;
  feeAndSlippageUsd: number;
  equityAfter: number;
}

export interface BacktestResult {
  strategy: StrategyId;
  strategyLabel: string;
  barsCount: number;
  initialCapital: number;
  finalEquity: number;
  buyHoldFinalEquity: number;
  netReturnPct: number;
  grossReturnPct: number;
  buyHoldReturnPct: number;
  alphaVsBuyHoldPct: number;
  feeAndSlippageDragUsd: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
  winRatePct: number;
  tradeCount: number;
  equityCurve: BacktestEquityPoint[];
  trades: BacktestTrade[];
}

function sma(arr: number[], endIdx: number, period: number): number | null {
  if (endIdx + 1 < period) return null;
  let sum = 0;
  for (let i = endIdx - period + 1; i <= endIdx; i++) sum += arr[i];
  return sum / period;
}

function rsi(arr: number[], endIdx: number, period = 14): number | null {
  if (endIdx < period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = endIdx - period + 1; i <= endIdx; i++) {
    const diff = arr[i] - arr[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

const STRATEGY_LABELS: Record<StrategyId, string> = {
  sma_crossover: 'SMA 7 / 21 Trend Crossover',
  rsi_mean_reversion: 'RSI (14) Mean Reversion (35/65)',
  dca: 'Weekly Dollar-Cost Averaging (DCA)',
  grid: '10d Rolling Grid (+/- 6% Bands)'
};

export function runStrategyBacktest(
  bars: PriceBar[],
  params: BacktestParams
): BacktestResult {
  const { strategy, initialCapital, feeBps, slippageBps } = params;
  const costRate = (feeBps + slippageBps) / 10_000;

  if (bars.length < 2) {
    return {
      strategy,
      strategyLabel: STRATEGY_LABELS[strategy],
      barsCount: bars.length,
      initialCapital,
      finalEquity: initialCapital,
      buyHoldFinalEquity: initialCapital,
      netReturnPct: 0,
      grossReturnPct: 0,
      buyHoldReturnPct: 0,
      alphaVsBuyHoldPct: 0,
      feeAndSlippageDragUsd: 0,
      sharpeRatio: 0,
      maxDrawdownPct: 0,
      winRatePct: 0,
      tradeCount: 0,
      equityCurve: [],
      trades: []
    };
  }

  const prices = bars.map((b) => b.price);
  const firstPrice = prices[0];
  const buyHoldUnits = (initialCapital * (1 - costRate)) / firstPrice;

  let cash = initialCapital;
  let units = 0;
  let grossCash = initialCapital;
  let grossUnits = 0;
  let totalCostDragUsd = 0;

  let lastBuyPrice = 0;
  let winningRoundTrips = 0;
  let closedRoundTrips = 0;

  const trades: BacktestTrade[] = [];
  const equityCurve: BacktestEquityPoint[] = [];

  let peakEquity = initialCapital;
  let maxDrawdownPct = 0;

  // For DCA: slice capital into equal 7-day deployments
  const dcaSlice = strategy === 'dca' ? initialCapital / Math.max(1, Math.floor(bars.length / 7)) : 0;

  for (let i = 0; i < bars.length; i++) {
    const p = prices[i];
    const date = bars[i].date;

    let action: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';

    if (strategy === 'sma_crossover') {
      const fast = sma(prices, i, 7);
      const slow = sma(prices, i, 21);
      if (fast !== null && slow !== null) {
        if (fast > slow && units === 0) action = 'BUY';
        else if (fast < slow && units > 0) action = 'SELL';
      }
    } else if (strategy === 'rsi_mean_reversion') {
      const r = rsi(prices, i, 14);
      if (r !== null) {
        if (r < 35 && units === 0) action = 'BUY';
        else if (r > 65 && units > 0) action = 'SELL';
      }
    } else if (strategy === 'grid') {
      const mid = sma(prices, i, 10);
      if (mid !== null) {
        if (p <= mid * 0.94 && units === 0) action = 'BUY';
        else if (p >= mid * 1.06 && units > 0) action = 'SELL';
      }
    } else if (strategy === 'dca') {
      if (i % 7 === 0 && cash > 1) {
        const spend = Math.min(cash, dcaSlice);
        const drag = spend * costRate;
        const netSpend = spend - drag;
        totalCostDragUsd += drag;
        units += netSpend / p;
        cash -= spend;

        grossUnits += spend / p;
        grossCash -= spend;

        trades.push({
          date,
          side: 'BUY',
          price: p,
          feeAndSlippageUsd: Number(drag.toFixed(2)),
          equityAfter: Number((cash + units * p).toFixed(2))
        });
      }
    }

    if (action === 'BUY' && cash > 1) {
      const drag = cash * costRate;
      totalCostDragUsd += drag;
      units = (cash - drag) / p;
      cash = 0;
      lastBuyPrice = p;

      grossUnits = grossCash / p;
      grossCash = 0;

      trades.push({
        date,
        side: 'BUY',
        price: p,
        feeAndSlippageUsd: Number(drag.toFixed(2)),
        equityAfter: Number((units * p).toFixed(2))
      });
    } else if (action === 'SELL' && units > 0) {
      const grossProceeds = units * p;
      const drag = grossProceeds * costRate;
      totalCostDragUsd += drag;
      cash = grossProceeds - drag;
      units = 0;

      grossCash = grossUnits * p;
      grossUnits = 0;

      closedRoundTrips++;
      if (p > lastBuyPrice * (1 + costRate * 2)) winningRoundTrips++;

      trades.push({
        date,
        side: 'SELL',
        price: p,
        feeAndSlippageUsd: Number(drag.toFixed(2)),
        equityAfter: Number(cash.toFixed(2))
      });
    }

    const stratEq = cash + units * p;
    const bhEq = buyHoldUnits * p;

    if (stratEq > peakEquity) peakEquity = stratEq;
    const ddPct = peakEquity > 0 ? ((stratEq - peakEquity) / peakEquity) * 100 : 0;
    if (ddPct < maxDrawdownPct) maxDrawdownPct = ddPct;

    equityCurve.push({
      date,
      price: p,
      strategyEquity: Number(stratEq.toFixed(2)),
      buyHoldEquity: Number(bhEq.toFixed(2)),
      drawdownPct: Number(ddPct.toFixed(2))
    });
  }

  const finalEquity = equityCurve[equityCurve.length - 1]?.strategyEquity ?? initialCapital;
  const lastPrice = prices[prices.length - 1];
  const grossFinalEquity = grossCash + grossUnits * lastPrice;
  const buyHoldFinalEquity = equityCurve[equityCurve.length - 1]?.buyHoldEquity ?? initialCapital;

  const netReturnPct = ((finalEquity - initialCapital) / initialCapital) * 100;
  const grossReturnPct = ((grossFinalEquity - initialCapital) / initialCapital) * 100;
  const buyHoldReturnPct = ((buyHoldFinalEquity - initialCapital) / initialCapital) * 100;

  // Annualized Sharpe Ratio from daily equity returns
  const dailyRets: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].strategyEquity;
    const cur = equityCurve[i].strategyEquity;
    if (prev > 0) dailyRets.push((cur - prev) / prev);
  }
  const meanRet =
    dailyRets.length > 0 ? dailyRets.reduce((s, r) => s + r, 0) / dailyRets.length : 0;
  const variance =
    dailyRets.length > 1
      ? dailyRets.reduce((s, r) => s + (r - meanRet) ** 2, 0) / (dailyRets.length - 1)
      : 0;
  const stdRet = Math.sqrt(variance);
  const sharpeRatio = stdRet > 0 ? (meanRet / stdRet) * Math.sqrt(365) : 0;

  const winRatePct =
    strategy === 'dca'
      ? netReturnPct > 0
        ? 100
        : 0
      : closedRoundTrips > 0
        ? (winningRoundTrips / closedRoundTrips) * 100
        : netReturnPct > 0
          ? 100
          : 0;

  return {
    strategy,
    strategyLabel: STRATEGY_LABELS[strategy],
    barsCount: bars.length,
    initialCapital,
    finalEquity: Number(finalEquity.toFixed(2)),
    buyHoldFinalEquity: Number(buyHoldFinalEquity.toFixed(2)),
    netReturnPct: Number(netReturnPct.toFixed(2)),
    grossReturnPct: Number(grossReturnPct.toFixed(2)),
    buyHoldReturnPct: Number(buyHoldReturnPct.toFixed(2)),
    alphaVsBuyHoldPct: Number((netReturnPct - buyHoldReturnPct).toFixed(2)),
    feeAndSlippageDragUsd: Number(totalCostDragUsd.toFixed(2)),
    sharpeRatio: Number(sharpeRatio.toFixed(2)),
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    winRatePct: Number(winRatePct.toFixed(1)),
    tradeCount: trades.length,
    equityCurve,
    trades
  };
}

export interface LpSimulationPoint {
  shockLabel: string;
  shockPct: number;
  price: number;
  lpValueUsd: number;
  hodlValueUsd: number;
  ilUsd: number;
  ilPct: number;
  netPnlWithFeesUsd: number;
}

export interface LpSimulationResult {
  depositUsd: number;
  lowerPrice: number;
  upperPrice: number;
  capitalEfficiency: number;
  baseFullRangeAprPct: number;
  concentratedAprPct: number;
  projectedFeesUsd: number;
  dailyFeeUsd: number;
  worstCaseIlPct: number;
  worstCaseIlUsd: number;
  breakEvenDaysAtEdge: number | null;
  points: LpSimulationPoint[];
}

export function simulateConcentratedLp(
  pool: SolanaLpPool,
  params: {
    depositUsd: number;
    lowerPct: number; // e.g. -20
    upperPct: number; // e.g. +25
    feeTierPct: number; // e.g. 0.25
    horizonDays: number; // e.g. 30
  }
): LpSimulationResult {
  const { depositUsd, lowerPct, upperPct, feeTierPct, horizonDays } = params;
  const P0 = pool.priceUsd > 0 ? pool.priceUsd : 1;
  const Pa = P0 * Math.max(0.05, 1 + lowerPct / 100);
  const Pb = P0 * Math.max(1.02, 1 + upperPct / 100);

  const sqrtP0 = Math.sqrt(P0);
  const sqrtPa = Math.sqrt(Pa);
  const sqrtPb = Math.sqrt(Pb);

  const denom = 2 * sqrtP0 - sqrtPa - P0 / sqrtPb;
  const safeDenom = denom > 1e-9 ? denom : 0.1 * sqrtP0;
  const L = depositUsd / safeDenom;

  const x0 = L * (1 / sqrtP0 - 1 / sqrtPb);
  const y0 = L * (sqrtP0 - sqrtPa);

  const rawEfficiency = (2 * sqrtP0) / safeDenom;
  const capitalEfficiency = Number(Math.min(18, Math.max(1, rawEfficiency)).toFixed(2));

  const feeRate = feeTierPct / 100;
  const baseFullRangeAprPct =
    pool.liquidityUsd > 0
      ? Math.min(800, ((pool.volume24hUsd * feeRate * 365) / pool.liquidityUsd) * 100)
      : 0;
  const concentratedAprPct = Number(
    Math.min(2500, baseFullRangeAprPct * capitalEfficiency).toFixed(1)
  );

  const dailyFeeUsd = (depositUsd * (concentratedAprPct / 100)) / 365;
  const projectedFeesUsd = dailyFeeUsd * horizonDays;

  const shocks = [-60, -45, -30, -20, -10, 0, 10, 20, 35, 50, 80, 120];
  let worstCaseIlPct = 0;
  let worstCaseIlUsd = 0;

  const points: LpSimulationPoint[] = shocks.map((shockPct) => {
    const P = P0 * (1 + shockPct / 100);
    const Pc = Math.min(Math.max(P, Pa), Pb);
    const sqrtPc = Math.sqrt(Pc);

    const x = L * (1 / sqrtPc - 1 / sqrtPb);
    const y = L * (sqrtPc - sqrtPa);

    const lpValueUsd = x * P + y;
    const hodlValueUsd = x0 * P + y0;
    const ilUsd = lpValueUsd - hodlValueUsd;
    const ilPct = hodlValueUsd > 0 ? (ilUsd / hodlValueUsd) * 100 : 0;

    if (ilPct < worstCaseIlPct) worstCaseIlPct = ilPct;
    if (ilUsd < worstCaseIlUsd) worstCaseIlUsd = ilUsd;

    return {
      shockLabel: `${shockPct >= 0 ? '+' : ''}${shockPct}%`,
      shockPct,
      price: P,
      lpValueUsd: Number(lpValueUsd.toFixed(2)),
      hodlValueUsd: Number(hodlValueUsd.toFixed(2)),
      ilUsd: Number(ilUsd.toFixed(2)),
      ilPct: Number(ilPct.toFixed(2)),
      netPnlWithFeesUsd: Number((lpValueUsd + projectedFeesUsd - depositUsd).toFixed(2))
    };
  });

  // Edge IL at lower bound Pa
  const lpAtEdge = L * (1 / sqrtPa - 1 / sqrtPb) * Pa;
  const hodlAtEdge = x0 * Pa + y0;
  const edgeIlLoss = Math.max(0, hodlAtEdge - lpAtEdge);
  const breakEvenDaysAtEdge =
    dailyFeeUsd > 0 ? Math.round(edgeIlLoss / dailyFeeUsd) : null;

  return {
    depositUsd,
    lowerPrice: Pa,
    upperPrice: Pb,
    capitalEfficiency,
    baseFullRangeAprPct: Number(baseFullRangeAprPct.toFixed(1)),
    concentratedAprPct,
    projectedFeesUsd: Number(projectedFeesUsd.toFixed(2)),
    dailyFeeUsd: Number(dailyFeeUsd.toFixed(2)),
    worstCaseIlPct: Number(worstCaseIlPct.toFixed(2)),
    worstCaseIlUsd: Number(worstCaseIlUsd.toFixed(2)),
    breakEvenDaysAtEdge,
    points
  };
}

export interface RwaAssetRiskMetric {
  id: string;
  symbol: string;
  name: string;
  kind: string;
  currentPrice: number;
  return90dPct: number;
  annualizedVolPct: number;
  maxDrawdownPct: number;
  dailyVar95Pct: number;
}

export interface RwaRiskMatrixReport {
  assets: RwaAssetRiskMetric[];
  correlationSymbols: string[];
  correlationMatrix: number[][];
  insights: string[];
}

export function computeRwaRiskMatrix(
  seriesList: Array<{ id: string; symbol: string; name: string; kind: string; bars: PriceBar[] }>
): RwaRiskMatrixReport {
  const returnsMap = new Map<string, Map<string, number>>();
  const assets: RwaAssetRiskMetric[] = [];

  for (const asset of seriesList) {
    const bars = asset.bars;
    if (bars.length < 5) continue;

    const rets: number[] = [];
    const dateRetMap = new Map<string, number>();
    let peak = bars[0].price;
    let maxDd = 0;

    for (let i = 0; i < bars.length; i++) {
      const p = bars[i].price;
      if (p > peak) peak = p;
      const dd = peak > 0 ? ((p - peak) / peak) * 100 : 0;
      if (dd < maxDd) maxDd = dd;

      if (i > 0 && bars[i - 1].price > 0) {
        const r = (p - bars[i - 1].price) / bars[i - 1].price;
        rets.push(r);
        dateRetMap.set(bars[i].date, r);
      }
    }

    const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
    const variance =
      rets.length > 1
        ? rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1)
        : 0;
    const annVol = Math.sqrt(variance) * Math.sqrt(365) * 100;

    const sortedRets = rets.slice().sort((a, b) => a - b);
    const varIdx = Math.max(0, Math.floor(sortedRets.length * 0.05));
    const dailyVar95 = sortedRets[varIdx] * 100;

    const first = bars[0].price;
    const last = bars[bars.length - 1].price;
    const ret90d = first > 0 ? ((last - first) / first) * 100 : 0;

    returnsMap.set(asset.symbol, dateRetMap);
    assets.push({
      id: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      kind: asset.kind,
      currentPrice: last,
      return90dPct: Number(ret90d.toFixed(2)),
      annualizedVolPct: Number(annVol.toFixed(1)),
      maxDrawdownPct: Number(maxDd.toFixed(2)),
      dailyVar95Pct: Number(dailyVar95.toFixed(2))
    });
  }

  const symbols = assets.map((a) => a.symbol);
  const matrix: number[][] = symbols.map((symA) =>
    symbols.map((symB) => {
      if (symA === symB) return 1;
      const mapA = returnsMap.get(symA)!;
      const mapB = returnsMap.get(symB)!;
      const pairs: Array<[number, number]> = [];
      for (const [d, ra] of mapA.entries()) {
        const rb = mapB.get(d);
        if (rb !== undefined) pairs.push([ra, rb]);
      }
      if (pairs.length < 5) return 0;
      const meanA = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
      const meanB = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
      let cov = 0;
      let varA = 0;
      let varB = 0;
      for (const [a, b] of pairs) {
        cov += (a - meanA) * (b - meanB);
        varA += (a - meanA) ** 2;
        varB += (b - meanB) ** 2;
      }
      const denom = Math.sqrt(varA * varB);
      return denom > 0 ? Number((cov / denom).toFixed(2)) : 0;
    })
  );

  const solAsset = assets.find((a) => a.symbol === 'SOL');
  const paxgAsset = assets.find((a) => a.symbol === 'PAXG');
  const solIdx = symbols.indexOf('SOL');
  const paxgIdx = symbols.indexOf('PAXG');

  const insights: string[] = [];
  if (solAsset && paxgAsset) {
    const corr = solIdx >= 0 && paxgIdx >= 0 ? matrix[solIdx][paxgIdx] : 0;
    insights.push(
      `Tokenized Gold (PAXG) posts ${paxgAsset.annualizedVolPct}% annualized volatility vs ${solAsset.annualizedVolPct}% for SOL, with a 90-day Pearson correlation of ${corr} to SOL.`
    );
  }
  const highestVol = assets.slice().sort((a, b) => b.annualizedVolPct - a.annualizedVolPct)[0];
  if (highestVol) {
    insights.push(
      `${highestVol.symbol} carries the highest tail risk (${highestVol.annualizedVolPct}% annualized vol; 95% 1-day VaR ${highestVol.dailyVar95Pct}%).`
    );
  }

  return {
    assets,
    correlationSymbols: symbols,
    correlationMatrix: matrix,
    insights
  };
}
