import type { Avatar } from "../core/storage/model";

/**
 * Original paper-craft characters, drawn as inline SVG. Flat fills with a
 * darker "cut edge" and a soft drop shadow give the layered paper look.
 */

const AVATAR_COLORS: Record<Avatar, { body: string; edge: string; belly: string }> = {
  fox: { body: "#f0a46c", edge: "#d9834c", belly: "#fbe7d3" },
  owl: { body: "#bfa184", edge: "#a2836a", belly: "#f1e4d2" },
  frog: { body: "#9fcb87", edge: "#7fae67", belly: "#e6f2d9" },
  cat: { body: "#a7b1c4", edge: "#8792a8", belly: "#eceff5" },
  bear: { body: "#c99f73", edge: "#aa8058", belly: "#f1e1cc" },
  bunny: { body: "#f1cfdc", edge: "#d9a9bc", belly: "#fdf1f5" },
};

function Ears({ avatar, c }: { avatar: Avatar; c: (typeof AVATAR_COLORS)[Avatar] }) {
  switch (avatar) {
    case "fox":
      return (
        <g>
          <path d="M18 30 L22 6 L36 24 Z" fill={c.body} stroke={c.edge} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M62 30 L58 6 L44 24 Z" fill={c.body} stroke={c.edge} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M23 24 L24 13 L31 22 Z" fill="#fbe7d3" />
          <path d="M57 24 L56 13 L49 22 Z" fill="#fbe7d3" />
        </g>
      );
    case "cat":
      return (
        <g>
          <path d="M20 30 L20 9 L36 22 Z" fill={c.body} stroke={c.edge} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M60 30 L60 9 L44 22 Z" fill={c.body} stroke={c.edge} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    case "owl":
      return (
        <g>
          <path d="M16 28 L14 12 L30 22 Z" fill={c.edge} />
          <path d="M64 28 L66 12 L50 22 Z" fill={c.edge} />
        </g>
      );
    case "bear":
      return (
        <g>
          <circle cx="20" cy="22" r="9" fill={c.body} stroke={c.edge} strokeWidth="1.5" />
          <circle cx="60" cy="22" r="9" fill={c.body} stroke={c.edge} strokeWidth="1.5" />
          <circle cx="20" cy="22" r="4" fill={c.belly} />
          <circle cx="60" cy="22" r="4" fill={c.belly} />
        </g>
      );
    case "bunny":
      return (
        <g>
          <ellipse cx="29" cy="12" rx="6" ry="16" fill={c.body} stroke={c.edge} strokeWidth="1.5" transform="rotate(-10 29 12)" />
          <ellipse cx="51" cy="12" rx="6" ry="16" fill={c.body} stroke={c.edge} strokeWidth="1.5" transform="rotate(10 51 12)" />
          <ellipse cx="29" cy="13" rx="2.5" ry="10" fill="#fdf1f5" transform="rotate(-10 29 13)" />
          <ellipse cx="51" cy="13" rx="2.5" ry="10" fill="#fdf1f5" transform="rotate(10 51 13)" />
        </g>
      );
    case "frog":
      return (
        <g>
          <circle cx="27" cy="24" r="10" fill={c.body} stroke={c.edge} strokeWidth="1.5" />
          <circle cx="53" cy="24" r="10" fill={c.body} stroke={c.edge} strokeWidth="1.5" />
        </g>
      );
  }
}

export type PlayerMood = "idle" | "hop" | "oops" | "bumped";

export function PlayerCharacter({ avatar, mood, size = 80 }: { avatar: Avatar; mood: PlayerMood; size?: number }) {
  const c = AVATAR_COLORS[avatar];
  const eyeY = avatar === "frog" ? 25 : 44;
  const eyeR = avatar === "owl" ? 6.5 : 4;
  return (
    <svg className={`kl-player mood-${mood}`} viewBox="0 0 80 92" width={size} height={size * 1.15} aria-hidden="true">
      <ellipse cx="40" cy="88" rx="24" ry="4" fill="rgba(60,50,40,.18)" className="kl-shadow" />
      <g className="kl-player-body">
        <Ears avatar={avatar} c={c} />
        <path
          d="M40 22 C60 22 70 38 70 56 C70 74 58 84 40 84 C22 84 10 74 10 56 C10 38 20 22 40 22 Z"
          fill={c.body}
          stroke={c.edge}
          strokeWidth="1.5"
        />
        {/* folded-paper highlight */}
        <path d="M40 22 C52 22 60 30 64 40 L40 50 Z" fill="rgba(255,255,255,.18)" />
        <ellipse cx="40" cy="66" rx="17" ry="14" fill={c.belly} />
        {avatar === "owl" && (
          <>
            <circle cx="30" cy={eyeY} r="10" fill={c.belly} />
            <circle cx="50" cy={eyeY} r="10" fill={c.belly} />
          </>
        )}
        <g className="kl-eyes">
          <circle cx={avatar === "frog" ? 27 : 31} cy={eyeY} r={eyeR} fill="#2f3a45" />
          <circle cx={avatar === "frog" ? 53 : 49} cy={eyeY} r={eyeR} fill="#2f3a45" />
          <circle cx={(avatar === "frog" ? 27 : 31) + 1.4} cy={eyeY - 1.4} r={1.3} fill="#fff" />
          <circle cx={(avatar === "frog" ? 53 : 49) + 1.4} cy={eyeY - 1.4} r={1.3} fill="#fff" />
        </g>
        {avatar === "owl" ? (
          <path d="M37 51 L43 51 L40 56 Z" fill="#e9b24f" />
        ) : (
          <path d={mood === "oops" ? "M35 56 Q40 53 45 56" : "M35 54 Q40 59 45 54"} fill="none" stroke="#2f3a45" strokeWidth="2" strokeLinecap="round" />
        )}
        <circle cx="24" cy="55" r="3.5" fill="rgba(232,120,110,.35)" />
        <circle cx="56" cy="55" r="3.5" fill="rgba(232,120,110,.35)" />
      </g>
      <g className="kl-feet">
        <ellipse className="kl-foot kl-foot-l" cx="30" cy="85" rx="8" ry="4.5" fill={c.edge} />
        <ellipse className="kl-foot kl-foot-r" cx="50" cy="85" rx="8" ry="4.5" fill={c.edge} />
      </g>
    </svg>
  );
}

export type MonsterMood = "chasing" | "close" | "tired" | "bump" | "stroll";

export function Monster({ mood, size = 120, variant = "lilac" }: { mood: MonsterMood; size?: number; variant?: "lilac" | "teal" }) {
  const pal =
    variant === "lilac"
      ? { a: "#b9a7d9", b: "#a08dcb", c: "#cdbfe8", d: "#8e7abd" }
      : { a: "#93c9c4", b: "#77b2ad", c: "#b2dcd7", d: "#5f9d97" };
  const wide = mood === "close" || mood === "bump";
  return (
    <svg className={`kl-monster mood-${mood}`} viewBox="0 0 130 120" width={size} height={size * 0.92} aria-hidden="true">
      <ellipse cx="65" cy="114" rx="40" ry="5" fill="rgba(60,50,40,.18)" />
      <g className="kl-monster-body">
        {/* horns */}
        <path d="M38 30 L30 6 L50 24 Z" fill={pal.d} />
        <path d="M92 30 L100 6 L80 24 Z" fill={pal.d} />
        {/* faceted origami body */}
        <path d="M65 18 L104 34 L114 76 L65 106 Z" fill={pal.b} />
        <path d="M65 18 L26 34 L16 76 L65 106 Z" fill={pal.a} />
        <path d="M65 18 L104 34 L65 52 Z" fill={pal.c} />
        <path d="M65 18 L26 34 L65 52 Z" fill={pal.c} opacity=".75" />
        <path d="M16 76 L65 106 L40 104 Z" fill={pal.d} opacity=".6" />
        <path d="M114 76 L65 106 L90 104 Z" fill={pal.d} opacity=".8" />
        {/* eyes */}
        <g className="kl-monster-eyes">
          <ellipse cx="50" cy="56" rx={wide ? 10 : 9} ry={wide ? 11 : 9} fill="#fffaf2" />
          <ellipse cx="80" cy="56" rx={wide ? 10 : 9} ry={wide ? 11 : 9} fill="#fffaf2" />
          <circle cx={mood === "tired" ? 50 : 47} cy={mood === "tired" ? 59 : 57} r="4.2" fill="#2f3a45" />
          <circle cx={mood === "tired" ? 80 : 83} cy={mood === "tired" ? 59 : 57} r="4.2" fill="#2f3a45" />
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
          d={wide ? "M48 78 L54 86 L60 78 L66 86 L72 78 L78 86 L84 78 Q66 96 48 78 Z" : "M50 80 L56 85 L62 80 L68 85 L74 80 L80 85"}
          fill={wide ? "#5b3f6e" : "none"}
          stroke="#fffaf2"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </g>
      <g className="kl-monster-feet">
        <path className="kl-mfoot kl-mfoot-l" d="M38 102 L52 102 L46 114 L32 114 Z" fill={pal.d} />
        <path className="kl-mfoot kl-mfoot-r" d="M78 102 L92 102 L98 114 L84 114 Z" fill={pal.d} />
      </g>
    </svg>
  );
}
