"use client";

import Whiff from "@/components/mascot/Whiff";
import type { Coach } from "./gameCoach";

/** Whiff with a speech bubble. The bubble is announced politely to screen readers. */
export default function WhiffCoach({ coach }: { coach: Coach }) {
  return (
    <div className="flex items-end gap-3 sm:gap-4">
      <Whiff mood={coach.mood} fill={coach.fill} color={coach.color} className="h-28 w-24 flex-shrink-0 sm:h-32 sm:w-28" />
      <div className="relative mb-3 min-w-0 flex-1 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-3">
        <span aria-hidden className="absolute -left-1.5 bottom-3 h-3 w-3 rotate-45 border-b border-l border-white/10 bg-[#2a1858]" />
        <p role="status" aria-live="polite" className="text-sm leading-relaxed text-white/85 sm:text-[15px]">
          {coach.text}
        </p>
      </div>
    </div>
  );
}
