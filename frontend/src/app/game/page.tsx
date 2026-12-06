import SectionHeader from "@/components/home/SectionHeader";
import NameThatScent from "@/components/game/NameThatScent";

export const metadata = {
  title: "Name That Scent | ScentProtocol",
  description: "A daily puzzle: listen to a mystery fragrance, read the clue and name its top, heart and base notes.",
};

export default function GamePage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-10">
      <SectionHeader
        eyebrow="Daily game"
        title="Name That Scent"
        subtitle="Listen, read the clue, and name the top, heart and base notes. One puzzle a day, the same for everyone."
      />
      <div className="mt-8">
        <NameThatScent />
      </div>
    </main>
  );
}
