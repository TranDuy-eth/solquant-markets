import { getCached, setCached } from './cache';

export type DataTier =
  | 'CoinGecko Pro/Analyst API'
  | 'CoinGecko Demo API'
  | 'CoinGecko Public + Onchain API';

export interface PriceBar {
  timestamp: number;
  date: string;
  price: number;
  volume?: number;
}

export interface SolanaLpPool {
  address: string;
  name: string;
  dex: string;
  baseMint: string | null;
  imageUrl: string | null;
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  priceChange24hPct: number;
  baseAprPct: number;
}

export const SUPPORTED_ASSETS = [
  { id: 'solana', symbol: 'SOL', name: 'Solana', kind: 'Crypto L1' },
  { id: 'jupiter-exchange-solana', symbol: 'JUP', name: 'Jupiter', kind: 'Solana DeFi' },
  { id: 'bonk', symbol: 'BONK', name: 'Bonk', kind: 'Solana Long-Tail' },
  { id: 'raydium', symbol: 'RAY', name: 'Raydium', kind: 'Solana DEX' },
  { id: 'dogwifcoin', symbol: 'WIF', name: 'dogwifhat', kind: 'Solana Long-Tail' },
  { id: 'pyth-network', symbol: 'PYTH', name: 'Pyth Network', kind: 'Solana Infra' },
  { id: 'pax-gold', symbol: 'PAXG', name: 'PAX Gold (RWA)', kind: 'Tokenized Gold RWA' },
  { id: 'ondo-finance', symbol: 'ONDO', name: 'Ondo Finance (RWA)', kind: 'Tokenized Treasury RWA' }
] as const;

export const RWA_CORRELATION_ASSETS = [
  { id: 'solana', symbol: 'SOL', name: 'Solana', kind: 'Crypto L1' },
  { id: 'jupiter-exchange-solana', symbol: 'JUP', name: 'Jupiter', kind: 'Solana DeFi' },
  { id: 'bonk', symbol: 'BONK', name: 'Bonk', kind: 'Solana Long-Tail' },
  { id: 'raydium', symbol: 'RAY', name: 'Raydium', kind: 'Solana DEX' },
  { id: 'pax-gold', symbol: 'PAXG', name: 'PAX Gold (RWA)', kind: 'Tokenized Gold RWA' },
  { id: 'ondo-finance', symbol: 'ONDO', name: 'Ondo (RWA)', kind: 'Tokenized RWA' }
] as const;

const PUBLIC_CG_BASE = 'https://api.coingecko.com/api/v3';
const PUBLIC_ONCHAIN_BASE = 'https://api.geckoterminal.com/api/v2';

function getMarketConfig(): {
  baseUrl: string;
  headers: Record<string, string>;
  tier: DataTier;
} {
  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  const tierEnv = (process.env.COINGECKO_API_TIER || 'pro').toLowerCase();

  if (apiKey && tierEnv === 'pro') {
    return {
      baseUrl: 'https://pro-api.coingecko.com/api/v3',
      headers: { accept: 'application/json', 'x-cg-pro-api-key': apiKey },
      tier: 'CoinGecko Pro/Analyst API' as DataTier
    };
  }
  if (apiKey && tierEnv === 'demo') {
    return {
      baseUrl: 'https://api.coingecko.com/api/v3',
      headers: { accept: 'application/json', 'x-cg-demo-api-key': apiKey },
      tier: 'CoinGecko Demo API' as DataTier
    };
  }
  return {
    baseUrl: PUBLIC_CG_BASE,
    headers: { accept: 'application/json' },
    tier: 'CoinGecko Public + Onchain API' as DataTier
  };
}

function getOnchainConfig(): { baseUrl: string; headers: Record<string, string> } {
  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  const tierEnv = (process.env.COINGECKO_API_TIER || 'pro').toLowerCase();

  if (apiKey && tierEnv === 'pro') {
    return {
      baseUrl: 'https://pro-api.coingecko.com/api/v3/onchain',
      headers: { accept: 'application/json', 'x-cg-pro-api-key': apiKey }
    };
  }
  if (apiKey && tierEnv === 'demo') {
    return {
      baseUrl: 'https://api.coingecko.com/api/v3/onchain',
      headers: { accept: 'application/json', 'x-cg-demo-api-key': apiKey }
    };
  }
  return {
    baseUrl: PUBLIC_ONCHAIN_BASE,
    headers: { accept: 'application/json;version=20230302' }
  };
}

