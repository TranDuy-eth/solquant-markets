'use client';

import dynamic from 'next/dynamic';
import { BarChart3, Layers, ShieldAlert, Zap } from 'lucide-react';

const WalletMultiButton = dynamic(
  () => import('@solana/wallet-adapter-react-ui').then((mod) => mod.WalletMultiButton),
  {
    ssr: false,
    loading: () => (
      <div className="h-9 w-32 rounded-xl bg-slate-800/80 border border-slate-700/60 animate-pulse" />
    )
  }
);

export type QuantTab = 'backtest' | 'lp' | 'rwa' | 'blink';

interface HeaderProps {
  activeTab: QuantTab;
  onTabChange: (tab: QuantTab) => void;
  dataTier: string;
}

export function Header({ activeTab, onTabChange, dataTier }: HeaderProps) {
  const tabs: Array<{ id: QuantTab; label: string; icon: React.ReactNode }> = [
    { id: 'backtest', label: 'Strategy Backtester', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'lp', label: 'CLMM LP Planner', icon: <Layers className="w-4 h-4" /> },
    { id: 'rwa', label: 'RWA Risk & Correlation', icon: <ShieldAlert className="w-4 h-4" /> },
    { id: 'blink', label: 'Trade Blink', icon: <Zap className="w-4 h-4" /> }
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#06090F]/92 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/icon.svg" alt="SolQuant Logo" className="w-8 h-8 rounded-xl shadow-lg shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                SolQuant
              </span>
              <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/35 px-2 py-0.5 text-[10px] font-medium text-cyan-300 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                {dataTier}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Backtesting, CLMM Impermanent Loss &amp; RWA Risk
            </p>
          </div>
        </div>

        <nav
          aria-label="Primary sections"
          className="flex items-center rounded-xl bg-[#0D131F] p-1 border border-slate-800 overflow-x-auto max-w-full shrink-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-tab={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <WalletMultiButton />
        </div>
      </div>
    </header>
  );
}
