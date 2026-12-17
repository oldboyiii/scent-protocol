"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { ethers } from "ethers";
import { getContract } from "@/utils/contract";
import { useAccount } from "wagmi";
import ShareCard from "@/components/ShareCard";
import ScentCrest from "@/components/ScentCrest";
import FitTitle from "@/components/FitTitle";
import { loadActiveOffers } from "@/utils/offers";
import { evolve } from "@/utils/evolution";
import EvolutionBadge from "@/components/EvolutionBadge";
import { getEthereum } from "@/utils/walletProvider";
import { useNotify } from "@/components/ui/Notifications";

// ============================================================
// CONTRACT ADDRESSES
// ============================================================
const MARKETPLACE_ADDRESS = ethers.getAddress("0xe7Cc5d3e31AB0b2F8f1bFAc0A3FeB17b37333120");
const NFT_CONTRACT_ADDRESS = "0x87950a56456Df786A249F484e9E56dF00fF207cb"; // V3
const GENESIS_CONTRACT_ADDRESS = "0x37D6a1c730B8DdbB70aD765B39b1edc5Dad12EF6";
const MFW_CONTRACT_ADDRESS = "0x2Eb16402a50EE92bc3012038A0059ac4e9f7dF20";
const VIRAL_CONTRACT_ADDRESS = "0x55A3527C87190fa8456De46247b52214287e8688";
const ALCHEMY_CONTRACT_ADDRESS = "0xe922c92423728b2092D61b6a9eD5ecA7d0e0B58D";
const EXPLORER_URL = process.env.NEXT_PUBLIC_EXPLORER_URL || "https://explorer.arc.io";

// ============================================================
// CONTRACT ABIs
// ============================================================

// Marketplace ABI - matches the actual ScentProtocolMarketplace contract
const MARKETPLACE_ABI = [
  "function list(address nft, uint256 tokenId, uint256 price, uint256 expiry)",
  "function updateListing(address nft, uint256 tokenId, uint256 price, uint256 expiry)",
  "function cancelListing(address nft, uint256 tokenId)",
  "function buy(address nft, uint256 tokenId, uint256 expectedPrice)",
  "function makeOffer(address nft, uint256 tokenId, uint256 price, uint256 expiry)",
  "function cancelOffer(address nft, uint256 tokenId)",
  "function acceptOffer(address nft, uint256 tokenId, address offerer, uint256 minPrice)",
  "function getListing(address nft, uint256 tokenId) view returns (address seller, uint256 price, uint256 expiry, uint16 feeBps)",
  "function getOffer(address nft, uint256 tokenId, address offerer) view returns (uint256 price, uint256 expiry, uint16 feeBps)",
  "function getActiveListings(address nft) view returns (uint256[])",
  "function isListingActive(address nft, uint256 tokenId) view returns (bool)",
  "function setCollectionAllowed(address nft, bool allowed)",
  "function usdc() view returns (address)",
  // ✅ Added custom errors for readable error messages
  "error InvalidExpiry(uint256 expiry, uint256 maxDuration)",
  "error InvalidPrice(uint256 price)",
  "error CollectionNotAllowed(address collection)",
  "error NotApproved(address collection, uint256 tokenId, address account)",
  "error NotTokenOwner(address collection, uint256 tokenId, address account)"
];

// Universal ERC721 ABI for ownership and approval checks
const ERC721_ABI = [
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function setApprovalForAll(address operator, bool approved)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function balanceOf(address owner) view returns (uint256)"
];

// V3 NFT ABI
const NFT_ABI = [
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function setApprovalForAll(address operator, bool approved)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "function getPerfume(uint256 tokenId) view returns (tuple(uint256 tokenId, string name, uint8 gender, uint8 pType, string[3] topNotes, string[3] heartNotes, string[3] baseNotes, uint8 concentration, uint8 rarity, uint256 createdAt, address creator, bool isAlchemy, uint256 parentTokenA, uint256 parentTokenB))"
];

// Genesis ABI
const GENESIS_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function getPerfume(uint256 tokenId) view returns (tuple(uint256 tokenId, string name, uint8 gender, uint8 pType, string[3] topNotes, string[3] heartNotes, string[3] baseNotes, uint8 concentration, uint8 rarity, uint256 createdAt, address creator, bool isGenesis))"
];

// MFW ABI
const MFW_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function getPerfume(uint256 tokenId) view returns (tuple(uint256 tokenId, string name, uint8 gender, uint8 pType, string[3] topNotes, string[3] heartNotes, string[3] baseNotes, uint8 concentration, uint8 rarity, uint256 createdAt, address creator, bool hasExclusiveBadge))"
];

// Viral ABI
const VIRAL_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function getPerfume(uint256 tokenId) view returns (tuple(uint256 tokenId, string name, uint8 gender, uint8 pType, string[3] topNotes, string[3] heartNotes, string[3] baseNotes, uint8 concentration, uint8 rarity, uint256 createdAt, address creator))"
];

// Alchemy Hybrids ABI
const ALCHEMY_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function getHybridPerfume(uint256 hybridId) view returns (tuple(uint256 hybridId, uint256 parentTokenId1, uint256 parentTokenId2, string name, uint8 gender, uint8 pType, string[3] topNotes, string[3] heartNotes, string[3] baseNotes, uint8 concentration, uint8 rarity, uint256 createdAt, address alchemist))"
];

// ============================================================
// TYPES & INTERFACES
// ============================================================
interface StoredScent {
  tokenId: number;
  contractAddress: string;
  name?: string;
  rarity?: number;
  timestamp: number;
  isListed?: boolean;
  /** The listing exists on the marketplace but its time limit has passed. */
  listingExpired?: boolean;
  offers?: { count: number; bestUsdc: number }; // open purchase offers (checked on-chain)
  perfume?: {
    name: string;
    gender: number;
    pType: number;
    topNotes: string[];
    heartNotes: string[];
    baseNotes: string[];
    concentration: number;
    rarity: number;
    createdAt: number;
    creator: string;
  };
  description?: string;
}

type SortOption = "newest" | "oldest" | "name" | "rarity";
type CollectionFilter = "all" | "scents" | "genesis" | "mfw" | "viral" | "hybrid";

// ============================================================
// CONSTANTS & STYLES
// ============================================================
const GENDER = ["Male", "Female", "Unisex"];
const TYPE = ["Parfum", "EDP", "EDT", "EDC"];
const RARITY = ["Common", "Rare", "Epic", "Legendary"];

