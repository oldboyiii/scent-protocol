"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ethers } from "ethers";
import { getContract } from "@/utils/contract";
import ScentCrest from "@/components/ScentCrest";
import EvolutionBadge from "@/components/EvolutionBadge";
import { evolve } from "@/utils/evolution";
import { getEthereum } from "@/utils/walletProvider";
import FitTitle from "@/components/FitTitle"; // 

// --- CONTRACT ADDRESSES ---
const NFT_CONTRACT_ADDRESS = "0x87950a56456Df786A249F484e9E56dF00fF207cb"; // V3
const GENESIS_CONTRACT_ADDRESS = "0x37D6a1c730B8DdbB70aD765B39b1edc5Dad12EF6";
const MFW_CONTRACT_ADDRESS = "0x2Eb16402a50EE92bc3012038A0059ac4e9f7dF20";
const VIRAL_CONTRACT_ADDRESS = "0x55A3527C87190fa8456De46247b52214287e8688";
const ALCHEMY_CONTRACT_ADDRESS = "0xe922c92423728b2092D61b6a9eD5ecA7d0e0B58D"; // Hybrids

const CACHE_KEY = "scentprotocol_gallery_cache";
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

const GENESIS_ABI = [
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "getPerfume",
    outputs: [{
      components: [
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "string", name: "name", type: "string" },
        { internalType: "uint8", name: "gender", type: "uint8" },
        { internalType: "uint8", name: "pType", type: "uint8" },
        { internalType: "string[3]", name: "topNotes", type: "string[3]" },
        { internalType: "string[3]", name: "heartNotes", type: "string[3]" },
        { internalType: "string[3]", name: "baseNotes", type: "string[3]" },
        { internalType: "uint8", name: "concentration", type: "uint8" },
        { internalType: "uint8", name: "rarity", type: "uint8" },
        { internalType: "uint256", name: "createdAt", type: "uint256" },
        { internalType: "address", name: "creator", type: "address" },
        { internalType: "bool", name: "isGenesis", type: "bool" }
      ],
      internalType: "struct ScentProtocolGenesis.Perfume",
      name: "",
      type: "tuple"
    }],
    stateMutability: "view",
    type: "function"
  }
];

const MFW_ABI = [
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "getPerfume",
    outputs: [{
      components: [
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "string", name: "name", type: "string" },
        { internalType: "uint8", name: "gender", type: "uint8" },
        { internalType: "uint8", name: "pType", type: "uint8" },
        { internalType: "string[3]", name: "topNotes", type: "string[3]" },
        { internalType: "string[3]", name: "heartNotes", type: "string[3]" },
        { internalType: "string[3]", name: "baseNotes", type: "string[3]" },
        { internalType: "uint8", name: "concentration", type: "uint8" },
        { internalType: "uint8", name: "rarity", type: "uint8" },
        { internalType: "uint256", name: "createdAt", type: "uint256" },
        { internalType: "address", name: "creator", type: "address" },
        { internalType: "bool", name: "hasExclusiveBadge", type: "bool" }
      ],
      internalType: "struct ScentProtocolMFW2026.Perfume",
      name: "",
      type: "tuple"
    }],
    stateMutability: "view",
    type: "function"
  }
];

const VIRAL_ABI = [
  {
    inputs: [{ internalType: "uint256", name: "tokenId", type: "uint256" }],
    name: "getPerfume",
    outputs: [{
      components: [
        { internalType: "uint256", name: "tokenId", type: "uint256" },
        { internalType: "string", name: "name", type: "string" },
        { internalType: "uint8", name: "gender", type: "uint8" },
        { internalType: "uint8", name: "pType", type: "uint8" },
        { internalType: "string[3]", name: "topNotes", type: "string[3]" },
        { internalType: "string[3]", name: "heartNotes", type: "string[3]" },
        { internalType: "string[3]", name: "baseNotes", type: "string[3]" },
        { internalType: "uint8", name: "concentration", type: "uint8" },
        { internalType: "uint8", name: "rarity", type: "uint8" },
        { internalType: "uint256", name: "createdAt", type: "uint256" },
        { internalType: "address", name: "creator", type: "address" }
      ],
      name: "",
      type: "tuple"
    }],
    stateMutability: "view",
    type: "function"
  },
  "function getNextTokenId() external view returns (uint256)"
];

