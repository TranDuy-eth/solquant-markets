import type { SolanaLpPool } from './coingecko';
import type { BacktestResult, RwaRiskMatrixReport } from './quant';

export interface BacktestApiResponse {
  mode: 'coin' | 'pool';
  assetLabel: string;
  assetIdOrPool: string;
  feeBps: number;
  slippageBps: number;
  result: BacktestResult;
  dataTier: string;
  updatedAt: string;
}

export interface LpPoolsApiResponse {
  pools: SolanaLpPool[];
  dataTier: string;
  updatedAt: string;
}

export interface RwaRiskApiResponse extends RwaRiskMatrixReport {
  dataTier: string;
  updatedAt: string;
}
