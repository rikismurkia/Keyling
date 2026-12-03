import { createContext, useContext, type ReactNode } from "react";
import { quietLook, type Avatar, type Look } from "../core/storage/model";

/**
 * The visual style of the active profile. Characters read it from context so
 * every screen draws them the same way without passing a prop around.
 */
export const LookContext = createContext<Look>("bold");

/** Pull a paper colour towards a warm grey: the plain look for the minimal style. */
function mute(hex: string, amount = 0.6): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const y = 0.3 * r + 0.59 * g + 0.11 * b;
  const mix = (v: number, tint: number) => Math.round(v + (y * tint - v) * amount);
  return `#${[mix(r, 1.02), mix(g, 1), mix(b, 0.97)].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")}`;
}
function muteAll<T extends object>(p: T): T {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "string" ? mute(v) : v])) as T;
}

/**
 * Original origami characters drawn as inline SVG. Every shape is a flat
 * paper facet: a light, a mid and a dark tone of one colour fake the folds.
 * Limbs, ears and tails are separate groups so CSS can animate them
 * (breathing, blinking, walking, hopping, tail wag).
 */

interface Palette {
  light: string;
  mid: string;
  dark: string;
  belly: string;
  accent?: string;
}

const PALETTES: Record<Avatar, Palette> = {
  fox: { light: "#f6b47e", mid: "#ec9a5e", dark: "#d57c43", belly: "#fdf1e4" },
  owl: { light: "#cdb194", mid: "#b8987a", dark: "#9c7d61", belly: "#f3e7d6", accent: "#eab04c" },
  frog: { light: "#b1d79a", mid: "#97c47d", dark: "#78a862", belly: "#e9f4dc" },
  cat: { light: "#b8c1d2", mid: "#9ea8bd", dark: "#828ca3", belly: "#eef0f6" },
  bear: { light: "#d6ae84", mid: "#c19569", dark: "#a47a51", belly: "#f3e3cd" },
  bunny: { light: "#f6dde7", mid: "#ebc4d3", dark: "#d6a5b9", belly: "#fff6f9" },
  figure: { light: "#d9cfc2", mid: "#c3b6a6", dark: "#a69785", belly: "#efe8de" },
  robot: { light: "#b7c7cf", mid: "#9cb0ba", dark: "#7f95a1", belly: "#e3ebef", accent: "#e39a5b" },
  crane: { light: "#f1ece4", mid: "#ddd5c9", dark: "#c3b8a8", belly: "#faf7f2", accent: "#d9604c" },
  plane: { light: "#f4f6f8", mid: "#d8dee5", dark: "#b6c0cb", belly: "#ffffff" },
  boat: { light: "#e9dcc4", mid: "#d4c19e", dark: "#b9a37c", belly: "#f6efe2", accent: "#5f8fb0" },
  star: { light: "#f3d98a", mid: "#e6c264", dark: "#cfa64a", belly: "#fbf0cf" },
};

/** Folded objects: no legs or face, they glide, bob and wobble instead of walking. */
const OBJECT_AVATARS: ReadonlySet<Avatar> = new Set<Avatar>(["crane", "plane", "boat", "star"]);

/** Colour variants unlocked as rewards; the belly keeps the avatar's own colour. */
const PALETTE_VARIANTS: Record<string, Pick<Palette, "light" | "mid" | "dark">> = {
  sunset: { light: "#f7b7a3", mid: "#ef9a8a", dark: "#d97b78" },
  mint: { light: "#a8e0cf", mid: "#8ccdb9", dark: "#6fb39f" },
  night: { light: "#aab4e6", mid: "#8e98d6", dark: "#707abd" },
};