const ALCHEMY_ABI = [
  {
    inputs: [{ internalType: "uint256", name: "hybridId", type: "uint256" }],
    name: "getHybridPerfume",
    outputs: [{
      components: [
        { internalType: "uint256", name: "hybridId", type: "uint256" },
        { internalType: "uint256", name: "parentTokenId1", type: "uint256" },
        { internalType: "uint256", name: "parentTokenId2", type: "uint256" },
        { internalType: "string", name: "name", type: "string" },
        { internalType: "uint8", name: "gender", type: "uint8" },
        { internalType: "uint8", name: "pType", type: "uint8" },
        { internalType: "string[3]", name: "topNotes", type: "string[3]" },
        { internalType: "string[3]", name: "heartNotes", type: "string[3]" },
        { internalType: "string[3]", name: "baseNotes", type: "string[3]" },
        { internalType: "uint8", name: "concentration", type: "uint8" },
        { internalType: "uint8", name: "rarity", type: "uint8" },
        { internalType: "uint256", name: "createdAt", type: "uint256" },
        { internalType: "address", name: "alchemist", type: "address" }
      ],
      name: "",
      type: "tuple"
    }],
    stateMutability: "view",
    type: "function"
  },
  "function nextHybridId() external view returns (uint256)"
];

interface GalleryItem {
  tokenId: number;
  contractAddress: string;
  name: string;
  rarity: number;
  gender: number;
  pType: number;
  concentration: number;
  topNotes: string[];
  createdAt: number;
  creator: string;
}

type SortOption = "newest" | "oldest" | "name" | "rarity" | "evolved";
type StageFilter = "any" | "aged" | "matured" | "vintage";

const STAGE_OPTIONS: Array<{ value: StageFilter; label: string; min: number }> = [
  { value: "any", label: "Any stage", min: 0 },
  { value: "aged", label: "Aged or older", min: 1 },
  { value: "matured", label: "Matured or older", min: 2 },
  { value: "vintage", label: "Vintage only", min: 3 },
];
type CollectionFilter = "all" | "scents" | "genesis" | "mfw" | "viral" | "hybrid";

const RARITY_STYLE: Record<number, { 
  bg: string; 
  border: string; 
  badge: string; 
  text: string;
  glow: string;
  hex: string;
}> = {
  0: { 
    bg: "from-slate-800/80 via-slate-700/60 to-slate-900/80", 
    border: "border-slate-500/40", 
    badge: "bg-slate-500/30 text-slate-200 border-slate-400/50", 
    text: "text-slate-200",
    glow: "shadow-[0_0_30px_rgba(148,163,184,0.15)]",
    hex: "#94a3b8"
  },
  1: { 
    bg: "from-blue-800/80 via-blue-600/60 to-indigo-900/80", 
    border: "border-blue-400/50", 
    badge: "bg-blue-500/30 text-blue-100 border-blue-400/50", 
    text: "text-blue-100",
    glow: "shadow-[0_0_40px_rgba(96,165,250,0.25)]",
    hex: "#60a5fa"
  },
  2: { 
    bg: "from-purple-800/80 via-fuchsia-600/60 to-purple-900/80", 
    border: "border-purple-400/50", 
    badge: "bg-purple-500/30 text-purple-100 border-purple-400/50", 
    text: "text-purple-100",
    glow: "shadow-[0_0_40px_rgba(192,132,252,0.25)]",
    hex: "#c084fc"
  },
  3: { 
    bg: "from-amber-700/90 via-orange-600/70 to-amber-900/90", 
    border: "border-amber-400/60", 
    badge: "bg-amber-500/40 text-amber-100 border-amber-400/60", 
    text: "text-amber-100",
    glow: "shadow-[0_0_50px_rgba(251,191,36,0.35)]",
    hex: "#fbbf24"
  },
};

