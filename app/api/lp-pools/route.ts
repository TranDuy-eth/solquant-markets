import { NextResponse } from 'next/server';
import { fetchTopSolanaLpPools, getActiveDataTier } from '@/lib/coingecko';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const pools = await fetchTopSolanaLpPools();
    return NextResponse.json({
      pools,
      dataTier: getActiveDataTier(),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load Solana LP pools';
    return NextResponse.json({ error: message, pools: [] }, { status: 500 });
  }
}
