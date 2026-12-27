"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * VINE: one botanical line down the edge of /partitura, and nowhere else.
 *
 * It is drawn to the height of the page and uncovered from the top as the page
 * scrolls; leaves and flowers open as the tip passes them. With reduced motion
 * it is simply there, fully grown. Decoration only, so hidden from assistive tech.
 */

const ORCHID = "#ce7cc9", ORCHID_DEEP = "#a8559f", RED = "#ee5a3c", MARIGOLD = "#f2a03d";
const n = (x: number) => +x.toFixed(1);

/** Deterministic random numbers, so the vine is the same plant on every visit. */
const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function Leaf({ l }: { l: number }) {
  return (
    <>
      <path d={`M0 0C${n(l * 0.2)} ${n(-l * 0.34)} ${n(l * 0.7)} ${n(-l * 0.32)} ${n(l)} 0Z`} fill={ORCHID} />
      <path d={`M0 0C${n(l * 0.25)} ${n(l * 0.28)} ${n(l * 0.72)} ${n(l * 0.24)} ${n(l)} 0Z`} fill={ORCHID_DEEP} />
    </>
  );
}

function Flower({ r, colour, heart }: { r: number; colour: string; heart: string }) {
  const w = r * 0.5;
  return (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <g key={a} transform={`rotate(${a - 90})`}>
          <path d={`M0 0C${n(r * 0.3)} ${n(-w)} ${n(r * 0.95)} ${n(-w)} ${n(r * 0.93)} ${n(-w * 0.16)}Q${n(r * 0.84)} 0 ${n(r * 0.93)} ${n(w * 0.16)}C${n(r * 0.95)} ${n(w)} ${n(r * 0.3)} ${n(w)} 0 0Z`} fill={colour} />
          <path d={`M${n(r * 0.2)} 0H${n(r * 0.58)}`} stroke={heart} strokeWidth={n(r * 0.06)} strokeLinecap="round" opacity="0.7" />
        </g>
      ))}
      <circle r={n(r * 0.17)} fill={heart} />
    </>
  );
}

function grow(W: number, H: number) {
  const small = W < 60, mid = W * 0.55, amp = small ? 5 : W * 0.17, r = rng(23);
  const x = (y: number) => mid + (Math.sin(y / (small ? 58 : 118)) * amp + Math.sin(y / (small ? 23 : 47) + 1) * amp * 0.28) * Math.min(1, y / 80);
  const slope = (y: number) => (Math.atan2(4, x(y + 2) - x(y - 2)) * 180) / Math.PI;
  let stem = "";
  for (let y = 0; y <= H; y += 6) stem += `${y ? "L" : "M"}${n(x(y))} ${y}`;

  const parts: { y: number; x: number; rot: number; node: React.ReactNode }[] = [];
  const step = small ? 34 : 58, l = small ? 11 : 27;
  for (let y = small ? 24 : 40, i = 0; y < H - 40; y += step * (0.8 + r() * 0.4), i++) {
    const side = i % 2 ? 1 : -1;
    if (i % 9 === 5) {
      const red = i % 18 === 5;
      parts.push({ y, x: x(y), rot: r() * 60, node: <Flower r={small ? 9 : 21} colour={red ? RED : MARIGOLD} heart={red ? "#5a1220" : "#6b310a"} /> });
    } else if (i % 9 === 2) {
      const k = small ? 0.45 : 1;
      parts.push({ y, x: x(y), rot: slope(y) + side * 55, node: <path transform={`scale(${k} ${side * k})`} d="M0 0C10 -4 26 -4 30 6C33 15 21 19 19 11C18 6 24 5 25 9" fill="none" stroke={ORCHID} strokeWidth="1.3" strokeLinecap="round" /> });
    } else {
      parts.push({ y, x: x(y), rot: slope(y) + side * (42 + r() * 18), node: <Leaf l={l * (0.75 + r() * 0.45)} /> });
    }
  }
  return { stem, parts };
}

export default function Vine() {
  const svg = useRef<SVGSVGElement>(null);
  const cover = useRef<SVGRectElement>(null);
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const plant = useMemo(() => size && grow(size.W, size.H), [size]);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ W: Math.round(e.contentRect.width), H: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = svg.current;
    if (!el || !size) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const parts = [...el.querySelectorAll<SVGGElement>("[data-y]")];
    let raf = 0, tip = 0;
    const update = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      // It never shrinks back: what has grown stays grown.
      tip = motion.matches || bottom ? size.H : Math.max(tip, Math.min(size.H, window.innerHeight * 0.72 - box.top));
      cover.current?.setAttribute("height", String(Math.max(0, tip)));
      for (const p of parts) p.toggleAttribute("data-on", Number(p.dataset.y) <= tip);
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    motion.addEventListener("change", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      motion.removeEventListener("change", request);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [size]);

  return (
    <svg ref={svg} aria-hidden="true" className="lg-vine">
      <defs>
        <clipPath id="vine-grown">
          <rect ref={cover} x="-40" y="0" width="400" height="0" />
        </clipPath>
      </defs>
      {plant && (
        <>
          <path d={plant.stem} fill="none" stroke={ORCHID_DEEP} strokeWidth={size && size.W < 60 ? 1.2 : 1.8} clipPath="url(#vine-grown)" />
          {plant.parts.map((p) => (
            <g key={p.y} data-y={n(p.y)} transform={`translate(${n(p.x)} ${n(p.y)}) rotate(${n(p.rot)})`}>
              <g className="lg-bud">{p.node}</g>
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