const MFW_STYLE = {
  bg: "from-purple-900/80 via-indigo-900/70 to-slate-900/80",
  border: "border-purple-500/50",
  badge: "bg-purple-500/40 text-purple-100 border-purple-400/60",
  text: "text-purple-100",
  glow: "shadow-[0_0_40px_rgba(168,85,247,0.4)] hover:shadow-[0_0_60px_rgba(168,85,247,0.6)]",
  hex: "#a855f7",
};

const VIRAL_STYLE = {
  bg: "from-fuchsia-900/80 via-pink-900/70 to-purple-900/80",
  border: "border-fuchsia-500/50",
  badge: "bg-fuchsia-500/40 text-fuchsia-50 border-fuchsia-400/80",
  text: "text-fuchsia-100",
  glow: "shadow-[0_0_40px_rgba(217,70,239,0.4)] hover:shadow-[0_0_60px_rgba(217,70,239,0.6)]",
  hex: "#d946ef",
};

const HYBRID_STYLE = {
  bg: "from-cyan-900/80 via-teal-900/70 to-slate-900/80",
  border: "border-cyan-500/50",
  badge: "bg-cyan-500/40 text-cyan-100 border-cyan-400/60",
  text: "text-cyan-100",
  glow: "shadow-[0_0_40px_rgba(34,211,238,0.4)] hover:shadow-[0_0_60px_rgba(34,211,238,0.6)]",
  hex: "#22d3ee",
};

const RARITY_LABELS = ["Common", "Rare", "Epic", "Legendary"];
const GENDER_ICONS = ["", "♂", "♀", ""];
const TYPE_LABELS = ["Parfum", "EDP", "EDT", "EDC"];