const RARITY_STYLE: Record<number, { bg: string; border: string; badge: string; text: string; glow: string; hex: string; }> = {
  0: { bg: "from-slate-800/80 via-slate-700/60 to-slate-900/80", border: "border-slate-500/40", badge: "bg-slate-500/30 text-slate-200 border-slate-400/50", text: "text-slate-200", glow: "shadow-[0_0_30px_rgba(148,163,184,0.15)]", hex: "#94a3b8" },
  1: { bg: "from-blue-800/80 via-blue-600/60 to-indigo-900/80", border: "border-blue-400/50", badge: "bg-blue-500/30 text-blue-100 border-blue-400/50", text: "text-blue-100", glow: "shadow-[0_0_40px_rgba(96,165,250,0.25)]", hex: "#60a5fa" },
  2: { bg: "from-purple-800/80 via-fuchsia-600/60 to-purple-900/80", border: "border-purple-400/50", badge: "bg-purple-500/30 text-purple-100 border-purple-400/50", text: "text-purple-100", glow: "shadow-[0_0_40px_rgba(192,132,252,0.25)]", hex: "#c084fc" },
  3: { bg: "from-amber-700/90 via-orange-600/70 to-amber-900/90", border: "border-amber-400/60", badge: "bg-amber-500/40 text-amber-100 border-amber-400/60", text: "text-amber-100", glow: "shadow-[0_0_50px_rgba(251,191,36,0.35)]", hex: "#fbbf24" },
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
  badge: "bg-fuchsia-500/40 text-fuchsia-100 border-fuchsia-400/60",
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

// ============================================================
// MAIN COMPONENT
// ============================================================
export default function CollectionPage() {
  const notify = useNotify();
  const [scents, setScents] = useState<StoredScent[]>([]);
  const [loading, setLoading] = useState(true);
  const [walletReady, setWalletReady] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [filterBy, setFilterBy] = useState<CollectionFilter>("all");
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [listingModal, setListingModal] = useState<{ open: boolean; tokenId: number | null; contractAddress: string | null; price: string }>({
    open: false,
    tokenId: null,
    contractAddress: null,
    price: ""
  });
  const [listingStatus, setListingStatus] = useState<"idle" | "approving" | "listing" | "success">("idle");
  const [listingDays, setListingDays] = useState(7); // ✅ Changed default to 7 days for safety

  // Badge states - track which special NFTs the user holds
  const [hasGenesisBadge, setHasGenesisBadge] = useState(false);
  const [hasMFWBadge, setHasMFWBadge] = useState(false);
  const [hasViralBadge, setHasViralBadge] = useState(false);
  const [hasHybridBadge, setHasHybridBadge] = useState(false);

  const { address, isConnected } = useAccount();

  // Open purchase offers on the cards. The contract is asked directly, so cancelled,
  // accepted or expired offers never show up. Re-checked every minute.
  const [loadedAt, setLoadedAt] = useState(0);
  const scentsRef = useRef<StoredScent[]>([]);
  scentsRef.current = scents;
  const refreshOffers = useCallback(async () => {
    const list = scentsRef.current;
    if (list.length === 0) return;
    try {
      const provider = new ethers.JsonRpcProvider("https://rpc.mainnet.arc.io");
      const map = await loadActiveOffers(list.map((s) => ({ nft: s.contractAddress, tokenId: s.tokenId })), provider);
      setScents((prev) => prev.map((s) => {
        const open = map.get(`${s.contractAddress.toLowerCase()}-${s.tokenId}`) ?? [];
        return { ...s, offers: open.length ? { count: open.length, bestUsdc: Math.max(...open.map((o) => Number(o.price) / 1e6)) } : undefined };
      }));
    } catch (e) {
      console.warn("Offer check failed:", e);
    }
  }, []);
  useEffect(() => {
    if (!loadedAt) return;
    refreshOffers();
    const t = setInterval(refreshOffers, 60_000);
    return () => clearInterval(t);
  }, [loadedAt, refreshOffers]);

  // Check wallet readiness
  useEffect(() => {
    setWalletReady(!!(address && isConnected));
  }, [address, isConnected]);

  // Check badge ownership via balanceOf calls
  useEffect(() => {
    async function checkBadges() {
      setHasGenesisBadge(false);
      setHasMFWBadge(false);
      setHasViralBadge(false);
      setHasHybridBadge(false);

      if (!address) return;

      try {
        const w = window as any;
        const provider = getEthereum()
          ? new ethers.BrowserProvider(getEthereum())
          : new ethers.JsonRpcProvider("https://rpc.mainnet.arc.io");

        try {
          const genesisContract = new ethers.Contract(GENESIS_CONTRACT_ADDRESS, GENESIS_ABI, provider);
          setHasGenesisBadge(Number(await genesisContract.balanceOf(address)) > 0);
        } catch (error) { console.warn("Failed to check Genesis badge:", error); }

        try {
          const mfwContract = new ethers.Contract(MFW_CONTRACT_ADDRESS, MFW_ABI, provider);
          setHasMFWBadge(Number(await mfwContract.balanceOf(address)) > 0);
        } catch (error) { console.warn("Failed to check MFW badge:", error); }

        try {
          const viralContract = new ethers.Contract(VIRAL_CONTRACT_ADDRESS, VIRAL_ABI, provider);
          setHasViralBadge(Number(await viralContract.balanceOf(address)) > 0);
        } catch (error) { console.warn("Failed to check Viral badge:", error); }

        try {
          const hybridContract = new ethers.Contract(ALCHEMY_CONTRACT_ADDRESS, ALCHEMY_ABI, provider);
          setHasHybridBadge(Number(await hybridContract.balanceOf(address)) > 0);
        } catch (error) { console.warn("Failed to check Hybrid badge:", error); }
      } catch (error) {
        console.warn("Badge check error:", error);
      }
    }
    checkBadges();
  }, [address]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.dropdown-container')) {
        setShowSort(false);
        setShowFilter(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Fetch collection NFTs
  useEffect(() => {
    async function fetchCollection() {
      if (!address) {
        setLoading(false);
        setScents([]);
        return;
      }

      try {
        const w = window as any;
        const provider = getEthereum() ? new ethers.BrowserProvider(getEthereum()) : new ethers.JsonRpcProvider("https://rpc.mainnet.arc.io");
        const marketplace = new ethers.Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, provider);

        // Collect all active listings across all collections
        const activeTokenIds = new Set<string>();
        const listingExpiry = new Map<string, number>();
        const nowSec = Math.floor(Date.now() / 1000);
        const allContracts = [NFT_CONTRACT_ADDRESS, GENESIS_CONTRACT_ADDRESS, MFW_CONTRACT_ADDRESS, VIRAL_CONTRACT_ADDRESS, ALCHEMY_CONTRACT_ADDRESS];
        
        for (const contractAddr of allContracts) {
          try {
            const activeIds: bigint[] = Array.from(new Map((await marketplace.getActiveListings(contractAddr) as bigint[]).map((id) => [id.toString(), id])).values());
            activeIds.forEach(id => activeTokenIds.add(`${contractAddr.toLowerCase()}-${Number(id)}`));
            // getActiveListings also returns listings whose time limit has passed, so read each expiry.
            await Promise.all(activeIds.map(async (id) => {
              try {
                const l = await marketplace.getListing(contractAddr, id);
                listingExpiry.set(`${contractAddr.toLowerCase()}-${Number(id)}`, Number(l.expiry));
              } catch {
                listingExpiry.set(`${contractAddr.toLowerCase()}-${Number(id)}`, 0);
              }
            }));
          } catch (e) {
            console.warn(`Failed to get active listings for ${contractAddr}:`, e);
          }
        }

        const results: StoredScent[] = [];

        // Part 1: Fetch ScentProtocol V3 NFTs
        try {
          const contract = getEthereum() ? getContract(new ethers.BrowserProvider(getEthereum())) : getContract(new ethers.JsonRpcProvider("https://rpc.mainnet.arc.io"));
          const balanceNum = Number(await contract.balanceOf(address));

          if (balanceNum > 0) {
            let foundCount = 0;
            for (let tokenId = 1; tokenId <= 1000 && foundCount < balanceNum; tokenId++) {
              try {
                const owner = await contract.ownerOf(tokenId);
                if (owner.toLowerCase() === address.toLowerCase()) {
                  const perfume = await contract.getPerfume(tokenId);
                  const key = `${NFT_CONTRACT_ADDRESS.toLowerCase()}-${tokenId}`;
                  const isListed = (listingExpiry.get(key) ?? 0) > nowSec;

                  results.push({
                    tokenId, contractAddress: NFT_CONTRACT_ADDRESS, name: perfume.name, rarity: Number(perfume.rarity),
                    timestamp: Number(perfume.createdAt) * 1000, isListed, listingExpired: listingExpiry.has(key) && (listingExpiry.get(key) ?? 0) <= nowSec,
                    perfume: {
                      name: perfume.name, gender: Number(perfume.gender), pType: Number(perfume.pType),
                      topNotes: Array.from(perfume.topNotes || []).map((n: any) => String(n)),
                      heartNotes: Array.from(perfume.heartNotes || []).map((n: any) => String(n)),
                      baseNotes: Array.from(perfume.baseNotes || []).map((n: any) => String(n)),
                      concentration: Number(perfume.concentration), rarity: Number(perfume.rarity),
                      createdAt: Number(perfume.createdAt), creator: perfume.creator,
                    },
                  });
                  foundCount++;
                }
              } catch (e) {}
              await new Promise(r => setTimeout(r, 50));
            }
          }
        } catch (e) { console.error("ScentProtocol fetch error:", e); }

        // Part 2: Fetch Genesis NFTs
        try {
          const genesisContract = new ethers.Contract(GENESIS_CONTRACT_ADDRESS, GENESIS_ABI, provider);
          const genesisBalanceNum = Number(await genesisContract.balanceOf(address));

          if (genesisBalanceNum > 0) {
            let foundCount = 0;
            for (let tokenId = 1; tokenId <= 100 && foundCount < genesisBalanceNum; tokenId++) {
              try {
                const owner = await genesisContract.ownerOf(tokenId);
                if (owner.toLowerCase() === address.toLowerCase()) {
                  const data = await genesisContract.getPerfume(tokenId);
                  const key = `${GENESIS_CONTRACT_ADDRESS.toLowerCase()}-${tokenId}`;
                  const isListed = (listingExpiry.get(key) ?? 0) > nowSec;

                  results.push({
                    tokenId, contractAddress: GENESIS_CONTRACT_ADDRESS, name: data.name, rarity: Number(data.rarity),
                    timestamp: Number(data.createdAt) * 1000, isListed, listingExpired: listingExpiry.has(key) && (listingExpiry.get(key) ?? 0) <= nowSec,
                    perfume: {
                      name: data.name, gender: Number(data.gender), pType: Number(data.pType),
                      topNotes: Array.from(data.topNotes || []).map((n: any) => String(n)),
                      heartNotes: Array.from(data.heartNotes || []).map((n: any) => String(n)),
                      baseNotes: Array.from(data.baseNotes || []).map((n: any) => String(n)),
                      concentration: Number(data.concentration), rarity: Number(data.rarity),
                      createdAt: Number(data.createdAt), creator: data.creator,
                    },
                  });
                  foundCount++;
                }
              } catch (e) {}
              await new Promise(r => setTimeout(r, 50));
            }
          }
        } catch (e) { console.error("Genesis fetch error:", e); }

        // Part 3: Fetch MFW NFTs
        try {
          const mfwContract = new ethers.Contract(MFW_CONTRACT_ADDRESS, MFW_ABI, provider);
          const mfwBalanceNum = Number(await mfwContract.balanceOf(address));

          if (mfwBalanceNum > 0) {
            let foundCount = 0;
            for (let tokenId = 1; tokenId <= 500 && foundCount < mfwBalanceNum; tokenId++) {
              try {
                const owner = await mfwContract.ownerOf(tokenId);
                if (owner.toLowerCase() === address.toLowerCase()) {
                  const data = await mfwContract.getPerfume(tokenId);
                  const key = `${MFW_CONTRACT_ADDRESS.toLowerCase()}-${tokenId}`;
                  const isListed = (listingExpiry.get(key) ?? 0) > nowSec;

                  results.push({
                    tokenId, contractAddress: MFW_CONTRACT_ADDRESS, name: data.name, rarity: Number(data.rarity),
                    timestamp: Number(data.createdAt) * 1000, isListed, listingExpired: listingExpiry.has(key) && (listingExpiry.get(key) ?? 0) <= nowSec,
                    perfume: {
                      name: data.name, gender: Number(data.gender), pType: Number(data.pType),
                      topNotes: Array.from(data.topNotes || []).map((n: any) => String(n)),
                      heartNotes: Array.from(data.heartNotes || []).map((n: any) => String(n)),
                      baseNotes: Array.from(data.baseNotes || []).map((n: any) => String(n)),
                      concentration: Number(data.concentration), rarity: Number(data.rarity),
                      createdAt: Number(data.createdAt), creator: data.creator,
                    },
                  });
                  foundCount++;
                }
              } catch (e) {}
              await new Promise(r => setTimeout(r, 50));
            }
          }
        } catch (e) { console.error("MFW fetch error:", e); }

        // Part 4: Fetch Viral NFTs
        try {
          const viralContract = new ethers.Contract(VIRAL_CONTRACT_ADDRESS, VIRAL_ABI, provider);
          const viralBalanceNum = Number(await viralContract.balanceOf(address));

          if (viralBalanceNum > 0) {
            let foundCount = 0;
            for (let tokenId = 1; tokenId <= 10000 && foundCount < viralBalanceNum; tokenId++) {
              try {
                const owner = await viralContract.ownerOf(tokenId);
                if (owner.toLowerCase() === address.toLowerCase()) {
                  const data = await viralContract.getPerfume(tokenId);
                  const key = `${VIRAL_CONTRACT_ADDRESS.toLowerCase()}-${tokenId}`;
                  const isListed = (listingExpiry.get(key) ?? 0) > nowSec;

                  results.push({
                    tokenId, contractAddress: VIRAL_CONTRACT_ADDRESS, name: data.name, rarity: Number(data.rarity),
                    timestamp: Number(data.createdAt) * 1000, isListed, listingExpired: listingExpiry.has(key) && (listingExpiry.get(key) ?? 0) <= nowSec,
                    perfume: {
                      name: data.name, gender: Number(data.gender), pType: Number(data.pType),
                      topNotes: Array.from(data.topNotes || []).map((n: any) => String(n)),
                      heartNotes: Array.from(data.heartNotes || []).map((n: any) => String(n)),
                      baseNotes: Array.from(data.baseNotes || []).map((n: any) => String(n)),
                      concentration: Number(data.concentration), rarity: Number(data.rarity),
                      createdAt: Number(data.createdAt), creator: data.creator,
                    },
                  });
                  foundCount++;
                }
              } catch (e) {}
              await new Promise(r => setTimeout(r, 50));
            }
          }
        } catch (e) { console.error("Viral fetch error:", e); }

        // Part 5: Fetch Hybrid (Alchemy) NFTs
        try {
          const hybridContract = new ethers.Contract(ALCHEMY_CONTRACT_ADDRESS, ALCHEMY_ABI, provider);
          const hybridBalanceNum = Number(await hybridContract.balanceOf(address));

          if (hybridBalanceNum > 0) {
            let foundCount = 0;
            for (let tokenId = 1; tokenId <= 1000 && foundCount < hybridBalanceNum; tokenId++) {
              try {
                const owner = await hybridContract.ownerOf(tokenId);
                if (owner.toLowerCase() === address.toLowerCase()) {
                  const data = await hybridContract.getHybridPerfume(tokenId);
                  const key = `${ALCHEMY_CONTRACT_ADDRESS.toLowerCase()}-${tokenId}`;
                  const isListed = (listingExpiry.get(key) ?? 0) > nowSec;

                  results.push({
                    tokenId, contractAddress: ALCHEMY_CONTRACT_ADDRESS, name: data.name, rarity: Number(data.rarity),
                    timestamp: Number(data.createdAt) * 1000, isListed, listingExpired: listingExpiry.has(key) && (listingExpiry.get(key) ?? 0) <= nowSec,
                    perfume: {
                      name: data.name, gender: Number(data.gender), pType: Number(data.pType),
                      topNotes: Array.from(data.topNotes || []).map((n: any) => String(n)),
                      heartNotes: Array.from(data.heartNotes || []).map((n: any) => String(n)),
                      baseNotes: Array.from(data.baseNotes || []).map((n: any) => String(n)),
                      concentration: Number(data.concentration), rarity: Number(data.rarity),
                      createdAt: Number(data.createdAt), creator: data.alchemist,
                    },
                  });
                  foundCount++;
                }
              } catch (e) {}
              await new Promise(r => setTimeout(r, 50));
            }
          }
        } catch (e) { console.error("Hybrid fetch error:", e); }

        setScents(results);

        setLoadedAt(Date.now()); // starts the offer check

      } catch (e) {
        console.error("Collection fetch error:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchCollection();
  }, [address]);

  // Filter logic
  const filteredScents = scents.filter(s => {
    if (filterBy === "all") return true;
    if (filterBy === "genesis") return s.contractAddress === GENESIS_CONTRACT_ADDRESS;
    if (filterBy === "mfw") return s.contractAddress === MFW_CONTRACT_ADDRESS;
    if (filterBy === "scents") return s.contractAddress === NFT_CONTRACT_ADDRESS;
    if (filterBy === "viral") return s.contractAddress === VIRAL_CONTRACT_ADDRESS;
    if (filterBy === "hybrid") return s.contractAddress === ALCHEMY_CONTRACT_ADDRESS;
    return true;
  });

  // Sort logic
  const sortedScents = [...filteredScents].sort((a, b) => {
    switch (sortBy) {
      case "newest": return b.timestamp - a.timestamp;
      case "oldest": return a.timestamp - b.timestamp;
      case "name": return (a.perfume?.name || a.name || "").localeCompare(b.perfume?.name || b.name || "");
      case "rarity": return (b.perfume?.rarity ?? b.rarity ?? 0) - (a.perfume?.rarity ?? a.rarity ?? 0);
      default: return 0;
    }
  });

  // Open listing modal
  const handleListClick = (tokenId: number, contractAddress: string) => {
    setListingModal({ open: true, tokenId, contractAddress, price: "" });
    setListingDays(7); // ✅ Reset to default 7 days
    setListingStatus("idle");
  };

  // Confirm listing - creates a new listing on the marketplace
  const handleListConfirm = async () => {
    if (!listingModal.tokenId || !listingModal.price || !listingModal.contractAddress) return;

    try {
      setListingStatus("approving");
      const w = window as any;
      const provider = new ethers.BrowserProvider(getEthereum());
      const signer = await provider.getSigner();
      const userAddress = await signer.getAddress();

      const nftContract = new ethers.Contract(listingModal.contractAddress, ERC721_ABI, signer);
      const marketplaceContract = new ethers.Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, signer);

      // Verify ownership
      const owner = await nftContract.ownerOf(listingModal.tokenId);
      if (owner.toLowerCase() !== userAddress.toLowerCase()) {
        throw new Error("You do not own this NFT.");
      }

      // Check and request approval if needed
      const isApproved = await nftContract.isApprovedForAll(userAddress, MARKETPLACE_ADDRESS);
      if (!isApproved) {
        const approveTx = await nftContract.setApprovalForAll(MARKETPLACE_ADDRESS, true);
        await approveTx.wait();
      }

      setListingStatus("listing");
      const priceInUSDC = ethers.parseUnits(listingModal.price, 6);
      
      // ✅ Calculate expiry capped at 30 days with a 300s buffer to avoid clock sync issues
      const expiryTimestamp = Math.floor(Date.now() / 1000) + Math.min(listingDays, 30) * 86400 - 300;
      
      console.log("Creating listing:", {
        nft: listingModal.contractAddress,
        tokenId: listingModal.tokenId,
        price: listingModal.price,
        expiry: new Date(expiryTimestamp * 1000).toLocaleString()
      });
      
      const listTx = await marketplaceContract.list(
        listingModal.contractAddress,
        listingModal.tokenId,
        priceInUSDC,
        expiryTimestamp
      );
      await listTx.wait();

      setListingStatus("success");
      setTimeout(() => { window.location.reload(); }, 2000);
    } catch (error: any) {
      console.error("Listing failed:", error);
      let errorMsg = "Listing failed.";
      
      // ✅ Readable custom error decoding
      const name = error.revert?.name;
      if (name === "InvalidExpiry") errorMsg = "Listings can last at most 30 days.";
      else if (name === "InvalidPrice") errorMsg = "Invalid price. Price must be greater than 0.";
      else if (name === "CollectionNotAllowed") errorMsg = "This collection is not allowed on the marketplace.";
      else if (name === "NotApproved") errorMsg = "Marketplace is not approved to transfer this NFT.";
      else if (name === "NotTokenOwner") errorMsg = "You do not own this NFT.";
      else if (error.code === 4001 || error.code === "ACTION_REJECTED") errorMsg = "Transaction rejected by user.";
      else if (error.code === "CALL_EXCEPTION") errorMsg = "Transaction failed. Check console for details.";
      else errorMsg = error.reason || error.shortMessage || error.message || "Unknown error.";
      
      notify.error(`Listing failed: ${errorMsg}`);
      setListingStatus("idle");
    }
  };

  // Cancel an existing listing
  const handleCancelListing = async (tokenId: number, contractAddress: string) => {
    if (!(await notify.confirm({ title: "Remove listing", message: `Remove Scent #${tokenId} from the marketplace?`, confirmLabel: "Remove", danger: true }))) return;
    try {
      setListingStatus("listing");
      const w = window as any;
      const provider = new ethers.BrowserProvider(getEthereum());
      const signer = await provider.getSigner();
      const marketplaceContract = new ethers.Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, signer);

      const cancelTx = await marketplaceContract.cancelListing(contractAddress, tokenId);
      await cancelTx.wait();

      notify.later("success", "Listing removed successfully!");
      setListingStatus("idle");
      window.location.reload();
    } catch (error: any) {
      console.error("Cancel failed:", error);
      if (error.code === 4001 || error.code === "ACTION_REJECTED") {
        notify.info("Transaction rejected by user.");
      } else {
        notify.error(`Cancel failed: ${error.shortMessage || error.message || "Check console"}`);
      }
      setListingStatus("idle");
    }
  };

  const sortOptions = [
    { value: "newest", label: "Newest First" },
    { value: "oldest", label: "Oldest First" },
    { value: "name", label: "Name (A-Z)" },
    { value: "rarity", label: "Rarity (High to Low)" },
  ];

  // Loading skeleton
  if (!walletReady || loading) {
  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-8 relative z-10">
      <header className="mb-12 text-center">
        <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-300/80">Collection</p>
        <h1 className="font-display text-balance bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text pb-3 text-5xl font-semibold leading-[1.1] tracking-tight text-transparent sm:text-6xl">My Collection</h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-lg text-white/55">Your unique digital fragrances and NFT portfolio</p>
      </header>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => (<div key={i} className="h-64 rounded-2xl bg-white/5 animate-pulse border border-white/10" />))}</div>
    </div>
  );
}

  // Not connected
  if (!address) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-bold text-white mb-4">Connect Wallet</h1>
        <p className="text-white/50 mb-8">Connect your wallet to see your collection.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-8 relative z-10">
  <header className="mb-8 text-center">
    <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-300/80">Collection</p>
    <h1 className="font-display text-balance bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text pb-3 text-5xl font-semibold leading-[1.1] tracking-tight text-transparent sm:text-6xl">My Collection</h1>
  </header>
  <p className="text-center text-white/50 -mt-4">{scents.length} scent{scents.length !== 1 ? "s" : ""} collected</p>

      {/* Scent Alchemy Lab CTA Banner */}
      <Link href="/alchemy" className="block group">
        <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-950/40 via-teal-900/40 to-slate-900/40 p-6 transition-all duration-300 hover:border-cyan-400/60 hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]">
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-cyan-500/20 transition-all" />
          <div className="relative flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-3xl shadow-[0_0_15px_rgba(34,211,238,0.3)]">🧪</div>
              <div>
                <h3 className="text-xl font-bold text-cyan-300 flex items-center gap-2">
                  Scent Alchemy Lab
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-[10px] text-cyan-300 border border-cyan-500/40 uppercase tracking-wider">New</span>
                </h3>
                <p className="text-sm text-white/60 mt-1 max-w-lg">
                  Combine 2 of your existing Scent NFTs to forge a unique <span className="text-cyan-300 font-semibold">Hybrid</span>. 15% chance for a rarity upgrade. Cost: 0.1 USDC + Burn.
                </p>
              </div>
            </div>
            <button className="flex-shrink-0 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-bold shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 hover:scale-105 transition-all flex items-center gap-2">
              Enter the Lab
              <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </button>
          </div>
        </div>
      </Link>

      {/* BADGES ROW */}
      {(hasGenesisBadge || hasMFWBadge || hasViralBadge || hasHybridBadge) && (
        <div className="flex items-center justify-center gap-3 animate-fade-up flex-wrap">
          {hasGenesisBadge && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/30 backdrop-blur-md shadow-[0_0_15px_rgba(251,191,36,0.15)] hover:shadow-[0_0_25px_rgba(251,191,36,0.3)] transition-all cursor-default" title="Genesis Collection Holder">
              <svg viewBox="0 0 24 16" className="w-4 h-2.5 text-amber-400"><path d="M2 14 Q12 2 22 14" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wide whitespace-nowrap">Genesis Holder</span>
            </div>
          )}
          {hasMFWBadge && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/30 backdrop-blur-md shadow-[0_0_15px_rgba(168,85,247,0.15)] hover:shadow-[0_0_25px_rgba(168,85,247,0.3)] transition-all cursor-default" title="MFW 2026 Exclusive Holder">
              <svg className="w-4 h-4 text-purple-400 flex-shrink-0" viewBox="0 0 24 24" fill="none"><rect x="9" y="2" width="6" height="4" rx="1" fill="currentColor" opacity="0.9"/><rect x="10" y="6" width="4" height="3" rx="0.5" fill="currentColor" opacity="0.7"/><path d="M8 9C8 9 7 11 7 13V20C7 21.1 7.9 22 9 22H15C16.1 22 17 21.1 17 20V13C17 11 16 9 16 9H8Z" fill="currentColor" opacity="0.6"/><path d="M10 12V19" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.4"/></svg>
              <span className="text-xs font-bold text-purple-300 uppercase tracking-wide whitespace-nowrap">MFW 2026</span>
            </div>
          )}
          {hasViralBadge && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-fuchsia-500/10 border border-fuchsia-500/30 backdrop-blur-md shadow-[0_0_15px_rgba(217,70,239,0.15)] hover:shadow-[0_0_25px_rgba(217,70,239,0.3)] transition-all cursor-default" title="Viral Scent Holder">
              <svg className="w-4 h-4 text-fuchsia-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
              <span className="text-xs font-bold text-fuchsia-300 uppercase tracking-wide whitespace-nowrap">Viral Scent</span>
            </div>
          )}
          {hasHybridBadge && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-cyan-500/10 border border-cyan-500/30 backdrop-blur-md shadow-[0_0_15px_rgba(34,211,238,0.15)] hover:shadow-[0_0_25px_rgba(34,211,238,0.3)] transition-all cursor-default" title="Alchemy Hybrid Holder">
              <svg className="w-4 h-4 text-cyan-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 3v6l-6 9h18l-6-9V3H9z"/><path d="M9 9h6"/></svg>
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-wide whitespace-nowrap">Alchemy Hybrid</span>
            </div>
          )}
        </div>
      )}

      {/* FILTERS AND SORT ROW */}
      <div className="mb-6 flex flex-wrap items-center gap-3 dropdown-container">
        <div className="relative">
          <button onClick={() => { setShowFilter(!showFilter); setShowSort(false); }} className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm flex items-center gap-2 hover:bg-white/10 transition-colors min-w-[160px] justify-between">
            <span>
              {filterBy === "all" && "All Collections"}
              {filterBy === "scents" && "ScentProtocol"}
              {filterBy === "genesis" && "Genesis"}
              {filterBy === "mfw" && "MFW 2026"}
              {filterBy === "viral" && "Viral Scent"}
              {filterBy === "hybrid" && "Alchemy Hybrids"}
            </span>
            <svg className={`w-4 h-4 transition-transform ${showFilter ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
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
          <button onClick={() => { setShowSort(!showSort); setShowFilter(false); }} className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm flex items-center gap-2 hover:bg-white/10 transition-colors min-w-[160px] justify-between">
            <span>{sortBy === "newest" && "Newest First"}{sortBy === "oldest" && "Oldest First"}{sortBy === "name" && "Name (A-Z)"}{sortBy === "rarity" && "Rarity (High to Low)"}</span>
            <svg className={`w-4 h-4 transition-transform ${showSort ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
          {showSort && (
            <div className="absolute top-full mt-1 left-0 w-full bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-lg overflow-hidden z-50 shadow-xl">
              {sortOptions.map((option) => (
                <button key={option.value} onClick={() => { setSortBy(option.value as SortOption); setShowSort(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${sortBy === option.value ? "text-amber-400 bg-white/5" : "text-white/70"}`}>{option.label}</button>
              ))}
            </div>
          )}
        </div>

        <span className="text-white/30 text-sm ml-auto">{sortedScents.length} item{sortedScents.length !== 1 ? "s" : ""}</span>
      </div>

      {sortedScents.length === 0 ? (
        <div className="text-center text-white/40 py-20">
          <p className="text-lg mb-4">No NFTs in your collection yet.</p>
          <Link href="/" className="inline-block px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors">Mint Your First Scent →</Link>
        </div>
      ) : (
        <>
          {scents.some((s) => s.offers) && (
            <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-amber-100" role="status">
              <p className="text-sm">
                <b>{scents.filter((s) => s.offers).length}</b> of your fragrances {scents.filter((s) => s.offers).length === 1 ? "has" : "have"} open purchase offers.
                Open a card marked with the amber strip to review and accept.
              </p>
            </div>
          )}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sortedScents.map((s) => {
            const hasFullData = !!s.perfume && s.perfume.topNotes;
            const perfume = hasFullData ? s.perfume! : null;
            const rarity = perfume?.rarity ?? s.rarity ?? 0;
            
            const isGenesis = s.contractAddress === GENESIS_CONTRACT_ADDRESS;
            const isMFW = s.contractAddress === MFW_CONTRACT_ADDRESS;
            const isViral = s.contractAddress === VIRAL_CONTRACT_ADDRESS;
            const isHybrid = s.contractAddress === ALCHEMY_CONTRACT_ADDRESS;

            const style = isHybrid 
              ? HYBRID_STYLE 
              : isViral ? VIRAL_STYLE : isMFW ? MFW_STYLE : isGenesis 
                ? { bg: "from-amber-950/90 via-orange-900/80 to-amber-950/90", border: "border-amber-400/70", badge: "bg-amber-500/50 text-amber-50 border-amber-400/80", text: "text-amber-100", glow: "shadow-[0_0_80px_rgba(251,191,36,0.5),0_0_120px_rgba(245,158,11,0.3)]", hex: "#fbbf24" }
                : (RARITY_STYLE[rarity] || RARITY_STYLE[0]);

            return (
              <div key={`${s.contractAddress}-${s.tokenId}`} className={`group relative rounded-2xl p-6 space-y-4 backdrop-blur-xl bg-gradient-to-br ${style.bg} ${style.glow} border ${style.border} overflow-hidden transition-all duration-500 hover:scale-[1.02] flex-shrink-0`}>
                
                {isGenesis && (
                  <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, rgba(251,191,36,0.3), transparent)`, backgroundSize: "200% 100%", animation: "shimmer 2.5s linear infinite" }} />
                )}
                {isMFW && (
                  <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, rgba(168,85,247,0.3), transparent)`, backgroundSize: "200% 100%", animation: "shimmer 2.5s linear infinite" }} />
                )}
                {isViral && (
                  <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, rgba(217,70,239,0.3), transparent)`, backgroundSize: "200% 100%", animation: "shimmer 2.5s linear infinite" }} />
                )}
                {isHybrid && (
                  <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, rgba(34,211,238,0.3), transparent)`, backgroundSize: "200% 100%", animation: "shimmer 2.5s linear infinite" }} />
                )}

                {!isGenesis && !isMFW && !isViral && !isHybrid && (
                  <div className="absolute inset-0 rounded-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500" style={{ background: `linear-gradient(90deg, transparent, ${style.hex}30, transparent)`, backgroundSize: "200% 100%", animation: "shimmer 2s linear infinite", padding: "2px", WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", WebkitMaskComposite: "xor", maskComposite: "exclude" }} />
                )}

                <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent pointer-events-none" />
                <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

                {!isGenesis && !isMFW && !isViral && !isHybrid && (
                  <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-700" style={{ background: `linear-gradient(105deg, transparent 40%, ${style.hex}15 50%, transparent 60%)`, backgroundSize: "200% 100%", animation: "shimmer 2.5s infinite" }} />
                )}

                <div className="relative flex items-start justify-between">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex-shrink-0">
                      <ScentCrest 
                        seed={`${(perfume?.creator || 'unknown')}-${perfume?.name || s.name || 'unknown'}`}
                        name={perfume?.name || s.name || `Scent #${s.tokenId}`}
                        rarity={rarity}
                        size={60}
                        stage={perfume ? (evolve(s.contractAddress, s.tokenId, rarity, perfume.createdAt)?.stage ?? 0) : 0}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <p className="text-xs text-white/40 uppercase tracking-wider whitespace-nowrap flex-shrink-0 truncate">
                          {isGenesis ? "Genesis" : isMFW ? "MFW2026" : isViral ? "Viral" : isHybrid ? "Hybrid" : "Scent"} #{s.tokenId}
                        </p>
                        {isGenesis && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md bg-amber-500/40 text-amber-50 border-amber-400/80 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                            <img src="/arc-logo.png" alt="Arc" className="w-3 h-3 flex-shrink-0" style={{ filter: "drop-shadow(0 0 2px rgba(251,191,36,0.8))" }} /> Genesis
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
                            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg> Viral
                          </span>
                        )}
                        {isHybrid && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md bg-cyan-500/40 text-cyan-50 border-cyan-400/80 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 3v6l-6 9h18l-6-9V3H9z"/><path d="M9 9h6"/></svg> Hybrid
                          </span>
                        )}
                      </div>
                      
                      <FitTitle 
                        text={perfume?.name || s.name || `Scent #${s.tokenId}`} 
                        className="font-bold text-white mt-1 leading-tight" 
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <span className={`relative text-xs font-bold px-2.5 py-1 rounded-full border backdrop-blur-md ${style.badge}`}>
                      {RARITY[rarity]}
                    </span>
                    {perfume && <EvolutionBadge compact evolution={evolve(s.contractAddress, s.tokenId, rarity, perfume.createdAt)} />}
                  </div>
                </div>

                {hasFullData ? (
                  <>
                    <div className="relative flex flex-wrap gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-black/30 text-white/70 border border-white/10">{GENDER[perfume!.gender]}</span>
                      <span className="px-2 py-0.5 rounded-full bg-black/30 text-white/70 border border-white/10">{TYPE[perfume!.pType]}</span>
                      <span className="px-2 py-0.5 rounded-full bg-black/30 text-white/70 border border-white/10">{perfume!.concentration}%</span>
                    </div>

                    <div className="relative space-y-2 text-sm">
                      <div>
                        <span className="text-white/40 text-xs uppercase tracking-wider">Top Notes</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {perfume!.topNotes.map((n) => (<span key={n} className="px-2 py-0.5 rounded-md bg-black/30 text-amber-200 text-xs border border-amber-500/30">{n}</span>))}
                        </div>
                      </div>
                      <div>
                        <span className="text-white/40 text-xs uppercase tracking-wider">Heart Notes</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {perfume!.heartNotes.map((n) => (<span key={n} className="px-2 py-0.5 rounded-md bg-black/30 text-rose-200 text-xs border border-rose-500/30">{n}</span>))}
                        </div>
                      </div>
                      <div>
                        <span className="text-white/40 text-xs uppercase tracking-wider">Base Notes</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {perfume!.baseNotes.map((n) => (<span key={n} className="px-2 py-0.5 rounded-md bg-black/30 text-emerald-200 text-xs border border-emerald-500/30">{n}</span>))}
                        </div>
                      </div>
                    </div>

                    <div className="relative text-xs text-white/30 space-y-0.5">
                      <p>Creator: {perfume!.creator}</p>
                      <p>Minted: {new Date(perfume!.createdAt * 1000).toLocaleString()}</p>
                    </div>

                    {s.offers && (
                      <Link
                        href={`/nft/${s.tokenId}?from=collection&contract=${s.contractAddress}#offers`}
                        className="relative flex items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-amber-200 hover:bg-amber-500/25 transition-colors"
                        title="Open the item to review and accept the offer"
                      >
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
                          </span>
                          {s.offers.count === 1 ? "1 purchase offer" : `${s.offers.count} purchase offers`}
                        </span>
                        <span className="text-xs">up to <b>{s.offers.bestUsdc} USDC</b> &rarr;</span>
                      </Link>
                    )}

                    <div className="relative flex items-center justify-between pt-2 gap-2">
                      <Link href={`/nft/${s.tokenId}?from=collection&contract=${s.contractAddress}`} className="text-sm text-white/50 hover:text-white transition-colors whitespace-nowrap">
                        View Details →
                      </Link>
                      <div className="flex gap-2">
                        <ShareCard tokenId={s.tokenId} perfume={perfume!} contractAddress={s.contractAddress} />
                        {s.isListed ? (
                          <button onClick={() => handleCancelListing(s.tokenId, s.contractAddress)} disabled={listingStatus === "listing"} className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-rose-600 text-white text-xs font-bold shadow-lg shadow-rose-500/20 hover:shadow-rose-500/40 hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100">
                            {listingStatus === "listing" ? "Removing..." : "Remove"}
                          </button>
                        ) : s.listingExpired ? (
                          <>
                            <span className="self-center text-[11px] font-medium uppercase tracking-wide text-amber-300/90">Listing expired</span>
                            <button onClick={() => handleListClick(s.tokenId, s.contractAddress)} className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:scale-105 transition-all">
                            Relist
                          </button>
                          </>
                        ) : (
                          <button onClick={() => handleListClick(s.tokenId, s.contractAddress)} className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:scale-105 transition-all">
                            List for Sale
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="relative text-sm text-white/40">
                    <p>Legacy entry — full details not available.</p>
                    <p className="text-xs mt-1">Minted: {new Date(s.timestamp).toLocaleString()}</p>
                    <div className="flex items-center justify-between pt-4">
                      <Link href={`/nft/${s.tokenId}?from=collection&contract=${s.contractAddress}`} className="text-sm text-white/50 hover:text-white transition-colors">
                        View Details →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </>
      )}

      {/* Listing Modal */}
      {listingModal.open && (() => {
        const currentScent = scents.find(s => 
          s.tokenId === listingModal.tokenId && 
          s.contractAddress?.toLowerCase() === listingModal.contractAddress?.toLowerCase()
        );
        const rarity = currentScent?.perfume?.rarity ?? currentScent?.rarity ?? 0;
        const isGenesisModal = currentScent?.contractAddress === GENESIS_CONTRACT_ADDRESS;
        const isMFWModal = currentScent?.contractAddress === MFW_CONTRACT_ADDRESS;
        const isViralModal = currentScent?.contractAddress === VIRAL_CONTRACT_ADDRESS;
        const isHybridModal = currentScent?.contractAddress === ALCHEMY_CONTRACT_ADDRESS;
        
        const style = isHybridModal 
          ? HYBRID_STYLE
          : isViralModal ? VIRAL_STYLE : isMFWModal ? MFW_STYLE : isGenesisModal
            ? { bg: "from-amber-950/90 via-orange-900/80 to-amber-950/90", border: "border-amber-400/70", badge: "bg-amber-500/50 text-amber-50 border-amber-400/80", text: "text-amber-100", glow: "shadow-[0_0_80px_rgba(251,191,36,0.5),0_0_120px_rgba(245,158,11,0.3)]", hex: "#fbbf24" }
            : (RARITY_STYLE[rarity] || RARITY_STYLE[0]);
                
        return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setListingModal({ open: false, tokenId: null, contractAddress: null, price: "" })}>
            <div className={`w-full max-w-sm mx-4 p-6 relative rounded-2xl backdrop-blur-xl bg-gradient-to-br ${style.bg} border ${style.border} ${style.glow} overflow-hidden`} onClick={(e) => e.stopPropagation()}>
              <div className="absolute inset-0 rounded-2xl pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, ${style.hex}40, transparent)`, backgroundSize: "200% 100%", animation: "shimmer 2s linear infinite", padding: "2px", WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", WebkitMaskComposite: "xor", maskComposite: "exclude" }} />
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent pointer-events-none" />
              <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-white">
                    {isHybridModal ? "List Hybrid" : isViralModal ? "List Viral" : isMFWModal ? "List MFW" : isGenesisModal ? "List Genesis" : "List Scent"} #{listingModal.tokenId}
                  </h3>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border backdrop-blur-md ${style.badge}`}>{RARITY[rarity]}</span>
                </div>
                <p className="text-white/60 text-sm mb-5">Set your price in USDC</p>
                <div className="space-y-4">
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Price (USDC)</label>
                    <input type="number" step="0.01" min="0.01" placeholder="e.g. 10.00" value={listingModal.price} onChange={(e) => setListingModal({ ...listingModal, price: e.target.value })} className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-white text-lg focus:outline-none focus:border-white/50 transition-colors placeholder:text-white/30" />
                  </div>
                  
                  {/* ✅ ADDED: Listing duration selector capped at 30 days */}
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Valid (Days)</label>
                    <select 
                      value={listingDays}
                      onChange={(e) => setListingDays(Number(e.target.value))}
                      className="w-full bg-black/40 border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-white/50 transition-colors"
                    >
                      <option value={7}>7 Days</option>
                      <option value={14}>14 Days</option>
                      <option value={30}>30 Days (maximum)</option>
                    </select>
                  </div>

                  {listingStatus === "approving" && (<div className="text-center py-4"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500 mx-auto mb-2"></div><p className="text-sm text-white/80 font-medium">Approving marketplace...</p></div>)}
                  {listingStatus === "listing" && (<div className="text-center py-4"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-2"></div><p className="text-sm text-white/80 font-medium">Creating listing...</p></div>)}
                  {listingStatus === "success" && (<div className="text-center py-4"><div className="text-4xl mb-2">✓</div><p className="text-emerald-400 font-bold">Successfully listed!</p></div>)}
                  {listingStatus === "idle" && (
                    <div className="flex gap-2">
                      <button onClick={() => setListingModal({ open: false, tokenId: null, contractAddress: null, price: "" })} className="flex-1 py-3 bg-black/30 border border-white/10 text-white/70 rounded-lg hover:bg-black/40 transition-colors font-medium">Cancel</button>
                      <button onClick={handleListConfirm} disabled={!listingModal.price || parseFloat(listingModal.price) <= 0} className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold rounded-lg hover:from-emerald-400 hover:to-emerald-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-500/20">List NFT</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <style>{`
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-up { animation: fade-up 0.4s ease-out; }
      `}</style>
    </div>
  );
}
