import { useState } from "react";
import { ANIMAL_AVATARS, FIGURE_AVATARS, LOOKS, type Avatar, type Look } from "../core/storage/model";
import type { Translator } from "../i18n/strings";
import { LookContext, PlayerCharacter } from "../scene/Characters";

/** Avatars in two groups: neutral figures (any age) and origami animals. */
export function AvatarPicker({ value, onChange, t, size = 52, initialGroup }: {
  value: Avatar;
  onChange: (a: Avatar) => void;
  t: Translator;
  size?: number;
  initialGroup?: "figures" | "animals";
}) {
  const [group, setGroup] = useState<"figures" | "animals">(
    initialGroup ?? ((FIGURE_AVATARS as readonly string[]).includes(value) ? "figures" : "animals"),
  );
  const list: readonly Avatar[] = group === "figures" ? FIGURE_AVATARS : ANIMAL_AVATARS;
  return (
    <div className="kl-avatar-picker">
      <div className="kl-tabs kl-tabs-small" role="group" aria-label={t("chooseAvatar")}>
        {(["figures", "animals"] as const).map((g) => (
          <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} data-testid={`avatar-group-${g}`}>
            {t(g === "figures" ? "avatarFigures" : "avatarAnimals")}
          </button>
        ))}
      </div>
      <div className="kl-avatars" role="group" aria-label={t("chooseAvatar")}>
        {list.map((a) => (
          <button type="button" key={a} className="kl-avatar" aria-pressed={value === a} onClick={() => onChange(a)} data-testid={`avatar-${a}`}>
            <PlayerCharacter avatar={a} mood="idle" size={size} />
            <span>{t(`avatar_${a}`)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Colours of each look for its preview card (the page itself wears only the chosen one). */
const SWATCH: Record<Look, { bg: string; card: string; accent: string; ink: string }> = {
  playful: { bg: "#fff4e0", card: "#fffdf6", accent: "#f06a4a", ink: "#2f3a45" },
  bold: { bg: "#f6efe4", card: "#fffaf2", accent: "#df6d58", ink: "#2f3a45" },
  minimal: { bg: "#f2f3f5", card: "#ffffff", accent: "#3f6f8f", ink: "#2f3a45" },
  paper: { bg: "#f5f0e6", card: "#fffdf8", accent: "#9a4a35", ink: "#1f2429" },
  night: { bg: "#1b1f26", card: "#2c323c", accent: "#e2a868", ink: "#e6e9ed" },
};

/** Visual style cards: a small preview with the player's own avatar drawn in that style. */
export function LookPicker({ value, onChange, avatar, t }: { value: Look; onChange: (l: Look) => void; avatar: Avatar; t: Translator }) {
  return (
    <div className="kl-looks" role="radiogroup" aria-label={t("look")}>
      {LOOKS.map((l) => {
        const c = SWATCH[l];
        return (
          <label key={l} className="kl-look">
            <input type="radio" name="look" className="kl-visually-hidden" checked={value === l} onChange={() => onChange(l)} data-testid={`look-${l}`} />
            <span className="kl-look-preview" style={{ background: c.bg, color: c.ink }} aria-hidden="true">
              <span className="kl-look-card" style={{ background: c.card }}>
                <i style={{ background: c.accent }} />
                <i style={{ background: c.ink, opacity: 0.25 }} />
                <i style={{ background: c.ink, opacity: 0.15, width: "60%" }} />
              </span>
              <LookContext.Provider value={l}>
                <PlayerCharacter avatar={avatar} mood="idle" size={34} />
              </LookContext.Provider>
            </span>
            <span className="kl-look-text">
              <strong>{t(`look_${l}`)}</strong>
              <small>{t(`look_${l}Hint`)}</small>
            </span>
          </label>
        );
      })}
    </div>
  );
}
