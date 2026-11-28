import type { ReactNode } from "react";
import type { Avatar } from "../core/storage/model";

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
};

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

function Face({ avatar, c, mood }: { avatar: Avatar; c: Palette; mood: PlayerMood }) {
  const eyeY = avatar === "frog" ? 16 : 29;
  const eyeX = avatar === "frog" ? 13 : 9;
  const sad = mood === "oops" || mood === "bumped";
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
        <circle className="kl-p-eye" cx={40 - eyeX} cy={eyeY} r={avatar === "owl" ? 3.4 : 2.8} fill="#2f3a45" />
        <circle className="kl-p-eye" cx={40 + eyeX} cy={eyeY} r={avatar === "owl" ? 3.4 : 2.8} fill="#2f3a45" />
        <circle cx={40 - eyeX + 1} cy={eyeY - 1} r="0.9" fill="#fff" />
        <circle cx={40 + eyeX + 1} cy={eyeY - 1} r="0.9" fill="#fff" />
      </g>
      {/* nose and mouth */}
      {avatar !== "owl" && avatar !== "frog" && <polygon points={pts(38, 38, 42, 38, 40, 40.5)} fill="#2f3a45" />}
      {avatar === "frog" ? (
        <path d={sad ? "M30 33 Q40 29 50 33" : "M28 30 Q40 38 52 30"} fill="none" stroke="#2f3a45" strokeWidth="1.6" strokeLinecap="round" />
      ) : avatar !== "owl" ? (
        <path d={sad ? "M37 44 Q40 42 43 44" : "M36.5 42 Q38.2 44 40 42 Q41.8 44 43.5 42"} fill="none" stroke="#2f3a45" strokeWidth="1.3" strokeLinecap="round" />
      ) : null}
      <Pair p={[22, 37, 27, 36, 26, 39]} l="rgba(232,120,110,.45)" r="rgba(232,120,110,.45)" />
    </g>
  );
}

export type PlayerMood = "idle" | "hop" | "oops" | "bumped";

export function PlayerCharacter({ avatar, mood, size = 80 }: { avatar: Avatar; mood: PlayerMood; size?: number }) {
  const c = PALETTES[avatar];
  const wide = avatar === "frog" ? 3 : 0;
  return (
    <svg className={`kl-player kl-p-${avatar} mood-${mood}`} viewBox="0 -10 80 102" width={size} height={size * 1.275} aria-hidden="true">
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
        <g className="kl-p-head">
          <Ears avatar={avatar} c={c} />
          {/* faceted head: light upper-left, dark lower-right */}
          <Pair p={[40, 12, 20 - wide, 22, 40, 31]} l={c.light} r={c.mid} />
          <Pair p={[20 - wide, 22, 18 - wide, 36, 40, 31]} l={c.mid} r={c.dark} />
          <Pair p={[18 - wide, 36, 40, 47, 40, 31]} l={c.light} r={c.mid} />
          <Face avatar={avatar} c={c} mood={mood} />
        </g>
      </g>
    </svg>
  );
}

export type MonsterMood = "chasing" | "close" | "tired" | "bump" | "stroll";

export function Monster({ mood, size = 120, variant = "lilac" }: { mood: MonsterMood; size?: number; variant?: "lilac" | "teal" }) {
  const pal =
    variant === "lilac"
      ? { a: "#b9a7d9", b: "#a08dcb", c: "#cdbfe8", d: "#8e7abd", e: "#7a67a8" }
      : { a: "#93c9c4", b: "#77b2ad", c: "#b2dcd7", d: "#5f9d97", e: "#4f8781" };
  const wide = mood === "close" || mood === "bump";
  return (
    <svg className={`kl-monster mood-${mood}`} viewBox="0 0 130 120" width={size} height={size * 0.92} aria-hidden="true">
      <ellipse cx="65" cy="114" rx="40" ry="5" fill="rgba(60,50,40,.18)" className="kl-shadow" />
      <g className="kl-m-feet">
        <path className="kl-mfoot kl-mfoot-l" d="M38 100 L52 100 L48 114 L32 114 Z" fill={pal.d} />
        <path className="kl-mfoot kl-mfoot-r" d="M78 100 L92 100 L98 114 L84 114 Z" fill={pal.e} />
      </g>
      <g className="kl-monster-body">
        {/* arms with paper claws */}
        <g className="kl-m-arm kl-m-arm-l">
          <polygon points={pts(26, 52, 8, 70, 13, 77, 28, 66)} fill={pal.d} />
          <polygon points={pts(8, 70, 3, 72, 8, 74)} fill="#fffaf2" />
          <polygon points={pts(10, 74, 6, 79, 12, 77)} fill="#fffaf2" />
        </g>
        <g className="kl-m-arm kl-m-arm-r">
          <polygon points={pts(104, 52, 122, 70, 117, 77, 102, 66)} fill={pal.e} />
          <polygon points={pts(122, 70, 127, 72, 122, 74)} fill="#fffaf2" />
          <polygon points={pts(120, 74, 124, 79, 118, 77)} fill="#fffaf2" />
        </g>
        {/* horns */}
        <g className="kl-m-horns">
          <path d="M38 30 L30 4 L50 24 Z" fill={pal.d} />
          <path d="M38 30 L30 4 L42 26 Z" fill={pal.c} opacity=".5" />
          <path d="M92 30 L100 4 L80 24 Z" fill={pal.e} />
        </g>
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
          <ellipse cx="50" cy="56" rx={wide ? 10 : 9} ry={wide ? 11 : 9} fill="#fffaf2" />
          <ellipse cx="80" cy="56" rx={wide ? 10 : 9} ry={wide ? 11 : 9} fill="#fffaf2" />
          <g className="kl-m-pupils">
            <circle cx={mood === "tired" ? 50 : 52} cy={mood === "tired" ? 59 : 57} r="4.2" fill="#2f3a45" />
            <circle cx={mood === "tired" ? 80 : 82} cy={mood === "tired" ? 59 : 57} r="4.2" fill="#2f3a45" />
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
        {/* friendly zigzag mouth */}
        <path
          className="kl-m-mouth"
          d={wide ? "M48 78 L54 86 L60 78 L66 86 L72 78 L78 86 L84 78 Q66 96 48 78 Z" : "M50 80 L56 85 L62 80 L68 85 L74 80 L80 85"}
          fill={wide ? "#5b3f6e" : "none"}
          stroke="#fffaf2"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