export function getActiveDataTier(): DataTier {
  return getMarketConfig().tier;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithFallback<T>(
  cacheKey: string,
  attempts: Array<{ url: string; headers: Record<string, string> }>,
  ttlMs: number
): Promise<T> {
  const cached = getCached<T>(cacheKey);
  if (cached) return cached;

  let lastError: Error | null = null;
  for (const attempt of attempts) {
    for (let retry = 0; retry < 3; retry++) {
      try {
        const res = await fetch(attempt.url, { headers: attempt.headers, cache: 'no-store' });
        if (res.status === 429 && retry < 2) {
          await sleep(1600 * (retry + 1));
          continue;
        }
        if (res.status === 401 || res.status === 403) {
          lastError = new Error(`Auth error ${res.status}`);
          break;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status} on ${attempt.url}`);
        const data = (await res.json()) as T;
        setCached(cacheKey, data, ttlMs);
        return data;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (retry === 0) await sleep(500);
      }
    }
  }
  throw lastError || new Error(`Request failed for ${cacheKey}`);
}

function marketFetch<T>(path: string, ttlMs = 300_000): Promise<T> {
  const cfg = getMarketConfig();
  const attempts = [{ url: `${cfg.baseUrl}${path}`, headers: cfg.headers }];
  if (cfg.baseUrl !== PUBLIC_CG_BASE) {
    attempts.push({ url: `${PUBLIC_CG_BASE}${path}`, headers: { accept: 'application/json' } });
  }
  return fetchWithFallback<T>(`sq:m:${path}`, attempts, ttlMs);
}

function onchainFetch<T>(path: string, ttlMs = 240_000): Promise<T> {
  const cfg = getOnchainConfig();
  const attempts = [{ url: `${cfg.baseUrl}${path}`, headers: cfg.headers }];
  if (cfg.baseUrl !== PUBLIC_ONCHAIN_BASE) {
    attempts.push({
      url: `${PUBLIC_ONCHAIN_BASE}${path}`,
      headers: { accept: 'application/json;version=20230302' }
    });
  }
  return fetchWithFallback<T>(`sq:o:${path}`, attempts, ttlMs);
}

export async function fetchCoinMarketChart(
  coinId: string,
  days: 30 | 90 = 90
): Promise<PriceBar[]> {
  const data = await marketFetch<{
    prices?: Array<[number, number]>;
    total_volumes?: Array<[number, number]>;
  }>(
    `/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=${days}&interval=daily`,
    300_000
  );

  const volMap = new Map<number, number>();
  for (const [ts, v] of data.total_volumes ?? []) {
    volMap.set(ts, v);
  }

  return (data.prices ?? []).map(([ms, price]) => ({
    timestamp: Math.floor(ms / 1000),
    date: new Date(ms).toISOString().slice(0, 10),
    price: Number(price),
    volume: volMap.get(ms) ?? 0
  }));
}

export async function fetchPoolOhlcvHistory(
  poolAddress: string,
  days: 30 | 90 = 90
): Promise<{ name: string; bars: PriceBar[] }> {
  const [poolRes, ohlcvRes] = await Promise.all([
    onchainFetch<{ data?: { attributes?: { name?: string } } }>(
      `/networks/solana/pools/${encodeURIComponent(poolAddress)}`,
      240_000
    ),
    onchainFetch<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
      `/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/day?aggregate=1&limit=${days}`,
      240_000
    )
  ]);

  const bars: PriceBar[] = (ohlcvRes.data?.attributes?.ohlcv_list ?? [])
    .slice()
    .sort((a, b) => a[0] - b[0])
    .map((c) => ({
      timestamp: c[0],
      date: new Date(c[0] * 1000).toISOString().slice(0, 10),
      price: Number(c[4]),
      volume: Number(c[5])
    }));

  return {
    name: poolRes.data?.attributes?.name || `Pool ${poolAddress.slice(0, 6)}...`,
    bars
  };
}

export async function fetchTopSolanaLpPools(): Promise<SolanaLpPool[]> {
  const cacheKey = 'sq:lp-pools';
  const cached = getCached<SolanaLpPool[]>(cacheKey);
  if (cached) return cached;

  type PoolResp = {
    data?: Array<{
      attributes: {
        address: string;
        name: string;
        base_token_price_usd: string | null;
        reserve_in_usd: string | null;
        volume_usd?: { h24?: string };
        price_change_percentage?: { h24?: string };
      };
      relationships?: {
        base_token?: { data?: { id?: string } };
        dex?: { data?: { id?: string } };
      };
    }>;
    included?: Array<{ id: string; type: string; attributes?: { image_url?: string } }>;
  };

  const r1 = await onchainFetch<PoolResp>(
    '/networks/solana/pools?include=base_token&page=1',
    240_000
  ).catch(() => ({ data: [], included: [] }));
  await sleep(250);
  const r2 = await onchainFetch<PoolResp>(
    '/networks/solana/trending_pools?include=base_token&page=1',
    240_000
  ).catch(() => ({ data: [], included: [] }));

  const imgMap = new Map<string, string>();
  for (const r of [r1, r2]) {
    for (const inc of r.included ?? []) {
      if (inc.type === 'token' && inc.attributes?.image_url) {
        const mint = inc.id.startsWith('solana_') ? inc.id.slice(7) : inc.id;
        imgMap.set(mint, inc.attributes.image_url);
      }
    }
  }

  const seen = new Set<string>();
  const out: SolanaLpPool[] = [];

  for (const r of [r1, r2]) {
    for (const p of r.data ?? []) {
      const a = p.attributes;
      if (!a?.address || seen.has(a.address)) continue;
      seen.add(a.address);

      const rawBase = p.relationships?.base_token?.data?.id;
      const baseMint = rawBase ? (rawBase.startsWith('solana_') ? rawBase.slice(7) : rawBase) : null;
      const liquidityUsd = Number(a.reserve_in_usd || 0);
      const volume24hUsd = Number(a.volume_usd?.h24 || 0);
      const feeRate = 0.0025; // baseline 0.25% standard Solana AMM fee assumption
      const baseAprPct =
        liquidityUsd > 0 ? Math.min(2500, ((volume24hUsd * feeRate * 365) / liquidityUsd) * 100) : 0;

      out.push({
        address: a.address,
        name: a.name,
        dex: p.relationships?.dex?.data?.id ?? 'solana-dex',
        baseMint,
        imageUrl: baseMint ? imgMap.get(baseMint) ?? null : null,
        priceUsd: Number(a.base_token_price_usd || 0),
        liquidityUsd,
        volume24hUsd,
        priceChange24hPct: Number(a.price_change_percentage?.h24 || 0),
        baseAprPct: Number(baseAprPct.toFixed(1))
      });
    }
  }

  out.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  const sliced = out.slice(0, 24);
  if (sliced.length > 0) setCached(cacheKey, sliced, 240_000);
  return sliced;
}

export async function fetchRwaAndSolanaSeries(): Promise<
  Array<{ id: string; symbol: string; name: string; kind: string; bars: PriceBar[] }>
> {
  const cacheKey = 'sq:rwa-series';
  const cached = getCached<
    Array<{ id: string; symbol: string; name: string; kind: string; bars: PriceBar[] }>
  >(cacheKey);
  if (cached) return cached;

  const out: Array<{ id: string; symbol: string; name: string; kind: string; bars: PriceBar[] }> =
    [];

  for (const asset of RWA_CORRELATION_ASSETS) {
    try {
      const bars = await fetchCoinMarketChart(asset.id, 90);
      out.push({ ...asset, bars });
      await sleep(220);
    } catch {
      // skip if single asset fails transiently
    }
  }

  if (out.length >= 4) setCached(cacheKey, out, 300_000);
  return out;
}
