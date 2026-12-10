"use client";

import { useEffect, useId, useRef, useState } from "react";

export type WhiffMood = "idle" | "happy" | "sad" | "sniff" | "think" | "wave";

interface WhiffProps {
  mood?: WhiffMood;
  /** Liquid level from 0 to 1. */
  fill?: number;
  /** Liquid colour. */
  color?: string;
  /** Eyes follow the pointer. */
  track?: boolean;
  className?: string;
}

const GOLD_A = "#fde68a";
const GOLD_B = "#d99a2b";

const css = `
@keyframes wf-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
@keyframes wf-hop { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-16px) } }
@keyframes wf-wisp { 0% { opacity: 0; transform: translateY(8px) } 40% { opacity: .7 } 100% { opacity: 0; transform: translateY(-18px) } }
@keyframes wf-wave { from { transform: translateX(0) } to { transform: translateX(-40px) } }
@keyframes wf-arm { 0%,100% { transform: rotate(-150deg) } 50% { transform: rotate(-115deg) } }
.wf-body { animation: wf-bob 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 90%; transition: rotate .4s ease; }
.wf-body.wf-happy { animation: wf-hop .6s ease-in-out infinite; }
.wf-wisp { opacity: 0; animation: wf-wisp 2.8s ease-out infinite; }
.wf-liquid { transition: transform .9s cubic-bezier(.22,1,.36,1); }
.wf-wave { animation: wf-wave 2.6s linear infinite; }
.wf-arm { transform-box: fill-box; transform-origin: 50% 0%; transition: transform .45s cubic-bezier(.34,1.56,.64,1); }
.wf-arm.wf-waving { animation: wf-arm 1.2s ease-in-out infinite; }
.wf-eye { transform-box: fill-box; transform-origin: 50% 50%; transition: transform .08s linear; }
.wf-pupil { transform-box: fill-box; transform-origin: 50% 50%; transition: transform .18s ease-out; }
@media (prefers-reduced-motion: reduce) {
  .wf-body, .wf-wisp, .wf-wave, .wf-arm.wf-waving { animation: none !important; }
  .wf-wisp { opacity: .35; }
}
`;

