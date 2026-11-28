import { memo } from "react";
import type { Finger } from "../core/layouts/types";

/**
 * Simple two-hand guide. Fingers are drawn as rounded paper strips; the active
 * finger(s) are raised, outlined and labelled with a number, so the cue does
 * not rely on colour alone.
 */
interface FingerShape {
  finger: Finger;
  x: number;
  y: number;
  h: number;
  rot: number;
}

const LEFT: FingerShape[] = [
  { finger: "L5", x: 18, y: 38, h: 40, rot: -14 },
  { finger: "L4", x: 40, y: 22, h: 54, rot: -6 },
  { finger: "L3", x: 62, y: 14, h: 62, rot: 0 },
  { finger: "L2", x: 84, y: 22, h: 54, rot: 6 },
  { finger: "LT", x: 112, y: 70, h: 38, rot: 48 },
];

const NUM: Record<Finger, number> = { L5: 5, L4: 4, L3: 3, L2: 2, LT: 1, RT: 1, R2: 2, R3: 3, R4: 4, R5: 5 };

function mirror(shapes: FingerShape[]): FingerShape[] {
  const map: Record<string, Finger> = { L5: "R5", L4: "R4", L3: "R3", L2: "R2", LT: "RT" };
  return shapes.map((s) => ({ ...s, finger: map[s.finger]!, x: 150 - s.x - 18, rot: -s.rot }));
}

function Hand({ shapes, active, side }: { shapes: FingerShape[]; active: ReadonlySet<Finger>; side: "left" | "right" }) {
  return (
    <g>
      <path
        d={side === "left" ? "M14 86 Q14 72 30 70 L104 70 Q120 74 116 100 L108 140 Q70 152 30 140 Z" : "M136 86 Q136 72 120 70 L46 70 Q30 74 34 100 L42 140 Q80 152 120 140 Z"}
        className="kl-palm"
      />
      {shapes.map((s) => {
        const on = active.has(s.finger);
        return (
          <g key={s.finger} transform={`rotate(${s.rot} ${s.x + 9} ${s.y + s.h})`} className={`kl-finger f-${s.finger} ${on ? "is-on" : ""}`}>
            <rect x={s.x} y={s.y} width="18" height={s.h + 8} rx="9" />
            {on && (
              <text x={s.x + 9} y={s.y + 15} textAnchor="middle">
                {NUM[s.finger]}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export const Hands = memo(function Hands({ fingers }: { fingers: Finger[] }) {
  const active = new Set(fingers);
  // The space bar can be pressed with either thumb.
  if (active.has("RT")) active.add("LT");
  return (
    <svg className="kl-hands" viewBox="0 0 330 160" aria-hidden="true">
      <g transform="translate(0 0)">
        <Hand shapes={LEFT} active={active} side="left" />
      </g>
      <g transform="translate(180 0)">
        <Hand shapes={mirror(LEFT)} active={active} side="right" />
      </g>
    </svg>
  );
});
