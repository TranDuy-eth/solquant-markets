import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { SolanaProvider } from '@/components/SolanaProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'SolQuant — Solana Strategy Backtester, CLMM LP & RWA Risk Terminal',
  description:
    'Backtest Solana DEX & RWA strategies with explicit fee/slippage drag, simulate concentrated liquidity Impermanent Loss, and hedge tail risk with Tokenized RWAs via CoinGecko API.',
  icons: { icon: '/icon.svg' }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#06090F] text-slate-100 antialiased selection:bg-cyan-500/30">
        <SolanaProvider>{children}</SolanaProvider>
      </body>
    </html>
  );
}
