"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import SlideOver from "@/components/SlideOver";

const WIDTH = 380;
const GAP = 16;
const EDGE = 12;
const MIN_VIEWPORT = 880;
const MIN_PANEL_WIDTH = 320;
const MIN_HEIGHT = 420;

// Same palette as the rarity badges on the cards.
const RARITY_ACCENT = ["#94a3b8", "#3b82f6", "#a855f7", "#f59e0b"];
const RARITY_NAME = ["Common", "Rare", "Epic", "Legendary"];

interface Placement {
  side: "right" | "left";
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CardFlyoutProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** The card element the panel belongs to. */
  anchorEl: HTMLElement | null;
  /** Base rarity of the card (0 Common to 3 Legendary). Colours the panel like the card. */
  rarity?: number;
  children: ReactNode;
}

function measure(anchor: HTMLElement, container: HTMLElement): Placement | null {
  if (window.innerWidth < MIN_VIEWPORT) return null;
  const r = anchor.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  const width = (room: number) => Math.min(WIDTH, room);
  const roomRight = window.innerWidth - r.right - GAP - EDGE;
  const roomLeft = r.left - GAP - EDGE;
  // Measured from where the card is actually drawn (transforms and animations included), relative to the
  // same positioned parent, so the panel lines up with the card's top edge and moves with it.
  const top = Math.round(r.top - c.top - container.clientTop);
  const cardLeft = r.left - c.left - container.clientLeft;
  const cardRight = r.right - c.left - container.clientLeft;
  const height = Math.max(Math.round(r.height), MIN_HEIGHT);
  if (roomRight >= MIN_PANEL_WIDTH) {
    return { side: "right", top, height, width: Math.round(width(roomRight)), left: Math.round(cardRight + GAP) };
  }
  if (roomLeft >= MIN_PANEL_WIDTH) {
    const w = Math.round(width(roomLeft));
    return { side: "left", top, height, width: w, left: Math.round(cardLeft - GAP - w) };
  }
  return null;
}

/**
 * Detail panel that sits beside its card, in the card's own positioned container, so it scrolls with the card
 * and takes the card's rarity colour. On narrow windows it falls back to the bottom sheet.
 */
export default function CardFlyout({ open, onClose, title, anchorEl, rarity = 0, children }: CardFlyoutProps) {
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [shown, setShown] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const container = anchorEl?.offsetParent instanceof HTMLElement && anchorEl.offsetParent !== document.body ? anchorEl.offsetParent : null;

  // Follow the card: re-measure every frame while open and only update when something moved.
  useEffect(() => {
    if (!open || !anchorEl || !container) {
      setPlacement(null);
      return;
    }
    let raf = 0;
    let last = "";
    const tick = () => {
      const p = measure(anchorEl, container);
      const key = p ? `${p.side}|${p.top}|${p.left}|${p.width}|${p.height}` : "sheet";
      if (key !== last) {
        last = key;
        setPlacement(p);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [open, anchorEl, container]);

  const attached = open && !!placement && !!container;

  useEffect(() => {
    if (!attached) {
      setShown(false);
      return;
    }
    openerRef.current = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => {
      setShown(true);
      closeRef.current?.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      openerRef.current?.focus?.({ preventScroll: true });
    };
  }, [attached]);

  useEffect(() => {
    if (!attached) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [attached, onClose]);

  // No room beside the card: use the bottom sheet.
  if (!attached) {
    return (
      <SlideOver open={open && (!anchorEl || !container || !placement)} onClose={onClose} title={title}>
        {children}
      </SlideOver>
    );
  }

  const tier = Math.max(0, Math.min(3, Math.floor(rarity)));
  const c = RARITY_ACCENT[tier];
  const slide = placement.side === "right" ? "-12px" : "12px";

  return createPortal(
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="absolute z-20 flex flex-col overflow-hidden rounded-2xl backdrop-blur-xl transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"
      style={{
        // The card's parent uses `space-y-*`, which would add a top margin to this extra child and push it down.
        margin: 0,
        top: placement.top,
        left: placement.left,
        width: placement.width,
        height: placement.height,
        opacity: shown ? 1 : 0,
        transform: shown ? "translateX(0)" : `translateX(${slide})`,
        border: `1px solid ${c}88`,
        background: `linear-gradient(160deg, ${c}38 0%, rgba(30,16,70,0.86) 55%, rgba(22,12,54,0.9) 100%)`,
        boxShadow: `0 0 36px ${c}33, 0 18px 40px rgba(0,0,0,0.35)`,
      }}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3" style={{ borderBottom: `1px solid ${c}33` }}>
        <div className="min-w-0">
          <h2 id={titleId} className="font-display text-2xl font-semibold text-white">
            {title}
          </h2>
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: c }}>
            {RARITY_NAME[tier]} fragrance
          </p>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
    </aside>,
    container!
  );
}
