"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

type Kind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: Kind;
  message: string;
}
export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for removals and other destructive actions. */
  danger?: boolean;
}
interface PendingConfirm extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}
export interface Notify {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  confirm: (options: string | ConfirmOptions) => Promise<boolean>;
  /** Show a toast on the next page load. Use it right before window.location.reload(). */
  later: (kind: "success" | "error" | "info", message: string) => void;
}

const DURATION: Record<Kind, number> = { success: 4200, info: 4800, error: 9000 };
const MAX_TOASTS = 4;

const STYLE: Record<Kind, { bar: string; icon: string; label: string }> = {
  success: { bar: "#34d399", icon: "M5 13l4 4L19 7", label: "Success" },
  error: { bar: "#fb7185", icon: "M12 8v5m0 3.5h.01M10.3 3.9L2.6 17.5A2 2 0 004.3 20.5h15.4a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z", label: "Error" },
  info: { bar: "#fbbf24", icon: "M12 8h.01M11 12h1v5h1", label: "Notice" },
};

// Without a provider the app still works: it falls back to the browser dialogs.
const fallback: Notify = {
  success: (m) => window.alert(m),
  error: (m) => window.alert(m),
  info: (m) => window.alert(m),
  confirm: async (o) => window.confirm(typeof o === "string" ? o : o.message),
  later: (_k, m) => window.alert(m),
};
const LATER_KEY = "nt:later";
const Ctx = createContext<Notify>(fallback);

/** `const notify = useNotify(); notify.success("Saved"); if (!(await notify.confirm("Remove it?"))) return;` */
export function useNotify(): Notify {
  return useContext(Ctx);
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const idRef = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    setToasts((list) => list.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (kind: Kind, raw: string) => {
      const message = String(raw ?? "").trim();
      if (!message) return;
      const id = ++idRef.current;
      setToasts((list) => {
        if (list.some((x) => x.kind === kind && x.message === message)) return list; // no duplicates
        return [...list, { id, kind, message }].slice(-MAX_TOASTS);
      });
      timers.current.set(id, setTimeout(() => dismiss(id), DURATION[kind]));
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  // Messages queued before a reload are shown once the new page has loaded.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(LATER_KEY);
      if (!raw) return;
      sessionStorage.removeItem(LATER_KEY);
      const { kind, message } = JSON.parse(raw) as { kind: Kind; message: string };
      push(kind, message);
    } catch {
      /* ignore */
    }
  }, [push]);

  const api = useMemo<Notify>(
    () => ({
      success: (m) => push("success", m),
      error: (m) => push("error", m),
      info: (m) => push("info", m),
      later: (kind, message) => {
        try {
          sessionStorage.setItem(LATER_KEY, JSON.stringify({ kind, message }));
        } catch {
          push(kind, message);
        }
      },
      confirm: (options) =>
        new Promise<boolean>((resolve) => {
          const o = typeof options === "string" ? { message: options } : options;
          setPending({ ...o, resolve });
        }),
    }),
    [push],
  );

  function answer(ok: boolean) {
    pending?.resolve(ok);
    setPending(null);
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[300] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
        {toasts.map((t) => {
          const s = STYLE[t.kind];
          return (
            <div
              key={t.id}
              role={t.kind === "error" ? "alert" : "status"}
              className="nt-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl border border-white/15 bg-[#24164f]/95 py-3 pl-4 pr-2 shadow-2xl backdrop-blur-xl"
              style={{ boxShadow: `0 10px 40px -10px ${s.bar}66` }}
            >
              <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: s.bar }} />
              <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 flex-shrink-0" fill="none" stroke={s.bar} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={s.icon} />
              </svg>
              <p className="min-w-0 flex-1 break-words text-sm leading-relaxed text-white/90">
                <span className="sr-only">{s.label}: </span>
                {t.message}
              </p>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white">
                <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
      {pending && <ConfirmDialog options={pending} onAnswer={answer} />}
      <style>{`
        @keyframes nt-in { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: none; } }
        .nt-toast { animation: nt-in .22s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .nt-toast { animation: none; } }
      `}</style>
    </Ctx.Provider>
  );
}

function ConfirmDialog({ options, onAnswer }: { options: PendingConfirm; onAnswer: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    (options.danger ? cancelRef.current : confirmRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onAnswer(false);
      } else if (e.key === "Tab") {
        const els = [cancelRef.current, confirmRef.current].filter(Boolean) as HTMLElement[];
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      (opener.current as HTMLElement | null)?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-[310] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45" onClick={() => onAnswer(false)} aria-hidden />
      <div role="alertdialog" aria-modal="true" aria-labelledby="nt-confirm-title" aria-describedby="nt-confirm-msg" className="nt-toast relative w-full max-w-sm rounded-2xl border border-white/15 bg-[#2a1b5e]/95 p-6 shadow-2xl backdrop-blur-xl">
        <h2 id="nt-confirm-title" className="font-display text-2xl font-semibold text-white">
          {options.title ?? "Please confirm"}
        </h2>
        <p id="nt-confirm-msg" className="mt-2 text-sm leading-relaxed text-white/75">
          {options.message}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button ref={cancelRef} type="button" onClick={() => onAnswer(false)} className="min-h-[44px] rounded-xl border border-white/15 bg-white/[0.06] px-5 text-sm font-semibold text-white/85 hover:bg-white/10">
            {options.cancelLabel ?? "Cancel"}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => onAnswer(true)}
            className={`min-h-[44px] rounded-xl px-5 text-sm font-semibold text-white shadow-lg hover:brightness-110 ${options.danger ? "bg-gradient-to-r from-rose-500 to-red-600" : "bg-gradient-to-r from-amber-500 to-orange-600"}`}
          >
            {options.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
