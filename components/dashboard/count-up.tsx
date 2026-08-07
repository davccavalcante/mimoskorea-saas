"use client";

import { useEffect, useRef, useState } from "react";

export type CountUpProps = {
  /** Final value. When undefined, shows `placeholder`. */
  value?: number | undefined;
  /** Animation duration in ms. */
  duration?: number | undefined;
  /** Decimal places. */
  decimals?: number | undefined;
  /** Prefix (e.g. "R$ "). */
  prefix?: string | undefined;
  /** Suffix (e.g. "%"). */
  suffix?: string | undefined;
  /** Locale for Intl.NumberFormat. */
  locale?: string | undefined;
  /** Content shown while value is undefined. */
  placeholder?: string;
  className?: string;
};

/**
 * Animates the count from 0 -> target on entry (mount).
 * Uses requestAnimationFrame with exponential easing.
 * Respects prefers-reduced-motion (jumps straight to the final value).
 */
export function CountUp({
  value,
  duration = 700,
  decimals = 0,
  prefix = "",
  suffix = "",
  locale = "pt-BR",
  placeholder = "—",
  className,
}: CountUpProps) {
  const [display, setDisplay] = useState<number>(value ?? 0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (value === undefined) return;

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      setDisplay(value);
      return;
    }

    const start = performance.now();
    const from = 0;
    const to = value;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration]);

  if (value === undefined) {
    return <span className={className}>{placeholder}</span>;
  }

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(display);

  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
