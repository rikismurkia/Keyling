import { memo } from "react";
import type { Finger } from "../core/layouts/types";

/**
 * Two hands seen from above, resting on the home row: tapered fingers with
 * nails and knuckle creases, the thumb turned towards the space bar. The
 * active finger is lifted, tinted with its finger colour, outlined and marked
 * with a number, so the cue never relies on colour alone.
 *
 * Coordinates are for the left hand (viewBox 0..200); the right hand is the
 * same drawing mirrored.
 */
interface FingerShape {
  finger: Finger;
  /** Base of the finger (hidden under the back of the hand). */
  x: number;
  y: number;
  /** Visible length from the knuckle line to the tip. */
  len: number;
  width: number;
  /** Degrees, 0 = straight up, positive = towards the thumb side. */
  rot: number;
}

const LEFT: FingerShape[] = [
  { finger: "L5", x: 50, y: 104, len: 48, width: 17, rot: -11 },
  { finger: "L4", x: 73, y: 96, len: 62, width: 19, rot: -4 },
  { finger: "L3", x: 97, y: 92, len: 70, width: 20, rot: 1 },
  { finger: "L2", x: 121, y: 96, len: 62, width: 20, rot: 6 },
  { finger: "LT", x: 141, y: 138, len: 50, width: 22, rot: 56 },
];

const NUM: Record<Finger, number> = { L5: 5, L4: 4, L3: 3, L2: 2, LT: 1, RT: 1, R2: 2, R3: 3, R4: 4, R5: 5 };
const TO_RIGHT: Record<string, Finger> = { L5: "R5", L4: "R4", L3: "R3", L2: "R2", LT: "RT" };

/** Under the back of the hand so the base seam never shows. */
const HIDDEN = 16;

function fingerPath(len: number, width: number): string {
  const w0 = width / 2;
  const w1 = w0 * 0.84;
  const tipY = -len + w1;
  return `M ${-w0} ${HIDDEN} L ${-w0} 0 C ${-w0} ${-len * 0.4}, ${-w1} ${-len * 0.7}, ${-w1} ${tipY} A ${w1} ${w1} 0 0 1 ${w1} ${tipY} C ${w1} ${-len * 0.7}, ${w0} ${-len * 0.4}, ${w0} 0 L ${w0} ${HIDDEN} Z`;
}

function FingerDrawing({ s, on }: { s: FingerShape; on: boolean }) {
  const w1 = (s.width / 2) * 0.84;
  const isThumb = s.finger.endsWith("T");
  return (
    <g transform={`translate(${s.x} ${s.y}) rotate(${s.rot})`}>
      <g className={`kl-finger f-${s.finger} ${on ? "is-on" : ""}`}>
        <path className="kl-skin" d={fingerPath(s.len, s.width)} />
        {/* soft shading on the outer side */}
        <path className="kl-skin-shade" d={`M ${-s.width / 2 + 2} -2 C ${-s.width / 2 + 2} ${-s.len * 0.45}, ${-w1 + 2} ${-s.len * 0.7}, ${-w1 + 3} ${-s.len + w1 + 2}`} />
        {/* knuckle creases */}
        {!isThumb && <path className="kl-crease" d={`M ${-w1 * 0.55} ${-s.len * 0.36} Q 0 ${-s.len * 0.33} ${w1 * 0.55} ${-s.len * 0.36}`} />}
        <path className="kl-crease" d={`M ${-w1 * 0.5} ${-s.len * (isThumb ? 0.42 : 0.64)} Q 0 ${-s.len * (isThumb ? 0.39 : 0.61)} ${w1 * 0.5} ${-s.len * (isThumb ? 0.42 : 0.64)}`} />
        {/* nail */}
        <rect className="kl-nail" x={-w1 * 0.62} y={-s.len + 3} width={w1 * 1.24} height={Math.min(16, s.len * 0.24)} rx={w1 * 0.55} />
      </g>
    </g>
  );
}

/** Back of the hand: covers the finger bases, wrist runs off the bottom edge. */
const BACK = "M 38 112 C 36 100 44 94 54 96 C 70 86 124 84 134 96 C 142 104 146 122 152 132 C 158 144 150 158 136 162 L 128 200 L 52 200 C 48 170 38 140 38 112 Z";
const BACK_OUTLINE = "M 54 96 C 44 94 36 100 38 112 C 38 140 48 170 52 200 M 134 96 C 142 104 146 122 152 132 C 158 144 150 158 136 162 L 128 200";

function Hand({ active, mirrored }: { active: ReadonlySet<Finger>; mirrored: boolean }) {
  const shapes = mirrored ? LEFT.map((s) => ({ ...s, finger: TO_RIGHT[s.finger]! })) : LEFT;
  return (
    <g transform={mirrored ? "translate(200 0) scale(-1 1)" : undefined}>
      {shapes.map((s) => (
        <FingerDrawing key={s.finger} s={s} on={active.has(s.finger)} />
      ))}
      <path className="kl-skin kl-skin-back" d={BACK} />
      <path className="kl-skin-line" d={BACK_OUTLINE} />
      {/* knuckle bumps */}
      {[56, 76, 98, 120].map((x, i) => (
        <path key={x} className="kl-crease" d={`M ${x - 6} ${[110, 102, 99, 102][i]} q 6 -4 12 0`} />
      ))}
      <path className="kl-tendon" d="M 98 112 L 92 168 M 120 112 L 110 166 M 76 116 L 76 166" />
      {/* paper sleeve cuff */}
      <path className="kl-cuff" d="M 44 178 L 138 172 L 140 200 L 42 200 Z" />
      <path className="kl-cuff-fold" d="M 44 178 L 138 172 L 139 182 L 44 188 Z" />
    </g>
  );
}

function Labels({ active, mirrored }: { active: ReadonlySet<Finger>; mirrored: boolean }) {
  return (
    <>
      {LEFT.map((s) => {
        const finger = mirrored ? TO_RIGHT[s.finger]! : s.finger;
        if (!active.has(finger)) return null;
        const a = (s.rot * Math.PI) / 180;
        const reach = s.len + 15;
        const lx = s.x + Math.sin(a) * reach;
        const ly = s.y - Math.cos(a) * reach - 4;
        const x = mirrored ? 200 - lx : lx;
        return (
          <g key={finger} className="kl-finger-badge" transform={`translate(${x} ${ly})`}>
            <circle r="10" />
            <text y="4.5" textAnchor="middle">{NUM[finger]}</text>
          </g>
        );
      })}
    </>
  );
}

export const Hands = memo(function Hands({ fingers }: { fingers: Finger[] }) {
  const active = new Set(fingers);
  // The space bar can be pressed with either thumb.
  if (active.has("RT")) active.add("LT");
  return (
    <svg className="kl-hands" viewBox="0 -10 440 210" aria-hidden="true">
      <g>
        <Hand active={active} mirrored={false} />
        <Labels active={active} mirrored={false} />
      </g>
      <g transform="translate(240 0)">
        <Hand active={active} mirrored />
        <Labels active={active} mirrored />
      </g>
    </svg>
  );
});
