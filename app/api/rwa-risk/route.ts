import { NextResponse } from 'next/server';
import { fetchRwaAndSolanaSeries, getActiveDataTier } from '@/lib/coingecko';
import { computeRwaRiskMatrix } from '@/lib/quant';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const series = await fetchRwaAndSolanaSeries();
    const report = computeRwaRiskMatrix(series);
    return NextResponse.json({
      ...report,
      dataTier: getActiveDataTier(),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to compute RWA risk matrix';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
