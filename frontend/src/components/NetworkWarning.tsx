"use client";

import { useEffect, useState } from "react";
import { useAccount, useSwitchChain } from "wagmi";

const ARC_CHAIN_ID = 5042;

/**
 * Global banner that appears when the connected wallet is on the wrong network.
 * Shown automatically — no need to open the wallet panel to see the warning.
 * Prevents confusing transaction errors during minting, offers, etc.
 */
export default function NetworkWarning() {
  const { isConnected, chain } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Reset dismissed state when chain or connection changes.
  useEffect(() => {
    setDismissed(false);
    setError(null);
  }, [chain?.id, isConnected]);

  // Not connected, or already on Arc — nothing to show.
  if (!isConnected) return null;
  if (chain?.id === ARC_CHAIN_ID) return null;
  if (dismissed) return null;

  async function handleSwitch() {
    setError(null);
    setBusy(true);
    try {
      await switchChainAsync({ chainId: ARC_CHAIN_ID });
    } catch (e) {
      const err = e as { code?: number; shortMessage?: string; message?: string };
      if (err?.code === 4001) {
        setError("Switch request was rejected. Please switch to Arc Network manually.");
      } else {
        setError(err?.shortMessage || err?.message || "Could not switch network.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed top-16 left-0 right-0 z-40 px-4 pointer-events-none">
      <div className="mx-auto max-w-2xl pointer-events-auto">
        <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-orange-500/20 backdrop-blur-xl shadow-2xl shadow-amber-500/20 p-4 flex items-center gap-4">
          {/* Warning icon */}
          <div className="flex-shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/20">
            <svg className="h-5 w-5 text-amber-300" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.84-2.75L13.74 4a2 2 0 00-3.48 0L3.16 16.25A2 2 0 005 19z" />
            </svg>
          </div>

          {/* Message */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-amber-100">Wrong network</p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              You are on <span className="font-semibold">{chain?.name ?? "unknown network"}</span>. ScentProtocol requires Arc Network.
            </p>
            {error && (
              <p className="text-xs text-red-300 mt-1">{error}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex-shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={handleSwitch}
              disabled={busy}
              className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-sm font-semibold text-white shadow-lg shadow-amber-500/30 hover:shadow-amber-500/50 transition-all disabled:opacity-50"
            >
              {busy ? "Switching..." : "Switch to Arc"}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
