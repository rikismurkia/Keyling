import type { CSSProperties, ReactNode } from "react";

/**
 * Paper diorama backdrop with parallax. The landscape changes as the journey
 * goes on: each segment of a session travels to the next biome (meadow,
 * autumn wood, dunes, snowy hills, seaside, dusk). Every biome is a set of
 * cut-paper layers plus its own props. Pure decoration, hidden from
 * assistive tech.
 */
export type BiomeId = "meadow" | "autumn" | "dunes" | "snow" | "seaside" | "dusk";

export const BIOMES: BiomeId[] = ["meadow", "autumn", "dunes", "snow", "seaside", "dusk"];

export function biomeFor(segmentNo: number): BiomeId {
  return BIOMES[(Math.max(1, segmentNo) - 1) % BIOMES.length]!;
}

interface BiomeStyle {
  sky: [string, string];
  sun: string;
  sunEdge: string;
  cloud: string;
  layers: [string, string][]; // [fill, cut edge], far → near
  ground: string;
  groundEdge: string;
  moon?: boolean;
}

const STYLES: Record<BiomeId, BiomeStyle> = {
  meadow: {
    sky: ["#e6f0f1", "#f4eee3"], sun: "#fbe3b0", sunEdge: "#efcd8a", cloud: "#fffaf2",
    layers: [["#dfe9e4", "#cddcd5"], ["#c6ddd0", "#b1cebe"], ["#a9cdb8", "#91bba3"]],
    ground: "#e3cfae", groundEdge: "#cbb28b",
  },
  autumn: {
    sky: ["#f6e9dc", "#f7efe2"], sun: "#f8d39a", sunEdge: "#eab877", cloud: "#fff7ee",
    layers: [["#efdccb", "#e2c9b4"], ["#e8bf98", "#d9a77d"], ["#d99b6c", "#c4835a"]],
    ground: "#d9b48c", groundEdge: "#bf9670",
  },
  dunes: {
    sky: ["#f3ecdc", "#f8efdc"], sun: "#fbd98e", sunEdge: "#f0c065", cloud: "#fffaf0",
    layers: [["#f1e2c4", "#e5d2ae"], ["#ecd2a2", "#dfbf89"], ["#e3bd84", "#d2a76b"]],
    ground: "#ead2a4", groundEdge: "#d3b47f",
  },
  snow: {
    sky: ["#e4edf5", "#f2f4f6"], sun: "#f7e9c8", sunEdge: "#e9d4a6", cloud: "#ffffff",
    layers: [["#dfe7ef", "#cad7e3"], ["#eef3f7", "#d5e0ea"], ["#f8fafc", "#dbe5ee"]],
    ground: "#f3f6f9", groundEdge: "#d3dee8",
  },
  seaside: {
    sky: ["#ddeef4", "#f3f1e6"], sun: "#fbe6b2", sunEdge: "#f0cf88", cloud: "#fffdf7",
    layers: [["#cfe3ea", "#bcd5de"], ["#a9d2dc", "#8fc0cc"], ["#cfe6c9", "#b5d4ad"]],
    ground: "#efdcb6", groundEdge: "#d8c093",
  },
  dusk: {
    sky: ["#d9d3ec", "#f4dfe0"], sun: "#fff3d6", sunEdge: "#eadbb8", cloud: "#f6eef5",
    layers: [["#cdc4e3", "#b9aed6"], ["#b5a8d4", "#a092c4"], ["#9d8fc2", "#8879b0"]],
    ground: "#cdb7c9", groundEdge: "#b39cb0", moon: true,
  },
};

function hills(width: number, height: number, base: number, amp: number, bumps: number, seed: number, sharp = false): string {
  let d = `M0 ${height} L0 ${base}`;
  const step = width / bumps;
  for (let i = 0; i < bumps; i++) {
    const x0 = i * step;
    const h = amp * (0.6 + 0.4 * Math.abs(Math.sin(seed + i * 1.7)));
    d += sharp
      ? ` L${x0 + step * 0.5} ${base - h} L${x0 + step} ${base}`
      : ` C${x0 + step * 0.25} ${base - h}, ${x0 + step * 0.75} ${base - h}, ${x0 + step} ${base}`;
  }
  return `${d} L${width} ${height} Z`;
}

const W = 1200;

function Layer({ rate, color, edge, base, amp, bumps, seed, sharp, extra }: {
  rate: number; color: string; edge: string; base: number; amp: number; bumps: number; seed: number; sharp?: boolean; extra?: ReactNode;
}) {
  const d = hills(W, 400, base, amp, bumps, seed, sharp);
  return (
    <div className="kl-layer" style={{ ["--rate" as string]: rate }}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox={`0 0 ${W} 400`} preserveAspectRatio="none" style={{ left: `${i * 100}%` }}>
          <path d={d} fill={edge} transform="translate(0 4)" />
          <path d={d} fill={color} />
          {extra}
        </svg>
      ))}
    </div>
  );
}

/* ---------- props (all original, simple folded-paper shapes) ---------- */

