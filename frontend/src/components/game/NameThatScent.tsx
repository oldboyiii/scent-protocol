"use client";

import { useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import ScentPlayer from "@/components/sound/ScentPlayer";
import ResultPanel, { EMPTY_STATS } from "./ResultPanel";
import WhiffCoach from "./WhiffCoach";
import { coachFor } from "./gameCoach";
import type { Stats } from "./ResultPanel";
import { FAMILY_INFO, FAMILY_OF, MAX_GUESSES, POOLS, TIERS, TIER_HINT, TIER_LABEL, answerFor, dayKey, isSolved, moodLine, puzzleNumber, score, freeHintsFor } from "./gameData";
import type { Feedback, Guess, Tier } from "./gameData";

interface DayState {
  key: string;
  guesses: Guess[];
  hints: number;
  counted: boolean;
}

const DAY_STORE = "nts:day:v1";
const STATS_STORE = "nts:stats:v1";
// Progress is kept per connected wallet ("guest" when none is connected), so switching wallets starts a fresh game.
const storeKey = (base: string, owner: string) => `${base}:${owner}`;

const TILE: Record<Feedback | "pending" | "empty", string> = {
  correct: "border-emerald-400/70 bg-emerald-500/25 text-white",
  family: "border-amber-400/70 bg-amber-500/20 text-white",
  miss: "border-white/10 bg-white/[0.07] text-white/50",
  pending: "border-white/40 bg-white/[0.1] text-white",
  empty: "border-dashed border-white/10 bg-transparent text-transparent",
};
const TILE_WORD: Record<Feedback, string> = { correct: "right note", family: "right family", miss: "not this one" };

function load<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function save(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: the game still works for this visit */
  }
}

function yesterdayKey(key: string): string {
  return dayKey(Date.parse(`${key}T00:00:00Z`) - 86_400_000);
}

