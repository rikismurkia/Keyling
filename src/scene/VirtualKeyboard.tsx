import { memo } from "react";
import type { KeyDef, Layout } from "../core/layouts/types";

/**
 * Virtual keyboard. Each key is tinted by its finger (subtle pastel) AND
 * carries a tiny finger number, so colour is never the only signal. The target
 * key and any modifier it needs are raised and outlined.
 */
interface Props {
  layout: Layout;
  targetCode: string | null;
  modifierCodes: string[];
  /** Briefly marks the key pressed by mistake. */
  wrongCode?: string | null;
  /** Pulse the target more strongly (after repeated mistakes). */
  emphasize?: boolean;
  /** Chars unlocked so far; other letter keys are dimmed. */
  unlocked?: ReadonlySet<string>;
}

const FINGER_NUMBER: Record<string, string> = { L5: "5", L4: "4", L3: "3", L2: "2", LT: "1", RT: "1", R2: "2", R3: "3", R4: "4", R5: "5" };

function keyCaption(k: KeyDef): { main: string; sub?: string } {
  if (k.label !== undefined) return { main: k.label };
  const base = k.base ?? "";
  const isLetter = base.toLowerCase() !== base.toUpperCase();
  if (isLetter) {
    const sub = k.altgr && k.altgr !== "€" ? k.altgr : undefined;
    return { main: base.toUpperCase(), sub };
  }
  return { main: base, sub: k.shift };
}

export const VirtualKeyboard = memo(function VirtualKeyboard({ layout, targetCode, modifierCodes, wrongCode, emphasize, unlocked }: Props) {
  const unit = 100 / 15; // ANSI main block is 15u wide
  return (
    <div className="kl-keyboard" role="img" aria-label={layout.name}>
      {layout.keys.map((k) => {
        const { main, sub } = keyCaption(k);
        const isTarget = k.code === targetCode;
        const isMod = modifierCodes.includes(k.code);
        const dim = unlocked && k.base && k.label === undefined && !unlocked.has(k.base) && !isTarget;
        const cls = [
          "kl-key",
          `f-${k.finger}`,
          isTarget ? "is-target" : "",
          isTarget && emphasize ? "is-emph" : "",
          isMod ? "is-mod" : "",
          k.code === wrongCode ? "is-wrong" : "",
          dim ? "is-dim" : "",
          k.homing ? "is-homing" : "",
        ].join(" ");
        return (
          <div
            key={k.code}
            className={cls}
            style={{ left: `${k.x * unit}%`, top: `${k.row * 20}%`, width: `calc(${k.width * unit}% - 4px)` }}
          >
            <span className="kl-key-main">{main}</span>
            {sub && <span className="kl-key-sub">{sub}</span>}
            {k.label === undefined && <span className="kl-key-finger">{FINGER_NUMBER[k.finger]}</span>}
          </div>
        );
      })}
    </div>
  );
});
