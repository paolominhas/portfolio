"use client";

import { useState } from "react";
import { ROUTES, type RouteId } from "@/data/legal";

/**
 * WIRING DIAGRAM: where data goes, one wire per route.
 *
 * The ordered list underneath is the real content: it reads in full without the
 * drawing, without colour and without JavaScript, and each entry links to its
 * section. The drawing repeats it for the eye, so it is hidden from assistive
 * tech. Pointing at, focusing or choosing a route lights its wire and blocks.
 *
 * Two layouts of the same circuit are rendered and CSS shows one, so the labels
 * stay readable on a phone.
 */

type Block = { x: number; w: number; y1: number; y2: number; label: string[]; routes: RouteId[] };

const Y: Record<RouteId, number> = { forms: 44, email: 104, "main-visits": 164, "subdomain-visits": 224, partitura: 284, "detector-viewer": 426 };
const PAD = 22;

function layout(narrow: boolean) {
  const W = narrow ? 340 : 960;
  const mid = narrow ? { x: 122, w: 82 } : { x: 330, w: 170 };
  const end = narrow ? { x: 250, w: 90 } : { x: 730, w: 230 };
  const blocks: Block[] = [
    { ...mid, y1: Y.forms, y2: Y.forms, label: ["Formspree"], routes: ["forms"] },
    { ...mid, y1: Y.email, y2: Y["main-visits"], label: ["Cloudflare"], routes: ["email", "main-visits"] },
    { ...end, y1: Y.forms, y2: Y.email, label: ["My inbox"], routes: ["forms", "email"] },
    { ...end, y1: Y["main-visits"], y2: Y.partitura, label: ["My server,", "London"], routes: ["main-visits", "subdomain-visits", "partitura"] },
    { ...end, y1: 360, y2: 360, label: ["My computer"], routes: ["partitura"] },
    { ...end, y1: Y["detector-viewer"], y2: Y["detector-viewer"], label: ["CERN"], routes: ["detector-viewer"] },
  ];
  const wire = (id: RouteId) => (id === "partitura" ? `M4 ${Y[id]}H${end.x + end.w / 2}V${360 - PAD}` : `M4 ${Y[id]}H${end.x}`);
  return { W, H: 456, blocks, wire, font: narrow ? 11.5 : 15 };
}

function Circuit({ narrow, active, onPoint, onChoose }: { narrow: boolean; active: RouteId | null; onPoint: (id: RouteId | null) => void; onChoose: (id: RouteId) => void }) {
  const { W, H, blocks, wire, font } = layout(narrow);
  // The live wire is drawn last, so nothing crosses over it.
  const order = [...ROUTES].sort((a, b) => Number(a.id === active) - Number(b.id === active));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className={`lg-circuit ${narrow ? "md:hidden" : "hidden md:block"}`} data-active={active ? "" : undefined}>
      {order.map((r) => (
        <a key={r.id} href={`#${r.id}`} tabIndex={-1} className="lg-wire" data-on={r.id === active ? "" : undefined} onPointerEnter={(e) => e.pointerType === "mouse" && onPoint(r.id)} onPointerLeave={() => onPoint(null)} onClick={() => onChoose(r.id)}>
          <rect x="0" y={Y[r.id] - 30} width={W} height="52" fill="transparent" />
          <path d={wire(r.id)} />
          <circle cx="4" cy={Y[r.id]} r="4" />
          <text x="0" y={Y[r.id] - 11} fontSize={font}>
            {narrow ? r.short : r.steps[0]}
          </text>
        </a>
      ))}
      {blocks.map((b) => {
        const cy = (b.y1 + b.y2) / 2;
        return (
          <g key={b.label[0]} className="lg-block" data-on={active && b.routes.includes(active) ? "" : undefined}>
            <rect x={b.x} y={b.y1 - PAD} width={b.w} height={b.y2 - b.y1 + PAD * 2} rx="3" />
            {b.routes.map((id) => {
              const own = Y[id] >= b.y1 && Y[id] <= b.y2;
              return <circle key={id} cx={own ? b.x : b.x + b.w / 2} cy={own ? Y[id] : b.y1 - PAD} r="3" data-on={id === active ? "" : undefined} />;
            })}
            <text x={b.x + b.w / 2} y={cy - (b.label.length - 1) * font * 0.62} textAnchor="middle" dominantBaseline="central" fontSize={font}>
              {b.label.map((l, i) => (
                <tspan key={l} x={b.x + b.w / 2} dy={i ? font * 1.25 : 0}>
                  {l}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function WiringDiagram() {
  const [chosen, setChosen] = useState<RouteId | null>(null);
  const [pointed, setPointed] = useState<RouteId | null>(null);
  const active = pointed ?? chosen;
  const shared = { active, onPoint: setPointed, onChoose: setChosen };

  return (
    <figure className="lg-wiring mt-16 md:mt-20" aria-labelledby="wiring-title">
      <figcaption id="wiring-title" className="in-display text-[length:var(--step-2)]">
        Where data goes
      </figcaption>
      <p className="in-prose mt-3">Six routes. Choose one to read about it.</p>
      <Circuit narrow={false} {...shared} />
      <Circuit narrow {...shared} />
      <ol className="lg-routes">
        {ROUTES.map((r) => (
          <li key={r.id}>
            <a
              href={`#${r.id}`}
              data-on={r.id === active ? "" : undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && setPointed(r.id)}
              onPointerLeave={() => setPointed(null)}
              onFocus={() => setPointed(r.id)}
              onBlur={() => setPointed(null)}
              onClick={() => setChosen(r.id)}
            >
              {r.steps.join(" > ")}
            </a>
          </li>
        ))}
      </ol>
    </figure>
  );
}