function Pine({ x, y, s = 1, c = "#7fb39a", snow = false }: { x: number; y: number; s?: number; c?: string; snow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-6" width="6" height="22" fill="#b98f6a" />
      <path d="M0 -60 L22 -6 L-22 -6 Z" fill={c} />
      <path d="M0 -60 L22 -6 L0 -6 Z" fill="rgba(0,0,0,.08)" />
      {snow && <path d="M0 -60 L9 -38 L4 -41 L0 -36 L-4 -41 L-9 -38 Z" fill="#fff" />}
    </g>
  );
}

function RoundTree({ x, y, s = 1, c = "#e3a06b" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-10" width="6" height="26" fill="#a97f5c" />
      <path d="M0 -58 L20 -44 L22 -20 L0 -8 L-22 -20 L-20 -44 Z" fill={c} />
      <path d="M0 -58 L20 -44 L22 -20 L0 -8 Z" fill="rgba(0,0,0,.09)" />
    </g>
  );
}

function Cactus({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-6 16 L-6 -40 L0 -48 L6 -40 L6 16 Z" fill="#9cc39a" />
      <path d="M0 -48 L6 -40 L6 16 L0 16 Z" fill="#86ad84" />
      <path d="M-6 -10 L-16 -10 L-16 -28 L-11 -32 L-11 -16 L-6 -16 Z" fill="#9cc39a" />
      <path d="M6 -18 L15 -18 L15 -34 L10 -38 L10 -24 L6 -24 Z" fill="#86ad84" />
    </g>
  );
}

function Rock({ x, y, s = 1, c = "#c9b9a4" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-18 6 L-12 -10 L2 -16 L16 -6 L20 6 Z" fill={c} />
      <path d="M2 -16 L16 -6 L20 6 L4 6 Z" fill="rgba(0,0,0,.1)" />
    </g>
  );
}

function Sail({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="kl-boat">
        <path d="M-22 0 L22 0 L14 10 L-14 10 Z" fill="#e7a58f" />
        <path d="M0 -2 L0 -38 L18 -4 Z" fill="#fffaf2" />
        <path d="M-2 -4 L-2 -30 L-16 -4 Z" fill="#f4ead9" />
      </g>
    </g>
  );
}

function House({ x, y, s = 1, roof = "#d9826b" }: { x: number; y: number; s?: number; roof?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-16" y="-20" width="32" height="26" fill="#f6eadb" />
      <path d="M-20 -18 L0 -36 L20 -18 Z" fill={roof} />
      <path d="M0 -36 L20 -18 L0 -18 Z" fill="rgba(0,0,0,.1)" />
      <rect x="-5" y="-8" width="10" height="14" fill="#c99f73" />
      <rect x="7" y="-14" width="6" height="6" fill="#fbe3b0" />
    </g>
  );
}

function Flowers({ x, y, c = "#f0a7b8" }: { x: number; y: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 14, 28].map((dx, i) => (
        <g key={dx} transform={`translate(${dx} ${i % 2 ? -3 : 0})`}>
          <rect x="-0.8" y="-10" width="1.6" height="12" fill="#7fae8a" />
          <path d="M0 -16 L4 -11 L0 -7 L-4 -11 Z" fill={i === 1 ? "#f6d77f" : c} />
        </g>
      ))}
    </g>
  );
}

