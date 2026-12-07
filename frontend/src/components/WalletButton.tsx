"use client";

import { useState } from "react";
import { useAccount, useChainId, useConnect, useDisconnect, useEnsName, useSwitchChain } from "wagmi";
import type { Connector } from "wagmi";
import SlideOver from "@/components/SlideOver";

const ARC_CHAIN_ID = 5042;
const WALLETCONNECT_ENABLED = Boolean(process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID);

function explain(err: unknown, wallet: string): string {
  const e = err as { name?: string; code?: number; shortMessage?: string; message?: string };
  if (e?.code === 4001 || e?.name === "UserRejectedRequestError") return `You cancelled the request in ${wallet}.`;
  if (e?.code === -32002) return `${wallet} already has a request open. Open the wallet and finish it.`;
  return (e?.shortMessage || e?.message || `Could not connect to ${wallet}.`).slice(0, 160);
}

function short(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function WalletIcon({ connector }: { connector: Connector }) {
  if (connector.icon) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={connector.icon} alt="" className="h-8 w-8 rounded-lg" />;
  }
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sm font-bold text-white/70" aria-hidden>
      {connector.name.slice(0, 1)}
    </span>
  );
}

/**
 * Some browsers announce the same wallet more than once, which showed every wallet twice. Keep one entry per
 * wallet id and per wallet name, and keep the connected one if it is among the duplicates.
 */
function uniqueConnectors(list: Connector[], activeUid?: string): Connector[] {
  const ordered = [...list].sort((a, b) => Number(b.uid === activeUid) - Number(a.uid === activeUid));
  const ids = new Set<string>();
  const names = new Set<string>();
  const kept = new Set<Connector>();
  for (const c of ordered) {
    const name = c.name.trim().toLowerCase();
    if (ids.has(c.id) || names.has(name)) continue;
    ids.add(c.id);
    names.add(name);
    kept.add(c);
  }
  return list.filter((c) => kept.has(c));
}

/**
 * Wallet button and chooser. It lists every wallet the browser announces (MetaMask, Rabby, Coinbase and so
 * on, separately) plus WalletConnect, and lets you switch wallets without disconnecting by hand first.
 */
export default function WalletButton() {
  const { address, isConnected, connector: active } = useAccount();
  const chainId = useChainId();
  const { data: ens } = useEnsName({ address, chainId: 1 });
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Wallets announced by the browser have their own id (for example io.metamask). The plain "injected" one is a fallback.
  const announced = uniqueConnectors(connectors.filter((c) => c.type === "injected" && c.id !== "injected"), active?.uid);
  const fallback = connectors.filter((c) => c.id === "injected");
  const walletConnect = uniqueConnectors(connectors.filter((c) => c.id === "walletConnect"), active?.uid);
  const list: Connector[] = [
    ...announced,
    ...(announced.length === 0 ? fallback : []),
    ...(WALLETCONNECT_ENABLED ? walletConnect : []),
  ];

  async function pick(c: Connector) {
    setError(null);
    setBusy(c.uid);
    try {
      // Choosing a different wallet while one is connected: disconnect it first, then connect the new one.
      if (isConnected) await disconnectAsync();
      await connectAsync({ connector: c });
      setOpen(false);
    } catch (e) {
      setError(explain(e, c.name));
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    setError(null);
    try {
      await disconnectAsync();
      setOpen(false);
    } catch (e) {
      setError(explain(e, "your wallet"));
    }
  }

  async function toArc() {
    setError(null);
    try {
      await switchChainAsync({ chainId: ARC_CHAIN_ID });
    } catch (e) {
      setError(explain(e, active?.name ?? "your wallet"));
    }
  }

  async function copy() {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition-all hover:bg-white/10"
      >
        {isConnected && address ? ens || short(address) : "Connect Wallet"}
      </button>

      <SlideOver open={open} onClose={() => setOpen(false)} title={isConnected ? "Your wallet" : "Connect wallet"}>
        {isConnected && address && (
          <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
            <div className="flex items-center gap-3">
              {active && <WalletIcon connector={active} />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{active?.name ?? "Wallet"}</p>
                <button type="button" onClick={copy} className="text-xs text-white/60 hover:text-white">
                  {copied ? "Copied" : short(address)}
                </button>
              </div>
            </div>
            {chainId !== ARC_CHAIN_ID && (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3">
                <p className="text-xs text-amber-200">This wallet is not on Arc Network.</p>
                <button
                  type="button"
                  onClick={toArc}
                  className="mt-2 min-h-[44px] w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 text-sm font-semibold text-white"
                >
                  Switch to Arc Network
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={disconnect}
              className="mt-3 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Disconnect
            </button>
          </div>
        )}

        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">
          {isConnected ? "Switch to another wallet" : "Choose a wallet"}
        </p>
        <ul className="space-y-2">
          {list.map((c) => {
            const isActive = isConnected && active?.uid === c.uid;
            return (
              <li key={c.uid}>
                <button
                  type="button"
                  onClick={() => pick(c)}
                  disabled={busy !== null || isActive}
                  className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-left transition-colors hover:border-amber-400/40 hover:bg-white/[0.08] disabled:opacity-60"
                >
                  <WalletIcon connector={c} />
                  <span className="flex-1 text-sm font-semibold text-white">{c.id === "injected" ? "Browser wallet" : c.name}</span>
                  <span className="text-xs text-white/50">{isActive ? "Connected" : busy === c.uid ? "Check your wallet..." : ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {announced.length === 0 && fallback.length === 0 && (
          <p className="mt-3 text-xs text-white/55">No browser wallet found. Install MetaMask or Rabby, or use WalletConnect on your phone.</p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}
      </SlideOver>
    </>
  );
}