/** Paper accessories worn on the head (or neck). Drawn in head coordinates so they move with it. */
function Hat({ id, avatar }: { id: string; avatar: Avatar }) {
  const eyeY = avatar === "frog" ? 16 : 29;
  const eyeX = avatar === "frog" ? 13 : 9;
  switch (id) {
    case "leaf":
      return (
        <g className="kl-hat kl-hat-leaf">
          <path d="M40 13 L41 7" stroke="#7a9a5a" strokeWidth="1.4" />
          <polygon points={pts(41, 8, 47, 1, 53, 4, 46, 10)} fill="#8fc27a" />
          <polygon points={pts(41, 8, 53, 4, 46, 10)} fill="#76ab63" />
        </g>
      );
    case "bow":
      return (
        <g className="kl-hat kl-hat-bow">
          <polygon points={pts(51, 16, 44, 11, 45, 21)} fill="#ef8fb0" />
          <polygon points={pts(51, 16, 58, 11, 57, 21)} fill="#d9709a" />
          <rect x="49" y="14" width="4" height="4" rx="1" fill="#c65c88" />
        </g>
      );
    case "scarf":
      return (
        <g className="kl-hat kl-hat-scarf">
          <polygon points={pts(23, 44, 57, 44, 55, 51, 25, 51)} fill="#e56f5b" />
          <polygon points={pts(40, 44, 57, 44, 55, 51, 40, 51)} fill="#c95646" />
          <polygon points={pts(47, 50, 54, 50, 52, 63, 46, 61)} fill="#e56f5b" />
          <path d="M47 60 L52 61" stroke="#fffaf2" strokeWidth="1.2" />
        </g>
      );
    case "glasses":
      return (
        <g className="kl-hat kl-hat-glasses" fill="rgba(255,255,255,.25)" stroke="#2f3a45" strokeWidth="1.3">
          <circle cx={40 - eyeX} cy={eyeY} r="5" />
          <circle cx={40 + eyeX} cy={eyeY} r="5" />
          <path d={`M${45 - eyeX} ${eyeY} L${35 + eyeX} ${eyeY}`} fill="none" />
        </g>
      );
    case "flower":
      return (
        <g className="kl-hat kl-hat-flower" transform="translate(25 15)">
          {[0, 72, 144, 216, 288].map((a) => (
            <polygon key={a} points={pts(0, 0, -2.6, -6, 2.6, -6)} fill="#f6c3d4" transform={`rotate(${a})`} />
          ))}
          <circle r="2.2" fill="#f6d77f" />
        </g>
      );
    case "crown":
      return (
        <g className="kl-hat kl-hat-crown">
          <polygon points={pts(29, 15, 29, 4, 34.5, 9, 40, 1, 45.5, 9, 51, 4, 51, 15)} fill="#f4cf6b" />
          <polygon points={pts(40, 1, 45.5, 9, 51, 4, 51, 15, 40, 15)} fill="#e3b94e" />
          <circle cx="40" cy="11" r="1.6" fill="#e9877a" />
        </g>
      );
    default:
      return null;
  }
}

const pts = (...p: number[]) => {
  const out: string[] = [];
  for (let i = 0; i < p.length; i += 2) out.push(`${p[i]},${p[i + 1]}`);
  return out.join(" ");
};

/** A pair of facets mirrored around x = 40: left gets `l`, right gets `r`. */
function Pair({ p, l, r, className }: { p: number[]; l: string; r: string; className?: string }) {
  const m = p.map((v, i) => (i % 2 === 0 ? 80 - v : v));
  return (
    <>
      <polygon className={className ? `${className} is-l` : undefined} points={pts(...p)} fill={l} />
      <polygon className={className ? `${className} is-r` : undefined} points={pts(...m)} fill={r} />
    </>
  );
}

function Ears({ avatar, c }: { avatar: Avatar; c: Palette }) {
  switch (avatar) {
    case "fox":
      return (
        <g className="kl-p-ears">
          <Pair className="kl-p-ear" p={[19, 23, 21, 1, 35, 15]} l={c.mid} r={c.dark} />
          <Pair p={[22, 19, 23, 7, 31, 15]} l={c.belly} r={c.belly} />
        </g>
      );
    case "cat":
      return (
        <g className="kl-p-ears">
          <Pair className="kl-p-ear" p={[20, 23, 21, 5, 34, 16]} l={c.mid} r={c.dark} />
          <Pair p={[23, 19, 23.5, 10, 30, 16]} l="#f3c9d4" r="#e9b9c6" />
        </g>
      );
    case "owl":
      return (
        <g className="kl-p-ears">
          <Pair className="kl-p-ear" p={[19, 24, 15, 7, 30, 17]} l={c.dark} r={c.dark} />
        </g>
      );
    case "bear":
      return (
        <g className="kl-p-ears">
          <Pair className="kl-p-ear" p={[17, 22, 18, 12, 25, 8, 31, 13, 29, 19]} l={c.mid} r={c.dark} />
          <Pair p={[21, 18, 22, 13, 26, 11, 28, 15]} l={c.belly} r={c.belly} />
        </g>
      );
    case "bunny":
      return (
        <g className="kl-p-ears">
          <Pair className="kl-p-ear" p={[24, 18, 21, 4, 25, -8, 31, 3, 32, 16]} l={c.light} r={c.mid} />
          <Pair p={[26, 14, 24.5, 2, 26, -4, 29, 3, 29.5, 13]} l="#f9c9d8" r="#f1b7c9" />
        </g>
      );
    case "frog":
      return (
        <g className="kl-p-ears">
          <Pair p={[19, 22, 21, 12, 28, 8, 35, 12, 35, 20]} l={c.light} r={c.mid} />
        </g>
      );
    case "robot":
      return (
        <g className="kl-p-ears">
          <path d="M40 13 L40 4" stroke={c.dark} strokeWidth="1.6" />
          <circle cx="40" cy="3" r="2.6" fill={c.accent} />
          <rect x="16" y="24" width="4" height="9" rx="1" fill={c.dark} />
          <rect x="60" y="24" width="4" height="9" rx="1" fill={c.dark} />
        </g>
      );
    default:
      // The paper figure has a plain folded head, nothing on top.
      return null;
  }
}

