import { NextRequest, NextResponse } from 'next/server';
import {
  fetchCoinMarketChart,
  fetchPoolOhlcvHistory,
  getActiveDataTier,
  SUPPORTED_ASSETS
} from '@/lib/coingecko';
import { runStrategyBacktest, type StrategyId } from '@/lib/quant';
import { isValidSolanaAddress } from '@/lib/solana';

export const dynamic = 'force-dynamic';

const VALID_STRATEGIES = new Set<StrategyId>([
  'sma_crossover',
  'rsi_mean_reversion',
  'dca',
  'grid'
]);

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const poolParam = sp.get('pool')?.trim() || '';
    const assetParam = sp.get('asset')?.trim() || 'solana';
    const strategyRaw = (sp.get('strategy')?.trim() || 'sma_crossover') as StrategyId;
    const strategy: StrategyId = VALID_STRATEGIES.has(strategyRaw)
      ? strategyRaw
      : 'sma_crossover';

    const daysParam = Number(sp.get('days') || '90') === 30 ? 30 : 90;
    const initialCapital = Math.max(100, Math.min(10_000_000, Number(sp.get('capital') || '10000')));
    const feeBps = Math.max(0, Math.min(500, Number(sp.get('feeBps') || '25')));
    const slippageBps = Math.max(0, Math.min(1000, Number(sp.get('slippageBps') || '30')));

    let bars;
    let mode: 'coin' | 'pool' = 'coin';
    let assetLabel = 'Solana (SOL)';
    let assetIdOrPool = assetParam;

    if (poolParam) {
      if (!isValidSolanaAddress(poolParam)) {
        return NextResponse.json({ error: 'Invalid Solana pool address.' }, { status: 400 });
      }
      mode = 'pool';
      assetIdOrPool = poolParam;
      const poolHistory = await fetchPoolOhlcvHistory(poolParam, daysParam);
      bars = poolHistory.bars;
      assetLabel = poolHistory.name;
    } else {
      const meta = SUPPORTED_ASSETS.find((a) => a.id === assetParam) ?? SUPPORTED_ASSETS[0];
      assetIdOrPool = meta.id;
      assetLabel = `${meta.name} (${meta.symbol})`;
      bars = await fetchCoinMarketChart(meta.id, daysParam);
    }

    const result = runStrategyBacktest(bars, {
      strategy,
      initialCapital,
      feeBps,
      slippageBps
    });

    return NextResponse.json({
      mode,
      assetLabel,
      assetIdOrPool,
      feeBps,
      slippageBps,
      result,
      dataTier: getActiveDataTier(),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Backtest failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
