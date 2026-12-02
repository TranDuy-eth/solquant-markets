'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Header, type QuantTab } from '@/components/Header';
import { BacktesterView } from '@/components/BacktesterView';
import { LpPlannerView } from '@/components/LpPlannerView';
import { RwaRiskView } from '@/components/RwaRiskView';
import { TradeBlinkView } from '@/components/TradeBlinkView';
import type { LpPoolsApiResponse, RwaRiskApiResponse } from '@/lib/types';

export default function SolQuantPage() {
  const [activeTab, setActiveTab] = useState<QuantTab>('backtest');
  const [dataTier, setDataTier] = useState<string>('CoinGecko Public + Onchain API');

  const [lpData, setLpData] = useState<LpPoolsApiResponse | null>(null);
  const [rwaData, setRwaData] = useState<RwaRiskApiResponse | null>(null);

  useEffect(() => {
    fetch('/api/lp-pools')
      .then((r) => r.json())
      .then((d: LpPoolsApiResponse) => setLpData(d))
      .catch(() => {});

    fetch('/api/rwa-risk')
      .then((r) => r.json())
      .then((d: RwaRiskApiResponse) => setRwaData(d))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#06090F]">
      <Header activeTab={activeTab} onTabChange={setActiveTab} dataTier={dataTier} />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'backtest' && <BacktesterView onDataTier={(t) => setDataTier(t)} />}

        {activeTab === 'lp' &&
          (lpData?.pools ? (
            <LpPlannerView pools={lpData.pools} />
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-12 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
            </div>
          ))}

        {activeTab === 'rwa' &&
          (rwaData?.assets ? (
            <RwaRiskView data={rwaData} />
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-12 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
            </div>
          ))}

        {activeTab === 'blink' && <TradeBlinkView />}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#06090F] py-5 px-4 text-center text-xs text-slate-500">
        Powered by <span className="text-slate-300 font-medium">CoinGecko API</span> &amp;{' '}
        <span className="text-slate-300 font-medium">Solana Mainnet RPC</span> · SolQuant
        Trading &amp; Financial Markets Terminal · Not financial advice.
      </footer>
    </div>
  );
}
