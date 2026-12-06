// Name That Scent: pure game logic (no React, no network). Everything here can be tested on its own.

export type Tier = "top" | "heart" | "base";
export type Family = "citrus" | "herbal" | "floral" | "woody" | "sweet" | "musk";
export type Feedback = "correct" | "family" | "miss";

export const TIERS: Tier[] = ["top", "heart", "base"];
export const TIER_LABEL: Record<Tier, string> = { top: "Top", heart: "Heart", base: "Base" };
export const TIER_HINT: Record<Tier, string> = {
  top: "The first impression, light and quick to fade.",
  heart: "The character, which appears once the top settles.",
  base: "The foundation, which lingers the longest.",
};

// The same note pools the contracts use.
export const POOLS: Record<Tier, string[]> = {
  top: ["Bergamot", "Lemon", "Lavender", "Grapefruit", "Orange", "Mint", "Eucalyptus", "Basil", "Rosemary", "Thyme"],
  heart: ["Rose", "Jasmine", "Lily", "Geranium", "Neroli", "Ylang-Ylang", "Chamomile", "Lavender", "Petitgrain", "Heliotrope"],
  base: ["Vanilla", "Sandalwood", "Cedarwood", "Vetiver", "Patchouli", "Amber", "Musk", "Tonka Bean", "Benzoin", "Oud"],
};

export const FAMILY_OF: Record<string, Family> = {
  Bergamot: "citrus", Lemon: "citrus", Grapefruit: "citrus", Orange: "citrus",
  Lavender: "herbal", Mint: "herbal", Eucalyptus: "herbal", Basil: "herbal", Rosemary: "herbal", Thyme: "herbal",
  Rose: "floral", Jasmine: "floral", Lily: "floral", Geranium: "floral", Neroli: "floral",
  "Ylang-Ylang": "floral", Chamomile: "floral", Petitgrain: "floral", Heliotrope: "floral",
  Sandalwood: "woody", Cedarwood: "woody", Vetiver: "woody", Patchouli: "woody", Oud: "woody",
  Vanilla: "sweet", Amber: "sweet", "Tonka Bean": "sweet", Benzoin: "sweet",
  Musk: "musk",
};

export const FAMILY_INFO: Record<Family, { label: string; color: string; blurb: string }> = {
  citrus: { label: "Citrus", color: "#facc15", blurb: "bright, zesty and fresh" },
  herbal: { label: "Herbal", color: "#4ade80", blurb: "green, aromatic and clean" },
  floral: { label: "Floral", color: "#f472b6", blurb: "soft, romantic and rounded" },
  woody: { label: "Woody", color: "#d97706", blurb: "warm, dry and grounding" },
  sweet: { label: "Sweet and resinous", color: "#fb923c", blurb: "rich, creamy and comforting" },
  musk: { label: "Musk", color: "#cbd5e1", blurb: "soft, skin-like and lingering" },
};

// ✅ Puzzle #1 = December 8, 2026 (day the game was announced)
const EPOCH = Date.UTC(2026, 11, 8);
const DAY = 86_400_000;

export const MAX_GUESSES = 6;

export function dayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}
export function puzzleNumber(now = Date.now()): number {
  return Math.max(1, Math.floor((now - EPOCH) / DAY) + 1);
}
export function msUntilNextPuzzle(now = Date.now()): number {
  const next = Math.floor(now / DAY) * DAY + DAY;
  return next - now;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type Answer = Record<Tier, string>;

export function answerFor(key: string): Answer {
  const pick = (tier: Tier) => POOLS[tier][hash(`${key}|${tier}|scent`) % POOLS[tier].length];
  return { top: pick("top"), heart: pick("heart"), base: pick("base") };
}

export type Guess = Record<Tier, string>;

export function score(guess: Guess, answer: Answer): Record<Tier, Feedback> {
  const out = {} as Record<Tier, Feedback>;
  for (const t of TIERS) {
    out[t] = guess[t] === answer[t] ? "correct" : FAMILY_OF[guess[t]] === FAMILY_OF[answer[t]] ? "family" : "miss";
  }
  return out;
}

export function isSolved(fb: Record<Tier, Feedback>): boolean {
  return TIERS.every((t) => fb[t] === "correct");
}

/** A short mood line from the answer's families, shown as the opening clue. */
export function moodLine(answer: Answer): string {
  const f = TIERS.map((t) => FAMILY_OF[answer[t]]);
  const openers: Record<Family, string> = {
    citrus: "A bright, sunlit opening",
    herbal: "A cool, green opening",
    floral: "A soft, flowery opening",
    woody: "A dry, woody opening",
    sweet: "A warm, sweet opening",
    musk: "A quiet, skin-close opening",
  };
  const hearts: Record<Family, string> = {
    citrus: "that stays lively",
    herbal: "that turns fresh and aromatic",
    floral: "that blooms into flowers",
    woody: "that deepens into wood",
    sweet: "that melts into something creamy",
    musk: "that turns soft and intimate",
  };
  const bases: Record<Family, string> = {
    citrus: "and ends clean.",
    herbal: "and ends green.",
    floral: "and ends floral.",
    woody: "and settles on a woody base.",
    sweet: "and settles on a sweet, resinous base.",
    musk: "and settles on a musky base.",
  };
  return `${openers[f[0]]} ${hearts[f[1]]} ${bases[f[2]]}`;
}

// ✅ A link to the game has been added at the end of the copied result.
export function shareText(number: number, guesses: Guess[], answer: Answer, solved: boolean, streak = 0): string {
  const mark: Record<Feedback, string> = { correct: "\u{1F7E9}", family: "\u{1F7E8}", miss: "\u2B1B" };
  const rows = guesses.map((g) => {
    const fb = score(g, answer);
    return TIERS.map((t) => mark[fb[t]]).join("");
  });
  const streakLine = solved && streak > 1 ? `\nStreak ${streak}` : "";
  return `Name That Scent #${number}  ${solved ? guesses.length : "X"}/${MAX_GUESSES}\n${rows.join("\n")}${streakLine}\n\nPlay today's puzzle: https://scent-protocol-pi.vercel.app/game`;
}

export function lesson(answer: Answer): string {
  const fam = TIERS.map((t) => FAMILY_INFO[FAMILY_OF[answer[t]]]);
  return `${answer.top} (${fam[0].label.toLowerCase()}, ${fam[0].blurb}) opens, ${answer.heart} (${fam[1].label.toLowerCase()}, ${fam[1].blurb}) forms the heart, and ${answer.base} (${fam[2].label.toLowerCase()}, ${fam[2].blurb}) holds it together.`;
}

/** Free hints that unlock as guesses run out: one after the 3rd guess, a second after the 5th. */
export function freeHintsFor(guessCount: number): number {
  return guessCount >= 5 ? 2 : guessCount >= 3 ? 1 : 0;
}

/**
 * How well a listed fragrance matches today's scent. An exact note counts 3, a note from the same family
 * counts 1 (per tier, best match only). `matched` lists the listing's notes that equal one of the answers.
 */
export function listingFit(answer: Answer, notes: string[]): { fit: number; matched: string[] } {
  let fit = 0;
  const matched: string[] = [];
  for (const t of TIERS) {
    const target = answer[t];
    if (notes.includes(target)) {
      fit += 3;
      matched.push(target);
    } else if (notes.some((n) => FAMILY_OF[n] && FAMILY_OF[n] === FAMILY_OF[target])) {
      fit += 1;
    }
  }
  return { fit, matched };
}