export default function GalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [filterBy, setFilterBy] = useState<CollectionFilter>("all");
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [stageFilter, setStageFilter] = useState<StageFilter>("any");
  const [showStage, setShowStage] = useState(false);

  useEffect(() => {
    async function fetchGallery() {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const { data, timestamp } = JSON.parse(cached);
          if (Date.now() - timestamp < CACHE_DURATION) {
            console.log("✅ Loaded from cache:", data.length, "items");
            setItems(data);
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.warn("Cache error:", e);
      }

      try {
        const w = window as any;
        const provider = getEthereum() 
          ? new ethers.BrowserProvider(getEthereum()) 
          : new ethers.JsonRpcProvider("https://rpc.mainnet.arc.io");
        
        const nftContract = getContract(provider);
        const genesisContract = new ethers.Contract(GENESIS_CONTRACT_ADDRESS, GENESIS_ABI, provider);
        const mfwContract = new ethers.Contract(MFW_CONTRACT_ADDRESS, MFW_ABI, provider);
        const viralContract = new ethers.Contract(VIRAL_CONTRACT_ADDRESS, VIRAL_ABI, provider);
        const alchemyContract = new ethers.Contract(ALCHEMY_CONTRACT_ADDRESS, ALCHEMY_ABI, provider);
        
        const results: GalleryItem[] = [];
        console.log("🔍 Fetching gallery data...");
        
        let nextTokenId = 1;
        try {
          nextTokenId = Number(await nftContract.getNextTokenId());
        } catch (e) {
          nextTokenId = 100;
        }
        
        const mainPromises = [];
        for (let tokenId = 1; tokenId < nextTokenId; tokenId++) {
          mainPromises.push(
            nftContract.getPerfume(tokenId)
              .then((perfume: any) => {
                if (perfume && perfume.name) {
                  return {
                    tokenId,
                    contractAddress: NFT_CONTRACT_ADDRESS,
                    name: perfume.name,
                    rarity: Number(perfume.rarity),
                    gender: Number(perfume.gender),
                    pType: Number(perfume.pType),
                    concentration: Number(perfume.concentration),
                    topNotes: perfume.topNotes ? Array.from(perfume.topNotes).map((n: any) => String(n)) : [],
                    createdAt: Number(perfume.createdAt),
                    creator: perfume.creator,
                  };
                }
                return null;
              })
              .catch(() => null)
          );
        }
        const mainResults = await Promise.all(mainPromises);
        results.push(...mainResults.filter((item): item is GalleryItem => item !== null));
        
        const genesisPromises = [];
        for (let tokenId = 1; tokenId <= 100; tokenId++) {
          genesisPromises.push(
            genesisContract.getPerfume(tokenId)
              .then((data: any) => {
                if (data && data.name) {
                  return {
                    tokenId,
                    contractAddress: GENESIS_CONTRACT_ADDRESS,
                    name: data.name,
                    rarity: Number(data.rarity),
                    gender: Number(data.gender),
                    pType: Number(data.pType),
                    concentration: Number(data.concentration),
                    topNotes: data.topNotes ? Array.from(data.topNotes).map((n: any) => String(n)) : [],
                    createdAt: Number(data.createdAt),
                    creator: data.creator,
                  };
                }
                return null;
              })
              .catch(() => null)
          );
        }
        const genesisResults = await Promise.all(genesisPromises);
        results.push(...genesisResults.filter((item): item is GalleryItem => item !== null));

        const mfwPromises = [];
        for (let tokenId = 1; tokenId <= 500; tokenId++) {
          mfwPromises.push(
            mfwContract.getPerfume(tokenId)
              .then((data: any) => {
                if (data && data.name) {
                  return {
                    tokenId,
                    contractAddress: MFW_CONTRACT_ADDRESS,
                    name: data.name,
                    rarity: Number(data.rarity),
                    gender: Number(data.gender),
                    pType: Number(data.pType),
                    concentration: Number(data.concentration),
                    topNotes: data.topNotes ? Array.from(data.topNotes).map((n: any) => String(n)) : [],
                    createdAt: Number(data.createdAt),
                    creator: data.creator,
                  };
                }
                return null;
              })
              .catch(() => null)
          );
        }
        const mfwResults = await Promise.all(mfwPromises);
        results.push(...mfwResults.filter((item): item is GalleryItem => item !== null));

        let viralNextId = 1;
        try {
          viralNextId = Number(await viralContract.getNextTokenId());
        } catch (e) {
          viralNextId = 10000;
        }

        const viralPromises = [];
        for (let tokenId = 1; tokenId < viralNextId; tokenId++) {
          viralPromises.push(
            viralContract.getPerfume(tokenId)
              .then((data: any) => {
                if (data && data.name) {
                  return {
                    tokenId,
                    contractAddress: VIRAL_CONTRACT_ADDRESS,
                    name: data.name,
                    rarity: Number(data.rarity),
                    gender: Number(data.gender),
                    pType: Number(data.pType),
                    concentration: Number(data.concentration),
                    topNotes: data.topNotes ? Array.from(data.topNotes).map((n: any) => String(n)) : [],
                    createdAt: Number(data.createdAt),
                    creator: data.creator,
                  };
                }
                return null;
              })
              .catch(() => null)
          );
        }
        const viralResults = await Promise.all(viralPromises);
        results.push(...viralResults.filter((item): item is GalleryItem => item !== null));

        let hybridNextId = 1;
        try {
          hybridNextId = Number(await alchemyContract.nextHybridId());
        } catch (e) {
          hybridNextId = 1000;
        }

        const hybridPromises = [];
        for (let tokenId = 1; tokenId < hybridNextId; tokenId++) {
          hybridPromises.push(
            alchemyContract.getHybridPerfume(tokenId)
              .then((data: any) => {
                if (data && data.name) {
                  return {
                    tokenId,
                    contractAddress: ALCHEMY_CONTRACT_ADDRESS,
                    name: data.name,
                    rarity: Number(data.rarity),
                    gender: Number(data.gender),
                    pType: Number(data.pType),
                    concentration: Number(data.concentration),
                    topNotes: data.topNotes ? Array.from(data.topNotes).map((n: any) => String(n)) : [],
                    createdAt: Number(data.createdAt),
                    creator: data.alchemist,
                  };
                }
                return null;
              })
              .catch(() => null)
          );
        }
        const hybridResults = await Promise.all(hybridPromises);
        results.push(...hybridResults.filter((item): item is GalleryItem => item !== null));
        
        console.log(`✅ Gallery loaded: ${results.length} total items found`);
        setItems(results);
        
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({
            data: results,
            timestamp: Date.now()
          }));
        } catch (e) {
          console.warn("Cache save error:", e);
        }
      } catch (e) {
        console.error("Gallery fetch error:", e);
      } finally {
        setLoading(false);
      }
    }

    fetchGallery();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.dropdown-container')) {
        setShowSort(false);
        setShowFilter(false);
        setShowStage(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Evolution is worked out from each NFT's creation time (the same rules as the ScentEvolution contract).
  const evolutionOf = (item: GalleryItem) => evolve(item.contractAddress, item.tokenId, item.rarity, item.createdAt);
  const minStage = STAGE_OPTIONS.find((o) => o.value === stageFilter)?.min ?? 0;

  const filteredItems = items.filter(item => {
    if (minStage > 0 && (evolutionOf(item)?.stage ?? 0) < minStage) return false;
    if (filterBy === "all") return true;
    if (filterBy === "genesis") return item.contractAddress === GENESIS_CONTRACT_ADDRESS;
    if (filterBy === "mfw") return item.contractAddress === MFW_CONTRACT_ADDRESS;
    if (filterBy === "viral") return item.contractAddress === VIRAL_CONTRACT_ADDRESS;
    if (filterBy === "hybrid") return item.contractAddress === ALCHEMY_CONTRACT_ADDRESS;
    return item.contractAddress === NFT_CONTRACT_ADDRESS;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    switch (sortBy) {
      case "newest": return b.createdAt - a.createdAt;
      case "oldest": return a.createdAt - b.createdAt;
      case "name": return a.name.localeCompare(b.name);
      case "rarity": return b.rarity - a.rarity;
      case "evolved": {
        const ea = evolutionOf(a);
        const eb = evolutionOf(b);
        return (
          (eb?.effectiveRarity ?? b.rarity) - (ea?.effectiveRarity ?? a.rarity) ||
          (eb?.stage ?? 0) - (ea?.stage ?? 0) ||
          b.createdAt - a.createdAt
        );
      }
      default: return 0;
    }
  });

  const sortOptions = [
    { value: "newest", label: "Newest First" },
    { value: "oldest", label: "Oldest First" },
    { value: "name", label: "Name (A-Z)" },
    { value: "rarity", label: "Rarity (High to Low)" },
    { value: "evolved", label: "Evolved rarity (High to Low)" },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-8 relative z-10">
      <div>
        <header className="mb-12 text-center">
  <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-300/80">
    Gallery
  </p>
  <h1 className="font-display text-balance bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text pb-3 text-5xl font-semibold leading-[1.1] tracking-tight text-transparent sm:text-6xl">
    Gallery
  </h1>
  <p className="mx-auto mt-4 max-w-xl text-pretty text-lg text-white/55">
    Discover the most beautiful fragrances created by our community
  </p>
</header>
        <p className="text-center text-white/50">All fragrances minted on ScentProtocol.</p>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3 dropdown-container">
        <div className="relative">
          <button 
            onClick={() => { setShowFilter(!showFilter); setShowSort(false); setShowStage(false); }} 
            className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm flex items-center gap-2 hover:bg-white/10 transition-colors min-w-[160px] justify-between"
          >
            <span>
              {filterBy === "all" && "All Collections"}
              {filterBy === "scents" && "ScentProtocol"}
              {filterBy === "genesis" && "Genesis"}
              {filterBy === "mfw" && "MFW 2026"}
              {filterBy === "viral" && "Viral Scent"}
              {filterBy === "hybrid" && "Alchemy Hybrids"}
            </span>
            <svg className={`w-4 h-4 transition-transform ${showFilter ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {showFilter && (
            <div className="absolute top-full mt-1 left-0 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-lg overflow-hidden z-50 shadow-xl min-w-[180px]">
              <button onClick={() => { setFilterBy("all"); setShowFilter(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${filterBy === "all" ? "text-amber-400 bg-white/5" : "text-white/70"}`}>All Collections</button>
              <button onClick={() => { setFilterBy("scents"); setShowFilter(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${filterBy === "scents" ? "text-amber-400 bg-white/5" : "text-white/70"}`}>ScentProtocol</button>
              <button onClick={() => { setFilterBy("genesis"); setShowFilter(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${filterBy === "genesis" ? "text-amber-400 bg-white/5" : "text-white/70"}`}>Genesis</button>
              <button onClick={() => { setFilterBy("mfw"); setShowFilter(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${filterBy === "mfw" ? "text-amber-400 bg-white/5" : "text-white/70"}`}>MFW 2026</button>
              <button onClick={() => { setFilterBy("viral"); setShowFilter(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${filterBy === "viral" ? "text-fuchsia-400 bg-white/5" : "text-white/70"}`}>Viral Scent</button>
              <button onClick={() => { setFilterBy("hybrid"); setShowFilter(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${filterBy === "hybrid" ? "text-cyan-400 bg-white/5" : "text-white/70"}`}>Alchemy Hybrids</button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => { setShowStage(!showStage); setShowFilter(false); setShowSort(false); }}
            aria-haspopup="listbox"
            aria-expanded={showStage}
            className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm flex items-center gap-2 hover:bg-white/10 transition-colors min-w-[160px] justify-between"
          >
            <span>{STAGE_OPTIONS.find((o) => o.value === stageFilter)?.label}</span>
            <svg className={`w-4 h-4 transition-transform ${showStage ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
          {showStage && (
            <div role="listbox" className="absolute top-full mt-1 left-0 w-full bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-lg overflow-hidden z-50 shadow-xl min-w-[180px]">
              {STAGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  role="option"
                  aria-selected={stageFilter === option.value}
                  onClick={() => { setStageFilter(option.value); setShowStage(false); }}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${stageFilter === option.value ? "text-amber-400 bg-white/5" : "text-white/70"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <button 
            onClick={() => { setShowSort(!showSort); setShowFilter(false); setShowStage(false); }} 
            className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm flex items-center gap-2 hover:bg-white/10 transition-colors min-w-[160px] justify-between"
          >
            <span>
              {sortBy === "newest" && "Newest First"}
              {sortBy === "oldest" && "Oldest First"}
              {sortBy === "name" && "Name (A-Z)"}
              {sortBy === "rarity" && "Rarity (High to Low)"}
              {sortBy === "evolved" && "Evolved rarity (High to Low)"}
            </span>
            <svg className={`w-4 h-4 transition-transform ${showSort ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {showSort && (
            <div className="absolute top-full mt-1 left-0 w-full bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-lg overflow-hidden z-50 shadow-xl">
              {sortOptions.map((option) => (
                <button key={option.value} onClick={() => { setSortBy(option.value as SortOption); setShowSort(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${sortBy === option.value ? "text-amber-400 bg-white/5" : "text-white/70"}`}>{option.label}</button>
              ))}
            </div>
          )}
        </div>

        <span className="text-white/30 text-sm ml-auto">{sortedItems.length} item{sortedItems.length !== 1 ? "s" : ""}</span>
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-64 rounded-2xl bg-white/5 animate-pulse border border-white/10" />
          ))}
        </div>
      ) : sortedItems.length === 0 ? (
        <div className="text-center text-white/40 py-20">
          {items.length > 0 ? (
            <>
              <p className="text-lg mb-4">No NFTs match these filters.</p>
              <button
                type="button"
                onClick={() => { setStageFilter("any"); setFilterBy("all"); }}
                className="inline-block px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                Clear filters
              </button>
            </>
          ) : (
            <p className="text-lg mb-4">No NFTs found in the gallery yet.</p>
          )}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sortedItems.map((item) => {
            const rarity = item.rarity;
            const isGenesis = item.contractAddress === GENESIS_CONTRACT_ADDRESS;
            const isMFW = item.contractAddress === MFW_CONTRACT_ADDRESS;
            const isViral = item.contractAddress === VIRAL_CONTRACT_ADDRESS;
            const isHybrid = item.contractAddress === ALCHEMY_CONTRACT_ADDRESS;
            
            const style = isHybrid 
              ? HYBRID_STYLE
              : isViral 
                ? VIRAL_STYLE
                : isMFW 
                  ? MFW_STYLE
                  : isGenesis 
                    ? { 
                        bg: "from-amber-950/90 via-orange-900/80 to-amber-950/90", 
                        border: "border-amber-400/70", 
                        badge: "bg-amber-500/50 text-amber-50 border-amber-400/80", 
                        text: "text-amber-100",
                        glow: "shadow-[0_0_80px_rgba(251,191,36,0.5),0_0_120px_rgba(245,158,11,0.3)]",
                        hex: "#fbbf24"
                      }
                    : (RARITY_STYLE[rarity] || RARITY_STYLE[0]);

            return (
              <Link 
                key={`${item.contractAddress}-${item.tokenId}`} 
                href={`/nft/${item.tokenId}?contract=${item.contractAddress}`}
                className="block"
              >
                <div className={`group relative rounded-2xl p-6 backdrop-blur-xl bg-gradient-to-br ${style.bg} ${style.glow} border ${style.border} overflow-hidden transition-all duration-500 hover:scale-[1.02] flex-shrink-0`}>
                  
                  {isGenesis && (
                    <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{
                      background: `linear-gradient(90deg, transparent, rgba(251,191,36,0.3), transparent)`,
                      backgroundSize: "200% 100%",
                      animation: "shimmer 2.5s linear infinite",
                    }} />
                  )}

                  {isMFW && (
                    <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{
                      background: `linear-gradient(90deg, transparent, rgba(168,85,247,0.3), transparent)`,
                      backgroundSize: "200% 100%",
                      animation: "shimmer 2.5s linear infinite",
                    }} />
                  )}

                  {isViral && (
                    <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{
                      background: `linear-gradient(90deg, transparent, rgba(217,70,239,0.3), transparent)`,
                      backgroundSize: "200% 100%",
                      animation: "shimmer 2.5s linear infinite",
                    }} />
                  )}

                  {isHybrid && (
                    <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{
                      background: `linear-gradient(90deg, transparent, rgba(34,211,238,0.3), transparent)`,
                      backgroundSize: "200% 100%",
                      animation: "shimmer 2.5s linear infinite",
                    }} />
                  )}

                  {!isGenesis && !isMFW && !isViral && !isHybrid && (
                    <div className="absolute inset-0 rounded-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500" style={{
                      background: `linear-gradient(90deg, transparent, ${style.hex}30, transparent)`,
                      backgroundSize: "200% 100%",
                      animation: "shimmer 2s linear infinite",
                      padding: "2px",
                      WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                      WebkitMaskComposite: "xor",
                      maskComposite: "exclude",
                    }} />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

                  {!isGenesis && !isMFW && !isViral && !isHybrid && (
                    <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-700" style={{
                      background: `linear-gradient(105deg, transparent 40%, ${style.hex}15 50%, transparent 60%)`,
                      backgroundSize: "200% 100%",
                      animation: "shimmer 2.5s infinite",
                    }} />
                  )}

                  <div className="relative flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="flex-shrink-0">
                        <ScentCrest 
                          seed={`${item.creator}-${item.name}`}
                          name={item.name}
                          rarity={rarity}
                          size={60}
                          stage={evolve(item.contractAddress, item.tokenId, rarity, item.createdAt)?.stage ?? 0}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-1">
                          <p className="text-xs text-white/40 uppercase tracking-wider whitespace-nowrap flex-shrink-0 truncate">
                            {isHybrid ? "Hybrid" : isViral ? "Viral" : isGenesis ? "Genesis" : isMFW ? "MFW 2026" : "Scent"} #{item.tokenId}
                          </p>
                          {isGenesis && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md bg-amber-500/40 text-amber-50 border-amber-400/80 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                              <img src="/arc-logo.png" alt="Arc" className="w-3 h-3 flex-shrink-0" style={{ filter: "drop-shadow(0 0 2px rgba(251,191,36,0.8))" }} />
                              Genesis
                            </span>
                          )}
                          
                          {isMFW && (
                            <span className={`font-bold px-1 py-0.5 rounded-full border backdrop-blur-md bg-purple-500/40 text-purple-50 border-purple-400/80 flex items-center gap-0.5 whitespace-nowrap flex-shrink-0 ${rarity === 0 ? 'text-[8px]' : 'text-[9px]'}`}>
                              <svg className={`${rarity === 0 ? 'w-2 h-2' : 'w-2.5 h-2.5'} flex-shrink-0`} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <rect x="9" y="2" width="6" height="4" rx="1" fill="currentColor" opacity="0.9"/>
                                <rect x="10" y="6" width="4" height="3" rx="0.5" fill="currentColor" opacity="0.7"/>
                                <path d="M8 9C8 9 7 11 7 13V20C7 21.1 7.9 22 9 22H15C16.1 22 17 21.1 17 20V13C17 11 16 9 16 9H8Z" fill="currentColor" opacity="0.6"/>
                                <path d="M10 12V19" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.4"/>
                              </svg>
                              MFW2026
                            </span>
                          )}
                          
                          {isViral && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md bg-fuchsia-500/40 text-fuchsia-50 border-fuchsia-400/80 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                              <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                              Viral
                            </span>
                          )}
                          {isHybrid && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md bg-cyan-500/40 text-cyan-50 border-cyan-400/80 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                              <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 3v6l-6 9h18l-6-9V3H9z"/><path d="M9 9h6"/></svg>
                              Hybrid
                            </span>
                          )}
                        </div>
                        
                        {/* ✅ ЗАМЕНА: Используем FitTitle вместо жестко заданного h3 */}
                        <FitTitle text={item.name} className="font-bold text-white mt-1 leading-tight group-hover:text-amber-300 transition-colors" />
                      </div>
                    </div>
                    
                    <div className="relative flex flex-shrink-0 flex-col items-end gap-1.5">
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full border backdrop-blur-md ${style.badge}`}>
                        {RARITY_LABELS[rarity]}
                      </span>
                      <EvolutionBadge compact evolution={evolve(item.contractAddress, item.tokenId, rarity, item.createdAt)} />
                    </div>
                  </div>

                  <div className="relative flex flex-wrap gap-2 text-xs mb-4">
                    <span className="px-2 py-0.5 rounded-full bg-black/30 text-white/70 border border-white/10">{GENDER_ICONS[item.gender] || "Unisex"}</span>
                    <span className="px-2 py-0.5 rounded-full bg-black/30 text-white/70 border border-white/10">{TYPE_LABELS[item.pType]}</span>
                    <span className="px-2 py-0.5 rounded-full bg-black/30 text-white/70 border border-white/10">{item.concentration}%</span>
                  </div>

                  {item.topNotes.length > 0 && (
                    <div className="relative space-y-2 text-sm mb-4">
                      <div>
                        <span className="text-white/40 text-xs uppercase tracking-wider">Top Notes</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {item.topNotes.slice(0, 2).map((n) => (
                            <span key={n} className="px-2 py-0.5 rounded-md bg-black/30 text-amber-200 text-xs border border-amber-500/30">{n}</span>
                          ))}
                          {item.topNotes.length > 2 && (
                            <span className="px-2 py-0.5 text-xs text-white/40">+{item.topNotes.length - 2}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="relative flex items-center justify-between pt-2">
                    <span className="text-sm text-white/50">View Details</span>
                    <span className="text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <style>{`@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`}</style>
    </div>
  );
}