function Tail({ avatar, c }: { avatar: Avatar; c: Palette }): ReactNode {
  switch (avatar) {
    case "fox":
      return (
        <g className="kl-p-tail">
          <polygon points={pts(27, 72, 9, 57, 4, 70, 15, 80)} fill={c.mid} />
          <polygon points={pts(27, 72, 9, 57, 15, 68)} fill={c.light} />
          <polygon points={pts(9, 57, 4, 70, 7, 64)} fill={c.belly} />
          <polygon points={pts(9, 57, 7, 64, 11, 62)} fill="#fff" />
        </g>
      );
    case "cat":
      return (
        <g className="kl-p-tail">
          <polygon points={pts(27, 74, 12, 72, 8, 54, 12, 53, 16, 67, 27, 70)} fill={c.mid} />
          <polygon points={pts(8, 54, 12, 53, 10, 48)} fill={c.dark} />
        </g>
      );
    case "bunny":
      return (
        <g className="kl-p-tail">
          <polygon points={pts(22, 70, 17, 67, 13, 71, 15, 77, 21, 77)} fill={c.belly} />
          <polygon points={pts(22, 70, 17, 67, 17, 74)} fill="#fff" />
        </g>
      );
    case "bear":
      return (
        <g className="kl-p-tail">
          <polygon points={pts(25, 70, 20, 68, 18, 73, 22, 76)} fill={c.dark} />
        </g>
      );
    default:
      return null;
  }
}

