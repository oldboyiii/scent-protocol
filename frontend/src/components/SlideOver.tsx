"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

interface SlideOverProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
const EXIT_MS = 260;

/**
 * Side panel on desktop, bottom sheet on phones. Closes on Escape, on a tap outside, or with the close button.
 * Keeps keyboard focus inside while open and returns it to whatever opened it.
 *
 * Rendered through a portal into document.body: the Navbar uses backdrop-blur, which would otherwise
 * become the containing block for this fixed panel and shrink it to the header's height.
 *
 * The portal is removed from the DOM when closed (not just hidden) so it never intercepts clicks
 * on the page underneath — that was the bug that made the Connect Wallet button unclickable.
 */
export default function SlideOver({ open, onClose, title, children }: SlideOverProps) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  // Portal target only exists on the client.
  useEffect(() => setMounted(true), []);

  // Mount/unmount animation. Reverse on close.
  useEffect(() => {
    if (!mounted) return;
    if (open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      const raf = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(raf);
    }
    setShown(false);
    const t = window.setTimeout(() => openerRef.current?.focus?.(), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, mounted]);

  // Lock page scroll while the panel is on screen.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Focus the close button once the panel has animated in.
  useEffect(() => {
    if (shown) closeRef.current?.focus();
  }, [shown]);

  // Keyboard handling: Escape closes, Tab traps focus inside the panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Don't render anything when closed AND the exit animation has finished.
  // This is critical: a hidden fixed panel would still intercept clicks on the page.
  if (!mounted || (!open && !shown)) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120]" role="presentation">
      <div
        className={`absolute inset-0 bg-black/30 transition-opacity duration-200 motion-reduce:transition-none ${shown ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-3xl border border-white/20 bg-gradient-to-b from-[#4a3099]/95 to-[#32207a]/95 shadow-2xl backdrop-blur-xl transition-transform duration-[260ms] ease-out motion-reduce:transition-none md:inset-y-0 md:inset-x-auto md:right-0 md:w-[420px] md:max-h-none md:rounded-none ${
          shown ? "translate-x-0 translate-y-0" : "translate-y-full md:translate-x-full md:translate-y-0"
        }`}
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
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}
