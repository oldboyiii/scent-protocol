"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import SlideOver from "@/components/SlideOver";

interface CardFlyoutProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** The card the panel belongs to. Without it (or without room beside it) a normal slide-out is used. */
  anchorEl: HTMLElement | null;
  children: ReactNode;
}

type Placement =
  | { mode: "right" | "left"; top: number; left: number; width: number; height: number }
  | { mode: "sheet" };

const PANEL_WIDTH = 380;
const MIN_PANEL_WIDTH = 320;
const GAP = 16;
const EDGE = 12;
const MIN_VIEWPORT = 880;
const MIN_HEIGHT = 420;

function measure(anchor: HTMLElement): Placement {
  const r = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  if (vw < MIN_VIEWPORT) return { mode: "sheet" };
  const top = r.top + window.scrollY;
  const height = Math.max(r.height, MIN_HEIGHT);
  const roomRight = vw - r.right - GAP - EDGE;
  if (roomRight >= MIN_PANEL_WIDTH) {
    return { mode: "right", top, height, width: Math.min(PANEL_WIDTH, roomRight), left: r.right + GAP + window.scrollX };
  }
  const roomLeft = r.left - GAP - EDGE;
  if (roomLeft >= MIN_PANEL_WIDTH) {
    const width = Math.min(PANEL_WIDTH, roomLeft);
    return { mode: "left", top, height, width, left: r.left - GAP - width + window.scrollX };
  }
  return { mode: "sheet" };
}

/**
 * A panel that belongs to a card. On wide screens it opens right next to the card, at the same height, and
 * scrolls with the page. It is not modal, so the card stays usable. When there is no room beside the card
 * (phones, narrow windows) it falls back to the normal slide-out sheet.
 *
 * It is rendered through a portal so no ancestor's transform or backdrop blur can change where it sits.
 */
export default function CardFlyout({ open, onClose, title, anchorEl, children }: CardFlyoutProps) {
  const [mounted, setMounted] = useState(false);
  const [placement, setPlacement] = useState<Placement>({ mode: "sheet" });
  const [shown, setShown] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => setMounted(true), []);

  // Keep the panel next to the card as the window or the card changes size.
  useLayoutEffect(() => {
    if (!open || !anchorEl) return;
    const update = () => setPlacement(measure(anchorEl));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(anchorEl);
    ro.observe(document.documentElement);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [open, anchorEl]);

  const attached = open && anchorEl !== null && placement.mode !== "sheet";

  useEffect(() => {
    if (!attached) {
      setShown(false);
      return;
    }
    openerRef.current = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => {
      setShown(true);
      closeRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(raf);
      openerRef.current?.focus?.();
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

  if (!mounted) return null;

  if (!attached) {
    return (
      <SlideOver open={open} onClose={onClose} title={title}>
        {children}
      </SlideOver>
    );
  }

  const p = placement as Exclude<Placement, { mode: "sheet" }>;
  const from = p.mode === "right" ? "-translate-x-3" : "translate-x-3";

  return createPortal(
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className={`absolute z-[60] flex flex-col overflow-hidden rounded-2xl border border-amber-400/25 bg-gradient-to-br from-[#43309a]/95 to-[#2a1c6b]/95 shadow-2xl backdrop-blur-xl transition duration-200 motion-reduce:transition-none ${
        shown ? "translate-x-0 opacity-100" : `${from} opacity-0`
      }`}
      style={{ top: p.top, left: p.left, width: p.width, height: p.height }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
        <h2 id={titleId} className="font-display text-2xl font-semibold text-white">
          {title}
        </h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
    </aside>,
    document.body
  );
}
