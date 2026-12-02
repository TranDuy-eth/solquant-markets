'use client';

import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Layers } from 'lucide-react';
import type { SolanaLpPool } from '@/lib/coingecko';
import { simulateConcentratedLp } from '@/lib/quant';

function fmtUsd(v: number): string {
  if (!Number.isFinite(v) || v <= 0) return '$0';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

interface LpPlannerViewProps {
  pools: SolanaLpPool[];
}

export function LpPlannerView({ pools }: LpPlannerViewProps) {
  const [selectedAddress, setSelectedAddress] = useState<string>(pools[0]?.address || '');
  const [depositUsd, setDepositUsd] = useState<number>(10000);
  const [lowerPct, setLowerPct] = useState<number>(-20);
  const [upperPct, setUpperPct] = useState<number>(25);
  const [feeTierPct, setFeeTierPct] = useState<number>(0.25);
  const [horizonDays, setHorizonDays] = useState<number>(30);

  const selectedPool = useMemo(
    () => pools.find((p) => p.address === selectedAddress) || pools[0],
    [pools, selectedAddress]
  );

  const sim = useMemo(() => {
    if (!selectedPool) return null;
    return simulateConcentratedLp(selectedPool, {
      depositUsd,
      lowerPct,
      upperPct,
      feeTierPct,
      horizonDays
    });
  }, [selectedPool, depositUsd, lowerPct, upperPct, feeTierPct, horizonDays]);

  if (!selectedPool || !sim) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-8 text-sm text-slate-400">
        No Solana DEX pools loaded yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-cyan-500/25 bg-[#0D131F] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-400" />
              Solana CLMM Liquidity Position &amp; Impermanent Loss Planner
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Compare live Raydium, Meteora, Orca &amp; PumpSwap pools and simulate exact concentrated-range fee APR vs Impermanent Loss across price shocks.
            </p>
          </div>
          <span className="text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-full px-3 py-1">
            {selectedPool.name} · {selectedPool.dex}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-[11px] uppercase text-slate-400 mb-1">
              Live Solana Pool (Sorted by 24h Volume)
            </label>
            <select
              value={selectedPool.address}
              onChange={(e) => setSelectedAddress(e.target.value)}
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm text-white"
            >
              {pools.map((p) => (
                <option key={p.address} value={p.address}>
                  {p.name} ({p.dex}) — TVL {fmtUsd(p.liquidityUsd)} | 24h Vol {fmtUsd(p.volume24hUsd)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase text-slate-400 mb-1">Deposit (USD)</label>
            <input
              type="number"
              min={100}
              step={500}
              value={depositUsd}
              onChange={(e) => setDepositUsd(Math.max(100, Number(e.target.value) || 10000))}
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm font-mono text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase text-slate-400 mb-1">Fee Tier</label>
            <select
              value={feeTierPct}
              onChange={(e) => setFeeTierPct(Number(e.target.value))}
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm text-white"
            >
              <option value={0.05}>0.05% (Tight Stable/Major)</option>
              <option value={0.25}>0.25% (Standard AMM/CLMM)</option>
              <option value={0.3}>0.30% (Standard Orca/Uni)</option>
              <option value={1.0}>1.00% (Volatile Long-Tail)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase text-slate-400 mb-1">Horizon</label>
            <select
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm text-white"
            >
              <option value={7}>7 Days</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80 text-xs text-slate-300">
          <label className="flex items-center justify-between gap-3">
            <span>Lower Price Bound:</span>
            <input
              type="range"
              min={-60}
              max={-5}
              step={5}
              value={lowerPct}
              onChange={(e) => setLowerPct(Number(e.target.value))}
              className="flex-1 accent-rose-400"
            />
            <span className="font-mono text-rose-300 w-16 text-right">{lowerPct}%</span>
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>Upper Price Bound:</span>
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={upperPct}
              onChange={(e) => setUpperPct(Number(e.target.value))}
              className="flex-1 accent-lime-400"
            />
            <span className="font-mono text-lime-300 w-16 text-right">+{upperPct}%</span>
          </label>
        </div>
      </section>

      {/* 5 Exact CLMM Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
          <div className="text-xs text-slate-400">Concentrated Est. APR</div>
          <div className="text-2xl font-extrabold text-lime-400 mt-1">
            {sim.concentratedAprPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Base full-range: {sim.baseFullRangeAprPct}%
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
          <div className="text-xs text-slate-400">Capital Efficiency</div>
          <div className="text-2xl font-extrabold text-cyan-300 mt-1">
            {sim.capitalEfficiency}x
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Range [{lowerPct}%, +{upperPct}%]
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
          <div className="text-xs text-slate-400">Projected Fees ({horizonDays}d)</div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">
            +${sim.projectedFeesUsd.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            ~${sim.dailyFeeUsd.toFixed(2)} / day (in-range)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
          <div className="text-xs text-slate-400">Worst-Case IL (-60% Shock)</div>
          <div className="text-2xl font-extrabold text-rose-400 mt-1">
            {sim.worstCaseIlPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            -${Math.abs(sim.worstCaseIlUsd).toLocaleString()} vs HODL
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-400">Edge IL Break-Even</div>
          <div className="text-2xl font-extrabold text-amber-300 mt-1">
            {sim.breakEvenDaysAtEdge !== null ? `${sim.breakEvenDaysAtEdge}d` : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Days in-range to offset {lowerPct}% IL
          </div>
        </div>
      </section>

      {/* Chart: LP Value vs HODL across Price Shocks */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0D131F] p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-white">
              CLMM LP Position vs HODL Value Across Price Shocks
            </h2>
            <p className="text-xs text-slate-400">
              Visualizes exact concentrated liquidity divergence when price moves outside [{lowerPct}%, +{upperPct}%]
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sim.points}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="shockLabel" stroke="#64748B" fontSize={11} />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickFormatter={(v: number) => `$${Math.round(v).toLocaleString()}`}
                  width={72}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#06090F',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  name="HODL Portfolio ($)"
                  dataKey="hodlValueUsd"
                  stroke="#06B6D4"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  name="CLMM LP Value Ex-Fees ($)"
                  dataKey="lpValueUsd"
                  stroke="#F59E0B"
                  strokeWidth={2.25}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Pools Comparison Table */}
        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-5 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white mb-1">Side-by-Side Top Solana Pools</h2>
            <p className="text-xs text-slate-400 mb-3">
              Click any pool below to load its live CoinGecko TVL and 24h volume into the planner.
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {pools.slice(0, 8).map((p) => {
                const active = p.address === selectedPool.address;
                return (
                  <button
                    key={p.address}
                    type="button"
                    onClick={() => setSelectedAddress(p.address)}
                    className={`w-full rounded-xl p-2.5 border text-left transition flex items-center justify-between ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400/60'
                        : 'bg-[#06090F] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {p.dex} · TVL {fmtUsd(p.liquidityUsd)}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-xs font-bold text-lime-400">{p.baseAprPct}% APR</div>
                      <div className="text-[11px] text-slate-400">Vol {fmtUsd(p.volume24hUsd)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 border-t border-slate-800 pt-2">
            Note: Projected fees assume price stays inside [{lowerPct}%, +{upperPct}%] at current 24h pool volume.
          </div>
        </div>
      </section>
    </div>
  );
}
