import { ACHIEVEMENTS, equip, ITEMS, ownedItems, type ItemKind } from "../../core/rewards/rewards";
import type { Profile } from "../../core/storage/model";
import { Monster, PlayerCharacter } from "../../scene/Characters";
import type { Translator } from "../../i18n/strings";
import { updateProfile } from "../store";

/** Which achievement unlocks an item, for the "how to get it" hint. */
const howFor = (itemId: string) => ACHIEVEMENTS.find((a) => a.item === itemId)?.id ?? "";

export function Wardrobe({ profile, t, onDone }: { profile: Profile; t: Translator; onDone: () => void }) {
  const r = profile.rewards;
  const owned = ownedItems(r);
  const wear = (kind: ItemKind, id: string | null) => updateProfile(profile.id, (p) => ({ ...p, rewards: equip(p.rewards, kind, id) }));

  const row = (kind: ItemKind, title: string, noneLabel: string) => (
    <fieldset className="kl-field">
      <legend>{title}</legend>
      <div className="kl-wardrobe-grid">
        <button type="button" className="kl-wardrobe-item" aria-pressed={r.equipped[kind] === null} onClick={() => wear(kind, null)}>
          <span className="kl-wardrobe-art">
            {kind === "monster" ? <Monster mood="stroll" size={58} /> : <PlayerCharacter avatar={profile.avatar} mood="idle" size={48} palette={kind === "hat" ? r.equipped.palette : null} />}
          </span>
          <span>{noneLabel}</span>
        </button>
        {ITEMS.filter((i) => i.kind === kind).map((item) => {
          const have = owned.has(item.id);
          const name = t(`item_${item.id}` as never);
          return (
            <button
              type="button"
              key={item.id}
              className={`kl-wardrobe-item ${have ? "" : "is-locked"}`}
              aria-pressed={r.equipped[kind] === item.id}
              disabled={!have}
              title={have ? name : t("wardrobeLocked", { how: t(`ach_${howFor(item.id)}_how` as never) })}
              data-testid={`item-${item.id}`}
              onClick={() => wear(kind, item.id)}
            >
              <span className="kl-wardrobe-art" aria-hidden="true">
                {kind === "monster" ? (
                  <Monster mood="stroll" size={58} variant={item.id} />
                ) : (
                  <PlayerCharacter
                    avatar={profile.avatar}
                    mood="idle"
                    size={48}
                    hat={kind === "hat" ? item.id : r.equipped.hat}
                    palette={kind === "palette" ? item.id : r.equipped.palette}
                  />
                )}
              </span>
              <span>{have ? name : "?"}</span>
              {!have && <small>{t(`ach_${howFor(item.id)}_how` as never)}</small>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <main className="kl-page">
      <section className="kl-card kl-card-wide kl-wardrobe" aria-labelledby="wardrobe-title">
        <div className="kl-wardrobe-head">
          <PlayerCharacter avatar={profile.avatar} mood="idle" size={86} hat={r.equipped.hat} palette={r.equipped.palette} />
          <div>
            <h1 id="wardrobe-title">{t("wardrobeTitle")}</h1>
            <p className="kl-muted">{t("achievementsCount", { n: r.earned.length, total: ACHIEVEMENTS.length })}</p>
          </div>
          <Monster mood="stroll" size={80} variant={r.equipped.monster} />
        </div>
        {row("hat", t("wardrobeHats"), t("wardrobeNone"))}
        {row("palette", t("wardrobeColors"), t("wardrobeDefault"))}
        {row("monster", t("wardrobeMonster"), t("wardrobeDefault"))}
        <h2>{t("achievementsTitle")}</h2>
        <ul className="kl-achievements">
          {ACHIEVEMENTS.map((a) => {
            const done = r.earned.includes(a.id);
            return (
              <li key={a.id} className={done ? "is-done" : ""} data-testid={`ach-${a.id}`}>
                <span className="kl-ach-mark" aria-hidden="true">{done ? "★" : "☆"}</span>
                <span>
                  <strong>{t(`ach_${a.id}` as never)}</strong>
                  <small>{t(`ach_${a.id}_how` as never)}</small>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="kl-card-actions">
          <button className="kl-btn kl-btn-primary" onClick={onDone} autoFocus>{t("back")}</button>
        </div>
      </section>
    </main>
  );
}
