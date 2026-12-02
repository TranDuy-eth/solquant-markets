import { NextRequest, NextResponse } from 'next/server';
import { buildQuantMemoTransaction, isValidSolanaAddress } from '@/lib/solana';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      account?: string;
      summary?: string;
    };

    const account = body.account?.trim();
    if (!account || !isValidSolanaAddress(account)) {
      return NextResponse.json({ error: 'Valid Solana address required.' }, { status: 400 });
    }

    const summary = (body.summary || 'SolQuant Strategy & Risk Plan Verified').slice(0, 380);
    const memo = `SolQuant Risk Attestation | ${summary} | Timestamp: ${new Date().toISOString()}`;
    const transaction = await buildQuantMemoTransaction(account, memo);
    return NextResponse.json({ transaction, memo });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to build attestation';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
