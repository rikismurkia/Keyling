import { useState } from "react";
import type { Layout } from "../../core/layouts/types";
import type { KeyHeat } from "../../core/stats/stats";
import { formatPercent, keyLabel, type Translator } from "../../i18n/strings";

/** Sequential single-hue ramp (light → dark) for the share of first-try mistakes. */
const RAMP = ["#fbeee8", "#f6d2c5", "#eeac98", "#e3846b", "#c9563f"];
/** Mistake share at which a key reaches the darkest step. */
const WORST = 0.25;

export function heatColor(accuracy: number): string {
  const share = Math.min(1, (1 - accuracy) / WORST);
  return RAMP[Math.min(RAMP.length - 1, Math.floor(share * RAMP.length))]!;
}

export function KeyMap({ layout, heat, t, ui }: { layout: Layout; heat: KeyHeat[]; t: Translator; ui: string }) {
  const byChar = new Map(heat.map((h) => [h.char, h]));
  const [hover, setHover] = useState<KeyHeat | null>(null);
  const unit = 100 / 15;
  const describe = (h: KeyHeat) =>
    `${keyLabel(h.char, t)}: ${t("accuracy").toLowerCase()} ${formatPercent(h.accuracy, ui)}` +
    (h.ms !== null ? `, ${Math.round(h.ms)} ms` : "") +
    ` · ${h.attempts}×`;
  return (
    <div className="kl-keymap">
      <div className="kl-keyboard kl-keyboard-heat" role="img" aria-label={heat.map(describe).join("; ")} data-testid="keymap">
        {layout.keys.map((k) => {
          const h = k.base !== undefined ? byChar.get(k.base) : undefined;
          const caption = k.label ?? (k.base && k.base.toLowerCase() !== k.base.toUpperCase() ? k.base.toUpperCase() : k.base ?? "");
          return (
            <div
              key={k.code}
              className={`kl-key ${h ? "has-heat" : "no-heat"}`}
              style={{
                left: `${k.x * unit}%`,
                top: `${k.row * 20}%`,
                width: `calc(${k.width * unit}% - 4px)`,
                background: h ? heatColor(h.accuracy) : undefined,
              }}
              onMouseEnter={() => setHover(h ?? null)}
              onMouseLeave={() => setHover(null)}
              title={h ? describe(h) : undefined}
            >
              <span className="kl-key-main">{caption}</span>
            </div>
          );
        })}
      </div>
      <div className="kl-keymap-foot">
        <span className="kl-keymap-legend" aria-hidden="true">
          <span>{t("keyMapLegendGood")}</span>
          {RAMP.map((c) => <i key={c} style={{ background: c }} />)}
          <span>{t("keyMapLegendBad")}</span>
          <i className="is-none" /> <span>{t("keyMapNoData")}</span>
        </span>
        <span className="kl-keymap-info" aria-live="polite">{hover ? describe(hover) : " "}</span>
      </div>
    </div>
  );
}
