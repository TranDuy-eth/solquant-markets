import { Connection, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';

const PRIMARY_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const FALLBACK_RPC = 'https://solana-rpc.publicnode.com';
const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export function isValidSolanaAddress(address: string): boolean {
  try {
    const pk = new PublicKey(address.trim());
    return Boolean(pk.toBase58());
  } catch {
    return false;
  }
}

async function withRpcFallback<T>(fn: (connection: Connection) => Promise<T>): Promise<T> {
  const endpoints = PRIMARY_RPC === FALLBACK_RPC ? [PRIMARY_RPC] : [PRIMARY_RPC, FALLBACK_RPC];
  let lastError: unknown = null;
  for (const ep of endpoints) {
    try {
      const connection = new Connection(ep, 'confirmed');
      return await fn(connection);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Solana RPC failed');
}

export async function buildQuantMemoTransaction(
  payerAddress: string,
  memoText: string
): Promise<string> {
  const payer = new PublicKey(payerAddress);
  const safeMemo = memoText.slice(0, 480);

  return withRpcFallback(async (connection) => {
    const { blockhash } = await connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: payer, recentBlockhash: blockhash });
    tx.add(
      new TransactionInstruction({
        keys: [{ pubkey: payer, isSigner: true, isWritable: true }],
        programId: MEMO_PROGRAM_ID,
        data: Buffer.from(safeMemo, 'utf8')
      })
    );
    return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');
  });
}
