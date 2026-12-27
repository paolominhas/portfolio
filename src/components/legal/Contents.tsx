"use client";

import { useEffect, useState } from "react";

/** Contents list. A needle marks the section being read, like the one on the rail. */
export default function Contents({ items }: { items: { id: string; name: string }[] }) {
  const [here, setHere] = useState<string | null>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.3;
      let current: string | null = null;
      for (const { id } of items) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      // The last sections may be too short to reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = items[items.length - 1]?.id ?? null;
      setHere(current);
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    request();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [items]);

  return (
    <nav aria-label="On this page" className="lg-contents lg:col-span-3">
      <p className="in-label mb-3">On this page</p>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#${it.id}`} aria-current={here === it.id ? "location" : undefined}>
              {it.name}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
