'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Transaction } from '@solana/web3.js';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Play,
  SlidersHorizontal
} from 'lucide-react';
import { SUPPORTED_ASSETS } from '@/lib/coingecko';
import type { StrategyId } from '@/lib/quant';
import type { BacktestApiResponse } from '@/lib/types';

interface BacktesterViewProps {
  onDataTier?: (tier: string) => void;
}

export function BacktesterView({ onDataTier }: BacktesterViewProps) {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();

  const [mode, setMode] = useState<'coin' | 'pool'>('coin');
  const [assetId, setAssetId] = useState<string>('solana');
  const [poolAddress, setPoolAddress] = useState<string>('');
  const [strategy, setStrategy] = useState<StrategyId>('sma_crossover');
  const [days, setDays] = useState<30 | 90>(90);
  const [capital, setCapital] = useState<number>(10000);
  const [feeBps, setFeeBps] = useState<number>(25);
  const [slippageBps, setSlippageBps] = useState<number>(30);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BacktestApiResponse | null>(null);

  const [attesting, setAttesting] = useState(false);
  const [attestMsg, setAttestMsg] = useState<string | null>(null);

  const runBacktest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        strategy,
        days: String(days),
        capital: String(capital),
        feeBps: String(feeBps),
        slippageBps: String(slippageBps)
      });
      if (mode === 'pool' && poolAddress.trim()) {
        qs.set('pool', poolAddress.trim());
      } else {
        qs.set('asset', assetId);
      }

      const res = await fetch(`/api/backtest?${qs.toString()}`);
      const json = (await res.json()) as BacktestApiResponse & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Backtest failed');
      setData(json);
      if (json.dataTier && onDataTier) onDataTier(json.dataTier);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backtest failed');
    } finally {
      setLoading(false);
    }
  }, [assetId, capital, days, feeBps, mode, onDataTier, poolAddress, slippageBps, strategy]);

  useEffect(() => {
    runBacktest();
  }, [runBacktest]);

  const handleAttest = async () => {
    setAttestMsg(null);
    if (!publicKey || !data) {
      setAttestMsg('Connect Phantom or Solflare at top right to sign a Memo risk plan.');
      return;
    }
    setAttesting(true);
    try {
      const summary = `${data.assetLabel} | ${data.result.strategyLabel} | Net: ${data.result.netReturnPct}% | Sharpe: ${data.result.sharpeRatio} | MaxDD: ${data.result.maxDrawdownPct}% | Drag: $${data.result.feeAndSlippageDragUsd}`;
      const res = await fetch('/api/attest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account: publicKey.toBase58(), summary })
      });
      const json = (await res.json()) as { transaction?: string; error?: string };
      if (!res.ok || !json.transaction) throw new Error(json.error || 'Attest error');
      const raw = Uint8Array.from(atob(json.transaction), (c) => c.charCodeAt(0));
      const sig = await sendTransaction(Transaction.from(raw), connection);
      setAttestMsg(`Confirmed on Solana! Tx: ${sig}`);
    } catch (err) {
      setAttestMsg(err instanceof Error ? err.message : 'Transaction rejected');
    } finally {
      setAttesting(false);
    }
  };

  const r = data?.result;

  return (
    <div className="space-y-6">
      {/* Parameter Controls */}
      <section className="rounded-2xl border border-cyan-500/25 bg-[#0D131F] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-cyan-400" />
              DEX &amp; RWA Strategy Backtester (Fee &amp; Slippage Explicit)
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Test systematic strategies on historical CoinGecko asset prices or any Solana DEX pool (zero survivorship bias) with real execution drag.
            </p>
          </div>
          <div className="flex rounded-xl border border-slate-800 bg-[#06090F] p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode('coin')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                mode === 'coin' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
              }`}
            >
              Crypto &amp; RWA Assets
            </button>
            <button
              type="button"
              onClick={() => setMode('pool')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                mode === 'pool' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
              }`}
            >
              Custom Solana Pool
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {mode === 'coin' ? (
            <div className="lg:col-span-2">
              <label className="block text-[11px] uppercase text-slate-400 mb-1">
                Asset (CoinGecko)
              </label>
              <select
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                data-asset-select="true"
                className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400"
              >
                {SUPPORTED_ASSETS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.symbol} — {a.name} [{a.kind}]
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="lg:col-span-2">
              <label className="block text-[11px] uppercase text-slate-400 mb-1">
                Solana Pool Address (Any Live or Dead Pool)
              </label>
              <input
                type="text"
                value={poolAddress}
                onChange={(e) => setPoolAddress(e.target.value)}
                placeholder="e.g. C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg"
                className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          <div className="lg:col-span-2">
            <label className="block text-[11px] uppercase text-slate-400 mb-1">Strategy</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as StrategyId)}
              data-strategy-select="true"
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="sma_crossover">SMA 7 / 21 Trend Crossover</option>
              <option value="rsi_mean_reversion">RSI (14) Mean Reversion (35/65)</option>
              <option value="grid">10d Rolling Grid (+/- 6%)</option>
              <option value="dca">Weekly Dollar-Cost Averaging</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase text-slate-400 mb-1">Window</label>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value) === 30 ? 30 : 90)}
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm text-white"
            >
              <option value={90}>90 Days</option>
              <option value={30}>30 Days</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase text-slate-400 mb-1">
              Capital (USD)
            </label>
            <input
              type="number"
              min={100}
              step={500}
              value={capital}
              onChange={(e) => setCapital(Math.max(100, Number(e.target.value) || 10000))}
              className="w-full rounded-xl bg-[#06090F] border border-slate-700 px-3 py-2 text-xs sm:text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300">
            <label className="flex items-center gap-2">
              <span>DEX Fee:</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={feeBps}
                onChange={(e) => setFeeBps(Number(e.target.value))}
                className="accent-cyan-400"
              />
              <span className="font-mono text-cyan-300">{feeBps} bps</span>
            </label>
            <label className="flex items-center gap-2">
              <span>Slippage:</span>
              <input
                type="range"
                min={0}
                max={150}
                step={5}
                value={slippageBps}
                onChange={(e) => setSlippageBps(Number(e.target.value))}
                className="accent-lime-400"
              />
              <span className="font-mono text-lime-300">{slippageBps} bps</span>
            </label>
          </div>

          <button
            type="button"
            onClick={runBacktest}
            disabled={loading}
            className="rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs sm:text-sm px-4 py-2 inline-flex items-center gap-1.5"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Run Simulation
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading && !r ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-12 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
        </div>
      ) : r ? (
        <>
          {/* 5 Quant KPIs */}
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
              <div className="text-xs text-slate-400">Net Return (After Drag)</div>
              <div
                className={`text-2xl font-extrabold mt-1 ${
                  r.netReturnPct >= 0 ? 'text-lime-400' : 'text-rose-400'
                }`}
              >
                {r.netReturnPct >= 0 ? '+' : ''}
                {r.netReturnPct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Final: ${r.finalEquity.toLocaleString()}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
              <div className="text-xs text-slate-400">Buy &amp; Hold Benchmark</div>
              <div
                className={`text-2xl font-extrabold mt-1 ${
                  r.buyHoldReturnPct >= 0 ? 'text-cyan-300' : 'text-rose-400'
                }`}
              >
                {r.buyHoldReturnPct >= 0 ? '+' : ''}
                {r.buyHoldReturnPct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Alpha: {r.alphaVsBuyHoldPct >= 0 ? '+' : ''}
                {r.alphaVsBuyHoldPct}%
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
              <div className="text-xs text-slate-400">Fee + Slippage Drag</div>
              <div className="text-2xl font-extrabold text-amber-300 mt-1">
                -${r.feeAndSlippageDragUsd.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Gross: {r.grossReturnPct >= 0 ? '+' : ''}
                {r.grossReturnPct}% ({feeBps + slippageBps} bps/side)
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4">
              <div className="text-xs text-slate-400">Sharpe / Max Drawdown</div>
              <div className="text-2xl font-extrabold text-white mt-1">{r.sharpeRatio}</div>
              <div className="text-[11px] text-rose-400 mt-0.5">
                Max DD: {r.maxDrawdownPct}%
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-4 col-span-2 lg:col-span-1">
              <div className="text-xs text-slate-400">Trades &amp; Win Rate</div>
              <div className="text-2xl font-extrabold text-white mt-1">{r.tradeCount}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Win rate: {r.winRatePct}%</div>
            </div>
          </section>

          {/* Charts: Equity Curve + Underwater Drawdown */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0D131F] p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Net Strategy Equity vs Buy &amp; Hold ({data?.assetLabel})
                  </h2>
                  <p className="text-xs text-slate-400">{r.strategyLabel}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleAttest}
                    disabled={attesting}
                    className="rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-200 px-3 py-1.5 inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Attest Plan On-Chain
                  </button>
                  <a
                    href="https://jup.ag/swap/SOL-USDC"
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-lime-500/15 hover:bg-lime-500/25 border border-lime-500/40 text-xs font-semibold text-lime-300 px-3 py-1.5 inline-flex items-center gap-1"
                  >
                    Jupiter <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {attestMsg && (
                <div className="mb-3 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">{attestMsg}</span>
                </div>
              )}

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={r.equityCurve}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="date" stroke="#64748B" fontSize={11} minTickGap={24} />
                    <YAxis
                      stroke="#64748B"
                      fontSize={11}
                      domain={['auto', 'auto']}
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
                      name="Strategy Net Equity ($)"
                      dataKey="strategyEquity"
                      stroke="#84CC16"
                      strokeWidth={2.25}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      name="Buy & Hold ($)"
                      dataKey="buyHoldEquity"
                      stroke="#06B6D4"
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-5">
              <div className="mb-3">
                <h2 className="text-sm font-bold text-white">Underwater Drawdown (%)</h2>
                <p className="text-xs text-slate-400">
                  Peak-to-trough strategy equity risk across the window
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={r.equityCurve}>
                    <XAxis dataKey="date" stroke="#64748B" fontSize={11} minTickGap={28} />
                    <YAxis
                      stroke="#64748B"
                      fontSize={11}
                      tickFormatter={(v: number) => `${v}%`}
                      width={46}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#06090F',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px'
                      }}
                      formatter={(v: number) => [`${v}%`, 'Drawdown']}
                    />
                    <Area
                      type="monotone"
                      dataKey="drawdownPct"
                      stroke="#EF4444"
                      fill="#EF4444"
                      fillOpacity={0.22}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Execution Ledger */}
          <section className="rounded-2xl border border-slate-800 bg-[#0D131F] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                Simulated Trade Execution Ledger ({r.trades.length} fills)
              </h2>
              <span className="text-xs text-slate-400">
                Includes {feeBps} bps DEX fee + {slippageBps} bps slippage per side
              </span>
            </div>
            {r.trades.length === 0 ? (
              <div className="p-6 text-xs text-slate-400 text-center">
                No entry signals triggered in this parameter window. Try RSI Mean Reversion or Grid.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-[#06090F] text-slate-400 uppercase text-[11px] sticky top-0">
                    <tr>
                      <th className="px-5 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Side</th>
                      <th className="px-4 py-2.5">Fill Price</th>
                      <th className="px-4 py-2.5">Fee + Slippage</th>
                      <th className="px-4 py-2.5">Equity After Fill</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {r.trades.map((t, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/30">
                        <td className="px-5 py-2 font-mono text-slate-300">{t.date}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`font-bold px-2 py-0.5 rounded ${
                              t.side === 'BUY'
                                ? 'bg-lime-500/15 text-lime-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {t.side}
                          </span>
                        </td>
                        <td className="px-4 py-2 font-mono text-slate-200">
                          ${t.price >= 1 ? t.price.toFixed(2) : t.price.toFixed(6)}
                        </td>
                        <td className="px-4 py-2 font-mono text-amber-300">
                          -${t.feeAndSlippageUsd.toFixed(2)}
                        </td>
                        <td className="px-4 py-2 font-mono text-white">
                          ${t.equityAfter.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
