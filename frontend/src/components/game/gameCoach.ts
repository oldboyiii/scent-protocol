import { FAMILY_INFO, FAMILY_OF, TIERS } from "./gameData";
import type { Answer, Feedback, Guess, Tier } from "./gameData";
import type { WhiffMood } from "@/components/mascot/Whiff";

export interface CoachInput {
  answer: Answer;
  /** Every guess so far with its feedback per tier. */
  scored: Array<{ g: Guess; fb: Record<Tier, Feedback> }>;
  solved: boolean;
  over: boolean;
  /** Free hints unlocked by missing guesses. */
  freeHints: number;
  /** How many of the three notes the player has picked for the next guess. */
  picksDone: number;
}

export interface Coach {
  mood: WhiffMood;
  text: string;
  /** Liquid level in the bottle, 0 to 1. */
  fill: number;
  color: string;
}

const DEFAULT_COLOR = "#a855f7";

/** Chooses what Whiff does and says from the state of the game. Pure, so it is easy to test. */
export function coachFor(s: CoachInput): Coach {
  const rightTiers = TIERS.filter((t) => s.scored.some((x) => x.fb[t] === "correct"));
  const lastRight = [...s.scored].reverse().flatMap((x) => TIERS.filter((t) => x.fb[t] === "correct").map((t) => x.g[t]))[0];
  const color = lastRight ? FAMILY_INFO[FAMILY_OF[lastRight]].color : DEFAULT_COLOR;
  const fill = Math.min(1, 0.25 + 0.25 * rightTiers.length);

  if (s.over && s.solved) {
    const n = s.scored.length;
    return { mood: "happy", text: n <= 2 ? `You named it in ${n}! A true nose.` : `You named it in ${n}! Well sniffed.`, fill: 1, color };
  }
  if (s.over) {
    const a = s.answer;
    return { mood: "sad", text: `So close. It was ${a.top}, ${a.heart} and ${a.base}. Come back tomorrow!`, fill: 0.3, color };
  }
  if (s.scored.length === 0) {
    return s.picksDone === 3
      ? { mood: "sniff", text: "Ooh, a full guess. Press submit when you are ready.", fill, color }
      : { mood: "wave", text: "Hi, I am Whiff! Press play, then pick one note for each layer.", fill, color };
  }

  const last = s.scored[s.scored.length - 1].fb;
  const right = TIERS.filter((t) => last[t] === "correct").length;
  const family = TIERS.filter((t) => last[t] === "family").length;
  const hint = s.freeHints > 0 ? " I sniffed out a free hint for you." : "";
  let text: string;
  let mood: WhiffMood = "think";
  if (s.picksDone === 3) {
    mood = "sniff";
    text = "That looks like a full guess. Press submit when you are ready.";
  } else if (right >= 2) text = "Two right! Just one note left to find." + hint;
  else if (right === 1) text = "One note is right. Keep it and try the others." + hint;
  else if (family > 0) text = "Close: right family, wrong note. Sniff again." + hint;
  else {
    mood = "sad";
    text = "Nothing matched that time. Try a different family." + hint;
  }
  return { mood, text, fill, color };
}
