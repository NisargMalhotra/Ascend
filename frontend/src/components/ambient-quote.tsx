"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/lib/theme-context";

interface AmbientQuoteProps {
  /** Production default: 24 seconds per quote (within 20–30s spec) */
  intervalMs?: number;
  className?: string;
}

function QuoteCycler({
  quotes,
  motionEnabled,
  intervalMs,
  className,
}: {
  quotes: string[];
  motionEnabled: boolean;
  intervalMs: number;
  className: string;
}) {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);

  // Quotes ALWAYS cycle every intervalMs — even when animations are off or OS prefers reduced motion
  // (just swapping instantaneously with zero fade when motionEnabled is false).
  useEffect(() => {
    if (quotes.length < 2) return;

    let swapTimer: ReturnType<typeof setTimeout> | null = null;
    const cycleTimer = setInterval(() => {
      if (document.hidden) return;
      if (!motionEnabled) {
        setIndex((prev) => (prev + 1) % quotes.length);
        return;
      }
      setFading(true);
      swapTimer = setTimeout(() => {
        setIndex((prev) => (prev + 1) % quotes.length);
        setFading(false);
      }, 900);
    }, intervalMs);

    return () => {
      clearInterval(cycleTimer);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, [quotes.length, motionEnabled, intervalMs]);

  const isFading = motionEnabled && fading;
  const quote = quotes[index % quotes.length];

  return (
    <p
      aria-hidden="true"
      data-testid="ambient-quote"
      className={`pointer-events-none select-none font-display font-extrabold leading-tight tracking-wide ${
        motionEnabled ? "transition-all duration-700" : "transition-none"
      } ${isFading ? "opacity-0 translate-y-1.5" : "opacity-100 translate-y-0"} ${className}`}
      style={{ color: "var(--quote-color)" }}
    >
      {quote}
    </p>
  );
}

/**
 * Quiet original anime-spirit quote placed strictly in empty layout space —
 * never in a box, never behind cards or controls, never blocking clicks.
 */
export default function AmbientQuote({
  intervalMs = 24000,
  className = "",
}: AmbientQuoteProps) {
  const { themeConfig, motionEnabled } = useTheme();
  return (
    <QuoteCycler
      key={themeConfig.key}
      quotes={themeConfig.quotes}
      motionEnabled={motionEnabled}
      intervalMs={intervalMs}
      className={className}
    />
  );
}