export default function NameThatScent() {
  const today = dayKey();
  const answer = useMemo(() => answerFor(today), [today]);
  const number = puzzleNumber();
  const { address } = useAccount();
  const owner = address ? address.toLowerCase() : "guest";
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const ready = loadedFor === owner;
  const [day, setDay] = useState<DayState>({ key: today, guesses: [], hints: 0, counted: false });
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [picks, setPicks] = useState<Partial<Guess>>({});

  // Load the saved game of whichever wallet is connected now. Nothing is written until this has finished.
  useEffect(() => {
    const saved = load<DayState>(storeKey(DAY_STORE, owner));
    setDay(saved && saved.key === today ? saved : { key: today, guesses: [], hints: 0, counted: false });
    const s = load<Stats>(storeKey(STATS_STORE, owner));
    setStats(s ? { ...EMPTY_STATS, ...s } : EMPTY_STATS);
    setPicks({});
    setLoadedFor(owner);
  }, [today, owner]);

  const solved = day.guesses.some((g) => isSolved(score(g, answer)));
  const over = solved || day.guesses.length >= MAX_GUESSES;
  const freeHints = freeHintsFor(day.guesses.length);
  const hintsOpen = Math.min(TIERS.length, day.hints + freeHints);

  // Count the finished game once, then keep the streak up to date.
  useEffect(() => {
    if (!ready || !over || day.counted) return;
    const used = day.guesses.length;
    const next: Stats = { ...stats, dist: [...stats.dist], played: stats.played + 1 };
    if (solved) {
      next.wins += 1;
      next.streak = stats.lastWinKey === yesterdayKey(today) ? stats.streak + 1 : 1;
      next.best = Math.max(next.best, next.streak);
      next.lastWinKey = today;
      next.dist[used - 1] += 1;
    } else {
      next.streak = 0;
      next.dist[6] += 1;
    }
    setStats(next);
    setDay({ ...day, counted: true });
  }, [ready, over, day, solved, stats, today]);

  useEffect(() => {
    if (!ready) return;
    save(storeKey(DAY_STORE, owner), day);
    save(storeKey(STATS_STORE, owner), stats);
  }, [ready, day, stats, owner]);

  const scored = day.guesses.map((g) => ({ g, fb: score(g, answer) }));
  const ruledOut = (t: Tier) => new Set(scored.filter((s) => s.fb[t] === "miss").map((s) => s.g[t]));
  const known = (t: Tier) => {
    const hit = scored.find((s) => s.fb[t] !== "miss");
    return hit ? FAMILY_OF[hit.g[t]] : null;
  };
  const hinted = (t: Tier) => TIERS.indexOf(t) < hintsOpen;
  const complete = TIERS.every((t) => picks[t]);

  function submit() {
    if (!complete || over) return;
    const guess = picks as Guess;
    const fb = score(guess, answer);
    setDay({ ...day, guesses: [...day.guesses, guess] });
    // Notes that were right stay selected for the next guess.
    setPicks(Object.fromEntries(TIERS.filter((t) => fb[t] === "correct").map((t) => [t, guess[t]])) as Partial<Guess>);
  }
  function useHint() {
    if (over || hintsOpen >= TIERS.length) return;
    setDay({ ...day, hints: day.hints + 1 });
  }

  const rows = Array.from({ length: MAX_GUESSES }, (_, i) => {
    if (i < scored.length) return { kind: "done" as const, ...scored[i] };
    if (i === scored.length && !over) return { kind: "current" as const };
    return { kind: "empty" as const };
  });

  const coach = coachFor({ answer, scored, solved, over, freeHints, picksDone: TIERS.filter((t) => picks[t]).length });

  if (!ready) return <div className="h-96 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" aria-busy="true" />;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/80">Puzzle #{number}</p>
        <p className="font-display mt-1 text-2xl leading-snug text-white sm:text-3xl">{moodLine(answer)}</p>
        <div className="mt-4">
          <ScentPlayer
            variant="full"
            hideNotes
            tokenId={`daily-${today}`}
            perfume={{ name: "Mystery scent", rarity: 1, creator: "daily", topNotes: [answer.top], heartNotes: [answer.heart], baseNotes: [answer.base] }}
          />
        </div>
        <details className="mt-4 text-sm text-white/60">
          <summary className="cursor-pointer select-none text-white/80">How to play</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Listen to the scent and read the clue. Choose one top, one heart and one base note, then submit.</li>
            <li>Green: the right note in the right tier. Amber: the right family, wrong note. Gray: neither.</li>
            <li>Notes you have ruled out are dimmed. You have {MAX_GUESSES} guesses and up to 3 hints.</li>
          </ul>
        </details>
      </section>

      <WhiffCoach coach={coach} />

      <section aria-label="Your guesses" className="space-y-2">
        {rows.map((row, i) => (
          <div key={i} className="grid grid-cols-3 gap-2">
            {TIERS.map((t) => {
              let cls = TILE.empty;
              let text = "\u00a0";
              let label = `Guess ${i + 1}, ${TIER_LABEL[t]}: empty`;
              if (row.kind === "done") {
                cls = TILE[row.fb[t]];
                text = row.g[t];
                label = `Guess ${i + 1}, ${TIER_LABEL[t]} ${row.g[t]}: ${TILE_WORD[row.fb[t]]}`;
              } else if (row.kind === "current" && picks[t]) {
                cls = TILE.pending;
                text = picks[t] as string;
                label = `Current guess, ${TIER_LABEL[t]} ${picks[t]}`;
              }
              return (
                <div key={t} aria-label={label} className={`flex min-h-[48px] items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold transition-colors ${cls}`}>
                  {text}
                </div>
              );
            })}
          </div>
        ))}
      </section>

      {over ? (
        <ResultPanel solved={solved} answer={answer} guesses={day.guesses} number={number} hintsUsed={day.hints} stats={stats} />
      ) : (
        <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
          {TIERS.map((t) => {
            const out = ruledOut(t);
            const fam = known(t) ?? (hinted(t) ? FAMILY_OF[answer[t]] : null);
            return (
              <fieldset key={t}>
                <legend className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-white">
                  {TIER_LABEL[t]} note
                  <span className="text-xs font-normal text-white/45">{TIER_HINT[t]}</span>
                  {fam && (
                    <span className="text-xs font-semibold" style={{ color: FAMILY_INFO[fam].color }}>
                      Family: {FAMILY_INFO[fam].label}
                    </span>
                  )}
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {POOLS[t].map((n) => {
                    const selected = picks[t] === n;
                    const isOut = out.has(n);
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setPicks({ ...picks, [t]: selected ? undefined : n })}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                          selected ? "border-amber-400/80 bg-amber-400/15 text-white" : "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/35"
                        } ${isOut ? "opacity-40 line-through" : ""}`}
                      >
                        <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: FAMILY_INFO[FAMILY_OF[n]].color }} />
                        {n}
                        {isOut && <span className="sr-only"> (ruled out)</span>}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={!complete}
              onClick={submit}
              className="min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-6 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Submit guess
            </button>
            <button
              type="button"
              onClick={useHint}
              disabled={hintsOpen >= TIERS.length}
              className="min-h-[48px] rounded-xl border border-white/15 bg-white/[0.05] px-5 text-sm font-semibold text-white/80 transition hover:bg-white/10 disabled:opacity-40"
            >
              Hint ({hintsOpen}/{TIERS.length})
            </button>
            <p className="text-sm text-white/50">
              Guess {day.guesses.length + 1} of {MAX_GUESSES}
              {freeHints > 0 ? ` \u00b7 ${freeHints} free ${freeHints === 1 ? "hint" : "hints"} unlocked` : ""}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
