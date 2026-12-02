import { NextRequest, NextResponse } from 'next/server';
import { fetchCoinMarketChart, fetchTopSolanaLpPools } from '@/lib/coingecko';
import { runStrategyBacktest } from '@/lib/quant';
import { buildQuantMemoTransaction, isValidSolanaAddress } from '@/lib/solana';

export const dynamic = 'force-dynamic';

const ACTION_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': '2.1.3',
  'X-Blockchain-Ids': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
  'Content-Type': 'application/json'
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTION_HEADERS });
}

export async function GET(req: NextRequest) {
  try {
    const [solBars, pools] = await Promise.all([
      fetchCoinMarketChart('solana', 90),
      fetchTopSolanaLpPools()
    ]);

    const bt = runStrategyBacktest(solBars, {
      strategy: 'sma_crossover',
      initialCapital: 10_000,
      feeBps: 25,
      slippageBps: 30
    });

    const topPool = pools[0];
    const origin = req.nextUrl.origin;

    return NextResponse.json(
      {
        type: 'action',
        icon: `${origin}/icon.svg`,
        title: `SolQuant Signal · SOL SMA 7/21 (${bt.netReturnPct >= 0 ? '+' : ''}${bt.netReturnPct}% 90d Net)`,
        description: `Backtested net of 55 bps execution drag: Sharpe ${bt.sharpeRatio}, MaxDD ${
          bt.maxDrawdownPct
        }%. Top Solana LP: ${topPool?.name ?? 'SOL/USDC'} (${
          topPool?.baseAprPct ?? 0
        }% base APR). Anchor your quant risk plan on Solana.`,
        label: 'Attest Quant Plan On-Chain',
        links: {
          actions: [
            {
              type: 'transaction',
              label: `Sign SOL Quant Snapshot (Sharpe ${bt.sharpeRatio})`,
              href: `/api/actions/trade?strategy=sma_crossover`
            },
            {
              type: 'transaction',
              label: 'Sign RSI Mean Reversion Snapshot',
              href: `/api/actions/trade?strategy=rsi_mean_reversion`
            }
          ]
        }
      },
      { headers: ACTION_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to build Trade Blink';
    return NextResponse.json({ message }, { status: 500, headers: ACTION_HEADERS });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { account?: string };
    const account = body?.account?.trim();
    if (!account || !isValidSolanaAddress(account)) {
      return NextResponse.json(
        { message: 'Valid Solana account public key required.' },
        { status: 400, headers: ACTION_HEADERS }
      );
    }

    const strategyParam = req.nextUrl.searchParams.get('strategy');
    const strategy =
      strategyParam === 'rsi_mean_reversion' ? 'rsi_mean_reversion' : 'sma_crossover';

    const solBars = await fetchCoinMarketChart('solana', 90);
    const bt = runStrategyBacktest(solBars, {
      strategy,
      initialCapital: 10_000,
      feeBps: 25,
      slippageBps: 30
    });

    const memo = `SolQuant Trade Plan | Asset: SOL | Strategy: ${strategy} | 90d Net: ${bt.netReturnPct}% | Sharpe: ${bt.sharpeRatio} | MaxDD: ${bt.maxDrawdownPct}% | Cost: 55bps`;
    const transaction = await buildQuantMemoTransaction(account, memo);

    return NextResponse.json(
      {
        type: 'transaction',
        transaction,
        message: `SolQuant verified ${strategy} plan (${bt.netReturnPct}% net, Sharpe ${bt.sharpeRatio}).`
      },
      { headers: ACTION_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to build trade attestation';
    return NextResponse.json({ message }, { status: 500, headers: ACTION_HEADERS });
  }
}