/** Whiff, the Scent Protocol mascot. Pure SVG and CSS, so it needs no animation library. */
export default function Whiff({ mood = "idle", fill = 0.7, color = "#a855f7", track = true, className }: WhiffProps) {
  const uid = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (!track) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect();
        if (!box) return;
        const dx = e.clientX - (box.left + box.width / 2);
        const dy = e.clientY - (box.top + box.height * 0.5);
        const d = Math.hypot(dx, dy) || 1;
        const m = Math.min(1, d / 220);
        setLook({ x: (dx / d) * 5 * m, y: (dy / d) * 4 * m });
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, [track]);

  useEffect(() => {
    let alive = true;
    let outer: ReturnType<typeof setTimeout> | undefined;
    let inner: ReturnType<typeof setTimeout> | undefined;
    const loop = () => {
      outer = setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        inner = setTimeout(() => {
          if (!alive) return;
          setBlink(false);
          loop();
        }, 130);
      }, 2400 + Math.random() * 2400);
    };
    loop();
    return () => {
      alive = false;
      if (outer) clearTimeout(outer);
      if (inner) clearTimeout(inner);
    };
  }, []);

  const eyeY = mood === "sniff" ? 0.45 : blink ? 0.08 : 1;
  const pupil = mood === "think" ? { x: 4, y: -4 } : look;
  const level = 112 + 128 * (1 - Math.max(0.12, Math.min(1, fill)));
  const happy = mood === "happy";
  const waving = mood === "wave";
  const armL = happy ? 150 : mood === "sad" ? 6 : mood === "think" ? 18 : 24;
  const armR = happy || waving ? -150 : mood === "sad" ? -6 : mood === "think" ? -125 : -24;
  const tilt = mood === "sniff" ? -4 : mood === "sad" ? 2 : 0;

  return (
    <svg
      ref={svg}
      viewBox="0 0 240 300"
      className={className}
      role="img"
      aria-label={`Whiff the perfume bottle mascot, feeling ${mood}`}
    >
      <style>{css}</style>
      <defs>
        <linearGradient id={`glass${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#c4b5fd" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={`liquid${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.95" />
          <stop offset="1" stopColor={color} stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id={`gold${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={GOLD_A} />
          <stop offset="1" stopColor={GOLD_B} />
        </linearGradient>
        <clipPath id={`body${uid}`}>
          <rect x="62" y="112" width="116" height="128" rx="34" />
        </clipPath>
        <radialGradient id={`halo${uid}`}>
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="120" cy="170" r="120" fill={`url(#halo${uid})`} />
      <ellipse cx="120" cy="282" rx="58" ry="9" fill="#000" opacity="0.35" />

      <g className={`wf-body${happy ? " wf-happy" : ""}`} style={{ rotate: `${tilt}deg` }}>
        {[88, 120, 152].map((x, i) => (
          <path
            key={x}
            className="wf-wisp"
            style={{ animationDelay: `${i * 0.9}s` }}
            d={`M${x} 52 q -10 -14 0 -26 q 10 -12 0 -24`}
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ))}

        <ellipse cx="94" cy="268" rx="22" ry="12" fill={`url(#gold${uid})`} />
        <ellipse cx="146" cy="268" rx="22" ry="12" fill={`url(#gold${uid})`} />

        <g className="wf-arm" style={{ transform: `rotate(${armL}deg)` }}>
          <rect x="42" y="168" width="16" height="48" rx="8" fill="#e9ddff" stroke="#b9a5ee" strokeWidth="2" />
        </g>
        <g className={`wf-arm${waving ? " wf-waving" : ""}`} style={waving ? undefined : { transform: `rotate(${armR}deg)` }}>
          <rect x="182" y="168" width="16" height="48" rx="8" fill="#e9ddff" stroke="#b9a5ee" strokeWidth="2" />
        </g>

        <rect x="100" y="86" width="40" height="30" rx="6" fill="#efe7ff" stroke="#b9a5ee" strokeWidth="2" />
        <rect x="94" y="96" width="52" height="12" rx="6" fill={`url(#gold${uid})`} />
        <rect x="98" y="56" width="44" height="42" rx="12" fill={`url(#gold${uid})`} />
        <circle cx="120" cy="50" r="14" fill={GOLD_A} stroke={GOLD_B} strokeWidth="2" />
        <rect x="130" y="44" width="26" height="8" rx="4" fill={`url(#gold${uid})`} />

        <rect x="62" y="112" width="116" height="128" rx="34" fill="#ede6ff" opacity="0.22" />
        <g clipPath={`url(#body${uid})`}>
          <g className="wf-liquid" style={{ transform: `translateY(${level - 112}px)` }}>
            <rect x="50" y="112" width="140" height="150" fill={`url(#liquid${uid})`} />
            <path className="wf-wave" d="M40 112 q 20 -9 40 0 t 40 0 t 40 0 t 40 0 V 126 H 40 Z" fill={color} opacity="0.9" />
          </g>
        </g>
        <rect x="62" y="112" width="116" height="128" rx="34" fill={`url(#glass${uid})`} stroke="#d9ccff" strokeWidth="3" />
        <path d="M78 140 q 0 -14 14 -18" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />

        {[98, 142].map((x) => (
          <g key={x}>
            <ellipse className="wf-eye" cx={x} cy={170} rx="13" ry="15" fill="#fff" style={{ transform: `scaleY(${eyeY})` }} />
            <circle
              className="wf-pupil"
              cx={x}
              cy={172}
              r="7"
              fill="#1b1233"
              style={{ transform: `translate(${pupil.x}px, ${pupil.y}px) scaleY(${eyeY})` }}
            />
            <circle
              className="wf-pupil"
              cx={x + 2.5}
              cy={168}
              r="2.2"
              fill="#fff"
              style={{ transform: `translate(${pupil.x}px, ${pupil.y}px)`, opacity: eyeY > 0.3 ? 1 : 0 }}
            />
          </g>
        ))}
        <ellipse cx="80" cy="196" rx="9" ry="6" fill="#fb7185" opacity="0.55" />
        <ellipse cx="160" cy="196" rx="9" ry="6" fill="#fb7185" opacity="0.55" />
        {happy ? (
          <path d="M104 194 Q120 222 136 194 Z" fill="#1b1233" stroke="#1b1233" strokeWidth="3" strokeLinejoin="round" />
        ) : mood === "sad" ? (
          <path d="M108 208 Q120 196 132 208" fill="none" stroke="#1b1233" strokeWidth="4" strokeLinecap="round" />
        ) : mood === "think" || mood === "sniff" ? (
          <ellipse cx="120" cy="202" rx="6" ry={mood === "sniff" ? 4 : 7} fill="#1b1233" />
        ) : (
          <path d="M106 198 Q120 212 134 198" fill="none" stroke="#1b1233" strokeWidth="4" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}
