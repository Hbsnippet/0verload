import { memo, type ReactNode } from "react";
import type { Kind } from "../schemas";

// Shared material swatches keep the faces distinct at both palette and canvas sizes.
const top = "color-mix(in srgb, currentColor 56%, white)";
const face = "color-mix(in srgb, currentColor 92%, white)";
const side = "color-mix(in srgb, currentColor 68%, #10192e)";
const recess = "color-mix(in srgb, currentColor 36%, #10192e)";

function slab(y: number) {
  return (
    <g key={y} transform={`translate(0 ${y})`}>
      <path d="M3 8 20 0 37 8 20 16Z" fill={top} />
      <path d="M3 8 20 16V22L3 14Z" fill={face} />
      <path d="M37 8 20 16V22L37 14Z" fill={side} />
      <path d="M4 8.5 20 16 36 8.5" stroke="white" opacity=".54" fill="none" />
    </g>
  );
}

function cube(x: number, y: number) {
  return (
    <g key={x} transform={`translate(${x} ${y})`}>
      <path d="M-7 4 0 0 7 4 0 8Z" fill={top} />
      <path d="M-7 4 0 8V16L-7 12Z" fill={face} />
      <path d="M7 4 0 8V16L7 12Z" fill={side} />
    </g>
  );
}

const marks: Record<Kind, [string, ReactNode]> = {
  Client: [
    "blue",
    <>
      <path fill={side} d="M3 10 7 8 31 1 35 3 35 24 7 32 3 30Z" />
      <path fill={top} d="M3 10 31 1 35 3 7 12Z" />
      <path fill={face} d="M7 12 35 3V24L7 33Z" />
      <path fill={recess} d="M10 14 32 7V22L10 29Z" />
      <path
        d="M14 17.5 17.5 19.5 14 24M21 21.5 26 20"
        stroke="white"
        strokeWidth="2.1"
        fill="none"
      />
      <path fill={top} d="M7 33 35 24 39 28 13 38Z" />
      <path fill={side} d="M7 33 13 38 39 28V30L13 40 7 35Z" />
      <path fill={side} d="M13 33 32 26.5 34 28 15 35Z" />
    </>,
  ],
  "API server": [
    "blue",
    <>
      {[17, 9, 1].map((y) => (
        <g key={y}>
          {slab(y)}
          <path d={`M6 ${y + 12}l6 2.8`} stroke={recess} strokeWidth="2" />
          <circle cx="16" cy={y + 17} r="1.35" fill="white" />
          <path d={`M26 ${y + 16}l7 -3.3`} stroke={recess} strokeWidth="1.6" />
        </g>
      ))}
    </>,
  ],
  "Load balancer": [
    "purple",
    <>
      <path
        d="M20 12V18L9 23V28M20 18 31 23V28"
        stroke="currentColor"
        strokeWidth="3"
        fill="none"
      />
      {cube(20, 1)}
      {cube(9, 22)}
      {cube(31, 22)}
      <path d="M17 7 20 5 23 7" fill="none" stroke="white" strokeWidth="1.5" />
    </>,
  ],
  Database: [
    "amber",
    <>
      {[20, 12, 4].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <ellipse cx="20" cy="6" rx="15" ry="6" fill={top} />
          <path d="M5 6a15 6 0 0 0 30 0v7a15 6 0 0 1-30 0Z" fill={face} />
          <path d="M35 6q0 5-11 6v7q11-1 11-6Z" fill={side} />
          <circle cx="11" cy="14" r="1.3" fill="white" />
        </g>
      ))}
      <ellipse
        cx="20"
        cy="10"
        rx="13.5"
        ry="4.7"
        fill="none"
        stroke="white"
        opacity=".6"
      />
    </>,
  ],
  "Redis cache": [
    "red",
    <>
      {[17, 9, 1].map(slab)}
      <path fill={side} d="M21 4 12 10H19L17 14 28 7H21Z" />
    </>,
  ],
  "Message queue": [
    "green",
    <>
      {[0, 8, 16].map((x) => (
        <g key={x} transform={`translate(${x} ${8 - x / 2})`}>
          <path d="M2 6 6 4 21 11V30L17 32 2 25Z" fill={side} />
          <path d="M2 6 6 4 21 11 17 13Z" fill={top} />
          <path d="M2 6 17 13V32L2 25Z" fill={face} />
          <path d="M5 13 14 17M5 18 11 21" stroke="white" strokeWidth="1.8" />
        </g>
      ))}
    </>,
  ],
  "Shard router": [
    "blue",
    <>
      <path
        d="M20 35V23L9 18M20 23 31 18"
        stroke={side}
        strokeWidth="3"
        fill="none"
      />
      {cube(20, 22)}
      {cube(9, 3)}
      {cube(31, 3)}
    </>,
  ],
  Worker: [
    "green",
    <>
      <path
        d="M3 17 20 25 37 17M3 24 20 32 37 24M3 10 20 18 37 10"
        stroke={side}
        strokeWidth="2.5"
        fill="none"
      />
      <g transform="translate(4 8) scale(.8 1)">
        {slab(4)}
        {slab(0)}
      </g>
      <path fill={side} d="M12 16 20 12 28 16 20 20Z" />
    </>,
  ],
  DNS: [
    "purple",
    <>
      <circle cx="20" cy="20" r="17" fill={face} />
      <path fill={side} d="M22 3a17 17 0 0 1 0 34Q38 20 22 3" />
      <g
        stroke="white"
        strokeWidth="1.8"
        fill="none"
        transform="rotate(-22 20 20)"
      >
        <ellipse cx="20" cy="20" rx="8" ry="16" />
        <path d="M5 14Q20 21 35 14M5 26Q20 19 35 26" />
      </g>
    </>,
  ],
  CDN: [
    "blue",
    <>
      <path
        d="M5 19C5 13 10 10 14 11 19 1 34 5 34 17 42 20 39 31 33 31L10 34Z"
        fill={top}
      />
      <path
        d="M9 34C-1 34 0 16 11 15 15 4 31 7 31 21 39 21 39 34 30 34Z"
        fill={face}
      />
      <path
        d="M12 23 19 27 27 23M19 27V31"
        stroke="white"
        strokeWidth="2.4"
        fill="none"
      />
    </>,
  ],
  "API gateway": [
    "purple",
    <>
      <path
        d="M5 32V10L20 3 35 10V32L29 35 23 32V16L17 19V32L11 35Z"
        fill={side}
      />
      <path d="M5 10 20 3 35 10 29 13 20 9 11 13Z" fill={top} />
      <path d="M11 13 29 5 35 10V32L29 35V15L17 20V32L11 35Z" fill={face} />
      <path d="M2 22 12 27 12 23 19 31 10 31 12 29 2 24Z" fill={recess} />
    </>,
  ],
  "Circuit breaker": [
    "red",
    <>
      {slab(15)}
      <path d="M11 21V10L29 4V21" fill="none" stroke={side} strokeWidth="5" />
      <path d="M11 12V6L28 1V7Z" fill={top} />
      <path d="M11 12 28 7 31 11 14 16Z" fill={face} />
      <circle cx="11" cy="21" r="3" fill="white" />
      <circle cx="29" cy="21" r="3" fill="white" />
    </>,
  ],
  "Rate limiter": [
    "amber",
    <>
      <circle cx="22" cy="18" r="16" fill={top} />
      <circle cx="18" cy="21" r="16" fill={face} />
      <path
        d="M7 23a11 11 0 0 1 22 0"
        stroke="white"
        strokeWidth="3"
        strokeDasharray="5 2"
        fill="none"
      />
      <path d="M15 21 26 13 20 25Z" fill={recess} />
      <circle cx="18" cy="23" r="3" fill={side} />
    </>,
  ],
  Kafka: [
    "amber",
    <>
      <path
        d="M11 10V31M11 20 29 10M11 20 29 30"
        stroke={side}
        strokeWidth="3"
        fill="none"
      />
      {[
        [11, 7],
        [11, 20],
        [11, 33],
        [29, 10],
        [29, 30],
      ].map(([x, y]) => (
        <g key={y}>
          <circle cx={x} cy={y} r="6" fill={face} />
          <circle cx={x} cy={y} r="3.5" fill={top} />
        </g>
      ))}
    </>,
  ],
};

export const ModuleMark = memo(function ModuleMark({
  type,
  size,
}: {
  type: Kind;
  size: number;
}) {
  const [tone, shape] = marks[type];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      style={{
        color: `var(--${tone})`,
        width: size,
        height: size,
        flexShrink: 0,
      }}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {shape}
    </svg>
  );
});
