"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { loadMarketListings } from "@/utils/marketListings";
import type { AdvisorListing } from "@/utils/advisorMatch";
import { FAMILY_INFO, FAMILY_OF, MAX_GUESSES, TIERS, TIER_LABEL, lesson, msUntilNextPuzzle, shareText, listingFit } from "./gameData";
import type { Answer, Guess } from "./gameData";

export interface Stats {
  played: number;
  wins: number;
  streak: number;
  best: number;
  lastWinKey: string | null;
  dist: number[]; // index 0..5 = solved on guess 1..6, index 6 = not solved
}

export const EMPTY_STATS: Stats = { played: 0, wins: 0, streak: 0, best: 0, lastWinKey: null, dist: [0, 0, 0, 0, 0, 0, 0] };

function useCountdown() {
  const [ms, setMs] = useState(msUntilNextPuzzle());
  useEffect(() => {
    const id = window.setInterval(() => setMs(msUntilNextPuzzle()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

interface Props {
  solved: boolean;
  answer: Answer;
  guesses: Guess[];
  number: number;
  hintsUsed: number;
  stats: Stats;
}

type Fit = { l: AdvisorListing; fit: number; matched: string[] };

/** Listed fragrances that share notes with today's scent, so the puzzle leads somewhere. */
function OnMarketplace({ answer }: { answer: Answer }) {
  const [items, setItems] = useState<Fit[] | null>(null);

  useEffect(() => {
    let live = true;
    loadMarketListings()
      .then((all) => {
        if (!live) return;
        const ranked = all
          .map((l) => ({ l, ...listingFit(answer, l.notes) }))
          .filter((x) => x.fit > 0)
          .sort((a, b) => b.fit - a.fit || a.l.priceUsdc - b.l.priceUsdc)
          .slice(0, 3);
        setItems(ranked);
      })
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [answer]);

  if (items === null) return <div className="mt-5 h-24 animate-pulse rounded-xl border border-white/10 bg-white/[0.03]" aria-hidden />;
  if (items.length === 0) return null;

  return (
    <div className="mt-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/80">On the marketplace now</p>
      <p className="mt-1 text-sm text-white/55">Listed fragrances that share notes with today&apos;s scent.</p>
      <ul className="mt-3 grid gap-2">
        {items.map(({ l, matched }) => (
          <li key={`${l.collection}-${l.tokenId}`}>
            <Link
              href={l.href}
              className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 transition-colors hover:border-amber-400/40 hover:bg-white/[0.07]"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-white">{l.name}</span>
                <span className="block truncate text-xs text-white/50">
                  {matched.length ? `Shares ${matched.join(", ")}` : "Same note families"}
                </span>
              </span>
              <span className="flex-shrink-0 text-sm font-semibold tabular-nums text-amber-300">{l.priceUsdc} USDC</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ResultPanel({ solved, answer, guesses, number, hintsUsed, stats }: Props) {
  const countdown = useCountdown();
  const [copied, setCopied] = useState(false);
  const max = Math.max(1, ...stats.dist);
  const winPct = stats.played ? Math.round((stats.wins / stats.played) * 100) : 0;

  async function share() {
    const text = `${shareText(number, guesses, answer, solved, stats.streak)}${hintsUsed ? `\nHints: ${hintsUsed}` : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy your result:", text);
    }
  }

  return (
    <section aria-live="polite" className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: solved ? "#34d399" : "#fbbf24" }}>
        {solved ? `Solved in ${guesses.length} of ${MAX_GUESSES}` : "Not this time"}
      </p>
      <h3 className="font-display mt-1 text-3xl font-semibold text-white">{solved ? "You named it." : "Today's scent"}</h3>

      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {TIERS.map((t) => {
          const fam = FAMILY_INFO[FAMILY_OF[answer[t]]];
          return (
            <li key={t} className="rounded-xl border bg-white/[0.04] px-3 py-2.5" style={{ borderColor: `${fam.color}66` }}>
              <p className="text-[10px] uppercase tracking-wider text-white/45">{TIER_LABEL[t]}</p>
              <p className="text-base font-semibold text-white">{answer[t]}</p>
              <p className="text-xs" style={{ color: fam.color }}>
                {fam.label}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-white/65">{lesson(answer)}</p>

      <div className="mt-5 grid grid-cols-4 gap-2 text-center">
        {[
          ["Played", stats.played],
          ["Win rate", `${winPct}%`],
          ["Streak", stats.streak],
          ["Best", stats.best],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-white/10 bg-white/[0.03] py-2">
            <p className="font-display text-2xl font-semibold text-white">{value}</p>
            <p className="text-[10px] uppercase tracking-wider text-white/45">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-1.5" aria-label="Guess distribution">
        {stats.dist.slice(0, MAX_GUESSES).map((n, i) => (
          <div key={i} className="flex items-center gap-2 text-xs text-white/60">
            <span className="w-3 text-right">{i + 1}</span>
            <div className="h-4 flex-1 overflow-hidden rounded bg-white/[0.06]">
              <div className="h-full rounded bg-amber-400/70" style={{ width: `${Math.max(n ? 8 : 0, (n / max) * 100)}%` }} />
            </div>
            <span className="w-4">{n}</span>
          </div>
        ))}
      </div>

      <OnMarketplace answer={answer} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={share}
          className="min-h-[44px] rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
        >
          {copied ? "Copied to clipboard" : "Share result"}
        </button>
        <p className="text-sm text-white/55">
          Next puzzle in <span className="font-semibold tabular-nums text-white">{countdown}</span>
        </p>
      </div>
    </section>
  );
}
