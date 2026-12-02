'use client';

import React, { useEffect, useState } from 'react';
import { Check, Code2, Copy, ExternalLink, Loader2, ShieldCheck, Zap } from 'lucide-react';

interface ActionResponse {
  icon: string;
  title: string;
  description: string;
  links?: { actions?: Array<{ label: string; href: string }> };
}

export function TradeBlinkView() {
  const [data, setData] = useState<ActionResponse | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/actions/trade')
      .then((r) => r.json())
      .then((d: ActionResponse) => setData(d))
      .catch(() => setData(null));
  }, []);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const blinkUrl = `https://dial.to/?action=solana-action:${encodeURIComponent(
    `${origin}/api/actions/trade`
  )}`;

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-cyan-500/25 bg-[#0D131F] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-cyan-400" />
            Solana Actions v2 / Quant Signal Blink
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Share live CoinGecko-backed backtest signals and LP APR readouts on X or Dialect so traders can sign an on-chain Risk Snapshot Memo in one click.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 px-3.5 py-2 inline-flex items-center gap-1.5"
          >
            <Code2 className="w-4 h-4 text-cyan-400" />
            {showJson ? 'Hide Actions JSON' : 'Inspect Actions JSON'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(blinkUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold px-3.5 py-2 inline-flex items-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Blink URL' : 'Copy Blink URL'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-lime-300">
              <ShieldCheck className="w-4 h-4" />
              Live Blink Preview (X-Action-Version: 2.1.3)
            </span>
            <a href="/actions.json" target="_blank" rel="noreferrer" className="font-mono hover:text-white inline-flex items-center gap-1">
              /actions.json <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {!data ? (
            <div className="h-64 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-700 bg-[#06090F] overflow-hidden">
              <div className="p-5 bg-gradient-to-r from-[#0D131F] to-cyan-950/30 flex items-center gap-4 border-b border-slate-800">
                <img src={data.icon} alt="SolQuant" className="w-14 h-14 rounded-xl border border-slate-700" />
                <div>
                  <div className="text-[10px] font-mono text-cyan-300">
                    {origin.replace(/^https?:\/\//, '')} · Solana Action
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">{data.title}</h2>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{data.description}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(data.links?.actions ?? []).map((act, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => navigator.clipboard.writeText(blinkUrl)}
                      className={`rounded-xl py-2 px-3 text-xs font-bold transition ${
                        idx === 0
                          ? 'bg-lime-500 hover:bg-lime-400 text-slate-950'
                          : 'bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200'
                      }`}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0D131F] p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Dialect / Solana Actions Integration</h2>
          <div className="rounded-xl bg-[#06090F] border border-slate-800 p-3 text-xs font-mono text-slate-300 break-all">
            {blinkUrl}
          </div>
          {showJson && data && (
            <pre className="rounded-xl bg-[#06090F] border border-slate-800 p-4 text-[11px] font-mono text-lime-300 max-h-72 overflow-y-auto">
              {JSON.stringify(data, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </section>
  );
}