function Face({ avatar, c, mood, look }: { avatar: Avatar; c: Palette; mood: PlayerMood; look: Look }) {
  const eyeY = avatar === "frog" ? 16 : 29;
  const eyeX = avatar === "frog" ? 13 : 9;
  // The playful look never shows a sad face: a slip is no reason to feel bad.
  const sad = look !== "playful" && (mood === "oops" || mood === "bumped");
  const quiet = quietLook(look);
  const eyeR = (avatar === "owl" ? 3.4 : 2.8) + (look === "playful" ? 0.9 : quiet ? -0.7 : 0);
  if (avatar === "robot") {
    return (
      <g className="kl-p-face">
        <rect x="24" y="22" width="32" height="13" rx="3" fill="#2f3a45" opacity="0.9" />
        <g className="kl-p-eyes">
          <rect className="kl-p-eye" x="28" y="25.5" width="7" height={sad ? 3 : 6} rx="1.5" fill="#9fe3d0" />
          <rect className="kl-p-eye" x="45" y="25.5" width="7" height={sad ? 3 : 6} rx="1.5" fill="#9fe3d0" />
        </g>
        <path d={sad ? "M34 42 L46 42" : "M33 40 Q40 44 47 40"} fill="none" stroke="#2f3a45" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }
  if (avatar === "figure") {
    return (
      <g className="kl-p-face">
        <g className="kl-p-eyes">
          <circle className="kl-p-eye" cx="33" cy="30" r="1.9" fill="#2f3a45" />
          <circle className="kl-p-eye" cx="47" cy="30" r="1.9" fill="#2f3a45" />
        </g>
        <path d={sad ? "M37 40 Q40 38.5 43 40" : "M37 38.5 Q40 40.5 43 38.5"} fill="none" stroke="#2f3a45" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g className="kl-p-face">
      {avatar === "fox" && <Pair p={[27, 34, 40, 34, 40, 47]} l={c.belly} r="#f1e2d0" />}
      {avatar === "bear" && <Pair p={[31, 34, 40, 33, 40, 46, 33, 41]} l={c.belly} r="#e9d6bd" />}
      {avatar === "owl" && (
        <>
          <Pair p={[24, 23, 31, 21, 37, 26, 36, 34, 30, 37, 24, 33]} l={c.belly} r="#e9dcc8" />
          <polygon points={pts(37, 33, 43, 33, 40, 40)} fill={c.accent} />
        </>
      )}
      {avatar === "cat" && (
        <g className="kl-p-whiskers" stroke="#5d6873" strokeWidth="0.9" strokeLinecap="round" opacity="0.55">
          <path d="M28 37 L18 35 M28 39 L18 40 M52 37 L62 35 M52 39 L62 40" />
        </g>
      )}
      <g className="kl-p-eyes">
        <circle className="kl-p-eye" cx={40 - eyeX} cy={eyeY} r={eyeR} fill="#2f3a45" />
        <circle className="kl-p-eye" cx={40 + eyeX} cy={eyeY} r={eyeR} fill="#2f3a45" />
        {!quiet && (
          <>
            <circle cx={40 - eyeX + 1} cy={eyeY - 1} r={look === "playful" ? 1.3 : 0.9} fill="#fff" />
            <circle cx={40 + eyeX + 1} cy={eyeY - 1} r={look === "playful" ? 1.3 : 0.9} fill="#fff" />
          </>
        )}
      </g>
      {/* nose and mouth */}
      {avatar !== "owl" && avatar !== "frog" && <polygon points={pts(38, 38, 42, 38, 40, 40.5)} fill="#2f3a45" />}
      {avatar === "frog" ? (
        <path d={sad ? "M30 33 Q40 29 50 33" : "M28 30 Q40 38 52 30"} fill="none" stroke="#2f3a45" strokeWidth="1.6" strokeLinecap="round" />
      ) : avatar !== "owl" ? (
        <path d={sad ? "M37 44 Q40 42 43 44" : "M36.5 42 Q38.2 44 40 42 Q41.8 44 43.5 42"} fill="none" stroke="#2f3a45" strokeWidth="1.3" strokeLinecap="round" />
      ) : null}
      {look === "playful" ? (
        <>
          <circle cx="24.5" cy="38" r="3.2" fill="rgba(238,120,120,.5)" />
          <circle cx="55.5" cy="38" r="3.2" fill="rgba(238,120,120,.5)" />
        </>
      ) : look === "bold" ? (
        <Pair p={[22, 37, 27, 36, 26, 39]} l="rgba(232,120,110,.45)" r="rgba(232,120,110,.45)" />
      ) : null}
    </g>
  );
}

export type PlayerMood = "idle" | "hop" | "oops" | "bumped";

/** Star points around (cx, cy): outer radius R, inner r. */
function starPoints(cx: number, cy: number, R: number, r: number): [number, number][] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 === 0 ? R : r;
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] as [number, number];
  });
}

