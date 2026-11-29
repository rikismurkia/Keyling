import type { Journey, JourneyStop } from "../../core/journey/journey";
import type { Avatar } from "../../core/storage/model";
import { keyLabel, type Translator } from "../../i18n/strings";
import { Monster, PlayerCharacter } from "../../scene/Characters";

/**
 * The journey as a winding paper path. Stops are an ordered list (so the map
 * reads sensibly without the picture); the path, the player and the monster
 * are decoration on top of it.
 */
const COLS = 5;
const CW = 100;
const CH = 114;
const TOP = 40;

function point(i: number): { x: number; y: number } {
  const row = Math.floor(i / COLS);
  const col = row % 2 ? COLS - 1 - (i % COLS) : i % COLS;
  return { x: (col + 0.5) * CW, y: row * CH + TOP + CH / 2 };
}

/** Straight along a row, a soft turn at the end of each row. */
function pathThrough(from: number, to: number): string {
  let d = "";
  for (let i = from; i <= to; i++) {
    const p = point(i);
    if (i === from) {
      d += `M${p.x} ${p.y}`;
      continue;
    }
    const q = point(i - 1);
    if (q.y === p.y) d += ` L${p.x} ${p.y}`;
    else {
      const side = p.x > (COLS * CW) / 2 ? 1 : -1;
      d += ` C${q.x + side * 46} ${q.y}, ${p.x + side * 46} ${p.y}, ${p.x} ${p.y}`;
    }
  }
  return d;
}

export function stopLabel(stop: JourneyStop, t: Translator): string {
  return stop.keys.map((c) => (c === " " ? "␣" : c === "⇧" ? "Aa" : keyLabel(c, t))).join(" ");
}

export function JourneyMap({ journey, t, avatar, hat, palette, monster }: {
  journey: Journey; t: Translator; avatar: Avatar; hat: string | null; palette: string | null; monster: string | null;
}) {
  const n = journey.stops.length;
  const rows = Math.ceil(n / COLS);
  const W = COLS * CW;
  const H = rows * CH + TOP + 8;
  const pos = (i: number) => {
    const p = point(i);
    return { left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` };
  };
  const walked = journey.nextIndex ?? n - 1;
  const monsterAt = journey.currentIndex >= 1 ? Math.max(0, journey.currentIndex - 2) : null;
  const stateText = (s: JourneyStop) =>
    s.mastered ? t("stopMastered") : t(s.state === "done" ? "stopDone" : s.state === "current" ? "stopCurrent" : s.state === "next" ? "stopNext" : "stopLocked");
  return (
    <div className="kl-journey" data-testid="journey">
      <div className="kl-journey-map" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
          <path className="kl-journey-road" d={pathThrough(0, n - 1)} />
          {journey.currentIndex > 0 && <path className="kl-journey-walked" d={pathThrough(0, journey.currentIndex)} />}
          {journey.nextIndex !== null && journey.nextIndex > 0 && (
            <path className="kl-journey-ahead" d={pathThrough(journey.currentIndex, walked)} pathLength={1} strokeDasharray={`${journey.readiness} 1`} />
          )}
        </svg>
        <ol className="kl-journey-stops" aria-label={t("journeyTitle")}>
          {journey.stops.map((s) => (
            <li
              key={s.index}
              className={`kl-stop is-${s.state} region-${s.region} ${s.mastered ? "is-mastered" : ""}`}
              style={pos(s.index)}
              data-testid={`stop-${s.index}`}
              aria-current={s.state === "current" ? "step" : undefined}
            >
              <span className="kl-stop-keys">{stopLabel(s, t)}</span>
              {s.mastered && <span className="kl-stop-star" aria-hidden="true">★</span>}
              <span className="kl-visually-hidden">. {stateText(s)}</span>
            </li>
          ))}
        </ol>
        {monsterAt !== null && (
          <div className="kl-journey-actor kl-journey-monster" style={pos(monsterAt)} aria-hidden="true">
            <Monster mood="stroll" size={40} variant={monster} />
          </div>
        )}
        <div className="kl-journey-actor kl-journey-player" style={pos(journey.currentIndex)} aria-hidden="true">
          <PlayerCharacter avatar={avatar} mood="idle" size={46} hat={hat} palette={palette} />
        </div>
      </div>
      <ul className="kl-journey-legend">
        {journey.regions.map((r) => (
          <li key={r} className={`region-${r} ${journey.stops[journey.currentIndex]?.region === r ? "is-here" : ""}`}>
            <i aria-hidden="true" />
            {t(`region_${r}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