function scenery(biome: BiomeId): ReactNode[] {
  const s = STYLES[biome];
  switch (biome) {
    case "meadow":
      return [
        null,
        <><Pine x={180} y={232} s={0.8} c="#9cc4ad" /><Pine x={760} y={238} s={0.7} c="#9cc4ad" /><House x={470} y={240} s={0.8} /></>,
        <><Pine x={90} y={282} /><Pine x={130} y={286} s={0.8} /><Flowers x={360} y={292} /><Pine x={620} y={284} s={0.9} /><Flowers x={860} y={290} c="#c6b4e6" /><Pine x={1010} y={280} /></>,
      ];
    case "autumn":
      return [
        null,
        <><RoundTree x={200} y={236} s={0.75} c="#e9b383" /><RoundTree x={640} y={240} s={0.7} c="#efc79a" /><RoundTree x={980} y={234} s={0.75} c="#e9b383" /></>,
        <><RoundTree x={80} y={284} c="#e08a5a" /><RoundTree x={130} y={288} s={0.8} c="#efb36f" /><Rock x={420} y={292} c="#c6a88a" /><RoundTree x={640} y={284} s={0.95} c="#d9734f" /><RoundTree x={1040} y={282} c="#efb36f" /></>,
      ];
    case "dunes":
      return [
        null,
        <><Rock x={300} y={244} s={1.4} c="#e2c29a" /><Rock x={900} y={242} s={1.1} c="#e2c29a" /></>,
        <><Cactus x={140} y={286} /><Rock x={380} y={292} c="#d8b386" /><Cactus x={700} y={288} s={0.8} /><Cactus x={1020} y={284} s={1.1} /></>,
      ];
    case "snow":
      return [
        null,
        <><Pine x={220} y={236} s={0.8} c="#a9c2cf" snow /><Pine x={720} y={240} s={0.7} c="#a9c2cf" snow /><House x={940} y={242} s={0.75} roof="#b7a3d6" /></>,
        <><Pine x={90} y={282} c="#8fb0bf" snow /><Pine x={136} y={288} s={0.8} c="#8fb0bf" snow /><Rock x={460} y={292} c="#dfe7ee" /><Pine x={640} y={284} s={0.9} c="#8fb0bf" snow /><Pine x={1030} y={280} c="#8fb0bf" snow /></>,
      ];
    case "seaside":
      return [
        null,
        <><Sail x={320} y={252} s={0.8} /><Sail x={880} y={256} s={0.6} /></>,
        <><Rock x={160} y={292} c="#d7cbb8" /><Flowers x={420} y={292} c="#f6c38f" /><House x={700} y={286} s={0.9} roof="#88b9c6" /><Rock x={1000} y={292} s={1.2} c="#d7cbb8" /></>,
      ];
    case "dusk":
      return [
        null,
        <><Pine x={240} y={236} s={0.8} c={s.layers[2]![1]} /><House x={600} y={242} s={0.8} roof="#8a76b4" /><Pine x={900} y={238} s={0.7} c={s.layers[2]![1]} /></>,
        <><Pine x={100} y={282} c="#7d6da8" /><Pine x={146} y={288} s={0.8} c="#7d6da8" /><Flowers x={420} y={292} c="#f2d7a6" /><Pine x={700} y={284} s={0.9} c="#7d6da8" /><Pine x={1040} y={280} c="#7d6da8" /></>,
      ];
  }
}

const SHAPES: Record<BiomeId, { base: number; amp: number; bumps: number; sharp?: boolean }[]> = {
  meadow: [{ base: 210, amp: 70, bumps: 3 }, { base: 250, amp: 55, bumps: 4 }, { base: 290, amp: 40, bumps: 5 }],
  autumn: [{ base: 215, amp: 80, bumps: 4 }, { base: 255, amp: 50, bumps: 5 }, { base: 290, amp: 34, bumps: 6 }],
  dunes: [{ base: 225, amp: 50, bumps: 2 }, { base: 262, amp: 42, bumps: 3 }, { base: 292, amp: 26, bumps: 4 }],
  snow: [{ base: 230, amp: 120, bumps: 4, sharp: true }, { base: 262, amp: 60, bumps: 4 }, { base: 292, amp: 30, bumps: 5 }],
  seaside: [{ base: 230, amp: 30, bumps: 2 }, { base: 262, amp: 6, bumps: 8 }, { base: 292, amp: 22, bumps: 4 }],
  dusk: [{ base: 215, amp: 90, bumps: 3, sharp: true }, { base: 255, amp: 50, bumps: 4 }, { base: 290, amp: 36, bumps: 5 }],
};

const RATES = [0.08, 0.18, 0.35];

export function sceneStyle(biome: BiomeId): CSSProperties {
  const s = STYLES[biome];
  return {
    ["--sky-1" as string]: s.sky[0],
    ["--sky-2" as string]: s.sky[1],
    ["--ground" as string]: s.ground,
    ["--ground-edge" as string]: s.groundEdge,
  };
}

export function Backdrop({ biome = "meadow", leaving = false }: { biome?: BiomeId; leaving?: boolean }) {
  const s = STYLES[biome];
  const props = scenery(biome);
  return (
    <div className={`kl-backdrop kl-biome-${biome} ${leaving ? "is-leaving" : ""}`} data-biome={biome} aria-hidden="true">
      <div className="kl-sky" style={{ background: `linear-gradient(180deg, ${s.sky[0]} 0%, ${s.sky[1]} 70%)` }} />
      {s.moon && (
        <div className="kl-stars">
          {[[12, 18], [24, 34], [38, 14], [52, 26], [66, 12], [74, 36], [88, 22]].map(([x, y]) => (
            <span key={`${x}-${y}`} style={{ left: `${x}%`, top: `${y}%` }} />
          ))}
        </div>
      )}
      <div className={`kl-sun ${s.moon ? "is-moon" : ""}`} style={{ background: s.sun, boxShadow: `0 3px 0 ${s.sunEdge}` }} />
      {biome === "snow" && <div className="kl-snowfall" />}
      <div className="kl-cloud kl-cloud-1" style={{ background: s.cloud }} />
      <div className="kl-cloud kl-cloud-2" style={{ background: s.cloud }} />
      <div className="kl-cloud kl-cloud-3" style={{ background: s.cloud }} />
      {SHAPES[biome].map((shape, i) => (
        <Layer
          key={i}
          rate={RATES[i]!}
          color={s.layers[i]![0]}
          edge={s.layers[i]![1]}
          seed={i + 1}
          {...shape}
          extra={props[i]}
        />
      ))}
      {biome === "seaside" && <div className="kl-waves" />}
    </div>
  );
}