function FoldedObject({ avatar, c }: { avatar: Avatar; c: Palette }) {
  switch (avatar) {
    case "plane":
      return (
        <g>
          <polygon points={pts(6, 50, 74, 36, 32, 56)} fill={c.light} />
          <polygon points={pts(32, 56, 74, 36, 36, 66)} fill={c.mid} />
          <polygon points={pts(6, 50, 32, 56, 24, 61)} fill={c.dark} />
          <path d="M32 56 L74 36" stroke={c.dark} strokeWidth="0.8" opacity="0.6" />
        </g>
      );
    case "crane":
      return (
        <g>
          <polygon points={pts(40, 54, 26, 14, 47, 44)} fill={c.light} />
          <polygon points={pts(40, 54, 60, 18, 49, 46)} fill={c.mid} />
          <polygon points={pts(22, 62, 40, 50, 58, 62, 40, 70)} fill={c.mid} />
          <polygon points={pts(22, 62, 40, 50, 40, 70)} fill={c.light} />
          <polygon points={pts(28, 62, 12, 36, 32, 58)} fill={c.dark} />
          <polygon points={pts(12, 36, 5, 42, 14, 40)} fill={c.accent ?? c.dark} />
          <polygon points={pts(52, 62, 74, 38, 57, 59)} fill={c.dark} />
        </g>
      );
    case "boat":
      return (
        <g>
          <polygon points={pts(40, 22, 40, 62, 18, 62)} fill={c.light} />
          <polygon points={pts(40, 22, 60, 62, 40, 62)} fill={c.mid} />
          <polygon points={pts(6, 62, 74, 62, 62, 80, 18, 80)} fill={c.accent ?? c.mid} />
          <polygon points={pts(40, 62, 74, 62, 62, 80, 40, 80)} fill="rgba(0,0,0,.14)" />
        </g>
      );
    case "star": {
      const p = starPoints(40, 52, 28, 12);
      const facets: ReactNode[] = [];
      for (let i = 0; i < 10; i += 2) {
        const tip = p[i]!, before = p[(i + 9) % 10]!, after = p[i + 1]!;
        facets.push(<polygon key={`a${i}`} points={pts(40, 52, before[0], before[1], tip[0], tip[1])} fill={c.light} />);
        facets.push(<polygon key={`b${i}`} points={pts(40, 52, tip[0], tip[1], after[0], after[1])} fill={c.dark} />);
      }
      return <g>{facets}</g>;
    }
    default:
      return null;
  }
}

export function PlayerCharacter({ avatar, mood, size = 80, hat = null, palette = null }: {
  avatar: Avatar; mood: PlayerMood; size?: number; hat?: string | null; palette?: string | null;
}) {
  const look = useContext(LookContext);
  const variant = palette ? PALETTE_VARIANTS[palette] : undefined;
  const full = variant ? { ...PALETTES[avatar], ...variant } : PALETTES[avatar];
  const c = quietLook(look) ? muteAll(full) : full;
  const wide = avatar === "frog" ? 3 : 0;
  if (OBJECT_AVATARS.has(avatar)) {
    return (
      <svg className={`kl-player kl-p-${avatar} kl-p-object mood-${mood} look-${look}`} data-look={look} viewBox="0 -10 80 102" width={size} height={size * 1.275} aria-hidden="true">
        <ellipse className="kl-shadow" cx="40" cy="89" rx="16" ry="3" fill="rgba(60,50,40,.14)" />
        <g className="kl-p-rig">
          <g className="kl-p-head kl-p-float">
            <FoldedObject avatar={avatar} c={c} />
          </g>
        </g>
      </svg>
    );
  }
  const robot = avatar === "robot";
  return (
    <svg className={`kl-player kl-p-${avatar} mood-${mood} look-${look}`} data-look={look} viewBox="0 -10 80 102" width={size} height={size * 1.275} aria-hidden="true">
      <ellipse className="kl-shadow" cx="40" cy="89" rx="20" ry="3.5" fill="rgba(60,50,40,.18)" />
      <g className="kl-p-rig">
        <Tail avatar={avatar} c={c} />
        {/* legs */}
        <g className="kl-p-leg kl-p-leg-l">
          <polygon points={pts(29, 72, 37, 72, 36, 86, 29, 86)} fill={c.mid} />
          <polygon points={pts(26, 86, 37, 86, 37, 89, 25, 89)} fill={c.dark} />
        </g>
        <g className="kl-p-leg kl-p-leg-r">
          <polygon points={pts(43, 72, 51, 72, 51, 86, 44, 86)} fill={c.dark} />
          <polygon points={pts(43, 86, 54, 86, 55, 89, 43, 89)} fill={c.dark} />
        </g>
        <g className="kl-p-torso">
          {/* back arm sits behind the body */}
          <g className="kl-p-arm kl-p-arm-r">
            <polygon points={pts(52, 52, 61, 66, 56, 68, 49, 57)} fill={c.dark} />
          </g>
          <Pair p={[40, 45, 27, 51, 24, 74, 40, 79]} l={c.light} r={c.dark} />
          <polygon points={pts(40, 45, 53, 51, 40, 58)} fill={c.mid} opacity="0.7" />
          <Pair p={[40, 55, 32, 72, 40, 75]} l={c.belly} r="#efe4d6" />
          <g className="kl-p-arm kl-p-arm-l">
            <polygon points={pts(28, 52, 19, 66, 24, 68, 31, 57)} fill={avatar === "owl" ? c.dark : c.mid} />
            <polygon points={pts(19, 66, 24, 68, 21, 69)} fill={c.dark} />
          </g>
        </g>
        {/* Playful: a bigger head reads as younger and cuter. */}
        <g className="kl-p-head" transform={look === "playful" ? "translate(40 47) scale(1.14) translate(-40 -47)" : undefined}>
          <Ears avatar={avatar} c={c} />
          {robot ? (
            <>
              {/* a folded paper box for a head */}
              <Pair p={[40, 13, 20, 15, 20, 44, 40, 46]} l={c.light} r={c.mid} />
              <polygon points={pts(20, 15, 40, 13, 60, 15, 40, 18)} fill={c.belly} opacity="0.7" />
            </>
          ) : (
            <>
              {/* faceted head: light upper-left, dark lower-right */}
              <Pair p={[40, 12, 20 - wide, 22, 40, 31]} l={c.light} r={c.mid} />
              <Pair p={[20 - wide, 22, 18 - wide, 36, 40, 31]} l={c.mid} r={c.dark} />
              <Pair p={[18 - wide, 36, 40, 47, 40, 31]} l={c.light} r={c.mid} />
            </>
          )}
          <Face avatar={avatar} c={c} mood={mood} look={look} />
          {hat && hat !== "scarf" && <Hat id={hat} avatar={avatar} />}
        </g>
        {hat === "scarf" && <Hat id={hat} avatar={avatar} />}
      </g>
    </svg>
  );
}

