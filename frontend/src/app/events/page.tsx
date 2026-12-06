"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getEthereum } from "@/utils/walletProvider";

interface EventItem {
  id: string;
  name: string;
  description: string;
  longDescription?: string;
  totalSupply: number;
  minted: number;
  price: string;
  startDate: string;
  endDate?: string;
  status: "live" | "upcoming" | "ended";
  partner?: string;
  isLaunch?: boolean;
  keyFacts?: { label: string; value: string }[];
}

// Updated to the newly deployed contract addresses
const GENESIS_CONTRACT_ADDRESS = "0x37D6a1c730B8DdbB70aD765B39b1edc5Dad12EF6";
const MFW_CONTRACT_ADDRESS = "0x2Eb16402a50EE92bc3012038A0059ac4e9f7dF20";

const GENESIS_ABI = [
  "function getRemainingSupply() external view returns (uint256)"
];
const MFW_ABI = [
  "function getRemainingSupply() external view returns (uint256)"
];

const INITIAL_EVENTS: EventItem[] = [
  {
    id: "genesis",
    name: "Genesis Collection",
    description: "The first 100 AI-generated fragrances on Arc Mainnet.",
    longDescription:
      "A historic moment — the very first collection minted on Arc Mainnet. Genesis marks the official launch of ScentProtocol as a fully on-chain digital perfume house. Every holder becomes a founding member of the ecosystem with lifetime benefits.",
    totalSupply: 100,
    minted: 0,
    price: "0",
    startDate: "2025-09-16",
    status: "live",
    partner: "ScentProtocol × Arc Network",
    isLaunch: true,
    keyFacts: [
      { label: "Supply", value: "100 NFTs" },
      { label: "Price", value: "Free Mint" },
      { label: "Legendary Rate", value: "15% (vs 5%)" },
      { label: "Per Wallet", value: "Max 1" },
    ],
  },
  {
    id: "mfw-2026",
    name: "Milan Fashion Week 2026",
    description: "A vision for the future of fashion and digital perfumery.",
    longDescription:
      "ScentProtocol envisions a future where high fashion and digital perfumery intersect. Milan Fashion Week 2026 represents our first step toward this vision — a planned collaboration that will bring AI-generated fragrances to the world's most prestigious runway. Holders will receive a limited-edition digital badge and priority access to upcoming partnerships and drops.",
    totalSupply: 500,
    minted: 0,
    price: "5",
    startDate: "2026-09-22",
    endDate: "2026-09-28",
    status: "live",
    partner: "ScentProtocol × MFW 2026 (Planned)",
    isLaunch: false,
    keyFacts: [
      { label: "Dates", value: "Sep 22-28, 2026" },
      { label: "Supply", value: "500 NFTs" },
      { label: "Price", value: "5 USDC" },
      { label: "Bonus", value: "Limited-Edition Badge" },
    ],
  },
];

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>(INITIAL_EVENTS);
  const [activeTab, setActiveTab] = useState<"live" | "mfw" | "upcoming" | "ended">("live");

  useEffect(() => {
    async function fetchMintedCount() {
      try {
        const provider = getEthereum()
          ? new ethers.BrowserProvider(getEthereum())
          : new ethers.JsonRpcProvider("https://rpc.mainnet.arc.io");

        const genesisContract = new ethers.Contract(GENESIS_CONTRACT_ADDRESS, GENESIS_ABI, provider);
        const genesisRemaining = await genesisContract.getRemainingSupply();
        const genesisMinted = 100 - Number(genesisRemaining);

        const mfwContract = new ethers.Contract(MFW_CONTRACT_ADDRESS, MFW_ABI, provider);
        const mfwRemaining = await mfwContract.getRemainingSupply();
        const mfwMinted = 500 - Number(mfwRemaining);

        setEvents(prev => prev.map(event => {
          if (event.id === "genesis") {
            return { ...event, minted: genesisMinted };
          }
          if (event.id === "mfw-2026") {
            return { ...event, minted: mfwMinted };
          }
          return event;
        }));
      } catch (error) {
        console.error("Failed to fetch minted count:", error);
      }
    }

    fetchMintedCount();
  }, []);

  const filteredEvents = events.filter((e) => {
    if (activeTab === "live") return e.status === "live" && e.id !== "mfw-2026";
    if (activeTab === "mfw") return e.id === "mfw-2026";
    if (activeTab === "upcoming") return e.status === "upcoming";
    if (activeTab === "ended") return e.status === "ended";
    return false;
  });

  return (
    <div className="max-w-6xl mx-auto py-16 px-4 relative z-10">
      <header className="mb-12 text-center">
        <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-300/80">
          Events
        </p>
        <h1 className="font-display text-balance bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text pb-3 text-5xl font-semibold leading-[1.1] tracking-tight text-transparent sm:text-6xl">
          Events
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-white/55">
          Limited-time collections, exclusive drops, and special collaborations. Each event is a unique moment in digital perfumery history.
        </p>
      </header>

      {/* Daily game */}
      <Link
        href="/game"
        className="group mx-auto mb-10 flex max-w-3xl flex-col items-start gap-4 rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-emerald-400/[0.07] to-white/[0.03] p-5 transition-colors hover:border-emerald-400/50 sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="flex items-center gap-4">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-white/10 bg-emerald-400/10 text-emerald-300">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19V6l12-3v13M9 19a3 3 0 11-6 0 3 3 0 016 0zm12-3a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </span>
          <span>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300/90">Daily game</span>
            <span className="font-display block text-xl font-semibold text-white">Name That Scent</span>
            <span className="block text-sm text-white/55">Listen to a mystery fragrance and name its notes. A new puzzle every day.</span>
          </span>
        </span>
        <span className="inline-flex min-h-[44px] flex-shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 text-sm font-semibold text-white shadow-lg transition group-hover:brightness-110">
          Play today&apos;s puzzle
          <svg className="h-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </span>
      </Link>

      {/* Tabs */}
      <div className="flex justify-center gap-4 mb-12">
        <button
          onClick={() => setActiveTab("live")}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "live"
              ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30"
              : "bg-white/5 text-white/60 hover:bg-white/10"
          }`}
        >
          Live
          {events.filter((e) => e.status === "live" && e.id !== "mfw-2026").length > 0 && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-xs">
              {events.filter((e) => e.status === "live" && e.id !== "mfw-2026").length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("mfw")}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "mfw"
              ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30"
              : "bg-white/5 text-white/60 hover:bg-white/10"
          }`}
        >
          MFW 2026
          <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-xs">
            1
          </span>
        </button>

        <button
          onClick={() => setActiveTab("upcoming")}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "upcoming"
              ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30"
              : "bg-white/5 text-white/60 hover:bg-white/10"
          }`}
        >
          Upcoming
        </button>

        <button
          onClick={() => setActiveTab("ended")}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "ended"
              ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30"
              : "bg-white/5 text-white/60 hover:bg-white/10"
          }`}
        >
          Ended
        </button>
      </div>

      {/* Events */}
      {filteredEvents.length === 0 ? (
        <div className="text-center py-20 text-white/40">
          <p className="text-xl">No events in this category yet.</p>
          <p className="text-sm mt-2">Check back soon for upcoming drops!</p>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}

function EventCard({ event }: { event: EventItem }) {
  const progress = (event.minted / event.totalSupply) * 100;
  const isMFW = event.id === "mfw-2026";

  if (isMFW) {
    return (
      <Link href={`/events/${event.id}`}>
        <div className="group relative rounded-3xl overflow-hidden border border-purple-500/30 bg-gradient-to-br from-slate-900/90 via-indigo-950/50 to-slate-900/90 hover:border-purple-400/60 hover:shadow-[0_0_40px_rgba(168,85,247,0.1)] transition-all duration-300 cursor-pointer">

          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[...Array(25)].map((_, i) => (
              <div
                key={i}
                className="absolute w-1 h-1 bg-purple-400/40 rounded-full animate-pulse"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 3}s`,
                  animationDuration: `${2 + Math.random() * 3}s`,
                }}
              />
            ))}
          </div>

          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-400 to-transparent" />

          <div className="relative p-8 md:p-10 flex flex-col md:flex-row gap-10 items-center">

            <div className="flex-1 w-full order-2 md:order-1">
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                  Live Now
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border bg-purple-500/20 text-purple-300 border-purple-500/40 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Vision Drop
                </span>
                {event.partner && (
                  <span className="text-xs text-white/40">{event.partner}</span>
                )}
              </div>

              <h2 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-300 via-pink-400 to-amber-400 group-hover:from-purple-200 group-hover:via-pink-300 group-hover:to-amber-300 mb-4 transition-colors">
                {event.name}
              </h2>

              <p className="text-white/60 text-base max-w-2xl mb-4">
                {event.description}
              </p>

              {event.longDescription && (
                <p className="text-white/50 text-sm max-w-2xl leading-relaxed border-l-2 border-purple-500/30 pl-4 mb-6">
                  {event.longDescription}
                </p>
              )}

              {event.keyFacts && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                  {event.keyFacts.map((fact, i) => (
                    <div key={i} className="p-3 rounded-xl bg-black/30 border border-purple-500/20">
                      <p className="text-xs text-white/40 uppercase tracking-wider mb-1">
                        {fact.label}
                      </p>
                      <p className="text-base font-bold text-purple-400">
                        {fact.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-white/60">Minted</span>
                  <span className="text-white/60">
                    {event.minted} / {event.totalSupply}
                  </span>
                </div>
                <div className="h-3 bg-black/30 rounded-full overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-purple-400 via-pink-500 to-amber-500 shadow-[0_0_10px_rgba(168,85,247,0.5)] transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-white/40 mt-2">
                  {progress.toFixed(1)}% minted
                </p>
              </div>

              <div className="flex items-center justify-between pt-6 border-t border-white/10">
                <div>
                  <p className="text-xs text-white/40 uppercase mb-1">Price</p>
                  <p className="text-2xl font-bold text-white">
                    {event.price}{" "}
                    <span className="text-lg text-emerald-400">USDC</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 text-purple-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Mint Now</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="w-full md:w-72 flex-shrink-0 order-1 md:order-2">
              <div className="relative aspect-[3/4] rounded-2xl overflow-hidden border border-purple-500/30 bg-gradient-to-b from-purple-900/20 to-black/80 group-hover:border-purple-400/60 transition-all duration-500 shadow-2xl shadow-purple-900/20">

                <div className="absolute inset-0 flex flex-col items-center justify-center p-8">

                  <div className="w-16 h-8 bg-gradient-to-r from-amber-400 to-amber-600 rounded-t-lg shadow-[0_0_20px_rgba(245,158,11,0.6)] mb-1 relative z-10"></div>

                  <div className="w-8 h-6 bg-purple-400/20 border-x border-t border-purple-300/40 backdrop-blur-sm -mt-1 relative z-10"></div>

                  <div className="w-32 h-40 bg-gradient-to-t from-purple-600/30 via-purple-500/10 to-transparent rounded-t-[3rem] border border-purple-400/30 backdrop-blur-md -mt-1 relative z-10 flex items-center justify-center">
                     <div className="w-20 h-20 bg-purple-500/20 rounded-full blur-xl absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
                  </div>

                  <div className="absolute top-1/3 -right-4 w-2 h-2 bg-purple-400 rounded-full animate-ping opacity-70"></div>
                  <div className="absolute bottom-1/4 -left-6 w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse delay-700 opacity-70"></div>
                  <div className="absolute top-1/4 left-1/4 w-1 h-1 bg-white/40 rounded-full animate-pulse delay-300"></div>
                </div>

                <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                   <p className="text-xs text-emerald-400 font-mono text-center tracking-widest uppercase mb-1">Live Now</p>
                   <p className="text-[10px] text-white/40 text-center">MFW 2026 Edition</p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link href={`/events/${event.id}`}>
      <div className="group relative rounded-3xl overflow-hidden border-2 border-amber-500/50 bg-gradient-to-br from-amber-950/40 via-slate-900/90 to-orange-950/40 hover:border-amber-400/80 hover:shadow-[0_0_60px_rgba(245,158,11,0.15)] transition-all duration-300 cursor-pointer">

        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(25)].map((_, i) => (
            <div
              key={i}
              className="absolute w-1 h-1 bg-amber-400/40 rounded-full animate-pulse"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 3}s`,
                animationDuration: `${2 + Math.random() * 3}s`,
              }}
            />
          ))}
        </div>

        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-400 to-transparent" />

        <div className="relative p-8 md:p-10">
          <div className="mb-8">
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                Live Now
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border bg-amber-500/20 text-amber-300 border-amber-500/40 flex items-center gap-1.5">
                <svg viewBox="0 0 24 16" className="w-4 h-2.5">
                  <path d="M2 14 Q12 2 22 14" stroke="currentColor" strokeWidth="2" fill="none" />
                </svg>
                Mainnet Launch
              </span>
              {event.partner && (
                <span className="text-xs text-white/40">{event.partner}</span>
              )}
            </div>

            <h2 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-orange-500 group-hover:from-amber-100 group-hover:via-amber-300 group-hover:to-orange-400 mb-4 transition-colors">
              {event.name}
            </h2>

            <p className="text-white/60 text-base max-w-3xl mb-4">
              {event.description}
            </p>

            {event.longDescription && (
              <p className="text-white/50 text-sm max-w-3xl leading-relaxed border-l-2 border-amber-500/30 pl-4">
                {event.longDescription}
              </p>
            )}
          </div>

          {event.keyFacts && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
              {event.keyFacts.map((fact, i) => (
                <div key={i} className="p-3 rounded-xl bg-black/30 border border-amber-500/20">
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-1">
                    {fact.label}
                  </p>
                  <p className="text-base font-bold text-amber-400">
                    {fact.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="mb-8">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-white/60">Minted</span>
              <span className="text-white/60">
                {event.minted} / {event.totalSupply}
              </span>
            </div>
            <div className="h-3 bg-black/30 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-[0_0_10px_rgba(245,158,11,0.5)] transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-white/40 mt-2">
              {progress.toFixed(1)}% minted
            </p>
          </div>

          <div className="flex items-center justify-between pt-6 border-t border-white/10">
            <div>
              <p className="text-xs text-white/40 uppercase mb-1">Price</p>
              <p className="text-2xl font-bold text-white">
                {event.price === "0" ? (
                  <span className="text-emerald-400">Free Mint</span>
                ) : (
                  <>
                    {event.price}{" "}
                    <span className="text-lg text-emerald-400">USDC</span>
                  </>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 text-amber-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
              <span>Mint Now</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
