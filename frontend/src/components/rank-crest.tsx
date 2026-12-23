"use client";

interface RankCrestProps {
  rank: string;
  size?: number;
  className?: string;
}

export default function RankCrest({
  rank,
  size = 48,
  className = "",
}: RankCrestProps) {
  const fontSize = rank.length >= 2 ? 20 : 26;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label={`Rank ${rank}`}
      className={`flex-shrink-0 ${className}`}
    >
      <polygon
        points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5"
        fill="var(--surface)"
        stroke="var(--accent)"
        strokeWidth="2.6"
      />
      <polygon
        points="32,9 51,20 51,44 32,55 13,44 13,20"
        fill="none"
        stroke="var(--accent2)"
        strokeWidth="1.3"
        strokeOpacity="0.8"
      />
      <path d="M32 3 L32 9 M32 55 L32 61" stroke="var(--accent)" strokeWidth="2" />
      <text
        x="32"
        y="40"
        textAnchor="middle"
        fill="var(--accent)"
        style={{ fontFamily: "var(--font-display)" }}
        fontSize={fontSize}
        fontWeight="800"
      >
        {rank}
      </text>
    </svg>
  );
}