export type MonsterMood = "chasing" | "close" | "tired" | "bump" | "stroll";

const MONSTER_PALETTES = {
  lilac: { a: "#b9a7d9", b: "#a08dcb", c: "#cdbfe8", d: "#8e7abd", e: "#7a67a8" },
  teal: { a: "#93c9c4", b: "#77b2ad", c: "#b2dcd7", d: "#5f9d97", e: "#4f8781" },
  peach: { a: "#f2b9a0", b: "#e59f86", c: "#f8d2c1", d: "#cf8169", e: "#b96c56" },
} as const;
export type MonsterVariant = keyof typeof MONSTER_PALETTES;

export function Monster({ mood, size = 120, variant = "lilac" }: { mood: MonsterMood; size?: number; variant?: string | null }) {
  const look = useContext(LookContext);
  const base = MONSTER_PALETTES[(variant ?? "lilac") as MonsterVariant] ?? MONSTER_PALETTES.lilac;
  const quiet = quietLook(look);
  const pal = quiet ? muteAll({ ...base }) : base;
  // Only the bold look opens the jaws when the monster is close.
  const wide = look === "bold" && (mood === "close" || mood === "bump");
  const eyeR = quiet ? 6 : 9;
  return (
    <svg className={`kl-monster mood-${mood} look-${look}`} data-look={look} viewBox="0 0 130 120" width={size} height={size * 0.92} aria-hidden="true">
      <ellipse cx="65" cy="114" rx="40" ry="5" fill="rgba(60,50,40,.18)" className="kl-shadow" />
      <g className="kl-m-feet">
        <path className="kl-mfoot kl-mfoot-l" d="M38 100 L52 100 L48 114 L32 114 Z" fill={pal.d} />
        <path className="kl-mfoot kl-mfoot-r" d="M78 100 L92 100 L98 114 L84 114 Z" fill={pal.e} />
      </g>
      <g className="kl-monster-body">
        {/* arms: paper claws only in the bold look, round mittens when playful, none when minimal */}
        {!quiet && (
          <>
            <g className="kl-m-arm kl-m-arm-l">
              <polygon points={pts(26, 52, 8, 70, 13, 77, 28, 66)} fill={pal.d} />
              {look === "bold" ? (
                <>
                  <polygon points={pts(8, 70, 3, 72, 8, 74)} fill="#fffaf2" />
                  <polygon points={pts(10, 74, 6, 79, 12, 77)} fill="#fffaf2" />
                </>
              ) : (
                <circle cx="10" cy="74" r="6" fill={pal.c} />
              )}
            </g>
            <g className="kl-m-arm kl-m-arm-r">
              <polygon points={pts(104, 52, 122, 70, 117, 77, 102, 66)} fill={pal.e} />
              {look === "bold" ? (
                <>
                  <polygon points={pts(122, 70, 127, 72, 122, 74)} fill="#fffaf2" />
                  <polygon points={pts(120, 74, 124, 79, 118, 77)} fill="#fffaf2" />
                </>
              ) : (
                <circle cx="120" cy="74" r="6" fill={pal.c} />
              )}
            </g>
          </>
        )}
        {/* horns: sharp when bold, soft round ears when playful, small folds when minimal */}
        {look === "playful" ? (
          <g className="kl-m-horns">
            <circle cx="36" cy="22" r="11" fill={pal.d} />
            <circle cx="36" cy="22" r="5.5" fill={pal.c} />
            <circle cx="94" cy="22" r="11" fill={pal.e} />
            <circle cx="94" cy="22" r="5.5" fill={pal.c} />
          </g>
        ) : quiet ? (
          <g className="kl-m-horns">
            <path d="M40 30 L36 16 L50 25 Z" fill={pal.d} />
            <path d="M90 30 L94 16 L80 25 Z" fill={pal.e} />
          </g>
        ) : (
          <g className="kl-m-horns">
            <path d="M38 30 L30 4 L50 24 Z" fill={pal.d} />
            <path d="M38 30 L30 4 L42 26 Z" fill={pal.c} opacity=".5" />
            <path d="M92 30 L100 4 L80 24 Z" fill={pal.e} />
          </g>
        )}
        {/* faceted origami body */}
        <path d="M65 18 L104 34 L114 76 L65 106 Z" fill={pal.b} />
        <path d="M65 18 L26 34 L16 76 L65 106 Z" fill={pal.a} />
        <path d="M65 18 L104 34 L65 52 Z" fill={pal.c} />
        <path d="M65 18 L26 34 L65 52 Z" fill={pal.c} opacity=".75" />
        <path d="M16 76 L65 106 L40 104 Z" fill={pal.d} opacity=".6" />
        <path d="M114 76 L65 106 L90 104 Z" fill={pal.d} opacity=".8" />
        <path d="M26 34 L16 76 L34 62 Z" fill="#fff" opacity=".12" />
        {/* eyes */}
        <g className="kl-monster-eyes">
          <ellipse cx="50" cy="56" rx={wide ? 10 : eyeR} ry={wide ? 11 : eyeR} fill="#fffaf2" />
          <ellipse cx="80" cy="56" rx={wide ? 10 : eyeR} ry={wide ? 11 : eyeR} fill="#fffaf2" />
          <g className="kl-m-pupils">
            <circle cx={mood === "tired" ? 50 : 52} cy={mood === "tired" ? 59 : 57} r={look === "playful" ? 5 : quiet ? 3 : 4.2} fill="#2f3a45" />
            <circle cx={mood === "tired" ? 80 : 82} cy={mood === "tired" ? 59 : 57} r={look === "playful" ? 5 : quiet ? 3 : 4.2} fill="#2f3a45" />
            {look === "playful" && (
              <>
                <circle cx="54" cy="55" r="1.6" fill="#fff" />
                <circle cx="84" cy="55" r="1.6" fill="#fff" />
              </>
            )}
          </g>
          {mood === "tired" && (
            <>
              <path d="M40 52 L60 52" stroke={pal.a} strokeWidth="7" />
              <path d="M70 52 L90 52" stroke={pal.b} strokeWidth="7" />
            </>
          )}
          <g className="kl-blink">
            <rect x="39" y="44" width="22" height="24" fill={pal.a} />
            <rect x="69" y="44" width="22" height="24" fill={pal.b} />
          </g>
        </g>
        {look === "playful" && (
          <>
            <circle cx="36" cy="70" r="5" fill="rgba(240,130,130,.45)" />
            <circle cx="94" cy="70" r="5" fill="rgba(240,130,130,.45)" />
            <path className="kl-m-mouth" d="M53 78 Q65 90 77 78" fill="none" stroke="#fffaf2" strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        {quiet && <path className="kl-m-mouth" d="M55 82 L75 82" fill="none" stroke="#fffaf2" strokeWidth="2.5" strokeLinecap="round" />}
        {/* zigzag mouth with teeth */}
        {look === "bold" && <path
          className="kl-m-mouth"
          d={wide ? "M48 78 L54 86 L60 78 L66 86 L72 78 L78 86 L84 78 Q66 96 48 78 Z" : "M50 80 L56 85 L62 80 L68 85 L74 80 L80 85"}
          fill={wide ? "#5b3f6e" : "none"}
          stroke="#fffaf2"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />}
      </g>
    </svg>
  );
}
